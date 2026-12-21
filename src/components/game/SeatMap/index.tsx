import React from "react";
import { View } from "react-native";

import { chunkRows } from "@/utils/seatLayout";
import { styles } from "./styles";
import { SeatMapProps } from "./types";

/**
 * Desenho da mesa vista de cima, como a tela de mesa organiza os painéis: cada assento no lugar dele.
 * Serve pra ligar as pessoas sentadas à mesa aos assentos (nomes na tela de novo jogo, lugar do celular, trocas).
 */
export function SeatMap({ grid, renderSeat, large = false }: SeatMapProps) {
  const cell = (seatIndex: number) => (
    <View key={seatIndex} style={styles.cell}>
      {renderSeat(seatIndex)}
    </View>
  );

  return (
    <View style={[styles.table, large && styles.tableLarge]}>
      {grid.kind === "columns" ? (
        <View style={[styles.row, large && styles.gapLarge]}>
          {grid.columns.map((seatIndexes, i) => (
            <View key={i} style={[styles.column, large && styles.gapLarge]}>
              {seatIndexes.map(cell)}
            </View>
          ))}
        </View>
      ) : (
        chunkRows(grid.rows).map((row, i) => (
          <View key={i} style={[styles.row, large && styles.gapLarge]}>
            {row.map(cell)}
          </View>
        ))
      )}
    </View>
  );
}
