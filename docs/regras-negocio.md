# Regras de Negócio

Fonte da verdade: [gameReducer.ts](../src/context/gameReducer.ts). Toda regra abaixo é implementação real, não intenção.

## Configuração de partida

- Jogadores: 2 a 8 (`MIN_PLAYERS`/`MAX_PLAYERS` em [defaults.ts](../src/constants/defaults.ts)). Vida inicial padrão 40, ajustável em passos de `INITIAL_LIFE_STEP` (5) na tela de novo jogo (regra da UI, o reducer aceita qualquer valor).
- **Tela de novo jogo** (`NewGameModal`): abre sozinha ao abrir o app e pelo botão "Novo jogo". Nela se escolhe nº de jogadores, vida inicial e as **iniciais** de cada assento. Cancelar não muda nada. **Com partida em andamento** (`isGameInProgress` em [gameProgress.ts](../src/utils/gameProgress.ts): já houve sorteio/turno ou algum jogador tem vida diferente da inicial, veneno, mana, dano de comandante ou contadores), "Começar" pede uma segunda confirmação ("Tem um jogo rolando", com "Voltar" e "Sim, novo jogo") antes de zerar tudo. Ao abrir o app não há partida, então não pergunta. Nº de jogadores e vida inicial só mudam por aqui (não há mais steppers no topo da tela).
- `START_NEW_GAME` (playerCount, initialLife, initials): ajusta os assentos (`resizePlayers`: reduzir corta do fim pra trás, aumentar cria jogadores novos), aplica as iniciais e zera a partida de todos: vida = vida inicial, veneno, mana, dano de comandante e contadores customizados zerados, sorteio e turno limpos. Quem continua mantém id e cor.

## Identidade do jogador

- `id`: `player-{index}-{timestamp}-{random}` — gerado uma vez na criação, nunca recalculado.
- `color`: atribuída por índice via `colorForIndex` (`PLAYER_COLOR_PALETTE`, 8 cores, cicla com `% length` se houver mais jogadores que cores — com 8 jogadores não repete).
- `name` guarda as **iniciais** do jogador, definidas só na tela de novo jogo (não há edição de nome no card). `normalizeInitials` ([players.ts](../src/utils/players.ts)) tira espaços, põe em maiúsculas e corta em `INITIALS_MAX_LENGTH` (3); vazio vira o padrão do assento (`J1`, `J2`...). Sem checagem de duplicidade.
- Cor é editável livremente (`SET_PLAYER_COLOR`), pelo atalho "Cor" na página de contadores do card.

## Vida

- `ADJUST_LIFE`: soma `delta` (pode ser negativo) direto, **sem clamp**. Vida pode ficar negativa; vida `<= 0` elimina o jogador (ver Eliminação abaixo).
- Gestos na UI (`LifeCounter` + `useHoldRepeat`): toque aplica `LIFE_TAP_STEP = 1`; segurar aplica `LIFE_HOLD_STEP = 10` após `HOLD_START_DELAY_MS` (350ms) e repete a cada `HOLD_REPEAT_INTERVAL_MS` (1s) até soltar, tanto ao ganhar quanto ao perder vida. O toque curto não dispara quando houve hold. Valores em [defaults.ts](../src/constants/defaults.ts).
- **Indicador de variação de vida** (`useLifeChangeIndicator` + `LifeChangeIndicator`): mostra, acima da vida e translúcido, o total acumulado ganho/perdido pelos botões `+`/`−` (`+3`, `−12`; verde/vermelho claros), com barra e contagem regressiva (`10s`, `9s`…). A contagem de `LIFE_CHANGE_DISPLAY_MS` (10s) começa **ao soltar** o botão; com o botão pressionado (inclusive segurando pra repetir ±10) ela fica parada em 10s. Nova interação dentro do prazo **reaproveita o valor** (soma ao total) e reinicia a contagem; passado o prazo, o valor zera e o próximo evento começa do zero. **Posição** (`placeLifeChangeIndicator` em [lifeFont.ts](../src/utils/lifeFont.ts)): nunca por cima do número. Em caixa alta fica logo acima do número, e o número encolhe o necessário pra sobrar a faixa do indicador (`LIFE_CHANGE_INDICATOR_HEIGHT`) em cima e embaixo; em caixa baixa e larga (ex.: painel deitado em retrato), fica à direita do número. Só considera os botões de vida do card: dano de comandante, reset de jogo e mudança de vida inicial alteram a vida mas não aparecem no indicador.
- Fonte da vida é calculada (`calculateLifeFontSize` em [lifeFont.ts](../src/utils/lifeFont.ts)) a partir da caixa medida via `onLayout`, limitada por largura (nº de caracteres, incluindo o `-`) e altura — encolhe até `fontSize.lifeMin` em cards pequenos em vez de cortar. Usa folga de 20% na largura (`WIDTH_SAFETY`) porque a caixa encolhe no card do turno atual (borda de 4px) e a medida pode chegar atrasada; sem folga o número era cortado/ocultado só no jogador da vez.

