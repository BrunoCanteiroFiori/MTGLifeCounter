import React from "react";
import { View } from "react-native";

import { PLAYER_COLUMN_LAYOUT, PLAYER_ROW_LAYOUT } from "@/constants/layout";
import { Player } from "@/types/game";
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
  const columns = PLAYER_COLUMN_LAYOUT[players.length];

  if (columns) {
    return (
      <View style={styles.row}>
        {columns.map((seatIndexes, i) => (
          <View key={i} style={[styles.cell, styles.col]}>
            {seatIndexes.map((seatIndex) => (
              <View key={players[seatIndex].id} style={styles.cell}>
                {renderCard(players[seatIndex])}
              </View>
            ))}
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
          {row.map((player) => (
            <View key={player.id} style={styles.cell}>
              {renderCard(player)}
            </View>
          ))}
        </View>
      ))}
    </View>
  );
}
