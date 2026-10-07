# Regras de Negócio

Fonte da verdade: [gameReducer.ts](../src/context/gameReducer.ts). Toda regra abaixo é implementação real, não intenção.

## Configuração de partida

- Jogadores: 2 a 8 (`MIN_PLAYERS`/`MAX_PLAYERS` em [defaults.ts](../src/constants/defaults.ts)). Vida inicial padrão 40, ajustável em passos de 5 (regra da UI em `GameScreen`, não do reducer — o reducer aceita qualquer valor).
- `SET_PLAYER_COUNT`:
  - Reduzir corta o array de jogadores do fim pra trás (`slice(0, count)`) — perde-se sempre os últimos assentos, não os selecionados.
  - Aumentar cria jogadores novos com `createPlayer`, vida = vida inicial atual da config.
  - Se o `firstPlayerId`/`currentTurnPlayerId` removido não existir mais na lista resultante, ambos são resetados para `null` (partida "perde" o sorteio/turno em andamento).
- `SET_INITIAL_LIFE`: muda a config **e reseta a vida de todos os jogadores pro novo valor**, incondicionalmente — mesmo no meio de uma partida em andamento. Não afeta poison/mana/dano de comandante/contadores.
- `RESET_GAME`: zera vida (pra `config.initialLife`), poison, mana, dano de comandante e contadores customizados de todos os jogadores; zera sorteio e turno. Não recria jogadores (mantém id/nome/cor).

## Identidade do jogador

- `id`: `player-{index}-{timestamp}-{random}` — gerado uma vez na criação, nunca recalculado.
- `color`: atribuída por índice via `colorForIndex` (`PLAYER_COLOR_PALETTE`, 8 cores, cicla com `% length` se houver mais jogadores que cores — com 8 jogadores não repete).
- Nome e cor são editáveis livremente (`RENAME_PLAYER`, `SET_PLAYER_COLOR`), sem validação de duplicidade ou string vazia.

## Vida

- `ADJUST_LIFE`: soma `delta` (pode ser negativo) direto, **sem clamp**. Vida pode ficar negativa; vida `<= 0` elimina o jogador (ver Eliminação abaixo).
- Gestos na UI (`LifeCounter` + `useHoldRepeat`): toque aplica `LIFE_TAP_STEP = 1`; segurar aplica `LIFE_HOLD_STEP = 10` após `HOLD_START_DELAY_MS` (350ms) e repete a cada `HOLD_REPEAT_INTERVAL_MS` (250ms) até soltar. O toque curto não dispara quando houve hold. Valores em [defaults.ts](../src/constants/defaults.ts).
- Fonte da vida é calculada (`calculateLifeFontSize` em [lifeFont.ts](../src/utils/lifeFont.ts)) a partir da caixa medida via `onLayout`, limitada por largura (nº de caracteres, incluindo o `-`) e altura — encolhe até `fontSize.lifeMin` em cards pequenos em vez de cortar. Usa folga de 20% na largura (`WIDTH_SAFETY`) porque a caixa encolhe no card do turno atual (borda de 4px) e a medida pode chegar atrasada; sem folga o número era cortado/ocultado só no jogador da vez.

## Dano de comandante

- Chave: `commanderDamage[fromPlayerId]` no jogador que **recebeu** o dano — dano é por par (receptor, origem), condizente com a regra de MTG de rastrear dano de cada comandante adversário separadamente.
- `ADJUST_COMMANDER_DAMAGE`: incrementa o contador de dano **e desconta o mesmo delta da vida do jogador** (`life -= delta`) no mesmo dispatch — um único gesto de UI cobre as duas mutações.
- O contador de dano em si é clampado em `>= 0` (`Math.max(0, current + delta)`), mas a vida **não é** clampada — dá pra reduzir vida abaixo de zero via dano de comandante.
- **Eliminação**: jogador é considerado eliminado quando a vida chega a `<= 0` **ou** quando o dano recebido de **um único** oponente atinge `LETHAL_COMMANDER_DAMAGE = 21` ([defaults.ts](../src/constants/defaults.ts)). Eliminação é derivada (`isEliminated` em [players.ts](../src/utils/players.ts)), não é um campo persistido no `Player` — recalculada a partir de `life` e `commanderDamage` sempre que necessário. Como é derivada, subir a vida acima de 0 (ou reduzir o dano de comandante) **revive** o jogador automaticamente.
- Jogador eliminado continua existindo no estado (vida, mana, contadores intactos, editáveis normalmente) — a única consequência automática é ser pulado no avanço de turno (ver seção Turno). Não há bloqueio de UI nem remoção do jogador.

