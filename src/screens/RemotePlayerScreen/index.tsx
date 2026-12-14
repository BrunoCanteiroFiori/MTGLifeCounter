import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/common/Button";
import { HistoryModal } from "@/components/game/HistoryModal";
import { NewGameModal } from "@/components/game/NewGameModal";
import { SharedRoomModal } from "@/components/game/SharedRoomModal";
import { PlayerCard } from "@/components/player/PlayerCard";
import { TableOverview } from "@/components/player/TableOverview";
import { colors } from "@/constants/theme";
import { DEFAULT_CONFIG } from "@/constants/defaults";
import { GameAction, gameReducer, initialGameState } from "@/context/gameReducer";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { useScreenWakeLock } from "@/hooks/useScreenWakeLock";
import { LifeLockHolder, SyncPlayer, SyncPlayerProblem, useSyncPlayer } from "@/hooks/useSyncPlayer";
import { GameState, Player } from "@/types/game";
import { RoomKind, SyncStatus } from "@/types/sync";
import { isGameInProgress } from "@/utils/gameProgress";
import { commanderDamageSources, defaultInitials, getClockwiseOpponents, isEliminated, pickRandomPlayerId } from "@/utils/players";
import { ROOM_CODE_LENGTH, ROOM_CODE_PATTERN, getSyncUrl, normalizeRoomCode } from "@/utils/syncConfig";
import { createSharedRoom } from "@/utils/syncSocket";
import { saveRoomToken } from "@/utils/syncStorage";
import { styles } from "./styles";

const LIFE_LOCK_LABEL: Record<Exclude<LifeLockHolder, null>, string> = {
  host: "Mudando na mesa",
  "other-phone": "Mudando em outro celular",
};

const STATUS_COLOR: Record<SyncStatus, string> = {
  off: colors.textMuted,
  connecting: colors.accent,
  online: colors.success,
  offline: colors.danger,
};

function topBarText(code: string, kind: RoomKind | null, status: SyncStatus, problem: SyncPlayerProblem, pendingCount: number): string {
  if (problem === "host-away") return `Sala ${code} · mesa desconectada, suas mudanças vão quando ela voltar`;
  if (status !== "online") return `Sala ${code} · reconectando...`;
  if (pendingCount > 0) return `Sala ${code} · enviando...`;
  return kind === "shared" ? `Sala ${code} · sem mesa` : `Sala ${code}`;
}

/** Iniciais dos lugares pra tela de novo jogo (as padrão J1, J2... ficam só de dica). */
function seatsOf(state: GameState) {
  return state.players.map((player, index) => ({
    initials: player.name === defaultInitials(index) ? "" : player.name,
    color: player.color,
  }));
}

