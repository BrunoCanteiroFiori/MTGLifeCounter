import React from "react";
import { View } from "react-native";

import { RotatedView } from "@/components/common/RotatedView";
import { PLAYER_COLUMN_LAYOUT, PLAYER_ROW_LAYOUT } from "@/constants/layout";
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
  const rotations = getSeatRotations(players.length);
  const seatIndexOf = (player: Player) => players.indexOf(player);

  const renderCell = (player: Player) => {
    const rotation = rotations[seatIndexOf(player)] ?? 0;
    return (
      <View key={player.id} style={styles.cell}>
        <RotatedView rotation={rotation}>{renderCard(player, rotation)}</RotatedView>
      </View>
    );
  };

  const columns = PLAYER_COLUMN_LAYOUT[players.length];

  if (columns) {
    return (
      <View style={styles.row}>
        {columns.map((seatIndexes, i) => (
          <View key={i} style={[styles.cell, styles.col, styles.noPadding]}>
            {seatIndexes.map((seatIndex) => renderCell(players[seatIndex]))}
          </View>
        ))}
      </View>
    );
  }

  const rowSizes = PLAYER_ROW_LAYOUT[players.length] ?? [players.length];
  const rows = chunkByRows(players, rowSizes);

  return (
    <View style={styles.col}>
      {rows.map((row, i) => (
        <View key={i} style={styles.row}>
          {row.map(renderCell)}
        </View>
      ))}
    </View>
  );
}
