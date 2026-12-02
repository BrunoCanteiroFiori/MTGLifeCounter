import React from "react";
import { View } from "react-native";

import { RotatedView } from "@/components/common/RotatedView";
import { PLAYER_COLUMN_LAYOUT, PLAYER_ROW_LAYOUT } from "@/constants/layout";
import { spacing } from "@/constants/theme";
import { useElementSize } from "@/hooks/useElementSize";
import { Player } from "@/types/game";
import { getSeatRotations } from "@/utils/players";
import { styles } from "./styles";
import { PlayerGridProps } from "./types";

function chunkByRows(players: Player[], rowSizes: number[]): Player[][] {
  const rows: Player[][] = [];
  let offset = 0;
  for (const size of rowSizes) {
    rows.push(players.slice(offset, offset + size));
    offset += size;
  }
  return rows;
}

export function PlayerGrid({ players, renderCard }: PlayerGridProps) {
  // a grade é medida uma vez (elemento estável) e o tamanho de cada célula sai da conta,
  // em vez de cada célula se medir: no web a medida da célula falhava ao trocar o nº de jogadores
  const grid = useElementSize();
  const rotations = getSeatRotations(players.length);
  const cellPadding = spacing.xs * 2;

  const cellSize = (perRow: number, perColumn: number) =>
    grid.size
      ? {
          width: grid.size.width / perRow - cellPadding,
          height: grid.size.height / perColumn - cellPadding,
        }
      : null;

  const renderCell = (player: Player, size: ReturnType<typeof cellSize>) => {
    const rotation = rotations[players.indexOf(player)] ?? 0;
    return (
      <View key={player.id} style={styles.cell}>
        <RotatedView rotation={rotation} size={size}>
          {renderCard(player, rotation)}
        </RotatedView>
      </View>
    );
  };

  const columns = PLAYER_COLUMN_LAYOUT[players.length];
  const rowSizes = PLAYER_ROW_LAYOUT[players.length] ?? [players.length];

  return (
    <View ref={grid.ref} style={styles.col} onLayout={grid.onLayout}>
      {columns ? (
        <View style={styles.row}>
          {columns.map((seatIndexes, i) => (
            <View key={i} style={[styles.cell, styles.col, styles.noPadding]}>
              {seatIndexes.map((seatIndex) =>
                renderCell(players[seatIndex], cellSize(columns.length, seatIndexes.length))
              )}
            </View>
          ))}
        </View>
      ) : (
        chunkByRows(players, rowSizes).map((row, i) => (
          <View key={i} style={styles.row}>
            {row.map((player) => renderCell(player, cellSize(row.length, rowSizes.length)))}
          </View>
        ))
      )}
    </View>
  );
}