## Dano de comandante

- Chave: `commanderDamage[fromPlayerId]` no jogador que **recebeu** o dano — dano é por par (receptor, origem), condizente com a regra de MTG de rastrear dano de cada comandante adversário separadamente.
- Dano de comandante fica na página de contadores do card (swipe, ver Painel do jogador): um bloco por oponente, na cor e com as iniciais dele; **tocar aplica +1** e o "−" do canto desfaz 1 (só aparece com dano > 0). Na página da vida, um selo "⚔ N" mostra o maior dano de comandante recebido e "☠️ N" o veneno, quando maiores que zero.
- Ordem dos oponentes no dano de comandante: **sentido horário a partir do jogador sentado logo depois** de quem recebe o dano, terminando no que está logo antes (`getClockwiseOpponents` em [players.ts](../src/utils/players.ts), sobre a ordem de assento de `getSeatOrder`). Ex.: com 8 jogadores, o Jogador 3 vê J4, J8, J7, J6, J5, J1, J2.
- `ADJUST_COMMANDER_DAMAGE`: incrementa o contador de dano **e desconta o mesmo delta da vida do jogador** (`life -= delta`) no mesmo dispatch — um único gesto de UI cobre as duas mutações.
- O contador de dano em si é clampado em `>= 0` (`Math.max(0, current + delta)`), mas a vida **não é** clampada — dá pra reduzir vida abaixo de zero via dano de comandante.
- **Eliminação**: jogador é considerado eliminado quando a vida chega a `<= 0`, **ou** o veneno chega a `LETHAL_POISON = 10`, **ou** o dano recebido de **um único** oponente atinge `LETHAL_COMMANDER_DAMAGE = 21` ([defaults.ts](../src/constants/defaults.ts)). Eliminação é derivada (`isEliminated` em [players.ts](../src/utils/players.ts)), não é um campo persistido no `Player` — recalculada a partir de `life`, `poison` e `commanderDamage` sempre que necessário. Como é derivada, subir a vida acima de 0 (ou reduzir o veneno/dano de comandante) **revive** o jogador automaticamente.
- Jogador eliminado continua existindo no estado (vida, mana, contadores intactos, editáveis normalmente) — a única consequência automática é ser pulado no avanço de turno (ver seção Turno). Não há bloqueio de UI nem remoção do jogador.

## Veneno

- `ADJUST_POISON`: clampado em `>= 0`, sem limite superior. Com `LETHAL_POISON = 10` ([defaults.ts](../src/constants/defaults.ts)) ou mais, o jogador é eliminado (derivado em `isEliminated`: pulado no turno e no sorteio do 1º jogador, selo ELIMINADO) e o contador fica vermelho. Reduzir o veneno abaixo de 10 revive o jogador.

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
  - "Sortear 1º" fica **desabilitado com partida em andamento** (`isGameInProgress`: já houve sorteio/turno ou alguém mexeu em vida, veneno, mana, dano ou contadores); pra sortear de novo, começar um novo jogo.
  - O sorteio do 1º jogador (`SET_FIRST_PLAYER`/`useFirstPlayerSpin`) só considera jogadores não eliminados: `GameScreen` filtra com `isEliminated` antes de chamar `spin` (jogador com vida 0 antes da partida não pode ser sorteado).
- Sorteio (`useFirstPlayerSpin`): animação client-side (ids aleatórios piscando) que só serve de efeito visual; o resultado real (`pickRandomPlayerId`) é sorteado **antes** da animação começar e só é aplicado (`commit`) no fim — a animação não influencia quem é sorteado.

## Busca de token (Scryfall)

