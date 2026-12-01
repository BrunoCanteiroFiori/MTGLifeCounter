import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { GameProvider } from "@/context/GameContext";
import { colors } from "@/constants/theme";
import { useClearImageCacheOnStart } from "@/hooks/useClearImageCacheOnStart";
import { useImmersiveMode } from "@/hooks/useImmersiveMode";

export default function RootLayout() {
  useImmersiveMode();
  useClearImageCacheOnStart();

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <GameProvider>
          <StatusBar style="light" hidden />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.background },
            }}
          />
        </GameProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}
