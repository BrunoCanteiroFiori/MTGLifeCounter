import React, { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";

import { Button } from "@/components/common/Button";
import { QrCode } from "@/components/common/QrCode";
import { colors } from "@/constants/theme";
import { useResponsive } from "@/hooks/useResponsive";
import { TableRoomNotice } from "@/hooks/useTableRoom";
import { SyncStatus } from "@/types/sync";
import { ROOM_CODE_LENGTH, ROOM_CODE_PATTERN, normalizeRoomCode, playerJoinUrl } from "@/utils/syncConfig";
import { styles } from "./styles";
import { SyncModalProps } from "./types";

const STATUS_LABEL: Record<SyncStatus, string> = {
  off: "Desligado",
  connecting: "Conectando...",
  online: "Conectado",
  offline: "Sem conexão, tentando de novo...",
};

const STATUS_COLOR: Record<SyncStatus, string> = {
  off: colors.textMuted,
  connecting: colors.accent,
  online: colors.success,
  offline: colors.danger,
};

const NOTICE_TEXT: Record<Exclude<TableRoomNotice, null>, string> = {
  closed: "A sala foi encerrada. Esta tela ficou com o último estado do jogo.",
  "closed-by-admin": "Sala encerrada pelo administrador. Esta tela ficou com o último estado do jogo.",
  "room-not-found": "Essa sala não existe (ou já expirou). Confira o código.",
  replaced: "Esta sala foi aberta como mesa em outra aba ou janela deste aparelho. Esta tela saiu dela e ficou com o último estado.",
  lost: "O servidor perdeu a sala e esta tela não tinha a partida guardada. Começa um jogo novo aqui.",
};

const QR_MAX_SIZE = 220;

/**
 * Sala vista da tela de mesa: cria (ou abre pelo código) a sala, mostra o código/QR pros celulares e quem está em cada
 * lugar. Na sala o jogo é o do servidor: esta tela pode sair (fica com o último estado) e os celulares seguem.
 */
export function SyncModal({ room, players, onClose, onJoinAsPlayer, onCreatePhoneRoom, creatingPhoneRoom, phoneRoomError }: SyncModalProps) {
  const screen = useResponsive();
  const [copied, setCopied] = useState(false);
  const [typedCode, setTypedCode] = useState("");
  const [confirmClose, setConfirmClose] = useState(false);
  const busy = creatingPhoneRoom || room.creating;
  const link = room.code ? playerJoinUrl(room.code) : null;
  const qrSize = Math.min(QR_MAX_SIZE, screen.width - 96, screen.height * 0.4);
  const canCopy = Platform.OS === "web" && typeof navigator !== "undefined" && !!navigator.clipboard;

  const copyLink = () => {
    if (!link || !canCopy) return;
    navigator.clipboard.writeText(link).then(
      () => setCopied(true),
      () => setCopied(false)
    );
  };

  const phones = room.peers.filter((peer) => !peer.table);
  const phonesOn = (playerId: string) => phones.filter((peer) => peer.playerId === playerId).length;
  const phonesWithoutSeat = phones.filter(
    (peer) => !peer.playerId || !players.some((player) => player.id === peer.playerId)
  ).length;
  // outras telas de mesa na mesma sala (ex: TV e notebook)
  const otherTables = room.peers.filter((peer) => peer.table && peer.clientId !== room.clientId).length;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
          <ScrollView contentContainerStyle={styles.content}>
            <View>
              <Text style={styles.title}>📱 Contador no celular</Text>
              <Text style={styles.subtitle}>
                Cada jogador acompanha e mexe no próprio painel pelo celular. A partida fica no servidor: o que mudar em
                qualquer aparelho aparece em todos, e a sala segue mesmo se esta tela sair.
              </Text>
            </View>

            {room.notice ? <Text style={styles.notice}>{NOTICE_TEXT[room.notice]}</Text> : null}

            {!room.active ? (
              <>
                {/* celular: o padrão é jogar nele, não virar a mesa (aparelho no centro da mesa) */}
                <View style={styles.choice}>
                  <Text style={styles.choiceTitle}>Jogar com este celular</Text>
                  <Text style={styles.subtitle}>
                    Cria uma sala com este jogo e abre o seu painel aqui. Os outros entram pelo código ou QR, cada um no
                    próprio celular.
                  </Text>
                  <Button
                    variant={screen.isMobile ? "primary" : "secondary"}
                    label={creatingPhoneRoom ? "Criando a sala..." : "Criar sala e jogar neste celular"}
                    disabled={busy}
                    onPress={onCreatePhoneRoom}
                  />
                  {phoneRoomError ? <Text style={styles.subtitle}>{phoneRoomError}</Text> : null}
                </View>
                <View style={styles.choice}>
                  <Text style={styles.choiceTitle}>Este aparelho é a mesa</Text>
                  <Text style={styles.subtitle}>
                    Fica no centro mostrando todos os painéis (tablet, notebook, TV) e pode mexer em qualquer um.
                  </Text>
                  <Button
                    variant={screen.isMobile ? "secondary" : "primary"}
                    label={room.creating ? "Criando a sala..." : "Criar sala com esta tela de mesa"}
                    disabled={busy}
                    onPress={() => {
                      room.clearNotice();
                      room.create();
                    }}
                  />
                  {room.createError ? <Text style={styles.subtitle}>{room.createError}</Text> : null}
                  <Text style={styles.subtitle}>Ou abra aqui uma sala que já existe:</Text>
                  <View style={styles.openRow}>
                    <TextInput
                      style={styles.codeInput}
                      value={typedCode}
                      onChangeText={(text) => setTypedCode(normalizeRoomCode(text))}
                      autoCapitalize="characters"
                      autoCorrect={false}
                      maxLength={ROOM_CODE_LENGTH}
                      placeholder="ABCD"
                      placeholderTextColor={colors.textMuted}
                      accessibilityLabel="Código da sala"
                    />
                    <Button
                      variant="secondary"
                      label="Abrir como mesa"
                      disabled={busy || !ROOM_CODE_PATTERN.test(typedCode)}
                      onPress={() => room.open(typedCode)}
                    />
                  </View>
                </View>
                <View style={styles.buttons}>
                  <Button variant="secondary" label="Fechar" onPress={onClose} />
                </View>
                <Pressable accessibilityRole="link" onPress={onJoinAsPlayer} hitSlop={8}>
                  <Text style={styles.joinLink}>
                    Vai jogar com este aparelho numa sala que já existe? Entrar como jogador
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.statusRow}>
                  <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[room.status] }]} />
                  <Text style={styles.statusText}>
                    {STATUS_LABEL[room.status]}
                    {room.pendingCount > 0 ? ` · ${room.pendingCount} mudança(s) daqui esperando a conexão` : ""}
                  </Text>
                </View>
                {room.active && !room.state ? <Text style={styles.subtitle}>Buscando a partida no servidor...</Text> : null}

                {room.code ? (
                  <View style={styles.roomRow}>
                    {link ? <QrCode value={link} size={qrSize} /> : null}
                    <View style={styles.roomInfo}>
                      <Text style={styles.codeLabel}>Código da sala</Text>
                      <Text style={styles.code} selectable>
                        {room.code}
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
                ) : (
                  <Text style={styles.subtitle}>Criando a sala...</Text>
                )}

                <Text style={styles.sectionLabel}>Celulares em cada lugar</Text>
                <View style={styles.seats}>
                  {players.map((player) => {
                    const count = phonesOn(player.id);
                    return (
                      <View key={player.id} style={[styles.seat, { borderColor: player.color }]}>
                        <Text style={styles.seatName} numberOfLines={1}>
                          {player.name}
                        </Text>
                        <Text style={[styles.seatPhone, count === 0 && styles.seatPhoneOff]}>
                          📱{count > 1 ? ` ×${count}` : ""}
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

                {otherTables > 0 ? (
                  <Text style={styles.subtitle}>
                    {otherTables === 1 ? "Outra tela de mesa também está na sala." : `Outras ${otherTables} telas de mesa estão na sala.`}
                  </Text>
                ) : null}

                {confirmClose ? (
                  <>
                    <Text style={styles.notice}>
                      Encerrar a sala pra todos? Os celulares saem dela e esta tela fica com o último estado do jogo.
                    </Text>
                    <View style={styles.buttons}>
                      <Button variant="secondary" label="Cancelar" onPress={() => setConfirmClose(false)} />
                      <Button
                        variant="danger"
                        label="Sim, encerrar pra todos"
                        disabled={room.status !== "online"}
                        onPress={() => {
                          if (room.closeForAll()) {
                            setConfirmClose(false);
                            onClose();
                          }
                        }}
                      />
                    </View>
                  </>
                ) : (
                  <>
                    {/* sair não acaba com a sala: os celulares seguem, e esta tela volta pelo código quando quiser */}
                    <Text style={styles.subtitle}>
                      "Sair da sala" tira só esta tela: o jogo continua no servidor e nos celulares, e ela fica com o
                      último estado. Pra voltar, abra a sala de novo pelo código.
                    </Text>
                    <View style={styles.buttons}>
                      <Button variant="danger" label="Encerrar sala pra todos" onPress={() => setConfirmClose(true)} />
                      <Button
                        variant="secondary"
                        label="Sair da sala"
                        onPress={() => {
                          room.leave();
                          onClose();
                        }}
                      />
                      <Button variant="primary" label="Pronto" onPress={onClose} />
                    </View>
                  </>
                )}
              </>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
