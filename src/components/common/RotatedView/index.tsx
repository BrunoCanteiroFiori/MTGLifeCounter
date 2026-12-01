import React from "react";
import { View } from "react-native";

import { styles } from "./styles";
import { RotatedViewProps } from "./types";

/**
 * Gira o conteúdo para ficar de frente pra quem está sentado daquele lado.
 * Em 90°/270° o conteúdo é montado com largura e altura trocadas e girado no centro,
 * assim ocupa exatamente a área da célula depois de girar. O tamanho vem pronto de fora
 * (calculado a partir da grade) porque medir a própria célula no web falhava ao remontar.
 */
export function RotatedView({ rotation, size, children }: RotatedViewProps) {
  if (rotation === 0) return <View style={styles.container}>{children}</View>;

  if (rotation === 180) {
    return (
      <View style={styles.container}>
        <View style={[styles.content, { transform: [{ rotate: "180deg" }] }]}>{children}</View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {size ? (
        <View
          style={[
            styles.rotated,
            {
              width: size.height,
              height: size.width,
              left: (size.width - size.height) / 2,
              top: (size.height - size.width) / 2,
              transform: [{ rotate: `${rotation}deg` }],
            },
          ]}
        >
          {children}
        </View>
      ) : null}
    </View>
  );
}
