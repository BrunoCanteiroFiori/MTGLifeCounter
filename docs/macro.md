# Visão Macro — MTG Life Counter

## O que é

App de contador de vida pra Magic: The Gathering (foco Commander/EDH: vida inicial 40, 2-8 jogadores). 100% front-end, sem backend, sem persistência — estado vive só na sessão do app.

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
      ├── Header: Sortear 1º jogador + 📜 Histórico (HistoryModal, separado por turno) + Novo jogo (abre NewGameModal: nº jogadores, vida inicial, iniciais)
      ├── PlayerGrid → PlayerCard (por jogador)
      │        ├── (girado pra quem senta daquele lado, via RotatedView)
      │        ├── página da vida: iniciais, TurnButton, LifeCounter
      │        └── swipe pra direita → PlayerExtras: CommanderDamageTracker, veneno/contadores → Modais: CounterTracker | ManaTracker | ColorSwatchPicker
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
- Testes automatizados só do servidor de salas (`npm run test:sync`), da trava de vida mesa x celular (`npm run test:locks`), do histórico de ações (`npm run test:history`) e da sequência da sala sem mesa (`npm run test:shared`).
- Duas rotas: `index` (a mesa) e `jogador` (o celular de um jogador numa sala, ou quem cria uma sala sem mesa).

## Contador no celular (salas)

Dois tipos de sala no servidor `mtg-sync`:

- **Sala da mesa:** a mesa central é dona do estado; os celulares mandam ações, a mesa aplica e publica o estado.
- **Sala sem mesa:** criada por um celular, sem aparelho central. O servidor só põe as ações de todos numa ordem única (com o horário dele) e cada celular aplica a mesma sequência com o mesmo `gameReducer`; a trava da vida é decidida no servidor. Qualquer celular faz novo jogo e sorteio. A mesa também pode sair de uma sala dela e deixar os celulares seguindo sozinhos.

Ver também: [micro.md](micro.md) (estrutura de pastas e componentes) e [regras-negocio.md](regras-negocio.md) (regras e invariantes).
