import type { ReactNode } from "react";

import { useIsAdmin } from "@/hooks/use-admin";

/** Conteúdo de quem agenda. Na conta da Ruthe ele some, ou dá lugar a `admin`. */
export function SoCliente({ children, admin = null }: { children: ReactNode; admin?: ReactNode }) {
  const { isAdmin } = useIsAdmin();
  return isAdmin ? admin : children;
}
