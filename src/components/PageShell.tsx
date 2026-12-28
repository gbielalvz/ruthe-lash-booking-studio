import type { ReactNode } from "react";

import { SiteFooter } from "@/components/SiteFooter";
import { SiteHeader } from "@/components/SiteHeader";
import { WhatsAppFab } from "@/components/WhatsAppFab";

export function PageShell({ children, fab = true }: { children: ReactNode; fab?: boolean }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
      {fab && <WhatsAppFab />}
    </div>
  );
}

export function SectionTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div data-revelar="" className="max-w-2xl">
      <h2 className="text-4xl font-medium leading-tight text-primary sm:text-5xl">{title}</h2>
      {children && <p className="mt-4 leading-relaxed text-muted-foreground">{children}</p>}
    </div>
  );
}
