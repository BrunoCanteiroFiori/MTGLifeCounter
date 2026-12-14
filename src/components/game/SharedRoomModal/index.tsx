import React, { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/common/Button";
import { QrCode } from "@/components/common/QrCode";
import { useResponsive } from "@/hooks/useResponsive";
import { playerJoinUrl } from "@/utils/syncConfig";
import { styles } from "./styles";
import { SharedRoomModalProps } from "./types";

const QR_MAX_SIZE = 200;

/**
 * Menu da sala, no celular: código/QR pra chamar os outros, quem está em cada lugar, novo jogo, sortear o 1º jogador
 * e encerrar a sala pra todos (com confirmação). Qualquer aparelho da sala pode usar.
 */
export function SharedRoomModal({
  code,
  players,
  peers,
  clientId,
  gameInProgress,
  onNewGame,
  onSpinFirstPlayer,
  onLeave,
  canCloseForAll,
  onCloseForAll,
  onClose,
}: SharedRoomModalProps) {
  const [confirmClose, setConfirmClose] = useState(false);
  const screen = useResponsive();
  const [copied, setCopied] = useState(false);
  const link = playerJoinUrl(code);
  const qrSize = Math.min(QR_MAX_SIZE, screen.width - 96, screen.height * 0.35);
  const canCopy = Platform.OS === "web" && typeof navigator !== "undefined" && !!navigator.clipboard;

  const copyLink = () => {
    if (!link || !canCopy) return;
    navigator.clipboard.writeText(link).then(
      () => setCopied(true),
      () => setCopied(false)
    );
  };

  const phones = peers.filter((peer) => !peer.table);
  const tables = peers.length - phones.length;
  const phonesOn = (playerId: string) => phones.filter((peer) => peer.playerId === playerId);
  const phonesWithoutSeat = phones.filter((peer) => !peer.playerId || !players.some((player) => player.id === peer.playerId)).length;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
          <ScrollView contentContainerStyle={styles.content}>
            <View>
              <Text style={styles.title}>Sala {code}</Text>
              <Text style={styles.subtitle}>
                Cada celular cuida do próprio painel e todos veem a mesma partida, guardada no servidor. Chame os outros
                com o código ou o QR.
              </Text>
              <Text style={styles.subtitle}>
                {tables === 0 ? "Sem tela de mesa agora." : tables === 1 ? "🖥️ Tela de mesa conectada." : `🖥️ ${tables} telas de mesa conectadas.`}
              </Text>
            </View>

            <View style={styles.roomRow}>
              {link ? <QrCode value={link} size={qrSize} /> : null}
              <View style={styles.roomInfo}>
                <Text style={styles.codeLabel}>Código da sala</Text>
                <Text style={styles.code} selectable>
                  {code}
                </Text>
                {link ? (
                  <Text style={styles.link} selectable>
                    {link}
                  </Text>
                ) : null}
                {canCopy && link ? (
                  <Button variant="secondary" label={copied ? "✓ Link copiado" : "Copiar link"} onPress={copyLink} />
                ) : null}
              </View>
            </View>

            <Text style={styles.sectionLabel}>Celulares em cada lugar</Text>
            <View style={styles.seats}>
              {players.map((player) => {
                const phones = phonesOn(player.id);
                const mine = phones.some((peer) => peer.clientId === clientId);
                return (
                  <View key={player.id} style={[styles.seat, { borderColor: player.color }]}>
                    <Text style={styles.seatName} numberOfLines={1}>
                      {player.name}
                    </Text>
                    {mine ? <Text style={styles.seatMine}>você</Text> : null}
                    <Text style={[styles.seatPhone, phones.length === 0 && styles.seatPhoneOff]}>
                      📱{phones.length > 1 ? ` ×${phones.length}` : ""}
                    </Text>
                  </View>
                );
              })}
            </View>
            {phonesWithoutSeat > 0 ? (
              <Text style={styles.subtitle}>
                {phonesWithoutSeat === 1
                  ? "1 celular entrou e ainda está escolhendo o lugar."
                  : `${phonesWithoutSeat} celulares entraram e ainda estão escolhendo o lugar.`}
              </Text>
            ) : null}

            <View style={styles.buttons}>
              <Button
                variant="secondary"
                label="🎲 Sortear 1º"
                // igual à mesa: sorteio só antes de a partida começar
                disabled={gameInProgress}
                onPress={onSpinFirstPlayer}
              />
              <Button variant="secondary" label="Novo jogo" onPress={onNewGame} />
            </View>
            {confirmClose ? (
              <>
                <Text style={styles.subtitle}>Encerrar a sala pra todos? Todos os aparelhos saem dela.</Text>
                <View style={styles.buttons}>
                  <Button variant="secondary" label="Cancelar" onPress={() => setConfirmClose(false)} />
                  <Button variant="danger" label="Sim, encerrar pra todos" disabled={!canCloseForAll} onPress={onCloseForAll} />
                </View>
              </>
            ) : (
              <View style={styles.buttons}>
                <Button variant="ghost" label="Encerrar pra todos" onPress={() => setConfirmClose(true)} />
                <Button variant="ghost" label="Sair da sala" onPress={onLeave} />
                <Button variant="primary" label="Pronto" onPress={onClose} />
              </View>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
