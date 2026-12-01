import { ReactNode } from "react";

import { SeatRotation } from "@/constants/layout";

export interface RotatedViewProps {
  rotation: SeatRotation;
  /** Tamanho da área (antes de girar), calculado por quem monta a grade; necessário em 90°/270°. */
  size: { width: number; height: number } | null;
  children: ReactNode;
}
