import React from "react";
import { Modal, Platform, Pressable, Text, View } from "react-native";

import { POPPER_GAP, POPPER_ITEM_HEIGHT, POPPER_MARGIN, POPPER_PADDING, POPPER_WIDTH } from "@/constants/layout";
import { useResponsive } from "@/hooks/useResponsive";
import { calculatePopperPosition } from "@/utils/popperPosition";
import { styles } from "./styles";
import { PopperMenuProps } from "./types";

export function PopperMenu<K extends string>({ visible, anchor, items, onSelect, onClose }: PopperMenuProps<K>) {
  const { width, height } = useResponsive();

  if (!anchor) return null;

  const menuSize = { width: POPPER_WIDTH, height: items.length * POPPER_ITEM_HEIGHT + POPPER_PADDING * 2 };
  const position = calculatePopperPosition(anchor, menuSize, { width, height }, POPPER_MARGIN, POPPER_GAP);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent={Platform.OS === "android"}
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose}>
        <View style={[styles.menu, { left: position.left, top: position.top, width: POPPER_WIDTH }]}>
          {items.map((item) => (
            <Pressable
              key={item.key}
              style={[styles.item, { height: POPPER_ITEM_HEIGHT }]}
              onPress={() => onSelect(item.key)}
            >
              {item.icon ? <Text style={styles.itemIcon}>{item.icon}</Text> : null}
              <Text style={styles.itemLabel}>{item.label}</Text>
            </Pressable>
          ))}
        </View>
      </Pressable>
    </Modal>
  );
}
