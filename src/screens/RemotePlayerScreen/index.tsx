import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/common/Button";
import { HistoryModal } from "@/components/game/HistoryModal";
import { NewGameModal } from "@/components/game/NewGameModal";
import { SeatLayoutModal } from "@/components/game/SeatLayoutModal";
import { SeatMap } from "@/components/game/SeatMap";
import { SharedRoomModal } from "@/components/game/SharedRoomModal";
import { PlayerCard } from "@/components/player/PlayerCard";
import { TableOverview } from "@/components/player/TableOverview";
import { CardSearchLauncher } from "@/components/search/CardSearchLauncher";
import { colors } from "@/constants/theme";
import { DEFAULT_CONFIG } from "@/constants/defaults";
import { GameAction, gameReducer, initialGameState } from "@/context/gameReducer";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { useFirstPlayerSpin } from "@/hooks/useFirstPlayerSpin";
import { useScreenWakeLock } from "@/hooks/useScreenWakeLock";
import { useTapSound } from "@/hooks/useTapSound";
import { LifeLockHolder, RoomProblem, RoomSync, useRoomSync } from "@/hooks/useRoomSync";
import { GameState, Player } from "@/types/game";
import { SyncStatus } from "@/types/sync";
import { actionTone } from "@/utils/actionTone";
import { isGameInProgress } from "@/utils/gameProgress";
import { newSpinId } from "@/utils/firstPlayerSpin";
import { commanderDamageSources, getClockwiseOpponents, isDefaultInitials, isEliminated } from "@/utils/players";
import { SeatLayoutId, resolveSeatGrid } from "@/utils/seatLayout";
import { ROOM_CODE_LENGTH, ROOM_CODE_PATTERN, getSyncUrl, normalizeRoomCode } from "@/utils/syncConfig";
import { createRoom as createServerRoom } from "@/utils/syncSocket";
import { saveRoomToken } from "@/utils/syncStorage";
import { styles } from "./styles";

const LIFE_LOCK_LABEL: Record<Exclude<LifeLockHolder, null>, string> = {
  table: "Mudando na mesa",
  "other-phone": "Mudando em outro celular",
};

const STATUS_COLOR: Record<SyncStatus, string> = {
  off: colors.textMuted,
  connecting: colors.accent,
  online: colors.success,
  offline: colors.danger,
};

function topBarText(code: string, status: SyncStatus, problem: RoomProblem, pendingCount: number): string {
  if (problem === "lost") return `Sala ${code} · servidor reiniciou, esperando quem tenha a partida`;
  if (status !== "online") return `Sala ${code} · reconectando${pendingCount > 0 ? `, ${pendingCount} mudança(s) esperando` : "..."}`;
  if (pendingCount > 0) return `Sala ${code} · enviando...`;
  return `Sala ${code}`;
}

/** Iniciais dos lugares pra tela de novo jogo (as padrão J1, J2... ficam só de dica). */
function lifeLockLabel(sync: RoomSync, playerId: string): string | null {
  const holder = sync.lifeLockHolder(playerId);
  return holder ? LIFE_LOCK_LABEL[holder] : null;
}

function seatsOf(state: GameState) {
  return state.players.map((player) => ({
    initials: isDefaultInitials(player.name) ? "" : player.name,
    color: player.color,
  }));
}

/** Estado inicial de uma sala criada no celular: jogo novo com o que foi escolhido na tela de novo jogo. */
function newRoomState(
  playerCount: number,
  initialLife: number,
  initials: string[],
  landReminderEnabled: boolean,
  seatLayout: SeatLayoutId | undefined,
  spinFirstPlayer: boolean
): GameState {
  const started = gameReducer(initialGameState, {
    type: "START_NEW_GAME",
    playerCount,
    initialLife,
    initials,
    ...(spinFirstPlayer ? { firstPlayerSpinId: newSpinId() } : {}),
  });
  const withOptions = gameReducer(started, { type: "SET_LAND_REMINDER", enabled: landReminderEnabled });
  return seatLayout ? gameReducer(withOptions, { type: "SET_SEAT_LAYOUT", layout: seatLayout }) : withOptions;
}

