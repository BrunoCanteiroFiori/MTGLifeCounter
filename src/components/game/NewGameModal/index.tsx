import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Switch, Text, TextInput, View } from "react-native";

import { Button } from "@/components/common/Button";
import { SeatMap } from "@/components/game/SeatMap";
import { Stepper } from "@/components/common/Stepper";
import { INITIAL_LIFE_STEP, INITIALS_MAX_LENGTH, MAX_PLAYERS, MIN_PLAYERS } from "@/constants/defaults";
import { colors, spacing } from "@/constants/theme";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { colorForIndex, defaultInitials } from "@/utils/players";
import { SeatLayoutId, keepClockwiseOrder, resolveSeatGrid, seatLayoutsFor } from "@/utils/seatLayout";
import { styles } from "./styles";
import { NewGameModalProps } from "./types";

/** Tela de novo jogo: nº de jogadores, vida inicial e as iniciais de cada assento. */
export function NewGameModal({
  playerCount,
  initialLife,
  seats,
  gameInProgress,
  landReminderEnabled,
  onChangeLandReminder,
  seatLayout,
  onChangeSeatLayout,
  onConfirm,
  onCancel,
}: NewGameModalProps) {
  // com partida rolando, "Começar" pede uma segunda confirmação antes de zerar tudo
  const [confirming, setConfirming] = useState(false);
  const keyboardInset = useKeyboardInset();
  const [count, setCount] = useState(playerCount);
  const [life, setLife] = useState(initialLife);
  // o sorteio do 1º jogador só existe aqui: ao começar, todo aparelho da sala vê a mesma animação
  const [spinFirstPlayer, setSpinFirstPlayer] = useState(true);
  const [initials, setInitials] = useState<string[]>(() =>
    Array.from({ length: MAX_PLAYERS }, (_, index) => seats[index]?.initials ?? "")
  );

  const start = () => onConfirm(count, life, initials.slice(0, count), spinFirstPlayer);
  const handleStart = () => (gameInProgress && !confirming ? setConfirming(true) : start());

  const layouts = seatLayoutsFor(count);
  const currentLayoutId = (layouts.find((layout) => layout.id === seatLayout) ?? layouts[0])?.id;
  const seatColor = (index: number) => seats[index]?.color ?? colorForIndex(index);

  // trocar o formato não embaralha os nomes: as iniciais já digitadas seguem a mesma volta na mesa nova
  const changeLayout = (layout: SeatLayoutId) => {
    if (layout === currentLayoutId) return;
    const moved = keepClockwiseOrder(initials.slice(0, count), resolveSeatGrid(count, currentLayoutId), resolveSeatGrid(count, layout));
    setInitials((current) => [...moved, ...current.slice(count)]);
    onChangeSeatLayout(layout);
  };

  const setSeatInitials = (index: number, text: string) =>
    setInitials((current) => current.map((value, i) => (i === index ? text.toUpperCase() : value)));

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onCancel}>
      <Pressable style={[styles.backdrop, { paddingBottom: spacing.lg + keyboardInset }]} onPress={onCancel}>
        <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
          <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
            <View>
              <Text style={styles.title}>Novo jogo</Text>
              <Text style={styles.subtitle}>
                Escolha o formato da mesa e escreva as iniciais de cada pessoa no lugar onde ela está sentada.
              </Text>
            </View>

            <View style={styles.configRow}>
              <Stepper
                label="Jogadores"
                value={count}
                min={MIN_PLAYERS}
                max={MAX_PLAYERS}
                onIncrement={() => setCount(Math.min(MAX_PLAYERS, count + 1))}
                onDecrement={() => setCount(Math.max(MIN_PLAYERS, count - 1))}
              />
              <Stepper
                label="Vida inicial"
                value={life}
                min={INITIAL_LIFE_STEP}
                onIncrement={() => setLife(life + INITIAL_LIFE_STEP)}
                onDecrement={() => setLife(Math.max(INITIAL_LIFE_STEP, life - INITIAL_LIFE_STEP))}
              />
            </View>

            {layouts.length > 1 ? (
              <>
                <Text style={styles.sectionLabel}>Formato da mesa</Text>
                <View style={styles.layoutOptions}>
                  {layouts.map((layout) => {
                    const active = layout.id === currentLayoutId;
                    // prévia de como fica: cada assento do formato mostra quem vai parar ali (mesma volta da mesa)
                    const source = keepClockwiseOrder(
                      Array.from({ length: count }, (_, index) => index),
                      resolveSeatGrid(count, currentLayoutId),
                      layout.grid
                    );
                    return (
                      <Pressable
                        key={layout.id}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        accessibilityLabel={`Formato ${layout.label}`}
                        style={({ pressed }) => [styles.layoutOption, active && styles.layoutOptionActive, pressed && styles.layoutOptionPressed]}
                        onPress={() => changeLayout(layout.id)}
                      >
                        <SeatMap
                          grid={layout.grid}
                          renderSeat={(index) => (
                            <View style={[styles.layoutSeat, { backgroundColor: seatColor(source[index]) }]}>
                              <Text style={styles.layoutSeatText} numberOfLines={1}>
                                {initials[source[index]] || defaultInitials(source[index])}
                              </Text>
                            </View>
                          )}
                        />
                        <Text style={[styles.layoutLabel, active && styles.layoutLabelActive]}>
                          {active ? "✓ " : ""}
                          {layout.label}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              </>
            ) : null}

            <Text style={styles.sectionLabel}>Quem senta onde</Text>
            <Text style={styles.subtitle}>A tela fica deitada no meio da mesa; o desenho é a mesa vista de cima, como na tela.</Text>
            <SeatMap
              grid={resolveSeatGrid(count, currentLayoutId)}
              large
              renderSeat={(index) => {
                const color = seatColor(index);
                return (
                  <View style={[styles.mapSeat, { borderColor: color }]}>
                    <View style={[styles.mapSeatBand, { backgroundColor: color }]} />
                    <TextInput
                      style={styles.mapInput}
                      value={initials[index]}
                      onChangeText={(text) => setSeatInitials(index, text)}
                      placeholder={defaultInitials(index)}
                      placeholderTextColor={colors.textMuted}
                      maxLength={INITIALS_MAX_LENGTH}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      selectTextOnFocus
                      accessibilityLabel={`Iniciais do jogador ${index + 1}`}
                    />
                  </View>
                );
              }}
            />

            <Text style={styles.sectionLabel}>Opções</Text>
            <Pressable
              style={styles.optionRow}
              onPress={() => setSpinFirstPlayer(!spinFirstPlayer)}
              accessibilityRole="switch"
              accessibilityState={{ checked: spinFirstPlayer }}
              accessibilityLabel="Sortear o 1º jogador"
            >
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>🎲 Sortear o 1º jogador</Text>
                <Text style={styles.optionHint}>
                  Ao começar, sorteia quem joga primeiro, com a animação na mesa e em todos os celulares da sala.
                </Text>
              </View>
              <Switch
                value={spinFirstPlayer}
                onValueChange={setSpinFirstPlayer}
                trackColor={{ false: colors.surfaceAlt, true: colors.primary }}
                thumbColor={colors.text}
              />
            </Pressable>
            <Pressable
              style={styles.optionRow}
              onPress={() => onChangeLandReminder(!landReminderEnabled)}
              accessibilityRole="switch"
              accessibilityState={{ checked: landReminderEnabled }}
              accessibilityLabel="Lembrete de land do turno"
            >
              <View style={styles.optionText}>
                <Text style={styles.optionTitle}>⛰️ Lembrete de land do turno</Text>
                <Text style={styles.optionHint}>
                  Botão no painel do jogador da vez pra marcar a land jogada. Vale na hora, sem zerar a partida.
                </Text>
              </View>
              <Switch
                value={landReminderEnabled}
                onValueChange={onChangeLandReminder}
                trackColor={{ false: colors.surfaceAlt, true: colors.primary }}
                thumbColor={colors.text}
              />
            </Pressable>

            {confirming ? (
              <View style={styles.confirmBox}>
                <Text style={styles.confirmTitle}>Tem um jogo rolando</Text>
                <Text style={styles.confirmText}>
                  Começar um novo jogo zera a vida, o dano de comandante, os contadores e o turno de todo mundo.
                </Text>
                <View style={styles.buttons}>
                  <Button variant="ghost" label="Voltar" onPress={() => setConfirming(false)} />
                  <Button variant="danger" label="Sim, novo jogo" onPress={start} />
                </View>
              </View>
            ) : (
              <View style={styles.buttons}>
                <Button variant="ghost" label="Cancelar" onPress={onCancel} />
                <Button label="Começar" onPress={handleStart} />
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
