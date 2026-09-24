export interface ScryfallCardFace {
  name: string;
  image_uris?: {
    small: string;
    normal: string;
    large: string;
  };
}

export interface ScryfallCard {
  id: string;
  name: string;
  image_uris?: {
    small: string;
    normal: string;
    large: string;
  };
  card_faces?: ScryfallCardFace[];
  scryfall_uri: string;
}

export interface CardSearchResult {
  cards: ScryfallCard[];
  error: string | null;
}