/** Tela do celular do jogador: entra na sala, escolhe o lugar e usa o próprio painel, sincronizado com a mesa. */
export function RemotePlayerScreen() {
  const params = useLocalSearchParams<{ sala?: string }>();
  const insets = useSafeAreaInsets();
  const initialCode = normalizeRoomCode(typeof params.sala === "string" ? params.sala : "");
  const [code, setCode] = useState<string | null>(ROOM_CODE_PATTERN.test(initialCode) ? initialCode : null);
  const [typedCode, setTypedCode] = useState(initialCode);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [roomMenuOpen, setRoomMenuOpen] = useState(false);
  const [newGameOpen, setNewGameOpen] = useState(false);
  // sala sendo criada neste celular
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newRoomLandReminder, setNewRoomLandReminder] = useState(DEFAULT_CONFIG.landReminderEnabled);
  const [newRoomSeatLayout, setNewRoomSeatLayout] = useState<SeatLayoutId | undefined>(undefined);
  const sync = useRoomSync(code);
  const player = sync.state?.players.find((p) => p.id === sync.seatPlayerId) ?? null;
  useScreenWakeLock(player !== null);
  // bipe curtinho a cada toque no próprio painel: o jogador sente que o celular "controle" registrou
  const tapSound = useTapSound();
  const sendFromPanel = (action: GameAction) => {
    const sent = sync.dispatch(action);
    if (sent) tapSound.play(actionTone(action));
    return sent;
  };
  // sorteio do 1º jogador feito aqui, na mesa ou em outro celular: a mesma animação em todo aparelho da sala
  const spin = useFirstPlayerSpin(sync.state);

  const enterRoom = (next: string | null) => {
    setRoomMenuOpen(false);
    setNewGameOpen(false);
    setCode(next);
    router.setParams({ sala: next ?? "" });
  };

  /** Este celular cria a sala com o jogo escolhido e entra nela como qualquer outro. */
  const createRoom = (playerCount: number, initialLife: number, initials: string[], spinFirstPlayer: boolean) => {
    const syncUrl = getSyncUrl();
    if (!syncUrl || !sync.clientId) return;
    setNewGameOpen(false);
    setCreating(true);
    setCreateError(null);
    createServerRoom(syncUrl, sync.clientId, newRoomState(playerCount, initialLife, initials, newRoomLandReminder, newRoomSeatLayout, spinFirstPlayer))
      .then(async (room) => {
        await saveRoomToken(room.code, room.token);
        setCreating(false);
        setTypedCode(room.code);
        enterRoom(room.code);
      })
      .catch((error: Error) => {
        setCreating(false);
        setCreateError(`Não deu pra criar a sala: ${error.message}.`);
      });
  };

  const padding = {
    paddingTop: insets.top,
    paddingBottom: insets.bottom,
    paddingLeft: insets.left,
    paddingRight: insets.right,
  };

  if (!sync.available) {
    return (
      <View style={[styles.screen, padding]}>
        <View style={styles.centered}>
          <Text style={styles.title}>Contador no celular</Text>
          <Text style={styles.message}>Esta instalação não tem o servidor de salas configurado.</Text>
          <Button variant="secondary" label="Voltar" onPress={() => router.replace("/")} />
        </View>
      </View>
    );
  }

  if (!code) {
    const valid = ROOM_CODE_PATTERN.test(typedCode);
    return (
      <View style={[styles.screen, padding]}>
        <View style={styles.centered}>
          <Text style={styles.title}>
            MTG <Text style={styles.titleAccent}>Life</Text> no celular
          </Text>
          <Text style={styles.message}>Digite o código da sala que aparece na mesa (botão 📱).</Text>
          <TextInput
            style={styles.codeInput}
            value={typedCode}
            onChangeText={(text) => setTypedCode(normalizeRoomCode(text))}
            autoCapitalize="characters"
            autoCorrect={false}
            autoFocus
            maxLength={ROOM_CODE_LENGTH}
            placeholder="ABCD"
            placeholderTextColor={colors.border}
            returnKeyType="go"
            onSubmitEditing={() => valid && enterRoom(typedCode)}
          />
          <Button variant="primary" label="Entrar" disabled={!valid || creating} onPress={() => enterRoom(typedCode)} />
          <Text style={styles.message}>Ainda não tem sala? Crie aqui e chame os outros celulares (tela de mesa é opcional).</Text>
          <Button
            variant="secondary"
            label={creating ? "Criando a sala..." : "Criar sala"}
            disabled={creating || !sync.clientId}
            onPress={() => setNewGameOpen(true)}
          />
          {createError ? <Text style={styles.message}>{createError}</Text> : null}
          <Button variant="ghost" label="Voltar pra mesa" onPress={() => router.replace("/")} />
        </View>
        {newGameOpen ? (
          <NewGameModal
            playerCount={DEFAULT_CONFIG.playerCount}
            initialLife={DEFAULT_CONFIG.initialLife}
            seats={[]}
            gameInProgress={false}
            landReminderEnabled={newRoomLandReminder}
            onChangeLandReminder={setNewRoomLandReminder}
            seatLayout={newRoomSeatLayout}
            onChangeSeatLayout={setNewRoomSeatLayout}
            onCancel={() => setNewGameOpen(false)}
            onConfirm={createRoom}
          />
        ) : null}
      </View>
    );
  }

  if (
    sync.problem === "closed" ||
    sync.problem === "closed-by-admin" ||
    sync.problem === "replaced" ||
    (sync.problem === "room-not-found" && !sync.state)
  ) {
    const message =
      sync.problem === "closed"
        ? "A sala foi encerrada."
        : sync.problem === "closed-by-admin"
          ? "Sala encerrada pelo administrador."
          : sync.problem === "replaced"
          ? "Esta sala foi aberta em outra aba deste aparelho."
          : `Sala ${code} não encontrada. Confira o código (continuo tentando).`;
    return (
      <View style={[styles.screen, padding]}>
        <View style={styles.centered}>
          <Text style={styles.title}>Sala {code}</Text>
          <Text style={styles.message}>{message}</Text>
          <Button variant="primary" label="Outro código" onPress={() => enterRoom(null)} />
        </View>
      </View>
    );
  }

  if (!sync.state || !sync.seatLoaded) {
    return (
      <View style={[styles.screen, padding]}>
        <View style={styles.centered}>
          <Text style={styles.title}>Sala {code}</Text>
          <Text style={styles.message}>
            {sync.problem === "lost"
              ? "O servidor reiniciou e perdeu a sala. Esperando um aparelho que tenha a partida voltar..."
              : "Conectando..."}
          </Text>
          <Button variant="ghost" label="Outro código" onPress={() => enterRoom(null)} />
        </View>
      </View>
    );
  }

  const state = sync.state;
  // menu da sala (convidar, novo jogo com o sorteio do 1º, encerrar)
  const roomMenu = (
      <SharedRoomOverlays
        code={code}
        state={state}
        sync={sync}
        menuOpen={roomMenuOpen}
        newGameOpen={newGameOpen}
        onCloseMenu={() => setRoomMenuOpen(false)}
        onOpenNewGame={() => {
          setRoomMenuOpen(false);
          setNewGameOpen(true);
        }}
        onCloseNewGame={() => setNewGameOpen(false)}
        onLeave={() => enterRoom(null)}
      />
  );

  if (!player) {
    return (
      <View style={[styles.screen, padding]}>
        <View style={styles.centered}>
          <Text style={styles.title}>Qual é o seu lugar?</Text>
          <Text style={styles.message}>
            Sala {code}. A mesa vista de cima, como na tela: toque onde você está sentado. Dá pra trocar depois.
          </Text>
          {/* o lugar no desenho da mesa (não numa lista): cada um acha o próprio assento pela posição */}
          <View style={styles.seats}>
            <SeatMap
              grid={resolveSeatGrid(sync.state.players.length, sync.state.config.seatLayout)}
              large
              renderSeat={(index) => {
                const seat = sync.state?.players[index];
                if (!seat) return null;
                return (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`Sou ${seat.name}`}
                    style={({ pressed }) => [styles.seat, { backgroundColor: seat.color }, pressed && styles.seatPressed]}
                    onPress={() => sync.chooseSeat(seat.id)}
                  >
                    <Text style={styles.seatName} numberOfLines={1}>
                      {seat.name}
                    </Text>
                    <Text style={styles.seatLife}>❤ {seat.life}</Text>
                  </Pressable>
                );
              }}
            />
          </View>
          <Button variant="secondary" label="Chamar os outros / menu da sala" onPress={() => setRoomMenuOpen(true)} />
        </View>
        {roomMenu}
      </View>
    );
  }

  return (
    <View style={[styles.screen, padding]}>
      <View style={styles.topBar}>
        <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[sync.status] }]} />
        <Text style={styles.topBarText} numberOfLines={1}>
          {topBarText(code, sync.status, sync.problem, sync.pendingCount)}
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Menu da sala"
          style={styles.topBarButton}
          hitSlop={8}
          onPress={() => setRoomMenuOpen(true)}
        >
          <Text style={styles.topBarButtonText}>Sala</Text>
        </Pressable>
        {/* busca de token e impressão: qualquer aparelho da sala, não só a mesa */}
        <CardSearchLauncher
          renderTrigger={(open) => (
            <Pressable accessibilityRole="button" accessibilityLabel="Buscar token" style={styles.topBarButton} hitSlop={8} onPress={open}>
              <Text style={styles.topBarButtonText}>🔍</Text>
            </Pressable>
          )}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tapSound.enabled ? "Desligar o som dos toques" : "Ligar o som dos toques"}
          style={styles.topBarButton}
          hitSlop={8}
          onPress={tapSound.toggle}
        >
          <Text style={styles.topBarButtonText}>{tapSound.enabled ? "🔊" : "🔇"}</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Histórico da partida"
          style={styles.topBarButton}
          hitSlop={8}
          onPress={() => setHistoryOpen(true)}
        >
          <Text style={styles.topBarButtonText}>📜</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          style={styles.topBarButton}
          hitSlop={8}
          onPress={() => sync.chooseSeat(null)}
        >
          <Text style={styles.topBarButtonText}>Trocar lugar</Text>
        </Pressable>
      </View>
      {spin.isSpinning ? <SpinBanner state={sync.state} highlightId={spin.highlightId} /> : null}
      {/* resto da mesa, só leitura: o celular só altera o próprio painel */}
      <TableOverview
        state={sync.state}
        ownPlayerId={player.id}
        isSpinning={spin.isSpinning}
        spinHighlightId={spin.highlightId}
      />
      <View style={styles.cardArea}>
        <RemotePlayerCard
          state={sync.state}
          player={player}
          dispatch={sendFromPanel}
          lifeLockLabel={lifeLockLabel(sync, player.id)}
          isSpinning={spin.isSpinning}
          isSpinHighlight={spin.isSpinning && spin.highlightId === player.id}
        />
      </View>
      {/* histórico da mesa inteira (vem junto com o estado); abre filtrado no próprio jogador */}
      {historyOpen ? <HistoryModal state={sync.state} initialPlayerId={player.id} onClose={() => setHistoryOpen(false)} /> : null}
      {roomMenu}
    </View>
  );
}

