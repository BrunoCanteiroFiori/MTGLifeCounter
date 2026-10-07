import React, { useState } from "react";
import { ActivityIndicator, Image, Text, View } from "react-native";

import { colors } from "@/constants/theme";
import { useScryfallImageUri } from "@/hooks/useScryfallImageUri";
import { styles } from "./styles";
import { ScryfallImageProps } from "./types";

export function ScryfallImage({ url, style, resizeMode }: ScryfallImageProps) {
  const { uri, error } = useScryfallImageUri(url);
  const [renderError, setRenderError] = useState<{ uri: string; message: string } | null>(null);

  const message = error ?? (uri && renderError?.uri === uri ? renderError.message : null);
  if (message) {
    return (
      <View style={[style, styles.placeholder, styles.failed]}>
        <Text style={styles.failedText} numberOfLines={5}>
          {message}
        </Text>
      </View>
    );
  }

  if (!uri) {
    return (
      <View style={[style, styles.placeholder, styles.loading]}>
        <ActivityIndicator size="small" color={colors.textMuted} />
      </View>
    );
  }

  return (
    <Image
      source={{ uri }}
      style={style}
      resizeMode={resizeMode}
      onError={(e) => {
        const detail = e.nativeEvent?.error ?? "erro desconhecido";
        // eslint-disable-next-line no-console
        console.warn(`[ScryfallImage] <Image> não renderizou ${url}: ${detail}`);
        setRenderError({ uri, message: `Imagem não renderizou: ${detail}` });
      }}
    />
  );
}
