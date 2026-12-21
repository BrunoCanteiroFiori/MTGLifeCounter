import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/common/Button";
import { LETHAL_COMMANDER_DAMAGE, LETHAL_POISON } from "@/constants/defaults";
import { GameState, MANA_COLORS, Player } from "@/types/game";
import { commanderDamageSources, commanderDamageSummary, getClockwiseOpponents, isEliminated } from "@/utils/players";
import { styles } from "./styles";
import { TableOverviewProps } from "./types";

/** Dano de comandante que `player` recebeu, separado por oponente (e por commander, com partner). */
function commanderDamageOf(state: GameState, player: Player) {
  return commanderDamageSummary(
    getClockwiseOpponents(state.players, player.id, state.config.seatLayout).map((opponent) => ({
      name: opponent.name,
      color: opponent.color,
      commanders: commanderDamageSources(player, opponent),
    }))
  );
}

/**
 * Faixa com os outros jogadores da mesa no celular, só pra olhar: vida, veneno, dano de comandante e
 * quem está com a vez. Tocar abre os detalhes, sem nenhum botão de alterar (o celular só mexe no próprio painel).
 */
export function TableOverview({ state, ownPlayerId, isSpinning = false, spinHighlightId = null }: TableOverviewProps) {
  const [openId, setOpenId] = useState<string | null>(null);
  const others = getClockwiseOpponents(state.players, ownPlayerId, state.config.seatLayout);
  const open = state.players.find((player) => player.id === openId) ?? null;

  if (others.length === 0) return null;

  return (
    <>
      <ScrollView horizontal style={styles.strip} contentContainerStyle={styles.stripContent} showsHorizontalScrollIndicator={false}>
        {others.map((player) => {
          const poison = player.poison;
          const commander = commanderDamageOf(state, player);
          const highlighted = isSpinning && player.id === spinHighlightId;
          return (
            <Pressable
              key={player.id}
              accessibilityRole="button"
              accessibilityLabel={`Ver ${player.name}: ${player.life} de vida`}
              onPress={() => setOpenId(player.id)}
              style={({ pressed }) => [
                styles.tile,
                { backgroundColor: player.color },
                !isSpinning && player.id === state.currentTurnPlayerId && styles.tileActiveTurn,
                isEliminated(player) && styles.tileEliminated,
                highlighted && styles.tileSpinHighlight,
                pressed && styles.tilePressed,
              ]}
            >
              <View style={styles.tileScrim} pointerEvents="none" />
              <Text style={styles.tileName} numberOfLines={1}>
                {highlighted ? "🎲 " : !isSpinning && player.id === state.firstPlayerId ? "👑 " : ""}
                {player.name}
              </Text>
              <Text style={styles.tileLife}>{player.life}</Text>
              {poison > 0 || commander.length > 0 ? (
                <View style={styles.tileBadges}>
                  {poison > 0 ? <Text style={styles.tileBadge}>☠{poison}</Text> : null}
                  {commander.map((source) => (
                    <Text
                      key={source.sourceId}
                      style={[styles.tileBadge, source.damage >= LETHAL_COMMANDER_DAMAGE && styles.tileBadgeLethal]}
                    >
                      ⚔{source.name} {source.damage}
                    </Text>
                  ))}
                </View>
              ) : null}
            </Pressable>
          );
        })}
      </ScrollView>

      {open ? <PlayerDetails state={state} player={open} ownPlayerId={ownPlayerId} onClose={() => setOpenId(null)} /> : null}
    </>
  );
}

interface PlayerDetailsProps {
  state: GameState;
  player: Player;
  ownPlayerId: string;
  onClose: () => void;
}

/** Detalhes de um adversário, só leitura. */
function PlayerDetails({ state, player, ownPlayerId, onClose }: PlayerDetailsProps) {
  const damageRows = getClockwiseOpponents(state.players, player.id, state.config.seatLayout).flatMap((opponent) =>
    commanderDamageSources(player, opponent).map((source) => ({
      key: source.sourceId,
      label: `${opponent.id === ownPlayerId ? "Você" : opponent.name}${source.label ? ` · ${source.label}` : ""}`,
      damage: source.damage,
    }))
  );
  const mana = MANA_COLORS.filter((color) => player.mana[color] > 0);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={[styles.card, { borderColor: player.color }]} onPress={(event) => event.stopPropagation()}>
          <ScrollView contentContainerStyle={styles.content}>
            <View style={styles.header}>
              <View style={[styles.headerDot, { backgroundColor: player.color }]} />
              <Text style={styles.title} numberOfLines={1}>
                {player.id === state.firstPlayerId ? "👑 " : ""}
                {player.name}
              </Text>
              <Text style={styles.readOnly}>só leitura</Text>
            </View>

            <Text style={styles.bigLife}>{player.life}</Text>
            {player.id === state.currentTurnPlayerId ? <Text style={styles.readOnly}>Está com a vez (turno {state.turnNumber})</Text> : null}

            <View style={styles.row}>
              <Text style={styles.rowLabel}>☠️ Veneno</Text>
              <Text style={[styles.rowValue, player.poison >= LETHAL_POISON && styles.rowValueDanger]}>{player.poison}</Text>
            </View>

            <Text style={styles.sectionLabel}>Dano de comandante recebido</Text>
            {damageRows.map((row) => (
              <View key={row.key} style={styles.row}>
                <Text style={styles.rowLabel} numberOfLines={1}>
                  ⚔ {row.label}
                </Text>
                <Text style={[styles.rowValue, row.damage >= LETHAL_COMMANDER_DAMAGE && styles.rowValueDanger]}>{row.damage}</Text>
              </View>
            ))}

            {player.customCounters.length > 0 ? (
              <>
                <Text style={styles.sectionLabel}>Contadores</Text>
                {player.customCounters.map((counter) => (
                  <View key={counter.id} style={styles.row}>
                    <Text style={styles.rowLabel} numberOfLines={1}>
                      {counter.label}
                    </Text>
                    <Text style={styles.rowValue}>{counter.value}</Text>
                  </View>
                ))}
              </>
            ) : null}

            {mana.length > 0 ? (
              <>
                <Text style={styles.sectionLabel}>Mana</Text>
                <View style={styles.row}>
                  <Text style={styles.rowLabel}>{mana.map((color) => `${color} ${player.mana[color]}`).join("   ")}</Text>
                </View>
              </>
            ) : null}

            <Button variant="secondary" label="Fechar" onPress={onClose} />
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