## Veneno

- `ADJUST_POISON`: clampado em `>= 0`. Sem limite superior nem regra de "10 = derrota" automatizada.

## Mana (WUBRGC)

- 6 cores fixas: W, U, B, R, G, C (incolor) — `ManaColor`/`MANA_COLORS` em [game.ts](../src/types/game.ts).
- `ADJUST_MANA`: por cor, clampado em `>= 0`.
- `RESET_MANA`: zera as 6 cores do jogador. Não é automático por turno — é ação manual do usuário (botão dentro do `ManaTracker`).

## Contadores genéricos (customCounters)

- `ADD_CUSTOM_COUNTER`: cria `{ id: "counter-{timestamp}", label, value: 0 }`. Sem limite de quantidade por jogador, sem checagem de label duplicada/vazia no reducer.
- `ADJUST_CUSTOM_COUNTER`: soma `delta` **sem clamp** — pode ficar negativo (diferente de poison/mana).
- `REMOVE_CUSTOM_COUNTER`: remove por id, sem confirmação no reducer (a UI decide se confirma).

## Turno e primeiro jogador

- `SET_FIRST_PLAYER`:
  - Definir um `playerId` não-nulo: fixa `firstPlayerId`, **também** seta `currentTurnPlayerId` pro mesmo jogador, marca `turnStartedAt = Date.now()` e `turnNumber = 1`. Ou seja, sortear o 1º jogador já inicia a partida/turno.
  - Definir `null`: só limpa `firstPlayerId`, não mexe em turno/cronômetro.
- `ADVANCE_TURN`:
  - No-op se não houver jogadores ou `currentTurnPlayerId` for nulo (turno não começou — precisa sortear 1º jogador antes).
  - Ordem de avanço é `getSeatOrder`, não a ordem crua do array — replica o sentido horário da mesa. Layouts em linhas (2, 4, 7, 8): linha de cima esquerda→direita, linha de baixo direita→esquerda. Layouts em colunas (`PLAYER_COLUMN_LAYOUT`: 3, 5 e 6) são montados com índices de assento de modo que a ordem do array já é horária: 3 = esquerda, topo-direita, baixo-direita; 5 = esquerda, depois duas colunas de 2 (topo-esq, topo-dir, baixo-dir, baixo-esq); 6 = um jogador em cada ponta e 2×2 no meio.
  - **Jogadores eliminados são pulados**: `nextActivePlayerId` (em [players.ts](../src/utils/players.ts)) anda pela ordem de assento a partir do jogador atual e retorna o primeiro não-eliminado, preservando o sentido horário mesmo saltando eliminados. Se todos estiverem eliminados, a ação é no-op (não há estado de "fim de jogo" implementado).
  - Isso vale mesmo se o próprio jogador da vez for eliminado no meio do turno dele — o próximo avanço já pula pra frente a partir dele.
  - `turnNumber` incrementa quando o avanço passa pelo **assento** do `firstPlayerId` (`passesRoundStart` em [players.ts](../src/utils/players.ts)) — conta **rodadas completas**, não passagens individuais. Funciona mesmo com o jogador inicial eliminado: o assento dele continua marcando o fechamento da rodada, ele só é pulado como jogador da vez.
  - Cada avanço reinicia `turnStartedAt` (cronômetro por jogador, não cronômetro total da partida).
  - O sorteio do 1º jogador (`SET_FIRST_PLAYER`/`useFirstPlayerSpin`) só considera jogadores não eliminados: `GameScreen` filtra com `isEliminated` antes de chamar `spin` (jogador com vida 0 antes da partida não pode ser sorteado).
