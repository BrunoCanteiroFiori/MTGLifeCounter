import { ImageResizeMode, ImageStyle, StyleProp } from "react-native";

export interface ScryfallImageProps {
  url: string | null;
  style?: StyleProp<ImageStyle>;
  resizeMode?: ImageResizeMode;
}
