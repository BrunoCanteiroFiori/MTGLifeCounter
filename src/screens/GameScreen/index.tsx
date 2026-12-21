import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/common/Button";
import { HistoryModal } from "@/components/game/HistoryModal";
import { NewGameModal } from "@/components/game/NewGameModal";
import { SeatLayoutModal } from "@/components/game/SeatLayoutModal";
import { SyncModal } from "@/components/game/SyncModal";
import { PlayerCard } from "@/components/player/PlayerCard";
import { PlayerGrid } from "@/components/player/PlayerGrid";
import { CardSearchLauncher } from "@/components/search/CardSearchLauncher";
import { useGameContext } from "@/context/GameContext";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { useFirstPlayerSpin } from "@/hooks/useFirstPlayerSpin";
import { LifeLockHolder } from "@/hooks/useRoomSync";
import { useAppUpdate } from "@/hooks/useAppUpdate";
import { useGameConfig } from "@/hooks/useGameConfig";
import { useResponsive } from "@/hooks/useResponsive";
import { usePlayerActions } from "@/hooks/usePlayerActions";
import { useTurn } from "@/hooks/useTurn";
import { Player } from "@/types/game";
import { isGameInProgress } from "@/utils/gameProgress";
import { PLAYER_ROUTE, getSyncUrl } from "@/utils/syncConfig";
import { createRoom } from "@/utils/syncSocket";
import { loadClientId, saveRoomToken } from "@/utils/syncStorage";
import { commanderDamageSources, getClockwiseOpponents, isDefaultInitials, isEliminated } from "@/utils/players";
import { resolveSeatGrid, searchFabLeft } from "@/utils/seatLayout";
import { styles } from "./styles";

/** Aviso no painel cuja vida outro aparelho está mexendo (a mesa fica bloqueada até ele terminar). */
const LIFE_LOCK_LABEL: Record<NonNullable<LifeLockHolder> | "none", string | null> = {
  none: null,
  "other-phone": "Mudando no celular",
  table: "Mudando em outra tela",
};