- Sorteio (`useFirstPlayerSpin`): animação client-side (ids aleatórios piscando) que só serve de efeito visual; o resultado real (`pickRandomPlayerId`) é sorteado **antes** da animação começar e só é aplicado (`commit`) no fim — a animação não influencia quem é sorteado.

## Busca de token (Scryfall)

- Busca é restrita a `is:token` sempre — nunca retorna carta não-token, por design (`buildAttempts`).
- Prioridade de interpretação: se a fala/texto tiver um **tipo de criatura/artefato reconhecido** (dicionário PT→EN em [mtgDictionary.ts](../src/constants/mtgDictionary.ts)), a busca trava em `type:"X"` e **nunca** usa busca por texto livre — evita falso positivo tipo "tesouro" (tipo Treasure) casando com oracle text de outra carta.
- Texto livre (nome próprio) só é tentado quando nenhum tipo é reconhecido; nesse caso tenta o texto original em português **e** a tradução via MyMemory (`translateToEnglish`), como candidatos separados, mantendo o original com prioridade maior.
- Tentativas de query vão da mais específica (tipo + P/T + keywords) até a mais frouxa (só `is:token`), na ordem de score; a primeira tentativa que retornar resultados vence — não busca com todas as combinações.
- Falha de rede/tradução nunca lança exceção pro chamador: `searchScryfall` retorna `[]`, `translateToEnglish` retorna o texto original. Erro final só aparece como `"Token não encontrado"` quando todas as tentativas falham, ou `"Busca vazia"` se o texto de entrada for vazio.
- Resultado limitado a `MAX_CANDIDATES = 12` cartas.
- Requisições nativas (Android/iOS) enviam `User-Agent: MTGLifeCounter/1.0` + `Accept` customizados: o Scryfall (API **e** CDN de imagens `cards.scryfall.io`) devolve 400 `generic_user_agent` pro UA padrão do okhttp, e como a falha é engolida o app só mostrava "Token não encontrado". A API usa `SCRYFALL_HEADERS`; imagens usam `SCRYFALL_IMAGE_HEADERS` via `fetch` (download pra impressão em `imageProcessing` e exibição em `ScryfallImage`). **`<Image source={{ uri, headers }}>` não serve no Android**: o User-Agent customizado não foi aplicado e o CDN respondeu 400 (carta não aparecia, embora a impressão funcionasse). Por isso `ScryfallImage` baixa pelo `fetch` (`fetchImageDataUri`, cache em memória de 40 imagens) e exibe como data URI; no web usa a URL direta. No web os headers não são setados (o navegador já manda UA; header customizado causaria preflight CORS).

## Impressão térmica

- Só duas larguras suportadas: 384px e 576px (`PRINTER_WIDTHS`).
- Conversão é determinística e independente de hardware: baixa a imagem da carta (JPEG), redimensiona mantendo proporção pra largura da impressora, converte pra grayscale, aplica dithering Floyd–Steinberg (difusão de erro pros vizinhos à direita/baixo), empacota em comando raster ESC/POS (`GS v 0`) prefixado por reset (`ESC @`).
- Envio via **Bluetooth LE** (`react-native-ble-plx`, `useBluetoothPrinter`): scan → conectar → descobre characteristic gravável (serviços conhecidos de impressoras térmicas primeiro) → escreve em chunks (MTU-3, 20B default) + `ESC d 3` de avanço de papel. Só Android/iOS (dev build; não roda no Expo Go/Web). Impressoras Bluetooth Classic (SPP) sem BLE não são suportadas. O preview visual (`previewUri`) é gerado por um encoder PNG grayscale caseiro (`zlib` "stored").
- **Teste no PC (Web Bluetooth)**: no Expo Web, em Chrome/Edge, `useBluetoothPrinter` usa `navigator.bluetooth` ([webBluetooth.ts](../src/utils/webBluetooth.ts)) — o botão Procurar abre o seletor nativo do navegador (exige gesto do usuário; vira o único item da lista) e a escrita usa chunks de `BLE_WEB_CHUNK_SIZE`. Só enxerga serviços declarados em `optionalServices` (`BLE_KNOWN_WRITE_SERVICES` + `BLE_EXTRA_PRINTER_SERVICES`); se nenhum serviço gravável for achado, o erro lista os UUIDs visíveis. A escolha de serviço é compartilhada com o nativo (`prioritizeServices`).
- **Expo Go**: voz (`speechRecognition.ts`), Bluetooth e barra de navegação carregam via `require` protegido; sem o módulo nativo o app abre e o recurso fica desativado com aviso.
- Ordem do fluxo: conversão → envio BLE (aguardado) → animação de "revelação" (clip da imagem colorida sobre o preview em P&B, 1.4s) → fecha o modal. Animação é cosmética e só roda após envio bem-sucedido; falha no envio (ou impressora desconectada) mostra `printError` e mantém o carrossel aberto.
- Conexão: `Confirmar` sem impressora conectada abre o `PrinterPicker`; escolher um dispositivo conecta e dispara a impressão. Trocar de impressora desconecta a anterior. Desconexão espontânea limpa o estado (nova seleção necessária).
- BLE: Android 12+ pede `BLUETOOTH_SCAN`/`BLUETOOTH_CONNECT`, abaixo disso `ACCESS_FINE_LOCATION`; scan expira em 12s; só dispositivos com nome são listados. Escrita usa `withoutResponse` quando a characteristic suporta (15ms entre chunks pra não estourar buffer da impressora), senão `withResponse`. MTU pedido 185 (Android); iOS negocia sozinho.
- Avanço de papel `ESC d 3` é anexado no envio (`useBluetoothPrinter.print`), não faz parte de `convertCardForPrint`.

