// Sem imports: os testes (node --test) importam este arquivo direto.

/** Rotação (graus, sentido horário) de um painel de jogador para ficar de frente pra quem está sentado naquele lado. */
export type SeatRotation = 0 | 90 | 180 | 270;

/**
 * Formato da mesa, escolhido na tela de assentos (vale pra sala inteira):
 * - `sides`: todo mundo nos dois lados compridos da mesa (linhas de cima e de baixo);
 * - `head`: com cabeceira, alguém sentado na ponta da mesa (colunas, com um jogador sozinho na ponta).
 * Todo nº de jogadores tem os dois formatos; sem escolha vale o padrão do nº de jogadores (o 1º da lista).
 */
export type SeatLayoutId = "sides" | "head";

export const SEAT_LAYOUT_IDS: SeatLayoutId[] = ["sides", "head"];

/**
 * Grade dos painéis:
 * - `rows`: jogadores por linha, de cima pra baixo (índices do array em sequência, linha a linha);
 * - `columns`: colunas da esquerda pra direita com os índices de assento de cima pra baixo; coluna com um só
 *   jogador só nas pontas (cabeceira), as do meio têm dois (um em cima, um embaixo).
 */
export type SeatGrid = { kind: "rows"; rows: number[] } | { kind: "columns"; columns: number[][] };

export interface SeatLayout {
  id: SeatLayoutId;
  label: string;
  grid: SeatGrid;
}

const rows = (...sizes: number[]): SeatGrid => ({ kind: "rows", rows: sizes });
const columns = (...seatIndexes: number[][]): SeatGrid => ({ kind: "columns", columns: seatIndexes });

const SIDES_LABEL = "Dois lados";
const HEAD_LABEL = "Com cabeceira";

/** Formatos por nº de jogadores; o 1º é o padrão (o que a mesa sempre usou). */
export const SEAT_LAYOUTS: Record<number, SeatLayout[]> = {
  2: [
    { id: "sides", label: "Frente a frente", grid: rows(1, 1) },
    { id: "head", label: "Nas cabeceiras", grid: columns([0], [1]) },
  ],
  3: [
    { id: "head", label: HEAD_LABEL, grid: columns([0], [1, 2]) },
    { id: "sides", label: SIDES_LABEL, grid: rows(1, 2) },
  ],
  4: [
    { id: "sides", label: SIDES_LABEL, grid: rows(2, 2) },
    { id: "head", label: "Duas cabeceiras", grid: columns([0], [1, 3], [2]) },
  ],
  5: [
    { id: "head", label: HEAD_LABEL, grid: columns([0], [1, 4], [2, 3]) },
    { id: "sides", label: SIDES_LABEL, grid: rows(3, 2) },
  ],
  6: [
    { id: "head", label: "Duas cabeceiras", grid: columns([0], [1, 5], [2, 4], [3]) },
    { id: "sides", label: SIDES_LABEL, grid: rows(3, 3) },
  ],
  7: [
    { id: "sides", label: SIDES_LABEL, grid: rows(4, 3) },
    { id: "head", label: HEAD_LABEL, grid: columns([0], [1, 6], [2, 5], [3, 4]) },
  ],
  8: [
    { id: "sides", label: SIDES_LABEL, grid: rows(4, 4) },
    { id: "head", label: "Duas cabeceiras", grid: columns([0], [1, 7], [2, 6], [3, 5], [4]) },
  ],
};

/** Formatos que dá pra escolher com esse nº de jogadores (vazio = só um jeito, ex.: 1 jogador). */
export function seatLayoutsFor(playerCount: number): SeatLayout[] {
  return SEAT_LAYOUTS[playerCount] ?? [];
}

/** Grade usada: o formato escolhido, se existir pra esse nº de jogadores, senão o padrão (ou uma linha só). */
export function resolveSeatGrid(playerCount: number, layoutId?: SeatLayoutId | null): SeatGrid {
  const options = seatLayoutsFor(playerCount);
  const chosen = options.find((layout) => layout.id === layoutId) ?? options[0];
  return chosen ? chosen.grid : rows(playerCount);
}

