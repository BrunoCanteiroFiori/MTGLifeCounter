import React, { useEffect, useRef } from "react";
import { Pressable, ScrollView, ScrollViewInstance, Text, View, ViewInstance } from "react-native";

import { ScryfallImage } from "@/components/search/ScryfallImage";
import { THUMB_GAP, THUMB_WIDTH } from "@/constants/layout";
import { calculateCenteredScrollOffset } from "@/utils/carouselScroll";
import { extractImageUrl, extractThumbnailUrl } from "@/utils/scryfallApi";
import { styles } from "./styles";
import { TokenCarouselProps } from "./types";

const THUMB_STEP = THUMB_WIDTH + THUMB_GAP;

export function TokenCarousel({ cards, selectedIndex, onChangeIndex, maxImageHeight }: TokenCarouselProps) {
  const thumbViewportRef = useRef<ViewInstance>(null);
  const thumbScrollRef = useRef<ScrollViewInstance>(null);
  const thumbContentWidth = cards.length * THUMB_STEP;

  // measure em vez de onLayout: no web o onLayout não dispara dentro do Modal
  useEffect(() => {
    thumbViewportRef.current?.measure((_x, _y, viewportWidth) => {
      if (!viewportWidth) return;
      const x = calculateCenteredScrollOffset(selectedIndex, THUMB_WIDTH, THUMB_STEP, viewportWidth, thumbContentWidth);
      thumbScrollRef.current?.scrollTo({ x, animated: true });
    });
  }, [selectedIndex, thumbContentWidth]);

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
            <ScryfallImage
              url={imageUrl}
              style={[styles.cardImage, maxImageHeight !== undefined && { maxHeight: maxImageHeight }]}
              resizeMode="contain"
            />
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
        <View ref={thumbViewportRef} style={styles.thumbViewport}>
          <ScrollView ref={thumbScrollRef} horizontal showsHorizontalScrollIndicator={false} style={styles.thumbRow}>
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
                  <ScryfallImage url={thumbUrl} style={styles.thumbImage} resizeMode="cover" />
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      )}
    </View>
  );
}
