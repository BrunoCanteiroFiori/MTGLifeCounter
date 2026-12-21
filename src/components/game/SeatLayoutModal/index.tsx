import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/common/Button";
import { SeatMap } from "@/components/game/SeatMap";
import { Player } from "@/types/game";
import { SeatGrid, keepClockwiseOrder, resolveSeatGrid, seatLayoutsFor } from "@/utils/seatLayout";
import { styles } from "./styles";
import { SeatLayoutModalProps } from "./types";

interface MiniTableProps {
  players: Player[];
  grid: SeatGrid;
  large?: boolean;
  selectedId?: string | null;
  onPressSeat?: (player: Player) => void;
}

/** Mesa com a cor e as iniciais de cada jogador no lugar dele; com `onPressSeat`, cada assento é tocável. */
function MiniTable({ players, grid, large = false, selectedId = null, onPressSeat }: MiniTableProps) {
  const seat = (seatIndex: number) => {
    const player = players[seatIndex];
    if (!player) return null;
    const content = (
      <Text style={[styles.seatName, large && styles.seatNameLarge]} numberOfLines={1}>
        {player.name}
      </Text>
    );
    const seatStyle = [styles.seat, { backgroundColor: player.color }, player.id === selectedId && styles.seatSelected];
    if (!onPressSeat) return <View style={seatStyle}>{content}</View>;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={player.id === selectedId ? `${player.name} selecionado` : `Trocar ${player.name} de lugar`}
        style={({ pressed }) => [...seatStyle, pressed && styles.seatPressed]}
        onPress={() => onPressSeat(player)}
      >
        {content}
      </Pressable>
    );
  };

  return <SeatMap grid={grid} large={large} renderSeat={seat} />;
}

/**
 * Assentos da mesa (tela de mesa e menu da sala no celular): escolhe o formato da mesa (com cabeceira ou só nos
 * dois lados) e troca jogadores de lugar tocando em um e depois no outro. Tudo vale na hora, pra sala inteira,
 * sem zerar a partida; a ordem dos turnos segue os lugares novos.
 */
export function SeatLayoutModal({ players, layoutId, onSetLayout, onSwapSeats, onClose }: SeatLayoutModalProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const options = seatLayoutsFor(players.length);
  const currentGrid = resolveSeatGrid(players.length, layoutId);
  const currentId = (options.find((option) => option.id === layoutId) ?? options[0])?.id;
  const selected = players.find((player) => player.id === selectedId) ?? null;

  const pressSeat = (player: Player) => {
    if (!selectedId) return setSelectedId(player.id);
    if (selectedId !== player.id) onSwapSeats(selectedId, player.id);
    setSelectedId(null);
  };

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
          <ScrollView contentContainerStyle={styles.content}>
            <View>
              <Text style={styles.title}>Assentos da mesa</Text>
              <Text style={styles.subtitle}>
                Deixe a tela igual à mesa de verdade. Trocar o formato mantém todo mundo na mesma volta (e na mesma ordem
                de turnos); trocar de lugar muda a ordem. Vale na hora pra todos da sala, sem zerar a partida.
              </Text>
            </View>

            {options.length > 1 ? (
              <>
                <Text style={styles.sectionLabel}>Formato da mesa</Text>
                <View style={styles.options}>
                  {options.map((option) => {
                    const active = option.id === currentId;
                    return (
                      <Pressable
                        key={option.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Formato ${option.label}`}
                        style={({ pressed }) => [styles.option, active && styles.optionActive, pressed && styles.seatPressed]}
                        onPress={() => onSetLayout(option.id)}
                      >
                        {/* como a mesa fica nesse formato: todo mundo na mesma volta (ver SET_SEAT_LAYOUT) */}
                        <MiniTable players={keepClockwiseOrder(players, currentGrid, option.grid)} grid={option.grid} />
                        <Text style={[styles.optionLabel, active && styles.optionLabelActive]}>
                          {active ? "✓ " : ""}
                          {option.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            <Text style={styles.sectionLabel}>Trocar de lugar</Text>
            <Text style={styles.subtitle}>
              {selected ? `Agora toque onde ${selected.name} vai sentar.` : "Toque num jogador e depois no lugar pra onde ele vai."}
            </Text>
            <MiniTable players={players} grid={currentGrid} large selectedId={selectedId} onPressSeat={pressSeat} />

            <View style={styles.buttons}>
              <Button variant="primary" label="Pronto" onPress={onClose} />
            </View>
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
