# Visão Micro — Estrutura de Código

## Árvore real

```
app/
  _layout.tsx         # GestureHandlerRootView > SafeAreaProvider > GameProvider > Stack (1 rota)
  index.tsx            # renderiza GameScreen (a mesa)
  jogador.tsx          # renderiza RemotePlayerScreen (/jogador?sala=CODIGO: celular de um jogador, ou criar sala)

server/
  sync-server.mjs      # WebSocket das salas (sem dependências): ordena as ações de todos os aparelhos, guarda foto + ações, decide a trava da vida, encerra/expira salas
  sync-server.test.mjs # testes do servidor (npm run test:sync)
  admin.mjs            # painel de administração /adm: login pela senha ADMIN_TOKEN, sessão de 2h, salas em tempo real e exclusão
  admin/               # página do painel (index.html + admin.js, sem dependências)
  admin.test.mjs       # testes do painel (npm run test:sync)

public/              # manifest.webmanifest, ícones e index.html (template do Expo pro web, com as meta tags de PWA)
web/sw.template.js   # service worker; o build preenche versão e lista de arquivos
scripts/             # build-web.mjs (expo export + sw.js) e serve-web.mjs (teste local de dist/)

src/
  components/
    common/             # UI genérica, sem domínio MTG
      Button/
      SegmentedControl/
      Stepper/
      RotatedView/      # gira o conteúdo em 0/90/180/270° (troca largura/altura em 90/270)
    game/               # UI de domínio "partida"
      NewGameModal/     # novo jogo: nº de jogadores, vida inicial, formato da mesa, iniciais no desenho da mesa e sortear o 1º jogador
      HistoryModal/     # histórico da partida com separador por turno e filtro por jogador (mesa e celular)
      SyncModal/        # tela de mesa: cria/abre a sala pelo código, QR/código, celulares por lugar, sair ou encerrar pra todos
      SharedRoomModal/  # menu da sala no celular: QR/código, aparelhos por lugar, assentos, novo jogo, sair, encerrar pra todos
      SeatLayoutModal/  # assentos da mesa (mesa e celular): formato da mesa (dois lados / com cabeceira) e trocar jogadores de lugar
      SeatMap/          # desenho da mesa vista de cima no formato atual, cada assento no lugar dele (novo jogo, assentos, lugar do celular)
    player/             # UI de domínio "jogador"
      ColorSwatchPicker/
      CommanderDamageTracker/
      CounterTracker/
      LifeCounter/
      LifeChangeIndicator/ # variação de vida (+/−) translúcida com barra e segundos restantes
      ManaTracker/
      PlayerCard/       # painel com swipe: página de vida (iniciais, botão de turno, vida) e de contadores (PlayerExtras); modais girados
      PlayerExtras/     # página de contadores: dano de comandante, veneno, contadores, atalhos (contador, mana, cor)
      CounterChip/      # contador compacto em pílula (rótulo, −, valor, +)
      TurnButton/       # botão grande de passar turno com turno e cronômetro
      PlayerGrid/        # layout responsivo da grade de PlayerCard
    search/             # UI de domínio "busca de token"
      CardSearchLauncher/  # FAB (mesa) ou botão próprio via renderTrigger (🔍 na barra do celular) + modal de busca + fluxo de impressão (compõe useBluetoothPrinter + useScryfallSearch)
      PrinterPicker/        # modal de scan/seleção de impressora Bluetooth
      TokenCarousel/        # carrossel de resultados do Scryfall
      ScryfallImage/        # <Image> do Scryfall: baixa pro cache do app (headers do Scryfall) e exibe o arquivo local; spinner/erro na tela

  screens/
    GameScreen/         # a mesa; orquestra hooks + Context
    RemotePlayerScreen/ # celular: entrar/criar sala, escolher lugar, painel em tela cheia, menu da sala

  hooks/
    useAppUpdate.ts        # web: registra o service worker e recarrega quando sai versão nova (se não houver partida)
    useKeyboardInset.ts    # altura coberta pelo teclado virtual (visualViewport), pra subir modais
    useGameConfig.ts       # config global (jogadores, vida inicial, 1º jogador, reset)
    usePlayerActions.ts    # mutações por jogador (vida, cor, dano cmd, veneno, mana, contadores)
    useTurn.ts             # jogador ativo, turno, avançar turno
    useTapSound.ts         # bipe dos toques no celular, com ligar/desligar guardado no aparelho
    useRoomSync.ts         # aparelho na sala (celular ou tela de mesa): aplica a sequência do servidor, fila de ações pendentes, lugar, travas, encerrar
    useTableRoom.ts        # tela de mesa na sala: criar/abrir pelo código/sair, guarda o último estado pra voltar ao recarregar
    useElapsedSeconds.ts   # cronômetro do turno atual
    useFirstPlayerSpin.ts  # animação do sorteio do 1º jogador, disparada por um firstPlayerSpin novo no estado (mesa e celulares)
    useElementSize.ts      # tamanho de uma View (onLayout + remedida ao mudar a janela)
    usePanelSwipe.ts       # swipe entre as páginas do card em qualquer direção e rolagem dos contadores (PanResponder + Animated + scrollTo), no eixo do painel girado
    useHoldRepeat.ts       # toque = tapStep, segurar = holdStep repetido até soltar (handlers pra Pressable, com onLongPress pro toque não ser cancelado no navegador)
    useLifeChangeIndicator.ts # variação de vida acumulada + contagem de 10s após soltar o botão
    useResponsive.ts       # breakpoint via useWindowDimensions (único ponto de leitura de dimensões)
    useScryfallSearch.ts   # estado da busca de token: voz, texto, resultados, conversão + envio (recebe sendToPrinter)
    useBluetoothPrinter.ts # Web Bluetooth: seletor do navegador, conexão e envio em chunks

  context/
    GameContext.tsx     # Provider + useGameContext(): estado/dispatch da sala (tela de mesa numa sala) ou locais, e a sala (room)
    gameReducer.ts       # único reducer, todas as actions do domínio de jogo

  types/
    game.ts              # Player, GameState, GameConfig, ManaColor/Pool, CustomCounter
    history.ts           # HistoryEntry (linha do histórico), HistoryTurnGroup
    scryfall.ts           # ScryfallCard, CardSearchResult
    printer.ts             # PrinterStatus, PrinterDevice

  constants/
    defaults.ts           # DEFAULT_CONFIG, MIN/MAX_PLAYERS, EMPTY_MANA_POOL
    breakpoints.ts         # mobile/tablet/desktop + getBreakpoint()
    layout.ts              # SeatRotation (reexportado de utils/seatLayout.ts), medidas do modal de token em paisagem, swipe e botão de busca
    theme.ts               # colors, PLAYER_COLOR_PALETTE, spacing, radius, fontSize
    printer.ts             # PRINTER_WIDTHS, DEFAULT_PRINTER_WIDTH + constantes BLE (UUIDs de serviço conhecidos, tamanho do bloco, delay entre chunks)
    mtgDictionary.ts        # dicionário PT->termos Scryfall (números, keywords, tipos de criatura)

  utils/
    serviceWorker.ts            # registro do service worker e checagem de versão nova (só no build web de produção)
    players.ts             # createPlayer(s), normalizeInitials, isDefaultInitials, getSeatOrder/getClockwiseOpponents (no formato da mesa), toPanelAxes (puro)
    seatLayout.ts          # formatos da mesa por nº de jogadores (SEAT_LAYOUTS), ordem horária, rotação de cada assento e posição do botão de busca (puro, testado em tests/seatLayout.test.mjs)
    tapSound.ts            # playTapSound: bipe curtinho do Web Audio pros toques do celular "controle"
    actionTone.ts          # actionTone: tom do bipe de cada ação (bom, ruim ou neutro pro jogador)
    formatTime.ts           # formatMinutesSeconds
    scryfallApi.ts           # searchCardSmart, extractImageUrl/ThumbnailUrl (chama API Scryfall)
    queryParser.ts           # parseCardQuery — extrai P/T, keywords, tipo de fala/texto PT/EN
    translate.ts              # translateToEnglish via MyMemory API
    imageProcessing.ts        # convertCardForPrint — download + decode JPEG + ESC/POS
    imageDithering.ts         # redução por área, contraste, realce e dithering serpentino (puro)
    base64.ts                  # toBase64 (usado por png.ts)
    chunkBytes.ts               # chunkBytes — fatia Uint8Array em pedaços de tamanho fixo (puro)
    carouselScroll.ts           # calculateCenteredScrollOffset — offset pra centralizar o item selecionado (limitado às pontas)
    firstPlayerSpin.ts          # newSpinId, spinWinnerIndex (sorteado a partir do id) e spinFrames (sequência da animação, igual em todo aparelho; puro, testado em tests/firstPlayerSpin.test.mjs)
    webGestures.ts              # NO_BROWSER_GESTURES: touch-action none no web (painel trata arrastar/segurar sozinho)
    gameProgress.ts             # isGameInProgress — partida em andamento (pede confirmação antes de novo jogo)
    lifeFont.ts                 # calculateLifeFontSize — fonte da vida que cabe na caixa (largura x altura)
    png.ts                     # encodeGrayscalePng — encoder PNG grayscale sem libs externas
    history.ts                 # histórico de ações: o que cada ação mudou, junção de toques seguidos e agrupamento por turno (puro, testado em tests/history.test.mjs)
    historyText.ts             # textos do histórico em português (linha, título do turno, tempo dentro do turno)
    lifeLocks.ts               # trava da vida por jogador, como o aparelho lê a do servidor (quem mexe, até quando; puro, testado em tests/lifeLocks.test.mjs)
    remoteActions.ts           # isAllowedSharedAction: o que cada lugar pode fazer (celular: próprio painel; mesa: qualquer painel; todos: novo jogo/sorteio/opções)
    sharedRoom.ts              # aplica a sequência de ações do servidor com o horário dele; TABLE_SEAT (puro, testado em tests/sharedRoom.test.mjs)
    syncSocket.ts              # WebSocket que reconecta sozinho + createRoom (cria a sala com o estado inicial)
    syncStorage.ts             # sala da tela de mesa (+ último estado), id do aparelho (celular e mesa), lugar por sala e token das salas (AsyncStorage)
```