export function isSeatLayoutId(value: unknown): value is SeatLayoutId {
  return SEAT_LAYOUT_IDS.includes(value as SeatLayoutId);
}

/** Linhas da grade: os índices do array em sequência, linha a linha. */
export function chunkRows(sizes: number[]): number[][] {
  const result: number[][] = [];
  let offset = 0;
  for (const size of sizes) {
    result.push(Array.from({ length: size }, (_, i) => offset + i));
    offset += size;
  }
  return result;
}

/**
 * Índices do array na ordem dos assentos em sentido horário, andando pelo perímetro da mesa como ela aparece na tela:
 * cabeceira da esquerda, lado de cima da esquerda pra direita, cabeceira da direita, lado de baixo da direita pra esquerda.
 */
export function clockwiseSeatIndexes(grid: SeatGrid): number[] {
  if (grid.kind === "rows") {
    const lines = chunkRows(grid.rows);
    if (lines.length < 2) return lines.flat();
    const [top, bottom] = lines;
    return [...top, ...[...bottom].reverse()];
  }

  const cols = grid.columns;
  const last = cols.length - 1;
  const left = cols[0]?.length === 1 ? [cols[0][0]] : [];
  const right = last > 0 && cols[last].length === 1 ? [cols[last][0]] : [];
  const pairs = cols.filter((column) => column.length === 2);
  return [...left, ...pairs.map((pair) => pair[0]), ...right, ...[...pairs].reverse().map((pair) => pair[1])];
}

/**
 * Rotação de cada assento (índice do array) pro painel ficar de frente pra quem está sentado ali, com o aparelho
 * deitado no centro da mesa: em linhas, a de cima 180° e a de baixo 0°; em colunas, cabeceira da esquerda 90°,
 * da direita 270°, e nas colunas de dois o de cima 180° e o de baixo 0°.
 */
export function seatRotations(playerCount: number, grid: SeatGrid): SeatRotation[] {
  const rotations: SeatRotation[] = Array.from({ length: playerCount }, () => 0);

  if (grid.kind === "columns") {
    grid.columns.forEach((seatIndexes, columnIndex) => {
      if (seatIndexes.length === 1) {
        rotations[seatIndexes[0]] = columnIndex === 0 ? 90 : 270;
        return;
      }
      seatIndexes.forEach((seatIndex, position) => {
        rotations[seatIndex] = position === 0 ? 180 : 0;
      });
    });
    return rotations;
  }

  if (grid.rows.length < 2) return rotations;
  for (let seatIndex = 0; seatIndex < grid.rows[0]; seatIndex++) rotations[seatIndex] = 180;
  return rotations;
}

/**
 * Posição horizontal (fração da largura da grade) do botão de busca: sempre no encontro de colunas, longe das iniciais
 * (que ficam no centro de cada painel). Em linhas é o meio; em colunas, a divisa depois da metade das colunas.
 */
export function searchFabLeft(grid: SeatGrid): number {
  if (grid.kind === "rows") return 0.5;
  return Math.ceil(grid.columns.length / 2) / grid.columns.length;
}

/**
 * Reposiciona os assentos ao trocar o formato da mesa mantendo a ordem horária: quem estava depois de quem continua
 * depois de quem (as pessoas não trocam de lugar na mesa de verdade, só o desenho muda). Ex.: 4 jogadores em dois lados
 * (J1, J2 em cima; J4, J3 embaixo) viram, com cabeceiras, J1 na esquerda, J2 em cima, J3 na direita... na mesma volta.
 */
export function keepClockwiseOrder<T>(items: T[], fromGrid: SeatGrid, toGrid: SeatGrid): T[] {
  const fromOrder = clockwiseSeatIndexes(fromGrid);
  const toOrder = clockwiseSeatIndexes(toGrid);
  if (fromOrder.length !== items.length || toOrder.length !== items.length) return items;
  const result = [...items];
  fromOrder.forEach((fromIndex, position) => {
    result[toOrder[position]] = items[fromIndex];
  });
  return result;
}
