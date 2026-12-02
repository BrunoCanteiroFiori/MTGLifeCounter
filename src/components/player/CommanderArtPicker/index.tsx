import React, { useState } from "react";
import { ActivityIndicator, Pressable, Text, TextInput, View } from "react-native";

import { ScryfallImage } from "@/components/search/ScryfallImage";
import { colors } from "@/constants/theme";
import { CommanderArt, MAX_COMMANDERS } from "@/types/game";
import { ScryfallCard } from "@/types/scryfall";
import { extractArtCropUrl, searchCommanders } from "@/utils/scryfallApi";
import { styles } from "./styles";
import { CommanderArtPickerProps } from "./types";

const SLOT_LABELS = ["Commander", "Partner"];

function toCommanderArt(card: ScryfallCard): CommanderArt | null {
  const artUrl = extractArtCropUrl(card);
  return artUrl ? { cardName: card.card_faces?.[0]?.name ?? card.name, artUrl, artist: card.artist ?? null } : null;
}

/**
 * Busca o commander no Scryfall e escolhe a ilustração dele como fundo do painel.
 * Com partner (Partner, Friends Forever, Background...) cabe uma segunda arte, e o fundo fica dividido ao meio.
 */
export function CommanderArtPicker({ value, onChange }: CommanderArtPickerProps) {
  // qual espaço a busca preenche: 0 = commander, 1 = partner
  const [slot, setSlot] = useState(0);
  const [query, setQuery] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [cards, setCards] = useState<ScryfallCard[]>([]);
  const [error, setError] = useState<string | null>(null);

  const selectSlot = (nextSlot: number) => {
    setSlot(nextSlot);
    setCards([]);
    setError(null);
    setQuery("");
  };

  const handleSearch = async () => {
    if (isSearching) return;
    setIsSearching(true);
    setError(null);
    const result = await searchCommanders(query, slot > 0);
    setIsSearching(false);
    setCards(result.cards);
    setError(result.error);
  };

  const handlePick = (art: CommanderArt) => {
    const next = [...value];
    next[Math.min(slot, next.length)] = art;
    onChange(next);
  };

  const handleRemove = (index: number) => onChange(value.filter((_, artIndex) => artIndex !== index));

  const canAddPartner = value.length > 0 && value.length < MAX_COMMANDERS;

  return (
    <View style={styles.container}>
      {value.map((art, index) => (
        <View key={`${index}-${art.artUrl}`} style={[styles.current, slot === index && styles.currentActive]}>
          <ScryfallImage url={art.artUrl} style={styles.currentArt} resizeMode="cover" />
          <View style={styles.currentInfo}>
            <Text style={styles.slotLabel}>{SLOT_LABELS[index]}</Text>
            <Text style={styles.currentName} numberOfLines={2}>
              {art.cardName}
            </Text>
            {art.artist ? (
              <Text style={styles.artist} numberOfLines={1}>
                Arte: {art.artist}
              </Text>
            ) : null}
            <View style={styles.currentActions}>
              <Pressable style={styles.secondaryBtn} onPress={() => selectSlot(index)}>
                <Text style={styles.secondaryText}>Trocar</Text>
              </Pressable>
              <Pressable style={styles.removeBtn} onPress={() => handleRemove(index)}>
                <Text style={styles.removeText}>Remover</Text>
              </Pressable>
            </View>
          </View>
        </View>
      ))}

      {canAddPartner && slot < value.length ? (
        <Pressable style={styles.addPartnerBtn} onPress={() => selectSlot(value.length)}>
          <Text style={styles.addPartnerText}>＋ Adicionar partner</Text>
        </Pressable>
      ) : null}

      {value.length > 0 ? (
        <Text style={styles.slotHint}>
          {slot < value.length ? `Trocando: ${SLOT_LABELS[slot]}` : `Buscando: ${SLOT_LABELS[slot]}`}
        </Text>
      ) : null}

      <View style={styles.searchRow}>
        <TextInput
          style={styles.input}
          placeholder={slot > 0 ? "Nome do partner ou background" : "Nome do commander"}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          onSubmitEditing={handleSearch}
          returnKeyType="search"
          autoCorrect={false}
          autoCapitalize="none"
        />
        <Pressable
          style={[styles.searchBtn, isSearching && styles.searchBtnDisabled]}
          onPress={handleSearch}
          accessibilityLabel="Buscar commander"
        >
          {isSearching ? <ActivityIndicator size="small" color={colors.text} /> : <Text style={styles.searchText}>🔍</Text>}
        </Pressable>
      </View>

      {error ? <Text style={styles.error}>{error}</Text> : null}

      <View style={styles.grid}>
        {cards.map((card) => {
          const art = toCommanderArt(card);
          if (!art) return null;
          const isSelected = value[slot]?.artUrl === art.artUrl;
          return (
            <Pressable
              key={card.id}
              style={[styles.option, isSelected && styles.optionSelected]}
              onPress={() => handlePick(art)}
              accessibilityLabel={`Usar a arte de ${art.cardName}`}
            >
              <ScryfallImage url={art.artUrl} style={styles.optionArt} resizeMode="cover" />
              <Text style={styles.optionName} numberOfLines={1}>
                {art.cardName}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
