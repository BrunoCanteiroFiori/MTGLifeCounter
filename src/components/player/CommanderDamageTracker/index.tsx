import React from "react";
import { View, Text } from "react-native";

import { Stepper } from "@/components/common/Stepper";
import { LETHAL_COMMANDER_DAMAGE } from "@/constants/defaults";
import { colors } from "@/constants/theme";
import { styles } from "./styles";
import { CommanderDamageTrackerProps } from "./types";

export function CommanderDamageTracker({ opponents, onAdjust }: CommanderDamageTrackerProps) {
  return (
    <View style={styles.container}>
      {opponents.map((opponent) => (
        <View key={opponent.id} style={styles.row}>
          <Text style={styles.name} numberOfLines={1}>
            {opponent.name}
          </Text>
          <Stepper
            size="sm"
            value={opponent.damage}
            min={0}
            valueColor={opponent.damage >= LETHAL_COMMANDER_DAMAGE ? colors.danger : undefined}
            onIncrement={() => onAdjust(opponent.id, 1)}
            onDecrement={() => onAdjust(opponent.id, -1)}
          />
        </View>
      ))}
    </View>
  );
}
