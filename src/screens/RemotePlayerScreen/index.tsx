import { router, useLocalSearchParams } from "expo-router";
import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/common/Button";
import { PlayerCard } from "@/components/player/PlayerCard";
import { TableOverview } from "@/components/player/TableOverview";
import { colors } from "@/constants/theme";
import { GameAction } from "@/context/gameReducer";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { useScreenWakeLock } from "@/hooks/useScreenWakeLock";
import { SyncPlayerProblem, useSyncPlayer } from "@/hooks/useSyncPlayer";
import { GameState, Player } from "@/types/game";
import { SyncStatus } from "@/types/sync";
import { commanderDamageSources, getClockwiseOpponents, isEliminated } from "@/utils/players";
import { ROOM_CODE_LENGTH, ROOM_CODE_PATTERN, normalizeRoomCode } from "@/utils/syncConfig";
import { styles } from "./styles";

const STATUS_COLOR: Record<SyncStatus, string> = {
  off: colors.textMuted,
  connecting: colors.accent,
  online: colors.success,
  offline: colors.danger,
};

function topBarText(code: string, status: SyncStatus, problem: SyncPlayerProblem, pendingCount: number): string {
  if (problem === "host-away") return `Sala ${code} · mesa desconectada, suas mudanças vão quando ela voltar`;
  if (status !== "online") return `Sala ${code} · reconectando...`;
  if (pendingCount > 0) return `Sala ${code} · enviando...`;
  return `Sala ${code}`;
}

/** Tela do celular do jogador: entra na sala, escolhe o lugar e usa o próprio painel, sincronizado com a mesa. */
export function RemotePlayerScreen() {
  const params = useLocalSearchParams<{ sala?: string }>();
  const insets = useSafeAreaInsets();
  const initialCode = normalizeRoomCode(typeof params.sala === "string" ? params.sala : "");
  const [code, setCode] = useState<string | null>(ROOM_CODE_PATTERN.test(initialCode) ? initialCode : null);
  const [typedCode, setTypedCode] = useState(initialCode);
  const sync = useSyncPlayer(code);
  const player = sync.state?.players.find((p) => p.id === sync.seatPlayerId) ?? null;
  useScreenWakeLock(player !== null);

  const enterRoom = (next: string | null) => {
    setCode(next);
    router.setParams({ sala: next ?? "" });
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
          <Button variant="primary" label="Entrar" disabled={!valid} onPress={() => enterRoom(typedCode)} />
          <Button variant="ghost" label="Voltar pra mesa" onPress={() => router.replace("/")} />
        </View>
      </View>
    );
  }

  if (sync.problem === "closed" || sync.problem === "replaced" || (sync.problem === "room-not-found" && !sync.state)) {
    const message =
      sync.problem === "closed"
        ? "A mesa encerrou esta sala."
        : sync.problem === "replaced"
          ? "Esta sala foi aberta em outra aba deste aparelho."
          : `Sala ${code} não encontrada. Confira o código na mesa (continuo tentando).`;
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

  if (!player) {
    return (
      <View style={[styles.screen, padding]}>
        <View style={styles.centered}>
          <Text style={styles.title}>Qual é o seu lugar?</Text>
          <Text style={styles.message}>Toque no seu painel. Dá pra trocar depois.</Text>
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
        </View>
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
        <RemotePlayerCard state={sync.state} player={player} dispatch={sync.dispatch} />
      </View>
    </View>
  );
}

interface RemotePlayerCardProps {
  state: GameState;
  player: Player;
  dispatch: (action: GameAction) => void;
}

/** O mesmo painel da mesa, em tela cheia e de frente, com as ações indo pra mesa. */
function RemotePlayerCard({ state, player, dispatch }: RemotePlayerCardProps) {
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
