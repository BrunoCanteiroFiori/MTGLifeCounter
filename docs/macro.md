# Visão Macro — TCG Life Counter

## O que é

App de contador de vida para TCGs. Hoje cobre Magic: The Gathering (foco Commander/EDH: vida inicial 40, 2-8 jogadores); Flesh and Blood está planejado. 100% front-end, sem backend, sem persistência — estado vive só na sessão do app.

## Stack real

- React Native + Expo SDK 57, `expo-router` (file-based, `app/`)
- React 19, TypeScript
- Estado global: Context API + `useReducer` (`GameContext` + `gameReducer`)
- Roda só no navegador (site/PWA) via `react-native-web`
- `expo-speech-recognition` (voz), `expo-blur` (efeito visual sorteio), `jpeg-js` (decode de imagem); impressora térmica por Web Bluetooth (Chrome/Edge)
- `@react-native-async-storage/async-storage` está no `package.json` mas **não é usado em nenhum lugar** — não há persistência implementada.

## Domínios da aplicação

1. **Contador de vida multiplayer** — grade de jogadores, vida, cores, nomes.
2. **Sub-indicadores por jogador** — dano de comandante (por oponente), veneno, mana (WUBRGC), contadores genéricos.
3. **Turno** — jogador ativo, cronômetro, avanço de turno, sorteio de primeiro jogador.
   - **Histórico de ações** — tudo que mudou em cada jogador (vida, dano de comandante, veneno, mana, contadores, land), separado por turno, na mesa e no celular (botão 📜).
4. **Busca de token no Scryfall** — busca por voz/texto em português, tradução PT→EN, parsing de atributos (P/T, habilidades, tipo de criatura).
5. **Impressão térmica de token** — conversão da imagem da carta em bitmap ESC/POS (dithering) pra impressora térmica e envio dos bytes via Bluetooth LE (scan, conexão, escrita em chunks — `useBluetoothPrinter`).

Os domínios 4 e 5 não estão descritos no `CLAUDE.md` mas existem no código (`useScryfallSearch`, `scryfallApi.ts`, `useBluetoothPrinter`, `imageProcessing.ts`, `CardSearchLauncher`, `PrinterPicker`, `TokenCarousel`).

## Fluxo de alto nível

```
app/_layout.tsx (GameProvider)
      │
      ▼
app/index.tsx → GameScreen
      │
      ├── Header (uma linha): 📜 Histórico (HistoryModal, separado por turno) + 📱 sala + Novo jogo (abre NewGameModal: nº jogadores, vida inicial, iniciais, sortear o 1º jogador)
      ├── PlayerGrid → PlayerCard (por jogador)
      │        ├── (girado pra quem senta daquele lado, via RotatedView)
      │        ├── página da vida: iniciais, TurnButton, LifeCounter
      │        └── arrastar em qualquer direção → PlayerExtras (rolável): CommanderDamageTracker, veneno/contadores → Modais: CounterTracker | ManaTracker | ColorSwatchPicker
      └── CardSearchLauncher (FAB) → busca Scryfall → TokenCarousel → impressão térmica
                        └── PrinterPicker (modal de scan/seleção Bluetooth)
```

A configuração (nº jogadores, vida inicial, iniciais) fica no modal `NewGameModal`, que abre ao iniciar o app e no botão "Novo jogo", sobre a própria `GameScreen` (não é uma rota separada, como a regra 5 do `CLAUDE.md` previa).

## Distribuição

O alvo é a **web como PWA**: `npm run build:web` gera `dist/` pra subir em qualquer servidor estático com HTTPS; o usuário instala pelo navegador (ícone de instalar da barra de endereço ou menu do Chrome/Edge no Android/PC, "Adicionar à Tela de Início" no iPhone) e o app se atualiza sozinho a cada deploy (service worker). Detalhes em [deploy-web.md](deploy-web.md).

## Limites conhecidos

- Sem rede persistente exceto chamadas pontuais (Scryfall search, MyMemory translate) e, só com sala aberta, o WebSocket do contador no celular (`/sync`, serviço `mtg-sync`) — falha de rede degrada graciosamente (retorna vazio/texto original, ou a sala reconecta sozinha), não quebra o app.
- Impressão só por Web Bluetooth (Chrome/Edge, site em HTTPS; Safari/iPhone não tem); impressoras Bluetooth Classic (SPP) não são suportadas. Conexão não é persistida entre sessões (sem AsyncStorage).
- `GameScreen` aplica safe-area insets pra respeitar notch/cutout.
- Testes automatizados só do servidor de salas (`npm run test:sync`), da trava de vida vista no aparelho (`npm run test:locks`), do histórico de ações (`npm run test:history`), da sequência de ações da sala (`npm run test:shared`) e da sequência do sorteio do 1º jogador (`npm run test:spin`).
- Duas rotas: `index` (a mesa) e `jogador` (o celular de um jogador numa sala, ou quem cria uma sala pelo celular).

## Contador no celular (salas)

Um tipo só de sala no servidor `mtg-sync`, e **o servidor é sempre a fonte da verdade**: com ou sem tela de mesa, com ou sem celulares, a partida fica nele. O servidor põe as ações de todos os aparelhos numa ordem única (com o horário dele) e cada aparelho aplica a mesma sequência com o mesmo `gameReducer`; a trava da vida é decidida no servidor. Cada aparelho é só uma visão da partida: a tela de mesa (mexe em qualquer painel) é mais um aparelho, e se ela sair, travar ou recarregar os celulares seguem. Qualquer aparelho faz novo jogo (com o sorteio do 1º jogador, que tem a mesma animação em todos os aparelhos conectados) e encerra a sala pra todos, e qualquer um busca e imprime tokens na impressora Bluetooth conectada a ele. Sem banco: a sala vive em memória e some com 2h vazia ou 2h sem uso; se o servidor reiniciar, o primeiro aparelho que voltar com o token recria a sala com o estado que tinha.

**Painel de administração** (`/adm`, servido pelo próprio `mtg-sync`): com a senha do secret `ADMIN_TOKEN`, mostra todas as salas abertas e os jogadores em tempo real e exclui salas.

Ver também: [micro.md](micro.md) (estrutura de pastas e componentes) e [regras-negocio.md](regras-negocio.md) (regras e invariantes).