## Padrão por componente

Cada componente em `components/**/<Nome>/` segue:
- `index.tsx` — JSX + hooks locais de estado visual (ex: `openModal` no `PlayerCard`)
- `styles.ts` — `StyleSheet.create`, usa `constants/theme.ts`
- `types.ts` — `interface <Nome>Props` (quando o componente recebe props externas — `PlayerCard`, `PlayerGrid`, `CommanderDamageTracker`, `TokenCarousel`, etc. têm; `CardSearchLauncher` tem só o `renderTrigger` opcional; `PrinterPicker` tem)

Componentes de `components/player` e `components/search` são "burros": recebem dados e callbacks via props (`onAdjustLife`, `onAdjustMana`, etc.), não importam `useGameContext`. Só `GameScreen` (screen) consome o Context diretamente — condiz com a regra 3 do `CLAUDE.md`.

## Pontos de entrada de estado

- Estado do jogo: só `gameReducer.ts` muta `GameState`. O histórico (`GameState.history`) também é escrito só lá: `gameReducer` aplica a ação e passa antes/depois pra `recordHistory`. `usePlayerActions`/`useGameConfig`/`useTurn` são wrappers finos de `dispatch`, sem lógica própria.
- Estado visual local (não vaza pro Context): `openModal` em `PlayerCard`, `modalOpen` em `CardSearchLauncher`, `pickerOpen` em `CardSearchLauncher`, estados de `useScryfallSearch` e `useBluetoothPrinter` (busca/impressão/conexão — deliberadamente fora do `GameContext` por não ser estado de partida).
- `useResponsive()` é o único hook que chama `useWindowDimensions`; nenhum componente usa `Dimensions.get` direto.

## Fluxo da busca/impressão de token (`CardSearchLauncher`)

```
digitar/falar → useScryfallSearch.search()
  → parseCardQuery (extrai P/T, keywords, tipo)
  → se sobrar texto livre: translateToEnglish (MyMemory)
  → buildAttempts (queries Scryfall da mais específica à mais frouxa, sempre is:token)
  → searchScryfall (primeira tentativa com resultado vence)
→ TokenCarousel exibe candidatos (thumbs + seta)
→ Confirmar: se impressora não conectada → PrinterPicker (startScan → connect) e segue; senão direto
→ confirmPrint → convertCardForPrint (resize p/ largura da impressora + dithering)
  → gera bytes ESC/POS + preview PNG
  → sendToPrinter = useBluetoothPrinter.print (BLE, chunks, await) — erro vira `printError` e mantém o carrossel
  → sucesso: animação de revelação → clear
```

Ver [regras-negocio.md](regras-negocio.md) pras regras/invariantes de cada fluxo e [macro.md](macro.md) pra visão geral.
