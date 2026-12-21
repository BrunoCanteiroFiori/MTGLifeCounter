import React from "react";
import { View } from "react-native";

import { RotatedView } from "@/components/common/RotatedView";
import { spacing } from "@/constants/theme";
import { useElementSize } from "@/hooks/useElementSize";
import { Player } from "@/types/game";
import { chunkRows, resolveSeatGrid, seatRotations } from "@/utils/seatLayout";
import { styles } from "./styles";
import { PlayerGridProps } from "./types";

export function PlayerGrid({ players, layoutId, renderCard }: PlayerGridProps) {
  // a grade é medida uma vez (elemento estável) e o tamanho de cada célula sai da conta,
  // em vez de cada célula se medir: no web a medida da célula falhava ao trocar o nº de jogadores
  const grid = useElementSize();
  const seatGrid = resolveSeatGrid(players.length, layoutId);
  const rotations = seatRotations(players.length, seatGrid);
  const cellPadding = spacing.xs * 2;

  const cellSize = (perRow: number, perColumn: number) =>
    grid.size
      ? {
          width: grid.size.width / perRow - cellPadding,
          height: grid.size.height / perColumn - cellPadding,
        }
      : null;

  const renderCell = (seatIndex: number, size: ReturnType<typeof cellSize>) => {
    const player: Player | undefined = players[seatIndex];
    if (!player) return null;
    const rotation = rotations[seatIndex] ?? 0;
    return (
      <View key={player.id} style={styles.cell}>
        <RotatedView rotation={rotation} size={size}>
          {renderCard(player, rotation)}
        </RotatedView>
      </View>
    );
  };

  return (
    <View ref={grid.ref} style={styles.col} onLayout={grid.onLayout}>
      {seatGrid.kind === "columns" ? (
        <View style={styles.row}>
          {seatGrid.columns.map((seatIndexes, i) => (
            <View key={i} style={[styles.cell, styles.col, styles.noPadding]}>
              {seatIndexes.map((seatIndex) =>
                renderCell(seatIndex, cellSize(seatGrid.columns.length, seatIndexes.length))
              )}
            </View>
          ))}
        </View>
      ) : (
        chunkRows(seatGrid.rows).map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((seatIndex) => renderCell(seatIndex, cellSize(row.length, seatGrid.rows.length)))}
          </View>
        ))
      )}
    </View>
  );
}
