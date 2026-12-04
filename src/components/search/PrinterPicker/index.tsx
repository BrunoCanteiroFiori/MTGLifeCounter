import React, { useEffect, useState } from "react";
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/common/Button";
import { SLOW_SEARCH_HINT_MS } from "@/constants/printer";
import { colors } from "@/constants/theme";
import { styles } from "./styles";
import { PrinterPickerProps } from "./types";

const LOCATION_STATE_LABEL = {
  granted: "permitida",
  denied: "bloqueada",
  prompt: "ainda não pedida",
  unknown: null,
} as const;

export function PrinterPicker({
  visible,
  status,
  devices,
  lastPrinterId,
  error,
  permissions,
  onSearchNew,
  onSelect,
  onClose,
}: PrinterPickerProps) {
  const isLoading = status === "loading";
  const isScanning = status === "scanning";
  const isConnecting = status === "connecting";
  const [isSlowSearch, setIsSlowSearch] = useState(false);

  // a janela do navegador não abriu (ou não respondeu) depois de alguns segundos: mostra o que conferir
  useEffect(() => {
    setIsSlowSearch(false);
    if (!isScanning) return;
    const timer = setTimeout(() => setIsSlowSearch(true), SLOW_SEARCH_HINT_MS);
    return () => clearTimeout(timer);
  }, [isScanning]);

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

          {permissions && (
            <View style={styles.permissionBox}>
              {permissions.isPending ? (
                <>
                  <Text style={styles.hint}>
                    No Android, o Bluetooth do site precisa da Localização liberada pro Chrome. Toque em Liberar
                    Bluetooth antes de procurar.
                  </Text>
                  {LOCATION_STATE_LABEL[permissions.locationState] ? (
                    <Text style={styles.hint}>Localização: {LOCATION_STATE_LABEL[permissions.locationState]}</Text>
                  ) : null}
                  <Button
                    label={permissions.isRequesting ? "Liberando..." : "Liberar Bluetooth"}
                    onPress={permissions.onRequest}
                    disabled={permissions.isRequesting}
                  />
                </>
              ) : null}
              {permissions.message ? <Text style={styles.hint}>{permissions.message}</Text> : null}
              <Text style={styles.hint}>
                A permissão &quot;Dispositivos por perto&quot; o próprio Chrome pede quando abre a janela de Bluetooth.
              </Text>
            </View>
          )}

          {isScanning && isSlowSearch && (
            <Text style={styles.hint}>
              A janela de Bluetooth do Chrome não apareceu? Confira em Configurações &gt; Apps &gt; Chrome &gt; Permissões se
              &quot;Dispositivos por perto&quot; e &quot;Localização&quot; estão permitidos, ligue a Localização e tente de novo.
            </Text>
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
            label="Procurar nova impressora"
            onPress={onSearchNew}
            disabled={isConnecting}
          />
          <Button label="Fechar" variant="secondary" onPress={onClose} />
        </Pressable>
      </Pressable>
    </Modal>
  );
}