- Busca é restrita a `is:token` sempre — nunca retorna carta não-token, por design (`buildAttempts`).
- Prioridade de interpretação: se a fala/texto tiver um **tipo de criatura/artefato reconhecido** (dicionário PT→EN em [mtgDictionary.ts](../src/constants/mtgDictionary.ts)), a busca trava em `type:"X"` e **nunca** usa busca por texto livre — evita falso positivo tipo "tesouro" (tipo Treasure) casando com oracle text de outra carta.
- Tipos compostos: cada palavra reconhecida vira um `type:"X"` ("elfo cavaleiro" → `type:"Elf" type:"Knight"`, "gato zumbi" → Cat + Zombie, em qualquer ordem). O dicionário aceita frases com espaço, casadas antes das palavras soltas (ex.: "o mano" → Human, que é como o reconhecimento de voz costuma transcrever "humano"). Conectores ("e", "o", "a"...) e verbos de comando ("cria", "quero"...) são ignorados, e número solto é tratado como quantidade, não nome.
- Ordem das variações de tipo: (1) tipos reconhecidos + palavra que sobrou traduzida via MyMemory como subtipo extra ("elfo druida" com "druida" fora do dicionário → Elf + Druid); (2) todos os tipos juntos (AND); (3) **qualquer** um dos tipos (OR), para combinações que não existem como token (ex.: "elfo humano": o Scryfall não tem token Elf Human, então mostra os tokens Elf e Human para escolher).
- Texto livre (nome próprio) só é tentado quando nenhum tipo é reconhecido; nesse caso tenta o texto original em português **e** a tradução via MyMemory (`translateToEnglish`), como candidatos separados, mantendo o original com prioridade maior.
- Tentativas de query vão da mais específica (tipo + P/T + keywords) até a mais frouxa (só o tipo, ou só `is:token` quando não há tipo nem nome), na ordem de score; a primeira tentativa que retornar resultados vence — não busca com todas as combinações.
- Ranking dos candidatos (`rankCardsByTypes`): o Scryfall devolve em ordem alfabética, e com isso "tesouro" mostrava primeiro o "Dinosaur // Treasure" (token de duas faces com Treasure só no verso; a imagem exibida e impressa é a da frente). Os candidatos são reordenados pela **face da frente**: mais tipos pedidos casando, tipo exato, nome genérico igual ao tipo, face única, não lendário e linha de tipo com "Token" sobem; a ordem do Scryfall desempata.
- Falha de rede/tradução nunca lança exceção pro chamador: `searchScryfall` retorna `[]`, `translateToEnglish` retorna o texto original. Erro final só aparece como `"Token não encontrado"` quando todas as tentativas falham, ou `"Busca vazia"` se o texto de entrada for vazio.
- Resultado limitado a `MAX_CANDIDATES = 12` cartas (depois do ranking).
- Requisições ao Scryfall (API e CDN de imagens) vão sem header customizado: o navegador manda o próprio User-Agent, e um header extra forçaria preflight de CORS. `ScryfallImage` e o fundo de commander usam a URL do Scryfall direto no `<Image>`.

## Impressão térmica

