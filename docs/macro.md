# Visão Macro — MTG Life Counter

## O que é

App de contador de vida pra Magic: The Gathering (foco Commander/EDH: vida inicial 40, 2-8 jogadores). 100% front-end, sem backend, sem persistência — estado vive só na sessão do app.

## Stack real

- React Native + Expo SDK 57, `expo-router` (file-based, `app/`)
- React 19, TypeScript
- Estado global: Context API + `useReducer` (`GameContext` + `gameReducer`)
- Web/mobile via `react-native-web`
- `expo-speech-recognition` (voz), `expo-blur` (efeito visual sorteio), `jpeg-js` (decode de imagem), `expo-navigation-bar` (modo imersivo Android), `react-native-ble-plx` (Bluetooth LE pra impressora térmica; exige development build; no Expo Go o recurso é desativado, e no Chrome/Edge do PC o envio usa Web Bluetooth), `expo-dev-client` (development build)
- `@react-native-async-storage/async-storage` está no `package.json` mas **não é usado em nenhum lugar** — não há persistência implementada.

## Domínios da aplicação

1. **Contador de vida multiplayer** — grade de jogadores, vida, cores, nomes.
2. **Sub-indicadores por jogador** — dano de comandante (por oponente), veneno, mana (WUBRGC), contadores genéricos.
3. **Turno** — jogador ativo, cronômetro, avanço de turno, sorteio de primeiro jogador.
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
      ├── Header: Sortear 1º jogador + Novo jogo (abre NewGameModal: nº jogadores, vida inicial, iniciais)
      ├── PlayerGrid → PlayerCard (por jogador)
      │        ├── (girado pra quem senta daquele lado, via RotatedView)
      │        ├── página da vida: iniciais, TurnButton, LifeCounter
      │        └── swipe pra direita → PlayerExtras: CommanderDamageTracker, veneno/contadores → Modais: CounterTracker | ManaTracker | ColorSwatchPicker
      └── CardSearchLauncher (FAB) → busca Scryfall → TokenCarousel → impressão térmica
                        └── PrinterPicker (modal de scan/seleção Bluetooth)
```

A configuração (nº jogadores, vida inicial, iniciais) fica no modal `NewGameModal`, que abre ao iniciar o app e no botão "Novo jogo", sobre a própria `GameScreen` (não é uma rota separada, como a regra 5 do `CLAUDE.md` previa).

## Distribuição

O alvo é a **web como PWA**: `npm run build:web` gera `dist/` pra subir em qualquer servidor estático com HTTPS; o usuário instala pelo navegador (ícone de instalar da barra de endereço ou menu do Chrome/Edge no Android/PC, "Adicionar à Tela de Início" no iPhone) e o app se atualiza sozinho a cada deploy (service worker). Não usa mais Expo Go nem development build (`expo-dev-client` removido). Detalhes em [deploy-web.md](deploy-web.md).

## Limites conhecidos

- Sem rede persistente exceto chamadas pontuais (Scryfall search, MyMemory translate) — falha de rede degrada graciosamente (retorna vazio/texto original), não quebra o app.
- Impressão só em Android/iOS via BLE; impressoras Bluetooth Classic (SPP) não são suportadas. Conexão não é persistida entre sessões (sem AsyncStorage).
- Tela cheia: status bar escondida (`StatusBar hidden`) e barra de navegação do Android escondida via `useImmersiveMode` (reaparece com swipe da borda). `GameScreen` aplica safe-area insets pra respeitar notch/cutout. Comportamento da barra ao abrir `Modal` nativo não verificado em aparelho real.
- Sem testes automatizados no repositório.
- Sem navegação multi-tela real (expo-router configurado mas só uma rota, `index`).

Ver também: [micro.md](micro.md) (estrutura de pastas e componentes) e [regras-negocio.md](regras-negocio.md) (regras e invariantes).
