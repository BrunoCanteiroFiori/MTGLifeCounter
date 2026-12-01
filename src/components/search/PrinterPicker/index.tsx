import React from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/common/Button";
import { colors } from "@/constants/theme";
import { styles } from "./styles";
import { PrinterPickerProps } from "./types";

export function PrinterPicker({ visible, status, devices, error, onScan, onSelect, onClose }: PrinterPickerProps) {
  const isScanning = status === "scanning";
  const isConnecting = status === "connecting";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>Impressora Bluetooth</Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {(isScanning || isConnecting) && (
            <View style={styles.busyRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.hint}>{isConnecting ? "Conectando..." : "Procurando dispositivos..."}</Text>
            </View>
          )}

          <ScrollView style={styles.list}>
            {devices.map((device) => (
              <Pressable
                key={device.id}
                style={styles.item}
                disabled={isConnecting}
                onPress={() => onSelect(device)}
              >
                <Text style={styles.itemName}>{device.name}</Text>
                {device.rssi !== null && <Text style={styles.itemRssi}>{device.rssi} dBm</Text>}
              </Pressable>
            ))}
            {!isScanning && devices.length === 0 && !error && (
              <Text style={styles.hint}>
                Ligue a impressora e toque em Procurar. No Android 11 ou anterior, a Localização do aparelho precisa
                estar ligada para o Bluetooth achar dispositivos.
              </Text>
            )}
          </ScrollView>

          <Button
            label={isScanning ? "Procurando..." : "Procurar"}
            onPress={onScan}
            disabled={isScanning || isConnecting}
          />
          <Button label="Fechar" variant="secondary" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
