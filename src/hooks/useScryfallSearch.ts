import { useCallback, useRef, useState } from "react";
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from "expo-speech-recognition";

import { DEFAULT_PRINTER_WIDTH, PrinterWidth } from "@/constants/printer";
import { convertCardForPrint } from "@/utils/imageProcessing";
import { extractImageUrl, searchCardSmart } from "@/utils/scryfallApi";

export interface PrintPreview {
  uri: string;
  width: number;
  height: number;
}

export function useScryfallSearch(sendToPrinter: (bytes: Uint8Array) => Promise<void>) {
  const [query, setQuery] = useState("");
  const [isListening, setIsListening] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [isPrinting, setIsPrinting] = useState(false);
  const [printerWidth, setPrinterWidth] = useState<PrinterWidth>(DEFAULT_PRINTER_WIDTH);
  const [results, setResults] = useState<Awaited<ReturnType<typeof searchCardSmart>> | null>(null);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const [printPreview, setPrintPreview] = useState<PrintPreview | null>(null);
  const finalChunks = useRef<string[]>([]);
  const isConfirmingRef = useRef(false);

  const clear = useCallback(() => {
    setVisible(false);
    setResults(null);
    setSelectedIndex(0);
    setPrintPreview(null);
    setPrintError(null);
  }, []);

  const runSearch = useCallback(async (text: string) => {
    setIsSearching(true);
    const found = await searchCardSmart(text);
    setIsSearching(false);
    setResults(found);
    setSelectedIndex(0);
    setVisible(true);
  }, []);

  useSpeechRecognitionEvent("result", (event) => {
    const transcript = event.results[0]?.transcript;
    if (!transcript) return;

    if (event.isFinal) {
      finalChunks.current.push(transcript);
      setQuery(finalChunks.current.join(" "));
    } else {
      const preview = [...finalChunks.current, transcript].join(" ");
      setQuery(preview);
    }
  });

  useSpeechRecognitionEvent("end", () => {
    setIsListening(false);
    const finalText = finalChunks.current.join(" ").trim();
    if (finalText) {
      setQuery(finalText);
      runSearch(finalText);
    }
  });

  useSpeechRecognitionEvent("error", () => setIsListening(false));

  const startListening = useCallback(async () => {
    const permission = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!permission.granted) return;

    finalChunks.current = [];
    setQuery("");
    setIsListening(true);
    ExpoSpeechRecognitionModule.start({
      lang: "pt-BR",
      interimResults: true,
      continuous: true,
    });
  }, []);

  const stopListening = useCallback(() => {
    ExpoSpeechRecognitionModule.stop();
    setIsListening(false);
  }, []);

  const selectedCard = results?.cards[selectedIndex] ?? null;

  const confirmPrint = useCallback(async () => {
    const imageUrl = selectedCard ? extractImageUrl(selectedCard) : null;
    if (!imageUrl || isConfirmingRef.current) return;
    isConfirmingRef.current = true;
    setIsPrinting(true);
    setPrintError(null);
    try {
      const conversion = await convertCardForPrint(imageUrl, printerWidth);
      await sendToPrinter(conversion.bytes);
      setPrintPreview({ uri: conversion.previewUri, width: conversion.width, height: conversion.height });
    } catch (e) {
      setPrintError(e instanceof Error ? e.message : "Falha ao imprimir.");
    } finally {
      setIsPrinting(false);
      isConfirmingRef.current = false;
    }
  }, [selectedCard, printerWidth, sendToPrinter]);

  return {
    query,
    setQuery,
    isListening,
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
    search: () => runSearch(query),
    dismiss: clear,
    cancel: clear,
    confirmPrint,
    finishPrint: clear,
  };
}
