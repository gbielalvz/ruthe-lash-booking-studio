import { createFileRoute } from "@tanstack/react-router";

// Serve as fotos públicas do catálogo e da galeria guardadas no armazenamento privado.
// Só entrega arquivos das pastas de fotos; nenhum dado de cliente passa por aqui.
export const Route = createFileRoute("/api/public/foto/$")({
  server: {
    handlers: {
      GET: async ({ params }) => {
        const caminho = params._splat ?? "";
        if (!/^(servicos|galeria)\/[a-z0-9-]{8,80}\.(jpg|jpeg|png|webp|avif)$/.test(caminho)) {
          return new Response("Não encontrado", { status: 404 });
        }
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin.storage.from("catalogo").download(caminho);
        if (error || !data) return new Response("Não encontrado", { status: 404 });
        return new Response(data, {
          headers: {
            "Content-Type": data.type || "image/jpeg",
            "Cache-Control": "public, max-age=31536000, immutable",
          },
        });
      },
    },
  },
});
