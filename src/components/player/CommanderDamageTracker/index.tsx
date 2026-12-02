import React from "react";
import { Pressable, Text, View } from "react-native";

import { LETHAL_COMMANDER_DAMAGE } from "@/constants/defaults";
import { CommanderDamageSource } from "@/utils/players";
import { styles } from "./styles";
import { CommanderDamageTrackerProps, CommanderOpponent } from "./types";

interface DamageButtonProps {
  opponent: CommanderOpponent;
  commander: CommanderDamageSource;
  onAdjust: (sourceId: string, delta: number) => void;
}

/** Um commander: tocar aplica +1 de dano (e −1 de vida), o "−" desfaz. */
function DamageButton({ opponent, commander, onAdjust }: DamageButtonProps) {
  const sourceName = commander.label ? `${commander.label} (${opponent.name})` : opponent.name;
  const isLethal = commander.damage >= LETHAL_COMMANDER_DAMAGE;
  return (
    <Pressable
      accessibilityLabel={`Dano de comandante de ${sourceName}: ${commander.damage}`}
      onPress={() => onAdjust(commander.sourceId, 1)}
      style={({ pressed }) => [styles.damageButton, pressed && styles.tilePressed]}
    >
      {commander.label ? (
        <Text style={styles.commanderLabel} numberOfLines={1}>
          {commander.label}
        </Text>
      ) : null}
      <Text style={[styles.damage, isLethal && styles.damageLethal]}>{commander.damage}</Text>
      {commander.damage > 0 ? (
        <Pressable
          accessibilityLabel={`Remover 1 de dano de ${sourceName}`}
          style={styles.minusBtn}
          hitSlop={6}
          onPress={() => onAdjust(commander.sourceId, -1)}
        >
          <Text style={styles.minusText}>−</Text>
        </Pressable>
      ) : null}
    </Pressable>
  );
}

/**
 * Um bloco por oponente, na cor dele. Oponente com partner ganha dois contadores lado a lado,
 * porque cada commander tem seu próprio limite de 21.
 */
export function CommanderDamageTracker({ opponents, onAdjust }: CommanderDamageTrackerProps) {
  return (
    <View style={styles.grid}>
      {opponents.map((opponent) => {
        const hasPartner = opponent.commanders.length > 1;
        return (
          <View
            key={opponent.id}
            style={[styles.tile, hasPartner && styles.tileWide, { backgroundColor: opponent.color }]}
          >
            <View style={styles.tileShade}>
              <Text style={styles.initials} numberOfLines={1}>
                {opponent.name}
              </Text>
              <View style={styles.commanders}>
                {opponent.commanders.map((commander, index) => (
                  <React.Fragment key={commander.sourceId}>
                    {index > 0 ? <View style={styles.commanderDivider} /> : null}
                    <DamageButton opponent={opponent} commander={commander} onAdjust={onAdjust} />
                  </React.Fragment>
                ))}
              </View>
            </View>
          </View>
        );
      })}
    </View>
  );
}
