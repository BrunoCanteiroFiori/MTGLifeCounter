import React from "react";
import { View } from "react-native";

import { PLAYER_ROW_LAYOUT } from "@/constants/layout";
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
  if (players.length === 3) {
    return (
      <View style={styles.row}>
        <View style={styles.cell}>{renderCard(players[0])}</View>
        <View style={[styles.cell, styles.col]}>
          <View style={styles.cell}>{renderCard(players[1])}</View>
          <View style={styles.cell}>{renderCard(players[2])}</View>
        </View>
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