export function GameScreen() {
  const { state, room } = useGameContext();
  const { isMobile } = useResponsive();
  const { config, firstPlayerId, startNewGame, setLandReminderEnabled, setSeatLayout, swapSeats } = useGameConfig();
  const [seatsOpen, setSeatsOpen] = useState(false);
  // botão de busca (e o de mostrar a barra) no encontro de colunas do formato atual da mesa
  const fabLeft = `${searchFabLeft(resolveSeatGrid(state.players.length, config.seatLayout)) * 100}%` as const;
  const actions = usePlayerActions();
  // sorteio do 1º jogador (feito na tela de novo jogo): a animação roda aqui e em todo celular da sala
  const { isSpinning, highlightId } = useFirstPlayerSpin(state);
  const { currentTurnPlayerId, turnStartedAt, turnNumber, landPlayed, advanceTurn, markLandPlayed } = useTurn();
  const elapsedSeconds = useElapsedSeconds(turnStartedAt);
  const insets = useSafeAreaInsets();
  // abrir o app já é começar um jogo: pede as iniciais logo de cara
  const [newGameOpen, setNewGameOpen] = useState(true);
  // barra do topo escondível pra dar mais área aos painéis; um botãozinho no canto traz de volta
  const [headerHidden, setHeaderHidden] = useState(false);
  // recarregou a página com sala aberta: a partida volta do servidor, não precisa da tela de novo jogo
  useEffect(() => {
    if (room.resumedAt !== null) setNewGameOpen(false);
  }, [room.resumedAt]);
  const [syncOpen, setSyncOpen] = useState(false);
  // a mesa saiu da sala sozinha (encerrada, sumiu...): mostra o porquê; sem partida pra recuperar, é jogo novo
  useEffect(() => {
    if (!room.notice) return;
    setSyncOpen(true);
    if (room.notice === "lost") setNewGameOpen(true);
  }, [room.notice]);
  const [creatingPhoneRoom, setCreatingPhoneRoom] = useState(false);
  const [phoneRoomError, setPhoneRoomError] = useState<string | null>(null);

  /**
   * Celular que vai jogar, não ser a mesa: cria uma sala com o jogo que está aqui (iniciais, vida, opções)
   * e abre o painel de jogador neste aparelho, já na sala, pra escolher o lugar.
   */
  const createPhoneRoom = async () => {
    const syncUrl = getSyncUrl();
    if (!syncUrl) return;
    setCreatingPhoneRoom(true);
    setPhoneRoomError(null);
    try {
      const clientId = await loadClientId();
      const created = await createRoom(syncUrl, clientId, state);
      await saveRoomToken(created.code, created.token);
      setSyncOpen(false);
      router.push(`${PLAYER_ROUTE}?sala=${created.code}`);
    } catch (error) {
      setPhoneRoomError(`Não deu pra criar a sala: ${(error as Error).message}.`);
    } finally {
      setCreatingPhoneRoom(false);
    }
  };
  const [historyOpen, setHistoryOpen] = useState(false);

  const opponentsOf = (player: Player) =>
    getClockwiseOpponents(state.players, player.id, state.config.seatLayout).map((opponent) => ({
      id: opponent.id,
      name: opponent.name,
      color: opponent.color,
      commanders: commanderDamageSources(player, opponent),
    }));

  // iniciais padrão (J1, J2...) não são pré-preenchidas: aparecem só como dica no campo
  const seats = state.players.map((player) => ({
    initials: isDefaultInitials(player.name) ? "" : player.name,
    color: player.color,
  }));

  // versão nova do app web só recarrega sozinha se nada se perder: sem partida, sem iniciais digitadas e sem a tela de novo jogo aberta
  const hasCustomInitials = seats.some((seat) => seat.initials !== "");
  const gameInProgress = isGameInProgress(state);
  const { updateReady, applyUpdate } = useAppUpdate(!newGameOpen && !hasCustomInitials && !gameInProgress);

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      {headerHidden ? null : (
        // uma linha só, também no celular em pé (botões estreitos lá); o sorteio do 1º fica na tela de novo jogo
        <View style={styles.header}>
          <Text style={styles.title} numberOfLines={1}>
            MTG <Text style={styles.titleAccent}>Life</Text>
          </Text>

          <View style={[styles.headerButtons, isMobile && styles.headerButtonsCompact]}>
            {updateReady ? <Button compact={isMobile} variant="secondary" label={isMobile ? "⟳" : "⟳ Atualizar"} accessibilityLabel="Atualizar o app" onPress={applyUpdate} /> : null}
            <Button
              compact={isMobile}
              variant="secondary"
              label="📜"
              accessibilityLabel="Histórico da partida"
              onPress={() => setHistoryOpen(true)}
            />
            <Button
              compact={isMobile}
              variant="secondary"
              label="🪑"
              accessibilityLabel="Assentos da mesa"
              onPress={() => setSeatsOpen(true)}
            />
            {room.available ? (
              <Button
                compact={isMobile}
                variant="secondary"
                label={room.active && room.code ? `📱 ${room.code}` : "📱"}
                onPress={() => setSyncOpen(true)}
              />
            ) : null}
            <Button compact={isMobile} variant="primary" label="Novo jogo" onPress={() => setNewGameOpen(true)} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Esconder a barra do topo"
              hitSlop={8}
              style={({ pressed }) => [styles.headerToggle, pressed && styles.headerTogglePressed]}
              onPress={() => setHeaderHidden(true)}
            >
              <Text style={styles.headerToggleText}>⌃</Text>
            </Pressable>
          </View>
        </View>
      )}

      <View style={styles.gridWrapper}>
        {headerHidden ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Mostrar a barra do topo"
            hitSlop={8}
            // na mesma divisa de colunas do botão de busca: cai no vão entre painéis, não em cima de um
            style={({ pressed }) => [
              styles.headerShow,
              { left: fabLeft },
              pressed && styles.headerTogglePressed,
            ]}
            onPress={() => setHeaderHidden(false)}
          >
            <Text style={[styles.headerToggleText, styles.headerShowText, updateReady && styles.headerToggleAlert]}>▾</Text>
          </Pressable>
        ) : null}
        <PlayerGrid
          players={state.players}
          layoutId={config.seatLayout}
          renderCard={(player, rotation) => (
            <PlayerCard
              player={player}
              opponents={opponentsOf(player)}
              rotation={rotation}
              // durante o sorteio o resultado (coroa e vez) só aparece quando a animação para
              isFirstPlayer={!isSpinning && player.id === firstPlayerId}
              isSpinHighlight={isSpinning && player.id === highlightId}
              isActiveTurn={!isSpinning && player.id === currentTurnPlayerId}
              isEliminated={isEliminated(player)}
              turnNumber={turnNumber}
              turnSeconds={elapsedSeconds}
              onAdvanceTurn={advanceTurn}
              showLandReminder={config.landReminderEnabled}
              landPlayed={landPlayed}
              onMarkLandPlayed={markLandPlayed}
              onAdjustLife={(delta) => {
                // outro aparelho está mexendo na vida deste jogador: a mesa espera ele terminar
                if (room.lifeLockedBy(player.id)) return false;
                actions.adjustLife(player.id, delta);
                return true;
              }}
              lifeLockLabel={LIFE_LOCK_LABEL[room.lifeLockedBy(player.id) ?? "none"]}
              onSetColor={(color) => actions.setPlayerColor(player.id, color)}
              onSetCommanderArts={(arts) => actions.setCommanderArts(player.id, arts)}
              onAdjustCommanderDamage={(sourceId, delta) =>
                actions.adjustCommanderDamage(player.id, sourceId, delta)
              }
              onAdjustPoison={(delta) => actions.adjustPoison(player.id, delta)}
              onAdjustMana={(color, delta) => actions.adjustMana(player.id, color, delta)}
              onResetMana={() => actions.resetMana(player.id)}
              onAddCounter={(label) => actions.addCustomCounter(player.id, label)}
              onAdjustCounter={(counterId, delta) =>
                actions.adjustCustomCounter(player.id, counterId, delta)
              }
              onRemoveCounter={(counterId) => actions.removeCustomCounter(player.id, counterId)}
            />
          )}
        />

        <View
          style={[
            styles.fabCenter,
            { left: fabLeft, pointerEvents: "box-none" },
          ]}
        >
          <CardSearchLauncher />
        </View>
      </View>

      {syncOpen ? (
        <SyncModal
          room={room}
          players={state.players}
          onClose={() => {
            setSyncOpen(false);
            room.clearNotice();
          }}
          onCreatePhoneRoom={createPhoneRoom}
          creatingPhoneRoom={creatingPhoneRoom}
          phoneRoomError={phoneRoomError}
          onJoinAsPlayer={() => {
            setSyncOpen(false);
            router.push(PLAYER_ROUTE);
          }}
        />
      ) : null}

      {historyOpen ? <HistoryModal state={state} onClose={() => setHistoryOpen(false)} /> : null}

      {seatsOpen ? (
        <SeatLayoutModal
          players={state.players}
          layoutId={config.seatLayout}
          onSetLayout={setSeatLayout}
          onSwapSeats={swapSeats}
          onClose={() => setSeatsOpen(false)}
        />
      ) : null}

      {newGameOpen ? (
        <NewGameModal
          playerCount={config.playerCount}
          initialLife={config.initialLife}
          seats={seats}
          gameInProgress={gameInProgress}
          landReminderEnabled={config.landReminderEnabled}
          onChangeLandReminder={setLandReminderEnabled}
          seatLayout={config.seatLayout}
          onChangeSeatLayout={setSeatLayout}
          onCancel={() => setNewGameOpen(false)}
          onConfirm={(playerCount, initialLife, initials, spinFirstPlayer) => {
            startNewGame(playerCount, initialLife, initials, spinFirstPlayer);
            setNewGameOpen(false);
          }}
        />
      ) : null}
    </View>
  );
}
