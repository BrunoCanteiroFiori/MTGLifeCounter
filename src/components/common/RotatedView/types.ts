import { ReactNode } from "react";

import { SeatRotation } from "@/constants/layout";

export interface RotatedViewProps {
  rotation: SeatRotation;
  children: ReactNode;
}
