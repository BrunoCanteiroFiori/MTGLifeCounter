import { ScryfallCard } from "@/types/scryfall";

export interface TokenCarouselProps {
  cards: ScryfallCard[];
  selectedIndex: number;
  onChangeIndex: (index: number) => void;
  maxImageHeight?: number;
}
