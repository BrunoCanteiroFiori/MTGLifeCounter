# MTG Life Counter — Regras de Arquitetura

App de contador de vida para Magic: The Gathering. **React Native + Expo + TypeScript**, 100% front-end (sem backend, sem persistência remota). Responsivo para celular, tablet e desktop (Expo Web).

## Stack

- React Native + Expo (SDK atual)
- TypeScript estrito (`strict: true`)
- Navegação: `expo-router` ou `react-navigation` (definir na primeira implementação)
- Estado global: Context API + `useReducer` (evitar Redux/Zustand — app não justifica lib externa)
- Estilos: `StyleSheet.create` + hook de responsividade custom (não usar `Dimensions` direto em componentes)
- Sem chamadas de rede. Sem AsyncStorage a menos que explicitamente pedido (persistência local é opcional/futura).

## Estrutura de pastas

```
src/
  components/       # componentes de UI puros, reutilizáveis
    <ComponentName>/
      index.tsx
      styles.ts
      types.ts
  screens/          # telas (composição de componentes + hooks de negócio)
  hooks/            # lógica de negócio reutilizável (use*.ts)
  context/          # providers de estado global (GameContext, PlayersContext)
  types/            # tipos e interfaces compartilhados
  constants/         # cores, tamanhos, valores default (vida inicial, etc.)
  utils/            # funções puras sem estado (sorteio de times, cálculos)
```

## Regras de componentes

1. **Somente componentes funcionais** com hooks. Proibido class component.
2. **Um componente por arquivo**, pasta própria quando tiver estilos/tipos próprios.
3. **Componentes de UI são "burros"**: recebem dados e callbacks via props, não acessam Context diretamente nem contêm lógica de negócio. Exceção: componentes de topo de tela (screens) podem consumir Context.
4. **Props tipadas** via `interface Props` explícita no `types.ts` do componente — nunca `any`.
5. **Sem lógica de negócio inline em JSX.** Cálculos e regras vão para `hooks/` ou `utils/`, componente só chama.
6. **Nomenclatura**: PascalCase para componentes/arquivos de componente, camelCase para hooks/funções (`usePlayerLife`, `calculateTeams`).
7. **Composição sobre herança/props gigantes**: componente com muitas responsabilidades deve ser quebrado (ex: `PlayerCard` compõe `LifeCounter`, `CommanderDamageTracker`, `CounterTracker`, `ManaTracker`).
8. **Sem estilos inline hardcoded com valores mágicos** — usar `constants/theme.ts` (cores, spacing, breakpoints).

## Regras de arquitetura / fluxo de negócio

1. **Separação estrita**: `screens` orquestram, `components` exibem, `hooks` decidem, `utils` calculam, `context` guarda estado compartilhado.
2. **Estado do jogo é centralizado** em `GameContext` (jogadores, vida inicial, contadores, times). Componentes filhos não duplicam estado local que já existe no Context, exceto estado puramente visual (ex: modal aberto/fechado).
3. **Toda mutação de estado do jogo passa por reducer/actions tipadas** (`ADD_LIFE`, `SET_INITIAL_LIFE`, `SORT_TEAMS`, `UPDATE_COUNTER`, `ADD_COMMANDER_DAMAGE`) — sem `setState` disperso mutando o mesmo domínio em vários lugares.
4. **Funções de regra de negócio são puras e testáveis**: sorteio de times, validação de número de jogadores, cálculo de dano de commander ficam em `utils/`, sem efeitos colaterais, sem acesso direto a Context.
5. **Fluxo de configuração inicial → jogo**: tela de setup (número de jogadores, vida inicial, sorteio de times) só popula o `GameContext` e navega; não existe estado de setup vazando para a tela de jogo.
6. **Cada indicador é um domínio isolado**: vida, dano de commander (por par jogador→commander adversário), veneno, contadores genéricos, mana (5 cores + incolor) são sub-estados independentes dentro do jogador, cada um com sua própria action/reducer slice.

## Responsividade

1. Hook único `useResponsive()` (ou `useBreakpoint()`) centraliza `useWindowDimensions` — proibido usar `Dimensions.get` disperso pelos componentes.
2. Breakpoints definidos em `constants/breakpoints.ts`: mobile / tablet / desktop.
3. Layout de jogadores em tela (grid de life counters) se adapta ao número de jogadores e ao breakpoint — sem tamanhos fixos em px para containers principais, usar flex/percentual.
4. Componentes de UI devem funcionar em orientação retrato e paisagem.

## Convenções gerais

- Sem comentários explicando o óbvio; comentar só decisão não óbvia.
- Sem abstração prematura: não criar hook/util genérico até 2º uso real.
- Commits e PRs seguem Conventional Commits.
