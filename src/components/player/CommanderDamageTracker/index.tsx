import React from "react";
import { Pressable, Text, View } from "react-native";

import { LETHAL_COMMANDER_DAMAGE } from "@/constants/defaults";
import { styles } from "./styles";
import { CommanderDamageTrackerProps } from "./types";

/** Um bloco por oponente, na cor dele: tocar aplica +1 de dano (e −1 de vida), o "−" desfaz. */
export function CommanderDamageTracker({ opponents, onAdjust }: CommanderDamageTrackerProps) {
  return (
    <View style={styles.grid}>
      {opponents.map((opponent) => (
        <Pressable
          key={opponent.id}
          accessibilityLabel={`Dano de comandante de ${opponent.name}: ${opponent.damage}`}
          onPress={() => onAdjust(opponent.id, 1)}
          style={({ pressed }) => [styles.tile, { backgroundColor: opponent.color }, pressed && styles.tilePressed]}
        >
          <View style={styles.tileShade}>
            <Text style={styles.initials} numberOfLines={1}>
              {opponent.name}
            </Text>
            <Text style={[styles.damage, opponent.damage >= LETHAL_COMMANDER_DAMAGE && styles.damageLethal]}>
              {opponent.damage}
            </Text>
          </View>
          {opponent.damage > 0 ? (
            <Pressable
              accessibilityLabel={`Remover 1 de dano de ${opponent.name}`}
              style={styles.minusBtn}
              hitSlop={6}
              onPress={() => onAdjust(opponent.id, -1)}
            >
              <Text style={styles.minusText}>−</Text>
            </Pressable>
          ) : null}
        </Pressable>
      ))}
    </View>
  );
}
