import { BlurView } from "expo-blur";
import React, { useEffect, useState } from "react";
import { Animated, Modal, Pressable, ScrollView, Text, View } from "react-native";

import { ColorSwatchPicker } from "@/components/player/ColorSwatchPicker";
import { CommanderArtBackground } from "@/components/player/CommanderArtBackground";
import { CommanderArtPicker } from "@/components/player/CommanderArtPicker";
import { CounterTracker } from "@/components/player/CounterTracker";
import { LandReminderButton } from "@/components/player/LandReminderButton";
import { LAND_REMINDER_SIZE } from "@/components/player/LandReminderButton/styles";
import { LifeCounter } from "@/components/player/LifeCounter";
import { ManaTracker } from "@/components/player/ManaTracker";
import { PlayerExtras } from "@/components/player/PlayerExtras";
import { PlayerExtrasModal } from "@/components/player/PlayerExtras/types";
import { TurnButton } from "@/components/player/TurnButton";
import { useElementSize } from "@/hooks/useElementSize";
import { usePanelSwipe } from "@/hooks/usePanelSwipe";
import { useResponsive } from "@/hooks/useResponsive";
import { LETHAL_COMMANDER_DAMAGE } from "@/constants/defaults";
import { commanderDamageSummary } from "@/utils/players";
import { NO_BROWSER_GESTURES } from "@/utils/webGestures";
import { modalCardSize, styles } from "./styles";
import { PlayerCardProps } from "./types";

/** Abaixo desta largura (px) o card esconde o atalho de contadores do cabeçalho. */
const COMPACT_CARD_WIDTH = 170;

const MODAL_TITLES: Record<PlayerExtrasModal, string> = {
  counters: "Contadores",
  mana: "Mana",
  color: "Cor do jogador",
  commander: "Arte do commander",
};

