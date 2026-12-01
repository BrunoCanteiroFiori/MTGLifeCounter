export interface ScryfallCardFace {
  name: string;
  /** ex: "Token Artifact — Treasure"; usado pra ranquear qual face casa com o tipo pedido */
  type_line?: string;
  image_uris?: {
    small: string;
    normal: string;
    large: string;
  };
}

export interface ScryfallCard {
  id: string;
  name: string;
  /** em cartas de duas faces vem as duas juntas: "Token Creature — Dinosaur // Token Artifact — Treasure" */
  type_line?: string;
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
