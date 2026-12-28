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

export function SectionTitle({ eyebrow, title, children }: { eyebrow?: string; title: string; children?: ReactNode }) {
  return (
    <div className="mx-auto max-w-2xl text-center">
      {eyebrow && <p className="text-xs font-medium uppercase tracking-[0.35em] text-gold-deep">{eyebrow}</p>}
      <h2 className="mt-2 text-4xl font-medium text-primary sm:text-5xl">{title}</h2>
      <div className="gold-rule mx-auto mt-4 w-40" />
      {children && <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">{children}</p>}
    </div>
  );
}