export function PlayerCard({
  player,
  opponents,
  rotation,
  isFirstPlayer,
  isSpinHighlight,
  isActiveTurn,
  isEliminated,
  turnNumber,
  turnSeconds,
  onAdvanceTurn,
  showLandReminder,
  landPlayed,
  onMarkLandPlayed,
  onAdjustLife,
  lifeLockLabel,
  onSetColor,
  onSetCommanderArts,
  onAdjustCommanderDamage,
  onAdjustPoison,
  onAdjustMana,
  onResetMana,
  onAddCounter,
  onAdjustCounter,
  onRemoveCounter,
}: PlayerCardProps) {
  const [openModal, setOpenModal] = useState<PlayerExtrasModal | null>(null);
  const swipe = usePanelSwipe(rotation);
  const screen = useResponsive();
  const modalSize = modalCardSize(screen.width, screen.height, rotation);

  // a cor do jogador continua no fundo enquanto a arte carrega (ou se falhar) e na borda do painel
  const commanderArts = player.commanderArts ?? [];
  const hasArt = commanderArts.length > 0;

  // dano de comandante separado por oponente (cada commander tem o próprio limite de 21)
  const commanderDamage = commanderDamageSummary(opponents);

  const cardSize = useElementSize();
  const { setSize } = swipe;
  const cardWidth = cardSize.size?.width ?? 0;
  const cardHeight = cardSize.size?.height ?? 0;
  useEffect(() => setSize({ width: cardWidth, height: cardHeight }), [cardWidth, cardHeight, setSize]);
  // card estreito (ex: retrato com 4+ jogadores): esconde o atalho "⚔ ›" pra sobrar espaço às iniciais; o swipe continua
  const isCompact = cardWidth > 0 && cardWidth < COMPACT_CARD_WIDTH;

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: player.color },
        hasArt && [styles.cardWithArt, { borderColor: player.color }],
        isActiveTurn && styles.cardActiveTurn,
        isEliminated && styles.cardEliminated,
      ]}
    >
      <CommanderArtBackground arts={commanderArts} />

      <View
        ref={cardSize.ref}
        style={[styles.scrim, hasArt && styles.scrimWithArt, NO_BROWSER_GESTURES]}
        onLayout={cardSize.onLayout}
        {...swipe.panHandlers}
      >
        <Animated.View
          style={[styles.pager, { width: swipe.width * 2, transform: [{ translateX: swipe.translateX }] }]}
        >
          <View style={[styles.page, { width: swipe.width }]}>
            <PlayerExtras
              poison={player.poison}
              customCounters={player.customCounters}
              opponents={opponents}
              onAdjustCommanderDamage={onAdjustCommanderDamage}
              onAdjustPoison={onAdjustPoison}
              onAdjustCounter={onAdjustCounter}
              onOpenModal={setOpenModal}
              onBack={swipe.showLife}
              scrollRef={swipe.scrollRef}
              onScroll={swipe.onScroll}
            />
          </View>

          <View style={[styles.page, { width: swipe.width }]}>
            {/* iniciais no centro; o botão de busca fica sempre num canto entre painéis (getSearchFabLeft) */}
            <View style={[styles.header, isCompact && styles.headerCompact]}>
              {isCompact ? null : (
                <View style={styles.headerSide}>
                  <Pressable
                    style={styles.extrasHint}
                    onPress={swipe.showExtras}
                    hitSlop={8}
                    accessibilityLabel="Abrir contadores e dano de comandante"
                  >
                    <Text style={styles.extrasHintText}>⚔ ›</Text>
                  </Pressable>
                </View>
              )}
              <View style={styles.initialsBadge}>
                <Text style={styles.initials} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
                  {player.name}
                </Text>
              </View>
              {isCompact ? (
                isFirstPlayer ? <Text style={styles.firstPlayerBadge}>👑</Text> : null
              ) : (
                <View style={[styles.headerSide, styles.headerSideEnd]}>
                  {isFirstPlayer ? <Text style={styles.firstPlayerBadge}>👑</Text> : null}
                </View>
              )}
            </View>

            {isActiveTurn ? (
              <View style={[styles.turnRow, showLandReminder && styles.turnRowWithLand]}>
                {showLandReminder ? (
                  <LandReminderButton played={landPlayed ?? false} onPress={() => onMarkLandPlayed?.()} />
                ) : null}
                <View style={showLandReminder ? styles.turnButtonSlot : undefined}>
                  <TurnButton turnNumber={turnNumber ?? 1} turnSeconds={turnSeconds ?? 0} onPress={onAdvanceTurn} />
                </View>
                {/* espaço do mesmo tamanho à direita: o botão de turno continua centralizado no painel */}
                {showLandReminder ? <View style={{ width: LAND_REMINDER_SIZE }} /> : null}
              </View>
            ) : null}

            <View style={styles.lifeArea}>
              <LifeCounter
                life={player.life}
                onIncrement={onAdjustLife}
                onDecrement={(n) => onAdjustLife(-n)}
                lockLabel={lifeLockLabel}
              />
            </View>

            {player.poison > 0 || commanderDamage.length > 0 ? (
              <View style={styles.statusRow} pointerEvents="none">
                {player.poison > 0 ? <Text style={styles.statusBadge}>☠️ {player.poison}</Text> : null}
                {commanderDamage.map((source) => (
                  <Text
                    key={source.sourceId}
                    style={[
                      styles.statusBadge,
                      styles.commanderBadge,
                      { borderColor: source.color },
                      source.damage >= LETHAL_COMMANDER_DAMAGE && styles.commanderBadgeLethal,
                    ]}
                  >
                    ⚔ {source.name} {source.damage}
                  </Text>
                ))}
              </View>
            ) : null}
          </View>
        </Animated.View>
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

      <Modal visible={openModal !== null} transparent animationType="fade" onRequestClose={() => setOpenModal(null)}>
        <Pressable style={styles.modalBackdrop} onPress={() => setOpenModal(null)}>
          <Pressable
            style={[styles.modalCard, modalSize, { transform: [{ rotate: `${rotation}deg` }] }]}
            onPress={(event) => event.stopPropagation()}
          >
            {openModal ? (
              <View style={styles.modalHeader}>
                <View style={[styles.modalDot, { backgroundColor: player.color }]} />
                <Text style={styles.modalTitle}>
                  {MODAL_TITLES[openModal]} · {player.name}
                </Text>
              </View>
            ) : null}

            <ScrollView>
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
              {openModal === "commander" && (
                <CommanderArtPicker
                  value={commanderArts}
                  onChange={(arts) => {
                    onSetCommanderArts(arts);
                    setOpenModal(null);
                  }}
                />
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
