import React from "react";
import { View } from "react-native";

import { useElementSize } from "@/hooks/useElementSize";
import { styles } from "./styles";
import { RotatedViewProps } from "./types";

/**
 * Gira o conteúdo para ficar de frente pra quem está sentado daquele lado.
 * Em 90°/270° o conteúdo é montado com largura e altura trocadas e girado no centro,
 * assim ocupa exatamente a área da célula depois de girar (remedido ao girar a tela).
 */
export function RotatedView({ rotation, children }: RotatedViewProps) {
  const { ref, size: box, onLayout } = useElementSize();

  if (rotation === 0) return <View style={styles.container}>{children}</View>;

  if (rotation === 180) {
    return (
      <View style={styles.container}>
        <View style={[styles.content, { transform: [{ rotate: "180deg" }] }]}>{children}</View>
      </View>
    );
  }

  return (
    <View ref={ref} style={styles.container} onLayout={onLayout}>
      {box ? (
        <View
          style={[
            styles.rotated,
            {
              width: box.height,
              height: box.width,
              left: (box.width - box.height) / 2,
              top: (box.height - box.width) / 2,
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