## Divergências em relação ao CLAUDE.md

- CLAUDE.md prevê "fluxo de configuração inicial → jogo" com tela de setup separada; a implementação atual funde config e jogo numa única `GameScreen`.
- CLAUDE.md não documenta os domínios de busca/tradução/impressão de token — são adições reais do código sem contrapartida nas regras de arquitetura.
- `useBluetoothPrinter` usa `Platform`/`PermissionsAndroid` e `require` lazy do `react-native-ble-plx` (módulo nativo ausente na Web) — hook de infraestrutura fora do padrão puro de `hooks/` do CLAUDE.md, pois encapsula I/O de hardware.
- `@react-native-async-storage/async-storage` está instalado mas não usado — não constitui persistência (CLAUDE.md permite persistência só se pedida explicitamente).

## Layout da grade e modal de token

- Grade por número de jogadores: 2/4/7/8 em linhas (`PLAYER_ROW_LAYOUT`); 3 = 1 à esquerda + 2 empilhados; 5 = 1 à esquerda + 2×2 à direita; 6 = 1 em cada ponta + 2×2 no meio (`PLAYER_COLUMN_LAYOUT`).
- Modal de resultado do token (`CardSearchLauncher`) em paisagem: imagem/carrossel à esquerda, opções de impressão e botões à direita (`isLandscape` de `useResponsive`); a altura da imagem é limitada (`TOKEN_LANDSCAPE_RESERVED_HEIGHT`, `TOKEN_PORTRAIT_IMAGE_HEIGHT_RATIO`) pra que os botões nunca saiam da tela. A animação de revelação também respeita a altura.
- Carrossel de tokens (`TokenCarousel`): a miniatura selecionada tem borda `primary` de 3px (as demais ficam com opacidade reduzida) e a fileira rola pra mantê-la centralizada (`calculateCenteredScrollOffset`); nas pontas, onde não dá pra centralizar, o scroll trava no limite. A largura visível é lida com `measure()` e não `onLayout`, que não dispara dentro de `Modal` no web. Tamanhos em `THUMB_WIDTH`/`THUMB_GAP` ([layout.ts](../src/constants/layout.ts)).
- **Teste em andamento**: o `TokenCarousel` (imagem grande e miniaturas) está usando `<Image source={scryfallImageSource(url)}>` direto, sem baixar via `fetch`, pra isolar por que as cartas não aparecem no Android. `ScryfallImage` (download via fetch + estados de spinner/erro) segue no repositório e é usado só na animação de revelação da impressão.
- `ScryfallImage` mostra quadrado cinza enquanto carrega e quadrado vermelho com `!` se o download ou a renderização falhar (o motivo vai pro `console.warn` com prefixo `[ScryfallImage]`).
