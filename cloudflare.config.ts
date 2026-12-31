import { bindings, defineConfig, triggers } from "cf/config";

export default defineConfig({
  worker: {
    name: "ruthe-cristina",
    entrypoint: "src/server.ts",
    compatibilityDate: "2026-12-31",
    compatibilityFlags: ["nodejs_compat"],
    observability: { enabled: true },
    env: {
      SUPABASE_SECRET_KEY: bindings.secret(),
      // Endereço público, usado nos links do Telegram e dos avisos. Troque aqui se o site mudar de endereço.
      SITE_URL: bindings.text("https://ruthe-cristina.bielsegundo2020.workers.dev"),
      // Enquanto for "sim", o site pede para não aparecer no Google. Apague ao trocar o endereço oficial.
      COPIA_DE_TESTE: bindings.text("sim"),
    },
    // Avisos programados: a cada 30 minutos, das 07:00 às 21:30 de Brasília (aqui o horário é UTC).
    triggers: [triggers.scheduled({ schedule: "0,30 0,10-23 * * *" })],
  },
});
