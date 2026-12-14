import React, { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/common/Button";
import { colors } from "@/constants/theme";
import { groupHistoryByTurn } from "@/utils/history";
import { HistoryTone, describeHistoryEntry, describeTurnGroup, entryTurnTime, isCurrentTurnGroup } from "@/utils/historyText";
import { styles } from "./styles";
import { HistoryModalProps } from "./types";

const TONE_COLOR: Record<HistoryTone, string> = {
  good: colors.lifeGain,
  bad: colors.lifeLoss,
  neutral: colors.text,
};

/**
 * Histórico da partida separado por turno: cada vez de um jogador ganha um separador ("Turno 2 · vez de AB"),
 * do turno mais recente pro mais antigo. Dá pra filtrar por jogador. Só leitura.
 */
export function HistoryModal({ state, initialPlayerId = null, onClose }: HistoryModalProps) {
  const [playerId, setPlayerId] = useState<string | null>(initialPlayerId);
  const history = state.history ?? [];

  const groups = useMemo(() => {
    const filtered = playerId ? history.filter((entry) => entry.playerId === playerId) : history;
    return groupHistoryByTurn(filtered);
  }, [history, playerId]);

  const playerById = (id: string) => state.players.find((player) => player.id === id);

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
          <View style={styles.header}>
            <Text style={styles.title}>📜 Histórico</Text>
            <Button variant="secondary" label="Fechar" onPress={onClose} />
          </View>

          <ScrollView horizontal style={styles.filters} contentContainerStyle={styles.filtersContent} showsHorizontalScrollIndicator={false}>
            <FilterChip label="Todos" selected={playerId === null} onPress={() => setPlayerId(null)} />
            {state.players.map((player) => (
              <FilterChip
                key={player.id}
                label={player.name}
                color={player.color}
                selected={playerId === player.id}
                onPress={() => setPlayerId(player.id)}
              />
            ))}
          </ScrollView>

          <ScrollView style={styles.list} contentContainerStyle={styles.listContent}>
            {groups.length === 0 ? (
              <Text style={styles.empty}>
                {playerId ? "Nada registrado pra este jogador ainda." : "Nada registrado ainda. As mudanças de vida, dano, veneno, mana e contadores aparecem aqui, separadas por turno."}
              </Text>
            ) : null}

            {groups.map((group) => {
              const turnOwner = group.turnPlayerId ? playerById(group.turnPlayerId) : undefined;
              const current = isCurrentTurnGroup(group, state);
              return (
                <View key={group.key} style={styles.group}>
                  <View style={styles.separator}>
                    <View style={[styles.separatorLine, turnOwner && { backgroundColor: turnOwner.color }]} />
                    <Text style={[styles.separatorText, current && styles.separatorTextCurrent]} numberOfLines={1}>
                      {describeTurnGroup(group, state.players)}
                      {current ? " · agora" : ""}
                    </Text>
                    <View style={[styles.separatorLine, turnOwner && { backgroundColor: turnOwner.color }]} />
                  </View>

                  {group.entries.map((entry) => {
                    const target = playerById(entry.playerId);
                    const line = describeHistoryEntry(entry, state.players);
                    const time = entryTurnTime(entry);
                    return (
                      <View key={entry.id} style={styles.row}>
                        {time ? <Text style={styles.time}>{time}</Text> : null}
                        <View style={[styles.playerChip, { backgroundColor: target?.color ?? "transparent" }]}>
                          <Text style={styles.playerChipText} numberOfLines={1}>
                            {target?.name ?? "?"}
                          </Text>
                        </View>
                        <Text style={styles.rowText} numberOfLines={2}>
                          {line.text}
                        </Text>
                        {line.deltaText ? <Text style={[styles.delta, { color: TONE_COLOR[line.tone] }]}>{line.deltaText}</Text> : null}
                        {entry.origin === "phone" ? (
                          <Text style={styles.origin} accessibilityLabel="feito pelo celular">
                            📱
                          </Text>
                        ) : null}
                      </View>
                    );
                  })}
                </View>
              );
            })}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

interface FilterChipProps {
  label: string;
  color?: string;
  selected: boolean;
  onPress: () => void;
}

function FilterChip({ label, color, selected, onPress }: FilterChipProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.chip, color ? { borderColor: color } : null, selected && styles.chipSelected, selected && color ? { backgroundColor: color } : null]}
    >
      <Text style={styles.chipText}>{label}</Text>
    </Pressable>
  );
}
