import React, { useLayoutEffect, useRef, useState } from "react";
import { LayoutChangeEvent, View, ViewInstance } from "react-native";

import { styles } from "./styles";
import { RotatedViewProps } from "./types";

/**
 * Gira o conteúdo para ficar de frente pra quem está sentado daquele lado.
 * Em 90°/270° o conteúdo é montado com largura e altura trocadas e girado no centro,
 * assim ocupa exatamente a área da célula depois de girar.
 */
export function RotatedView({ rotation, children }: RotatedViewProps) {
  const [box, setBox] = useState<{ width: number; height: number } | null>(null);
  const containerRef = useRef<ViewInstance>(null);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setBox({ width, height });
  };

  // no web o onLayout às vezes não dispara ao remontar a grade (ex: trocar o nº de jogadores):
  // mede uma vez ao montar pra não deixar a célula vazia
  useLayoutEffect(() => {
    if (rotation !== 90 && rotation !== 270) return;
    containerRef.current?.measure((_x, _y, width, height) => {
      if (width > 0 && height > 0) setBox({ width, height });
    });
  }, [rotation]);

  if (rotation === 0) return <View style={styles.container}>{children}</View>;

  if (rotation === 180) {
    return (
      <View style={styles.container}>
        <View style={[styles.content, { transform: [{ rotate: "180deg" }] }]}>{children}</View>
      </View>
    );
  }

  return (
    <View ref={containerRef} style={styles.container} onLayout={handleLayout}>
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
