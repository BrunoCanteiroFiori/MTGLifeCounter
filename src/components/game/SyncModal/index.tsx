import React, { useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";

import { Button } from "@/components/common/Button";
import { QrCode } from "@/components/common/QrCode";
import { colors } from "@/constants/theme";
import { useResponsive } from "@/hooks/useResponsive";
import { SyncStatus } from "@/types/sync";
import { playerJoinUrl } from "@/utils/syncConfig";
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

const QR_MAX_SIZE = 220;

/** Mesa central: cria a sala, mostra o código/QR pros celulares e quem já está conectado em cada lugar. */
export function SyncModal({ sync, players, onClose, onJoinAsPlayer, onCreatePhoneRoom, creatingPhoneRoom, phoneRoomError }: SyncModalProps) {
  const screen = useResponsive();
  const [copied, setCopied] = useState(false);
  const link = sync.code ? playerJoinUrl(sync.code) : null;
  const qrSize = Math.min(QR_MAX_SIZE, screen.width - 96, screen.height * 0.4);
  const canCopy = Platform.OS === "web" && typeof navigator !== "undefined" && !!navigator.clipboard;

  const copyLink = () => {
    if (!link || !canCopy) return;
    navigator.clipboard.writeText(link).then(
      () => setCopied(true),
      () => setCopied(false)
    );
  };

  const phonesOn = (playerId: string) => sync.peers.filter((peer) => peer.playerId === playerId).length;
  const phonesWithoutSeat = sync.peers.filter(
    (peer) => !peer.playerId || !players.some((player) => player.id === peer.playerId)
  ).length;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose}>
        <Pressable style={styles.card} onPress={(event) => event.stopPropagation()}>
          <ScrollView contentContainerStyle={styles.content}>
            <View>
              <Text style={styles.title}>📱 Contador no celular</Text>
              <Text style={styles.subtitle}>
                Cada jogador acompanha e mexe no próprio painel pelo celular. O que mudar lá aparece aqui na mesa, e o
                que mudar aqui aparece lá.
              </Text>
            </View>

            {!sync.active ? (
              <>
                {/* celular: o padrão é jogar nele, não virar a mesa (aparelho no centro da mesa) */}
                <View style={styles.choice}>
                  <Text style={styles.choiceTitle}>Jogar com este celular</Text>
                  <Text style={styles.subtitle}>
                    Cria uma sala sem mesa com este jogo e abre o seu painel aqui. Os outros entram pelo código ou QR, cada um
                    no próprio celular.
                  </Text>
                  <Button
                    variant={screen.isMobile ? "primary" : "secondary"}
                    label={creatingPhoneRoom ? "Criando a sala..." : "Criar sala e jogar neste celular"}
                    disabled={creatingPhoneRoom}
                    onPress={onCreatePhoneRoom}
                  />
                  {phoneRoomError ? <Text style={styles.subtitle}>{phoneRoomError}</Text> : null}
                </View>
                <View style={styles.choice}>
                  <Text style={styles.choiceTitle}>Este aparelho é a mesa</Text>
                  <Text style={styles.subtitle}>Fica no centro mostrando todos os painéis (tablet, notebook, TV).</Text>
                  <Button
                    variant={screen.isMobile ? "secondary" : "primary"}
                    label="Criar sala com este aparelho de mesa"
                    disabled={creatingPhoneRoom}
                    onPress={sync.start}
                  />
                </View>
                <View style={styles.buttons}>
                  <Button variant="secondary" label="Fechar" onPress={onClose} />
                </View>
                <Pressable accessibilityRole="link" onPress={onJoinAsPlayer} hitSlop={8}>
                  <Text style={styles.joinLink}>
                    Já tem uma sala? Entrar com o código
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.statusRow}>
                  <View style={[styles.statusDot, { backgroundColor: STATUS_COLOR[sync.status] }]} />
                  <Text style={styles.statusText}>{STATUS_LABEL[sync.status]}</Text>
                </View>

                {sync.code ? (
                  <View style={styles.roomRow}>
                    {link ? <QrCode value={link} size={qrSize} /> : null}
                    <View style={styles.roomInfo}>
                      <Text style={styles.codeLabel}>Código da sala</Text>
                      <Text style={styles.code} selectable>
                        {sync.code}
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

                {/* a mesa pode sair sem acabar com a sala: os celulares seguem sozinhos, com o mesmo código */}
                <Text style={styles.subtitle}>
                  Vai desligar a mesa? "Deixar com os celulares" mantém a sala e o jogo como estão: cada celular segue
                  sozinho, e qualquer um pode começar jogo novo ou sortear o 1º.
                </Text>
                <View style={styles.buttons}>
                  <Button variant="danger" label="Encerrar sala" onPress={sync.stop} />
                  <Button
                    variant="secondary"
                    label="Deixar com os celulares"
                    disabled={sync.status !== "online"}
                    onPress={() => {
                      if (sync.handOff()) onClose();
                    }}
                  />
                  <Button variant="primary" label="Pronto" onPress={onClose} />
                </View>
              </>
            )}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