/** Estado inicial de uma sala sem mesa: jogo novo com o que foi escolhido na tela de novo jogo. */
function newRoomState(playerCount: number, initialLife: number, initials: string[], landReminderEnabled: boolean): GameState {
  const started = gameReducer(initialGameState, { type: "START_NEW_GAME", playerCount, initialLife, initials });
  return gameReducer(started, { type: "SET_LAND_REMINDER", enabled: landReminderEnabled });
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
  // sala sem mesa sendo criada neste celular
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [newRoomLandReminder, setNewRoomLandReminder] = useState(DEFAULT_CONFIG.landReminderEnabled);
  const sync = useSyncPlayer(code);
  const player = sync.state?.players.find((p) => p.id === sync.seatPlayerId) ?? null;
  useScreenWakeLock(player !== null);

  const enterRoom = (next: string | null) => {
    setRoomMenuOpen(false);
    setNewGameOpen(false);
    setCode(next);
    router.setParams({ sala: next ?? "" });
  };

  /** Sala sem mesa: este celular cria a sala com o jogo escolhido e entra nela como qualquer outro. */
  const createRoom = (playerCount: number, initialLife: number, initials: string[]) => {
    const syncUrl = getSyncUrl();
    if (!syncUrl || !sync.clientId) return;
    setNewGameOpen(false);
    setCreating(true);
    setCreateError(null);
    createSharedRoom(syncUrl, sync.clientId, newRoomState(playerCount, initialLife, initials, newRoomLandReminder))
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
          <Text style={styles.message}>Sem mesa? Crie a sala aqui e chame os outros celulares.</Text>
          <Button
            variant="secondary"
            label={creating ? "Criando a sala..." : "Criar sala sem mesa"}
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
            onCancel={() => setNewGameOpen(false)}
            onConfirm={createRoom}
          />
        ) : null}
      </View>
    );
  }

  if (sync.problem === "closed" || sync.problem === "replaced" || (sync.problem === "room-not-found" && !sync.state)) {
    const message =
      sync.problem === "closed"
        ? "A mesa encerrou esta sala."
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
            {sync.problem === "host-away" ? "Esperando a mesa se conectar..." : "Conectando..."}
          </Text>
          <Button variant="ghost" label="Outro código" onPress={() => enterRoom(null)} />
        </View>
      </View>
    );
  }

  const state = sync.state;
  // menu da sala sem mesa (convidar, novo jogo, sortear o 1º); na sala da mesa isso fica só na mesa
  const roomMenu =
    sync.kind === "shared" ? (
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
    ) : null;

  if (!player) {
    return (
      <View style={[styles.screen, padding]}>
        <View style={styles.centered}>
          <Text style={styles.title}>Qual é o seu lugar?</Text>
          <Text style={styles.message}>
            {sync.kind === "shared" ? `Sala ${code} · sem mesa. ` : ""}Toque no seu painel. Dá pra trocar depois.
          </Text>
          <View style={styles.seats}>
            {sync.state.players.map((seat) => (
              <Pressable
                key={seat.id}
                accessibilityRole="button"
                accessibilityLabel={`Sou ${seat.name}`}
                style={({ pressed }) => [styles.seat, { backgroundColor: seat.color }, pressed && styles.seatPressed]}
                onPress={() => sync.chooseSeat(seat.id)}
              >
                <Text style={styles.seatName}>{seat.name}</Text>
                <Text style={styles.seatLife}>❤ {seat.life}</Text>
              </Pressable>
            ))}
          </View>
          {sync.kind === "shared" ? (
            <Button variant="secondary" label="Chamar os outros / menu da sala" onPress={() => setRoomMenuOpen(true)} />
          ) : null}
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
          {topBarText(code, sync.kind, sync.status, sync.problem, sync.pendingCount)}
        </Text>
        {sync.kind === "shared" ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Menu da sala"
            style={styles.topBarButton}
            hitSlop={8}
            onPress={() => setRoomMenuOpen(true)}
          >
            <Text style={styles.topBarButtonText}>Sala</Text>
          </Pressable>
        ) : null}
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
      {/* resto da mesa, só leitura: o celular só altera o próprio painel */}
      <TableOverview state={sync.state} ownPlayerId={player.id} />
      <View style={styles.cardArea}>
        <RemotePlayerCard
          state={sync.state}
          player={player}
          dispatch={sync.dispatch}
          lifeLockLabel={sync.lifeLockedBy ? LIFE_LOCK_LABEL[sync.lifeLockedBy] : null}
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
  sync: SyncPlayer;
  menuOpen: boolean;
  newGameOpen: boolean;
  onCloseMenu: () => void;
  onOpenNewGame: () => void;
  onCloseNewGame: () => void;
  onLeave: () => void;
}

/** Sala sem mesa: menu da sala e tela de novo jogo, com as ações indo pra sala como as do painel. */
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
  return (
    <>
      {menuOpen ? (
        <SharedRoomModal
          code={code}
          players={state.players}
          peers={sync.peers}
          clientId={sync.clientId}
          gameInProgress={gameInProgress}
          onNewGame={onOpenNewGame}
          onSpinFirstPlayer={() => {
            const playerId = pickRandomPlayerId(state.players.filter((p) => !isEliminated(p)));
            if (playerId) sync.dispatch({ type: "SET_FIRST_PLAYER", playerId });
            onCloseMenu();
          }}
          onLeave={onLeave}
          onClose={onCloseMenu}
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
          onCancel={onCloseNewGame}
          onConfirm={(playerCount, initialLife, initials) => {
            sync.dispatch({ type: "START_NEW_GAME", playerCount, initialLife, initials });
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
  /** false = não enviada (ex: vida travada pela mesa) */
  dispatch: (action: GameAction) => boolean;
  lifeLockLabel: string | null;
}

/** O mesmo painel da mesa, em tela cheia e de frente, com as ações indo pra mesa. */
function RemotePlayerCard({ state, player, dispatch, lifeLockLabel }: RemotePlayerCardProps) {
  const turnSeconds = useElapsedSeconds(state.turnStartedAt);
  const playerId = player.id;
  const opponents = getClockwiseOpponents(state.players, playerId).map((opponent) => ({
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
      isFirstPlayer={playerId === state.firstPlayerId}
      isActiveTurn={playerId === state.currentTurnPlayerId}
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
