import React from "react";
import { Image, View } from "react-native";

import { useScryfallImageUri } from "@/hooks/useScryfallImageUri";
import { CommanderArt } from "@/types/game";
import { styles } from "./styles";
import { CommanderArtBackgroundProps } from "./types";

function ArtSlice({ art }: { art: CommanderArt }) {
  // no nativo a imagem vem do cache local; até lá (ou se falhar) aparece a cor do jogador por baixo
  const { uri } = useScryfallImageUri(art.artUrl);
  if (!uri) return <View style={styles.slice} />;
  return <Image source={{ uri }} style={styles.slice} resizeMode="cover" accessibilityLabel={`Arte de ${art.cardName}`} />;
}

/** Fundo do painel: a arte do commander, ou as duas lado a lado quando há partner. */
export function CommanderArtBackground({ arts }: CommanderArtBackgroundProps) {
  if (arts.length === 0) return null;
  return (
    <View style={styles.container} pointerEvents="none">
      {arts.map((art, index) => (
        <React.Fragment key={`${index}-${art.artUrl}`}>
          {index > 0 ? <View style={styles.divider} /> : null}
          <ArtSlice art={art} />
        </React.Fragment>
      ))}
    </View>
  );
}
