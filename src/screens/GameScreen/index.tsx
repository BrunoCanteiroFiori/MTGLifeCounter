import React from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/common/Button";
import { Stepper } from "@/components/common/Stepper";
import { PlayerCard } from "@/components/player/PlayerCard";
import { PlayerGrid } from "@/components/player/PlayerGrid";
import { CardSearchLauncher } from "@/components/search/CardSearchLauncher";
import { MAX_PLAYERS, MIN_PLAYERS } from "@/constants/defaults";
import { useGameContext } from "@/context/GameContext";
import { useElapsedSeconds } from "@/hooks/useElapsedSeconds";
import { useFirstPlayerSpin } from "@/hooks/useFirstPlayerSpin";
import { useGameConfig } from "@/hooks/useGameConfig";
import { usePlayerActions } from "@/hooks/usePlayerActions";
import { useTurn } from "@/hooks/useTurn";
import { Player } from "@/types/game";
import { getClockwiseOpponents, isEliminated } from "@/utils/players";
import { styles } from "./styles";

export function GameScreen() {
  const { state } = useGameContext();
  const { config, firstPlayerId, setPlayerCount, setInitialLife, setFirstPlayer, resetGame } =
    useGameConfig();
  const actions = usePlayerActions();
  const { isSpinning, highlightId, spin } = useFirstPlayerSpin(setFirstPlayer);
  const { currentTurnPlayerId, turnStartedAt, turnNumber, advanceTurn } = useTurn();
  const elapsedSeconds = useElapsedSeconds(turnStartedAt);
  const insets = useSafeAreaInsets();

  const opponentsOf = (player: Player) =>
    getClockwiseOpponents(state.players, player.id).map((p) => ({
      id: p.id,
      name: p.name,
      damage: player.commanderDamage[p.id] ?? 0,
    }));

  return (
    <View
      style={[
        styles.screen,
        { paddingTop: insets.top, paddingBottom: insets.bottom, paddingLeft: insets.left, paddingRight: insets.right },
      ]}
    >
      <View style={styles.header}>
        <Text style={styles.title}>MTG Life Counter</Text>

        <View style={styles.configRow}>
          <Stepper
            label="Jogadores"
            size="sm"
            value={config.playerCount}
            min={MIN_PLAYERS}
            max={MAX_PLAYERS}
            onIncrement={() => setPlayerCount(Math.min(MAX_PLAYERS, config.playerCount + 1))}
            onDecrement={() => setPlayerCount(Math.max(MIN_PLAYERS, config.playerCount - 1))}
          />
          <Stepper
            label="Vida inicial"
            size="sm"
            value={config.initialLife}
            min={1}
            onIncrement={() => setInitialLife(config.initialLife + 5)}
            onDecrement={() => setInitialLife(Math.max(1, config.initialLife - 5))}
          />
        </View>

        <View style={styles.headerButtons}>
          <Button
            variant="secondary"
            label={isSpinning ? "Sorteando..." : "Sortear 1º jogador"}
            disabled={isSpinning}
            onPress={() => spin(state.players.filter((p) => !isEliminated(p)))}
          />
          <Button variant="ghost" label="Novo jogo" onPress={resetGame} />
        </View>
      </View>

      <View style={styles.gridWrapper}>
        <PlayerGrid
          players={state.players}
          renderCard={(player) => (
            <PlayerCard
              player={player}
              opponents={opponentsOf(player)}
              isFirstPlayer={player.id === firstPlayerId}
              isSpinHighlight={isSpinning && player.id === highlightId}
              isActiveTurn={player.id === currentTurnPlayerId}
              isEliminated={isEliminated(player)}
              turnNumber={turnNumber}
              turnSeconds={elapsedSeconds}
              onAdvanceTurn={advanceTurn}
              onAdjustLife={(delta) => actions.adjustLife(player.id, delta)}
              onRenamePlayer={(name) => actions.renamePlayer(player.id, name)}
              onSetColor={(color) => actions.setPlayerColor(player.id, color)}
              onAdjustCommanderDamage={(fromId, delta) =>
                actions.adjustCommanderDamage(player.id, fromId, delta)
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

        <View style={[styles.fabCenter, { pointerEvents: "box-none" }]}>
          <CardSearchLauncher />
        </View>
      </View>
    </View>
  );
}
