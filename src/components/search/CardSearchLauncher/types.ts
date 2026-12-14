import { ReactNode } from "react";

export interface CardSearchLauncherProps {
  /** Botão que abre a busca (ex.: barra do celular); sem ele, o botão redondo da mesa, entre os painéis. */
  renderTrigger?: (open: () => void) => ReactNode;
}