interface SharedRoomOverlaysProps {
  code: string;
  state: GameState;
  sync: RoomSync;
  menuOpen: boolean;
  newGameOpen: boolean;
  onCloseMenu: () => void;
  onOpenNewGame: () => void;
  onCloseNewGame: () => void;
  onLeave: () => void;
}

/** Menu da sala e tela de novo jogo, com as ações indo pra sala como as do painel. */
function SharedRoomOverlays({
  code,
  state,
  sync,
  menuOpen,
  newGameOpen,
  onCloseMenu,
  onOpenNewGame,
  onCloseNewGame,
  onLeave,
}: SharedRoomOverlaysProps) {
  const gameInProgress = isGameInProgress(state);
  const [seatsOpen, setSeatsOpen] = useState(false);
  return (
    <>
      {menuOpen ? (
        <SharedRoomModal
          code={code}
          players={state.players}
          peers={sync.peers}
          clientId={sync.clientId}
          onNewGame={onOpenNewGame}
          onSeats={() => {
            onCloseMenu();
            setSeatsOpen(true);
          }}
          onLeave={onLeave}
          canCloseForAll={sync.status === "online"}
          onCloseForAll={() => {
            if (sync.closeRoom()) onCloseMenu();
          }}
          onClose={onCloseMenu}
        />
      ) : null}
      {seatsOpen ? (
        <SeatLayoutModal
          players={state.players}
          layoutId={state.config.seatLayout}
          onSetLayout={(layout) => sync.dispatch({ type: "SET_SEAT_LAYOUT", layout })}
          onSwapSeats={(playerId, otherPlayerId) => sync.dispatch({ type: "SWAP_SEATS", playerId, otherPlayerId })}
          onClose={() => setSeatsOpen(false)}
        />
      ) : null}
      {newGameOpen ? (
        <NewGameModal
          playerCount={state.config.playerCount}
          initialLife={state.config.initialLife}
          seats={seatsOf(state)}
          gameInProgress={gameInProgress}
          landReminderEnabled={state.config.landReminderEnabled}
          onChangeLandReminder={(enabled) => sync.dispatch({ type: "SET_LAND_REMINDER", enabled })}
          seatLayout={state.config.seatLayout}
          onChangeSeatLayout={(layout) => sync.dispatch({ type: "SET_SEAT_LAYOUT", layout })}
          onCancel={onCloseNewGame}
          onConfirm={(playerCount, initialLife, initials, spinFirstPlayer) => {
            sync.dispatch({
              type: "START_NEW_GAME",
              playerCount,
              initialLife,
              initials,
              ...(spinFirstPlayer ? { firstPlayerSpinId: newSpinId() } : {}),
            });
            onCloseNewGame();
          }}
        />
      ) : null}
    </>
  );
}

