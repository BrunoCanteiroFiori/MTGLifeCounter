import React, { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Animated, Image, Modal, Pressable, Text, TextInput, View } from "react-native";

import { Button } from "@/components/common/Button";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { PrinterPicker } from "@/components/search/PrinterPicker";
import { ScryfallImage } from "@/components/search/ScryfallImage";
import { TokenCarousel } from "@/components/search/TokenCarousel";
import {
  CARD_ASPECT_RATIO,
  TOKEN_LANDSCAPE_RESERVED_HEIGHT,
  TOKEN_PORTRAIT_IMAGE_HEIGHT_RATIO,
} from "@/constants/layout";
import { PRINTER_WIDTHS } from "@/constants/printer";
import { spacing } from "@/constants/theme";
import { useKeyboardInset } from "@/hooks/useKeyboardInset";
import { useResponsive } from "@/hooks/useResponsive";
import { useBluetoothPermissions } from "@/hooks/useBluetoothPermissions";
import { useBluetoothPrinter } from "@/hooks/useBluetoothPrinter";
import { useScryfallSearch } from "@/hooks/useScryfallSearch";
import { PrinterDevice } from "@/types/printer";
import { extractImageUrl } from "@/utils/scryfallApi";
import { styles } from "./styles";
import { CardSearchLauncherProps } from "./types";

const PRINTER_WIDTH_OPTIONS = PRINTER_WIDTHS.map((w) => ({ label: `${w}px`, value: w }));
const REVEAL_DURATION_MS = 1400;

