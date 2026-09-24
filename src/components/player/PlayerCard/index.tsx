import { BlurView } from "expo-blur";
import React, { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { CommanderDamageTracker } from "@/components/player/CommanderDamageTracker";
import { ColorSwatchPicker } from "@/components/player/ColorSwatchPicker";
import { CounterTracker } from "@/components/player/CounterTracker";
import { LifeCounter } from "@/components/player/LifeCounter";
import { ManaTracker } from "@/components/player/ManaTracker";
import { formatMinutesSeconds } from "@/utils/formatTime";
import { styles } from "./styles";
import { PlayerCardProps } from "./types";

type ModalKind = "commander" | "counters" | "mana" | "color" | null;

const MODAL_TITLES: Record<Exclude<ModalKind, null>, string> = {
  commander: "Dano de comandante",
  counters: "Contadores",
  mana: "Mana",
  color: "Cor do jogador",
};

export function PlayerCard({
  player,
  opponents,
  isFirstPlayer,
  isSpinHighlight,
  isActiveTurn,
  isEliminated,
  turnNumber,
  turnSeconds,
  onAdvanceTurn,
  onAdjustLife,
  onRenamePlayer,
  onSetColor,
  onAdjustCommanderDamage,
  onAdjustPoison,
  onAdjustMana,
  onResetMana,
  onAddCounter,
  onAdjustCounter,
  onRemoveCounter,
}: PlayerCardProps) {
  const [openModal, setOpenModal] = useState<ModalKind>(null);

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: player.color },
        isActiveTurn && styles.cardActiveTurn,
        isEliminated && styles.cardEliminated,
      ]}
    >
      <View style={styles.scrim}>
        <View style={styles.header}>
          <TextInput style={styles.nameInput} value={player.name} onChangeText={onRenamePlayer} />
          {isFirstPlayer ? <Text style={styles.firstPlayerBadge}>👑</Text> : null}
        </View>

        {isActiveTurn ? (
          <Pressable style={styles.turnBanner} onPress={onAdvanceTurn}>
            <Text style={styles.turnBannerText}>Turno: {turnNumber ?? 1}</Text>
            <Text style={styles.turnBannerTime}>{formatMinutesSeconds(turnSeconds ?? 0)}</Text>
          </Pressable>
        ) : null}

        <View style={styles.lifeArea}>
          <LifeCounter
            life={player.life}
            onIncrement={onAdjustLife}
            onDecrement={(n) => onAdjustLife(-n)}
          />
        </View>

        <View style={styles.iconRow}>
          <Pressable style={styles.iconBtn} onPress={() => setOpenModal("commander")}>
            <Text style={styles.iconText}>⚔️</Text>
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => setOpenModal("counters")}>
            <Text style={styles.iconText}>☠️</Text>
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => setOpenModal("mana")}>
            <Text style={styles.iconText}>💧</Text>
          </Pressable>
          <Pressable style={styles.iconBtn} onPress={() => setOpenModal("color")}>
            <Text style={styles.iconText}>🎨</Text>
          </Pressable>
        </View>
      </View>

      {isSpinHighlight ? (
        <View style={styles.spinBlur} pointerEvents="none">
          <BlurView intensity={90} tint="light" style={styles.spinBlur} />
          <View style={styles.spinTint} />
          <Text style={styles.spinDice}>🎲</Text>
        </View>
      ) : null}

      {isEliminated ? (
        <View style={styles.eliminatedBadge} pointerEvents="none">
          <Text style={styles.eliminatedText}>ELIMINADO</Text>
        </View>
      ) : null}

      <Modal
        visible={openModal !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setOpenModal(null)}
      >
        <Pressable style={styles.modalBackdrop} onPress={() => setOpenModal(null)}>
          <Pressable style={styles.modalCard} onPress={(e) => e.stopPropagation()}>
            {openModal ? <Text style={styles.modalTitle}>{MODAL_TITLES[openModal]}</Text> : null}

            <ScrollView>
              {openModal === "commander" && (
                <CommanderDamageTracker opponents={opponents} onAdjust={onAdjustCommanderDamage} />
              )}
              {openModal === "counters" && (
                <CounterTracker
                  poison={player.poison}
                  customCounters={player.customCounters}
                  onAdjustPoison={onAdjustPoison}
                  onAddCounter={onAddCounter}
                  onAdjustCounter={onAdjustCounter}
                  onRemoveCounter={onRemoveCounter}
                />
              )}
              {openModal === "mana" && (
                <ManaTracker mana={player.mana} onAdjust={onAdjustMana} onReset={onResetMana} />
              )}
              {openModal === "color" && (
                <ColorSwatchPicker
                  value={player.color}
                  onChange={(color) => {
                    onSetColor(color);
                    setOpenModal(null);
                  }}
                />
              )}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
