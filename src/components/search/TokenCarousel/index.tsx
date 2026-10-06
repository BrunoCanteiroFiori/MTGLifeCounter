import React from "react";
import { Image, Pressable, ScrollView, Text, View } from "react-native";

import { extractImageUrl, extractThumbnailUrl, scryfallImageSource } from "@/utils/scryfallApi";
import { styles } from "./styles";
import { TokenCarouselProps } from "./types";

export function TokenCarousel({ cards, selectedIndex, onChangeIndex, maxImageHeight }: TokenCarouselProps) {
  const card = cards[selectedIndex];
  if (!card) return null;

  const imageUrl = extractImageUrl(card);
  const atStart = selectedIndex <= 0;
  const atEnd = selectedIndex >= cards.length - 1;

  return (
    <View style={styles.container}>
      <View style={styles.imageRow}>
        {cards.length > 1 && (
          <Pressable
            style={[styles.arrowBtn, atStart && styles.arrowDisabled]}
            disabled={atStart}
            onPress={() => onChangeIndex(selectedIndex - 1)}
          >
            <Text style={styles.arrowText}>‹</Text>
          </Pressable>
        )}

        <View style={styles.imageWrapper}>
          {imageUrl && (
            <Image source={scryfallImageSource(imageUrl)} style={[styles.cardImage, maxImageHeight !== undefined && { maxHeight: maxImageHeight }]}
              resizeMode="contain" />
          )}
        </View>

        {cards.length > 1 && (
          <Pressable
            style={[styles.arrowBtn, atEnd && styles.arrowDisabled]}
            disabled={atEnd}
            onPress={() => onChangeIndex(selectedIndex + 1)}
          >
            <Text style={styles.arrowText}>›</Text>
          </Pressable>
        )}
      </View>

      {cards.length > 1 && (
        <Text style={styles.counter}>
          {selectedIndex + 1} / {cards.length} — {card.name}
        </Text>
      )}

      {cards.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.thumbRow}>
          {cards.map((c, index) => {
            const thumbUrl = extractThumbnailUrl(c);
            if (!thumbUrl) return null;
            const isSelected = index === selectedIndex;
            return (
              <Pressable
                key={c.id}
                onPress={() => onChangeIndex(index)}
                style={[styles.thumbWrapper, isSelected && styles.thumbWrapperSelected]}
              >
                <Image source={scryfallImageSource(thumbUrl)} style={styles.thumbImage} resizeMode="cover" />
              </Pressable>
            );
          })}
        </ScrollView>
      )}
    </View>
  );
}