/** Busca de carta/token com impressão Bluetooth; usada na mesa e no celular de cada jogador. */
export function CardSearchLauncher({ renderTrigger }: CardSearchLauncherProps = {}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const printer = useBluetoothPrinter();
  const bluetoothPermissions = useBluetoothPermissions();
  const { height, isLandscape } = useResponsive();
  // teclado aberto: o modal de busca sobe e encolhe pra caber na área visível acima dele
  const keyboardInset = useKeyboardInset();
  const imageMaxHeight = isLandscape
    ? height - TOKEN_LANDSCAPE_RESERVED_HEIGHT
    : height * TOKEN_PORTRAIT_IMAGE_HEIGHT_RATIO;
  const {
    query,
    setQuery,
    isListening,
    isSpeechAvailable,
    isSearching,
    isPrinting,
    printerWidth,
    setPrinterWidth,
    results,
    selectedIndex,
    setSelectedIndex,
    selectedCard,
    visible,
    printPreview,
    printError,
    startListening,
    stopListening,
    search,
    dismiss,
    cancel,
    confirmPrint,
    finishPrint,
  } = useScryfallSearch(printer.print);

  const revealProgress = useRef(new Animated.Value(0)).current;
  const hasStartedReveal = useRef(false);
  const hasFinishedReveal = useRef(false);

  useEffect(() => {
    if (!printPreview) {
      revealProgress.setValue(0);
      hasStartedReveal.current = false;
      hasFinishedReveal.current = false;
      return;
    }
    if (hasStartedReveal.current) return;
    hasStartedReveal.current = true;

    const finishOnce = () => {
      if (hasFinishedReveal.current) return;
      hasFinishedReveal.current = true;
      finishPrint();
    };

    Animated.timing(revealProgress, {
      toValue: 1,
      duration: REVEAL_DURATION_MS,
      useNativeDriver: false,
    }).start(() => setTimeout(finishOnce, 400));

    const fallback = setTimeout(finishOnce, REVEAL_DURATION_MS + 1200);
    return () => clearTimeout(fallback);
  }, [printPreview, revealProgress, finishPrint]);

  const clipHeight = revealProgress.interpolate({
    inputRange: [0, 1],
    outputRange: ["100%", "0%"],
  });

  const handleSearch = () => {
    setModalOpen(false);
    search();
  };

  const handleOpenPicker = () => {
    setPickerOpen(true);
    printer.loadKnownPrinters();
    bluetoothPermissions.refresh();
  };

  const handleConfirm = () => {
    if (printer.isConnected) confirmPrint();
    else handleOpenPicker();
  };

  const handleSelectPrinter = async (device: PrinterDevice) => {
    const connected = await printer.connect(device);
    if (!connected) return;
    setPickerOpen(false);
    confirmPrint();
  };

  // a janela do navegador só abre a partir do toque: searchNewPrinter chama o requestDevice antes de qualquer await
  const handleSearchNewPrinter = async () => {
    const device = await printer.searchNewPrinter();
    if (device) await handleSelectPrinter(device);
  };

  const handleMicPress = () => {
    if (isListening) stopListening();
    else startListening();
  };

  const selectedImageUrl = selectedCard ? extractImageUrl(selectedCard) : null;
  const hasCards = !!results && results.cards.length > 0;

  return (
    <>
      {renderTrigger ? (
        renderTrigger(() => setModalOpen(true))
      ) : (
        // recorte na cor do fundo, com a mesma borda dos painéis: o botão parece encaixado entre eles, não por cima
        <View style={styles.fabCutout}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Buscar token"
            hitSlop={6}
            style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
            onPress={() => setModalOpen(true)}
          >
            <View style={styles.searchIcon} pointerEvents="none">
              <View style={styles.searchLens} />
              <View style={styles.searchHandle} />
            </View>
          </Pressable>
        </View>
      )}

      <Modal visible={modalOpen} transparent animationType="fade" onRequestClose={() => setModalOpen(false)}>
        <Pressable
          style={[styles.modalBackdrop, { paddingBottom: spacing.xl + keyboardInset }]}
          onPress={() => setModalOpen(false)}
        >
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            <Text style={styles.modalTitle}>Buscar carta</Text>

            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                placeholder="Nome da carta..."
                placeholderTextColor="#A0A0A0"
                value={query}
                onChangeText={setQuery}
                onSubmitEditing={handleSearch}
                returnKeyType="search"
                autoFocus
              />
              <Pressable
                style={[styles.micBtn, isListening && styles.micBtnActive, !isSpeechAvailable && styles.micBtnDisabled]}
                onPress={handleMicPress}
                disabled={!isSpeechAvailable}
              >
                <Text style={styles.micIcon}>{isListening ? "⏹" : "🎤"}</Text>
              </Pressable>
            </View>

            <Text style={styles.hint}>
              {!isSpeechAvailable
                ? "Voz indisponível neste navegador — digite o nome da carta"
                : isListening
                  ? "Ouvindo... fale o nome da carta"
                  : "Digite ou fale o nome da carta"}
            </Text>

            <View style={styles.actionsRow}>
              <View style={styles.actionBtn}>
                <Button label="Cancelar" variant="secondary" onPress={() => setModalOpen(false)} />
              </View>
              <View style={styles.actionBtn}>
                <Button label="Buscar" onPress={handleSearch} disabled={!query.trim()} />
              </View>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      <Modal visible={isSearching || visible} transparent animationType="fade" onRequestClose={dismiss}>
        <Pressable style={styles.overlayBackdrop} onPress={printPreview ? undefined : dismiss}>
          <Pressable
            style={[styles.overlayCard, isLandscape && styles.overlayCardLandscape]}
            onPress={(e) => e.stopPropagation()}
          >
            {isSearching && <ActivityIndicator size="large" color="#8B5CF6" />}

            {!isSearching && hasCards && !printPreview && (
              <View style={[styles.overlayBody, isLandscape && styles.overlayBodyLandscape]}>
                <View style={[styles.pane, isLandscape && styles.paneLandscape]}>
                  <TokenCarousel
                    cards={results!.cards}
                    selectedIndex={selectedIndex}
                    onChangeIndex={setSelectedIndex}
                    maxImageHeight={imageMaxHeight}
                  />
                  {results!.cards.length === 1 && (
                    <Text style={styles.cardName}>{selectedCard?.name}</Text>
                  )}
                </View>

                <View style={[styles.pane, isLandscape && styles.paneLandscape]}>
                {results!.queryUsed ? <Text style={styles.hint}>{results!.queryUsed}</Text> : null}

                {isPrinting ? (
                  <>
                    <ActivityIndicator size="small" color="#8B5CF6" />
                    <Text style={styles.hint}>Enviando para a impressora...</Text>
                  </>
                ) : (
                  <>
                    <Pressable onPress={handleOpenPicker}>
                      <Text style={styles.hint}>
                        {printer.connectedDevice
                          ? `Impressora: ${printer.connectedDevice.name} (trocar)`
                          : "Selecionar impressora Bluetooth"}
                      </Text>
                    </Pressable>
                    {printError ? <Text style={styles.errorText}>{printError}</Text> : null}
                    <SegmentedControl
                      options={PRINTER_WIDTH_OPTIONS}
                      value={printerWidth}
                      onChange={setPrinterWidth}
                    />
                    <View style={styles.actionsRow}>
                      <View style={styles.actionBtn}>
                        <Button label="Cancelar" variant="secondary" onPress={cancel} />
                      </View>
                      <View style={styles.actionBtn}>
                        <Button label="Confirmar" onPress={handleConfirm} />
                      </View>
                    </View>
                  </>
                )}
                </View>
              </View>
            )}

            {!isSearching && hasCards && printPreview && selectedImageUrl && (
              <>
                <View
                  style={[
                    styles.revealContainer,
                    isLandscape && { width: (height - TOKEN_LANDSCAPE_RESERVED_HEIGHT) * CARD_ASPECT_RATIO },
                  ]}
                >
                  <Image
                    source={{ uri: printPreview.uri }}
                    style={styles.revealGrayBase}
                    resizeMode="stretch"
                  />
                  <Animated.View style={[styles.revealClip, { height: clipHeight }]}>
                    <ScryfallImage url={selectedImageUrl} style={styles.revealColorImage} resizeMode="contain" />
                  </Animated.View>
                </View>
                <Text style={styles.hint}>Convertendo para impressão térmica...</Text>
              </>
            )}

            {!isSearching && results && !hasCards && results.error && (
              <Text style={styles.errorText}>{results.error}</Text>
            )}
          </Pressable>
        </Pressable>
        <PrinterPicker
          visible={pickerOpen}
          status={printer.status}
          devices={printer.devices}
          lastPrinterId={printer.lastPrinterId}
          permissions={
            bluetoothPermissions.isAndroid
              ? {
                  isPending: bluetoothPermissions.needsPermissions,
                  locationState: bluetoothPermissions.locationState,
                  message: bluetoothPermissions.message,
                  isRequesting: bluetoothPermissions.isRequesting,
                  onRequest: bluetoothPermissions.request,
                }
              : null
          }
          error={printer.error}
          onSearchNew={handleSearchNewPrinter}
          onSelect={handleSelectPrinter}
          onClose={() => setPickerOpen(false)}
        />
        </Modal>
    </>
  );
}
