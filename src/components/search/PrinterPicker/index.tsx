import React from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/common/Button";
import { colors } from "@/constants/theme";
import { styles } from "./styles";
import { PrinterPickerProps } from "./types";

export function PrinterPicker({
  visible,
  status,
  devices,
  lastPrinterId,
  error,
  onSearchNew,
  onSelect,
  onClose,
}: PrinterPickerProps) {
  const isLoading = status === "loading";
  const isScanning = status === "scanning";
  const isConnecting = status === "connecting";

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(e) => e.stopPropagation()}>
          <Text style={styles.title}>Impressora Bluetooth</Text>

          {error ? <Text style={styles.error}>{error}</Text> : null}

          {(isLoading || isScanning || isConnecting) && (
            <View style={styles.busyRow}>
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.hint}>{isConnecting ? "Conectando..." : isScanning ? "Escolha a impressora na janela do navegador..." : "Carregando impressoras..."}</Text>
            </View>
          )}

          <ScrollView style={styles.list}>
            {devices.map((device) => {
              const isLast = device.id === lastPrinterId;
              return (
                <Pressable
                  key={device.id}
                  style={[styles.item, isLast && styles.itemLast]}
                  disabled={isConnecting || isScanning}
                  onPress={() => onSelect(device)}
                >
                  <Text style={styles.itemName}>{device.name}</Text>
                  {isLast ? <Text style={styles.itemBadge}>última usada</Text> : null}
                </Pressable>
              );
            })}
            {!isLoading && !isScanning && devices.length === 0 && !error && (
              <Text style={styles.hint}>
                Nenhuma impressora salva. Toque em Procurar nova impressora: o Chrome/Edge abre a janela dele com as
                impressoras por perto. Precisa do Bluetooth ligado e do site em https.
              </Text>
            )}
          </ScrollView>

          <Button
            label={isScanning ? "Procurando..." : "Procurar nova impressora"}
            onPress={onSearchNew}
            disabled={isScanning || isConnecting}
          />
          <Button label="Fechar" variant="secondary" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