- Só duas larguras suportadas: 384px (padrão, 58mm) e 576px (80mm) (`PRINTER_WIDTHS`).
- Conversão é determinística e independente de hardware: baixa a imagem **`large`** da carta (672x936, `extractPrintImageUrl` — mais pixels de origem dão redução mais nítida; cai pra `normal`), converte pra cinza, reduz por **média de área** (não vizinho mais próximo, que serrilhava e perdia detalhe fino), estica o contraste (`autoLevel`, descartando 1% de sombras/realces), aplica realce de bordas (`unsharpMask`, gaussiana 3x3) e dithering **Floyd–Steinberg serpentino** (linhas alternam de direção, sem as diagonais do varrimento único). Tudo em [imageDithering.ts](../src/utils/imageDithering.ts) (funções puras); o resultado é empacotado em comando raster ESC/POS (`GS v 0`) prefixado por reset (`ESC @`). Ajustes finos: `DEFAULT_THERMAL_OPTIONS` (`levelClip`, `sharpen`).
- Envio via **Web Bluetooth** (`useBluetoothPrinter` + [webBluetooth.ts](../src/utils/webBluetooth.ts)), só em Chrome/Edge com o site em HTTPS: o botão Procurar abre o seletor do navegador (exige gesto do usuário; o escolhido vira o único item da lista) → conectar → descobre characteristic gravável (serviços conhecidos de impressoras térmicas primeiro, `prioritizeServices`) → escreve em chunks de `BLE_WEB_CHUNK_SIZE` + `ESC d 3` de avanço de papel. Impressoras Bluetooth Classic (SPP) sem BLE não são suportadas. O preview visual (`previewUri`) é gerado por um encoder PNG grayscale caseiro (`zlib` "stored").
- O Web Bluetooth só enxerga serviços declarados em `optionalServices` (`BLE_KNOWN_WRITE_SERVICES` + `BLE_EXTRA_PRINTER_SERVICES`); se nenhum serviço gravável for achado, o erro lista os UUIDs visíveis. Fechar o seletor sem escolher é silencioso; Bluetooth desligado/ausente ou bloqueado pelo navegador aparece como erro no seletor.
- Voz (`speechRecognition.ts`) carrega via `require` protegido; se não carregar ou o navegador não tiver reconhecimento de voz, o app abre e o microfone fica desativado com aviso.
- Ordem do fluxo: conversão → envio BLE (aguardado) → animação de "revelação" (clip da imagem colorida sobre o preview em P&B, 1.4s) → fecha o modal. Animação é cosmética e só roda após envio bem-sucedido; falha no envio (ou impressora desconectada) mostra `printError` e mantém o carrossel aberto.
- Conexão: `Confirmar` sem impressora conectada abre o `PrinterPicker`; escolher um dispositivo conecta e dispara a impressão. Trocar de impressora desconecta a anterior. Desconexão espontânea limpa o estado (nova seleção necessária).
- Escrita usa `withoutResponse` quando a characteristic suporta (15ms entre chunks pra não estourar buffer da impressora), senão `withResponse`.
- Avanço de papel `ESC d 3` é anexado no envio (`useBluetoothPrinter.print`), não faz parte de `convertCardForPrint`.

## Divergências em relação ao CLAUDE.md

- CLAUDE.md prevê "fluxo de configuração inicial → jogo" com tela de setup separada; a implementação usa um modal de novo jogo (`NewGameModal`) sobre a própria `GameScreen`, não uma rota separada.
- CLAUDE.md não documenta os domínios de busca/tradução/impressão de token — são adições reais do código sem contrapartida nas regras de arquitetura.
- `useBluetoothPrinter` usa `navigator.bluetooth` — hook de infraestrutura fora do padrão puro de `hooks/` do CLAUDE.md, pois encapsula I/O de hardware.
- `@react-native-async-storage/async-storage` está instalado mas não usado — não constitui persistência (CLAUDE.md permite persistência só se pedida explicitamente).

## Layout da grade e modal de token

