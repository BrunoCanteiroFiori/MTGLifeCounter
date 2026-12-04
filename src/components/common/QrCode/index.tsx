import qrcode from "qrcode-generator";
import React, { useMemo } from "react";
import { View } from "react-native";

import { styles } from "./styles";
import { QrCodeProps } from "./types";

/** Módulos de margem branca em volta (o padrão pede 4; 2 já lê bem na tela e sobra mais espaço pro código). */
const QUIET_ZONE = 2;

interface Run {
  row: number;
  col: number;
  length: number;
}

/** Sequências de módulos pretos por linha: uma View por sequência em vez de uma por módulo. */
function darkRuns(value: string): { count: number; runs: Run[] } {
  const qr = qrcode(0, "M");
  qr.addData(value);
  qr.make();
  const count = qr.getModuleCount();
  const runs: Run[] = [];
  for (let row = 0; row < count; row++) {
    let start = -1;
    for (let col = 0; col <= count; col++) {
      const dark = col < count && qr.isDark(row, col);
      if (dark && start < 0) start = col;
      if (!dark && start >= 0) {
        runs.push({ row, col: start, length: col - start });
        start = -1;
      }
    }
  }
  return { count, runs };
}

/** QR code desenhado com Views (funciona igual no web e no app, sem SVG nem módulo nativo). */
export function QrCode({ value, size }: QrCodeProps) {
  const { count, runs } = useMemo(() => darkRuns(value), [value]);
  const cell = size / (count + QUIET_ZONE * 2);

  return (
    <View style={[styles.container, { width: size, height: size }]} accessibilityRole="image" accessibilityLabel={`QR code: ${value}`}>
      {runs.map((run) => (
        <View
          key={`${run.row}-${run.col}`}
          style={[
            styles.module,
            {
              top: (run.row + QUIET_ZONE) * cell,
              left: (run.col + QUIET_ZONE) * cell,
              width: run.length * cell + 0.5, // meio px a mais: sem frestas entre módulos vizinhos
              height: cell + 0.5,
            },
          ]}
        />
      ))}
    </View>
  );
}
