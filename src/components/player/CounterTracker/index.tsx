import React, { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

import { Stepper } from "@/components/common/Stepper";
import { LETHAL_POISON } from "@/constants/defaults";
import { colors } from "@/constants/theme";
import { styles } from "./styles";
import { CounterTrackerProps } from "./types";

export function CounterTracker({
  poison,
  customCounters,
  onAdjustPoison,
  onAddCounter,
  onAdjustCounter,
  onRemoveCounter,
}: CounterTrackerProps) {
  const [newLabel, setNewLabel] = useState("");

  const handleAdd = () => {
    const label = newLabel.trim();
    if (!label) return;
    onAddCounter(label);
    setNewLabel("");
  };

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Text style={styles.name}>Veneno</Text>
        <Stepper
          size="sm"
          value={poison}
          min={0}
          valueColor={poison >= LETHAL_POISON ? colors.danger : colors.poison}
          onIncrement={() => onAdjustPoison(1)}
          onDecrement={() => onAdjustPoison(-1)}
        />
      </View>

      {customCounters.map((counter) => (
        <View key={counter.id} style={styles.row}>
          <Text style={styles.name} numberOfLines={1}>
            {counter.label}
          </Text>
          <Stepper
            size="sm"
            value={counter.value}
            onIncrement={() => onAdjustCounter(counter.id, 1)}
            onDecrement={() => onAdjustCounter(counter.id, -1)}
          />
          <Pressable style={styles.removeBtn} onPress={() => onRemoveCounter(counter.id)}>
            <Text style={styles.removeText}>×</Text>
          </Pressable>
        </View>
      ))}

      <View style={styles.addRow}>
        <TextInput
          style={styles.input}
          placeholder="Novo contador"
          placeholderTextColor={colors.textMuted}
          value={newLabel}
          onChangeText={setNewLabel}
          onSubmitEditing={handleAdd}
          returnKeyType="done"
        />
        <Pressable style={styles.addBtn} onPress={handleAdd}>
          <Text style={styles.addBtnText}>+</Text>
        </Pressable>
      </View>
    </View>
  );
}