- Grade por número de jogadores: 2/4/7/8 em linhas (`PLAYER_ROW_LAYOUT`); 3 = 1 à esquerda + 2 empilhados; 5 = 1 à esquerda + 2×2 à direita; 6 = 1 em cada ponta + 2×2 no meio (`PLAYER_COLUMN_LAYOUT`).
- Modal de resultado do token (`CardSearchLauncher`) em paisagem: imagem/carrossel à esquerda, opções de impressão e botões à direita (`isLandscape` de `useResponsive`); a altura da imagem é limitada (`TOKEN_LANDSCAPE_RESERVED_HEIGHT`, `TOKEN_PORTRAIT_IMAGE_HEIGHT_RATIO`) pra que os botões nunca saiam da tela. A animação de revelação também respeita a altura.
- Carrossel de tokens (`TokenCarousel`): a miniatura selecionada tem borda `primary` de 3px (as demais ficam com opacidade reduzida) e a fileira rola pra mantê-la centralizada (`calculateCenteredScrollOffset`); nas pontas, onde não dá pra centralizar, o scroll trava no limite. A largura visível é lida com `measure()` e não `onLayout`, que não dispara dentro de `Modal` no web. Tamanhos em `THUMB_WIDTH`/`THUMB_GAP` ([layout.ts](../src/constants/layout.ts)).
- `ScryfallImage` mostra quadrado cinza enquanto carrega e quadrado vermelho com `!` se o download ou a renderização falhar (o motivo vai pro `console.warn` com prefixo `[ScryfallImage]`).
- **Painel do jogador** (`PlayerCard` + `usePanelSwipe`): duas páginas lado a lado, [contadores | vida]; começa na vida. **Arrastar pra direita** revela a página de contadores (dano de comandante, veneno, contadores customizados e atalhos "＋ Contador", "Mana" e "Cor", que abrem modais); arrastar pra esquerda ou tocar em "Vida ›" volta. O botão "⚔ ›" no canto da página da vida também abre os contadores (útil no web, sem toque). O gesto só é assumido depois de `PANEL_SWIPE_SLOP` (12px) na horizontal e com movimento mais horizontal que vertical, pra não roubar toques nos botões de vida; troca de página passando de `PANEL_SWIPE_THRESHOLD` (25% da largura) ou com arrasto rápido. Substituiu o antigo menu `⋯`.
- **Botão de turno** (`TurnButton`): no card do jogador da vez, uma pílula dourada grande com "Turno N" e o cronômetro, entre as iniciais e a vida (linha própria de altura fixa, não fica por cima da vida nem dos botões). Tocar passa o turno. O texto fica sempre numa linha só: em cards estreitos a fonte encolhe em vez de quebrar.
- **Painéis girados para cada jogador** (`getSeatRotations` em [players.ts](../src/utils/players.ts) + `RotatedView`): pensando no aparelho deitado no centro da mesa, cada painel fica de frente pra quem senta daquele lado. Layouts em linhas: linha de cima 180°, linha de baixo 0°. Layouts em colunas: coluna com um jogador só na ponta esquerda 90°, na ponta direita 270°; colunas de dois, o de cima 180° e o de baixo 0°. Em 90°/270° o conteúdo é montado com largura e altura trocadas. O tamanho de cada célula é calculado pela grade (`PlayerGrid` mede só a si mesma e divide pelo nº de colunas/linhas), não medido célula a célula: no web a medida da célula falhava ao trocar o nº de jogadores e o painel lateral ficava vazio. O swipe converte o arrasto da tela para os eixos do painel (`toPanelAxes`), então "pra direita" é sempre a direita de quem está de frente pro painel. Os modais abertos pelo card (contador, mana, cor) também giram junto. Os tamanhos da grade e do card vêm de `useElementSize`, que além do `onLayout` remede sempre que a janela muda (girar entre retrato e paisagem, redimensionar o navegador): no web o `onLayout` nem sempre dispara nesses casos e os painéis de 90°/270° e o swipe ficavam com a medida velha. Em card estreito (menos de 170px, ex.: retrato com 4+ jogadores) o atalho "⚔ ›" some do cabeçalho pra caber as iniciais; o swipe continua funcionando. A tela de novo jogo e a busca de token não giram.
- **Botão de busca de token** (centro da mesa): círculo roxo chapado com lupa desenhada, dentro de um **recorte** circular (`SEARCH_FAB_SIZE`, folga `SEARCH_FAB_GAP` igual ao vão entre painéis) na cor do fundo e com a mesma borda fina dos painéis (`colors.panelBorder`), sem sombra: parece encaixado entre os painéis, no mesmo nível, e não flutuando por cima. Fica sempre num encontro de colunas (`getSearchFabLeft` em [players.ts](../src/utils/players.ts): meio da grade em layouts de linhas, divisa depois da metade das colunas nos de colunas; ex.: 2/3 da largura com 5 jogadores), onde só há cantos de painéis, então não cobre as iniciais, que ficam centralizadas no topo de cada painel. Com 7 jogadores (linhas de 4 e 3) ainda encosta no painel do meio da linha de baixo.
- **Teclado virtual** (`useKeyboardInset`): com o teclado aberto, os modais de busca de token e de novo jogo ganham espaço embaixo igual à altura coberta pelo teclado (diferença entre a janela e a `visualViewport`) e sobem, sem ficar escondidos. No Android o `index.html` também pede `interactive-widget=resizes-content`, que faz a página encolher com o teclado.
- **Barra do topo escondível**: o botão "⌃" no fim da barra esconde título e botões pra dar mais área aos painéis; com ela escondida fica só uma abinha "▾" no topo (na mesma divisa de colunas do botão de busca, no vão entre painéis) que traz a barra de volta. Se sair versão nova do app com a barra escondida, a abinha fica dourada. Não é salvo: ao recarregar a barra volta.
