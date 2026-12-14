import React from "react";
import { Pressable, ScrollView, Text, View } from "react-native";

import { CommanderDamageTracker } from "@/components/player/CommanderDamageTracker";
import { CounterChip } from "@/components/player/CounterChip";
import { LETHAL_POISON } from "@/constants/defaults";
import { colors } from "@/constants/theme";
import { NO_BROWSER_GESTURES } from "@/utils/webGestures";
import { styles } from "./styles";
import { PlayerExtrasModal, PlayerExtrasProps } from "./types";

const ACTIONS: { key: PlayerExtrasModal; label: string }[] = [
  { key: "counters", label: "＋ Contador" },
  { key: "mana", label: "💧 Mana" },
  { key: "color", label: "🎨 Cor" },
  { key: "commander", label: "🖼 Commander" },
];

/** Página revelada com o swipe: dano de comandante por oponente, veneno, contadores e atalhos. */
export function PlayerExtras({
  poison,
  customCounters,
  opponents,
  onAdjustCommanderDamage,
  onAdjustPoison,
  onAdjustCounter,
  onOpenModal,
  onBack,
  scrollRef,
  onScroll,
}: PlayerExtrasProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Text style={styles.title}>Contadores</Text>
        <Pressable style={styles.backBtn} onPress={onBack} hitSlop={6} accessibilityLabel="Voltar para a vida">
          <Text style={styles.backText}>Vida ›</Text>
        </Pressable>
      </View>

      {/* rolagem com barra visível; o arrastar pra cima/baixo é tratado pelo painel (usePanelSwipe), que rola por scrollRef */}
      <ScrollView
        ref={scrollRef}
        style={[styles.scroll, NO_BROWSER_GESTURES]}
        contentContainerStyle={[styles.scrollContent, NO_BROWSER_GESTURES]}
        showsVerticalScrollIndicator
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <Text style={styles.sectionLabel}>
          Dano de comandante <Text style={styles.sectionHint}>· toque = +1</Text>
        </Text>
        <CommanderDamageTracker opponents={opponents} onAdjust={onAdjustCommanderDamage} />

        <View style={styles.chips}>
          <CounterChip
            label="☠️ Veneno"
            value={poison}
            valueColor={poison >= LETHAL_POISON ? colors.lifeLoss : colors.lifeGain}
            onIncrement={() => onAdjustPoison(1)}
            onDecrement={() => onAdjustPoison(-1)}
          />
          {customCounters.map((counter) => (
            <CounterChip
              key={counter.id}
              label={counter.label}
              value={counter.value}
              onIncrement={() => onAdjustCounter(counter.id, 1)}
              onDecrement={() => onAdjustCounter(counter.id, -1)}
            />
          ))}
        </View>

        <View style={styles.actions}>
          {ACTIONS.map((action) => (
            <Pressable
              key={action.key}
              onPress={() => onOpenModal(action.key)}
              style={({ pressed }) => [styles.actionBtn, pressed && styles.actionBtnPressed]}
            >
              <Text style={styles.actionText}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}