interface RemotePlayerCardProps {
  state: GameState;
  player: Player;
  /** false = não enviada (ex: vida travada por outro aparelho) */
  dispatch: (action: GameAction) => boolean;
  lifeLockLabel: string | null;
  /** sorteio do 1º jogador rodando: coroa e vez só aparecem quando ele para */
  isSpinning: boolean;
  isSpinHighlight: boolean;
}

/** Faixa do sorteio do 1º jogador: quem está destacado agora (e no fim, quem começa). */
function SpinBanner({ state, highlightId }: { state: GameState; highlightId: string | null }) {
  const highlighted = state.players.find((p) => p.id === highlightId) ?? null;
  const settled = highlightId !== null && highlightId === state.firstPlayerId;
  return (
    <View style={[styles.spinBanner, highlighted ? { borderColor: highlighted.color } : null]} accessibilityLiveRegion="polite">
      <Text style={styles.spinBannerText} numberOfLines={1}>
        {settled && highlighted ? `👑 ${highlighted.name} começa!` : `🎲 Sorteando o 1º jogador... ${highlighted?.name ?? ""}`}
      </Text>
    </View>
  );
}

/** O mesmo painel da mesa, em tela cheia e de frente, com as ações indo pra sala. */
function RemotePlayerCard({ state, player, dispatch, lifeLockLabel, isSpinning, isSpinHighlight }: RemotePlayerCardProps) {
  const turnSeconds = useElapsedSeconds(state.turnStartedAt);
  const playerId = player.id;
  const opponents = getClockwiseOpponents(state.players, playerId, state.config.seatLayout).map((opponent) => ({
    id: opponent.id,
    name: opponent.name,
    color: opponent.color,
    commanders: commanderDamageSources(player, opponent),
  }));

  return (
    <PlayerCard
      player={player}
      opponents={opponents}
      rotation={0}
      isFirstPlayer={!isSpinning && playerId === state.firstPlayerId}
      isSpinHighlight={isSpinHighlight}
      isActiveTurn={!isSpinning && playerId === state.currentTurnPlayerId}
      isEliminated={isEliminated(player)}
      turnNumber={state.turnNumber}
      turnSeconds={turnSeconds}
      onAdvanceTurn={() => dispatch({ type: "ADVANCE_TURN" })}
      showLandReminder={state.config.landReminderEnabled}
      landPlayed={state.landPlayed}
      onMarkLandPlayed={() => dispatch({ type: "MARK_LAND_PLAYED" })}
      onAdjustLife={(delta) => dispatch({ type: "ADJUST_LIFE", playerId, delta })}
      lifeLockLabel={lifeLockLabel}
      onSetColor={(color) => dispatch({ type: "SET_PLAYER_COLOR", playerId, color })}
      onSetCommanderArts={(arts) => dispatch({ type: "SET_COMMANDER_ARTS", playerId, arts })}
      onAdjustCommanderDamage={(sourceId, delta) =>
        dispatch({ type: "ADJUST_COMMANDER_DAMAGE", playerId, sourceId, delta })
      }
      onAdjustPoison={(delta) => dispatch({ type: "ADJUST_POISON", playerId, delta })}
      onAdjustMana={(color, delta) => dispatch({ type: "ADJUST_MANA", playerId, color, delta })}
      onResetMana={() => dispatch({ type: "RESET_MANA", playerId })}
      onAddCounter={(label) => dispatch({ type: "ADD_CUSTOM_COUNTER", playerId, label })}
      onAdjustCounter={(counterId, delta) => dispatch({ type: "ADJUST_CUSTOM_COUNTER", playerId, counterId, delta })}
      onRemoveCounter={(counterId) => dispatch({ type: "REMOVE_CUSTOM_COUNTER", playerId, counterId })}
    />
  );
}
