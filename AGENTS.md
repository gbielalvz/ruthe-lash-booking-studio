<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Project rules

- Scheduling and deposit rules live in Postgres functions (`criar_agendamento`, `cancelar_agendamento`, `horarios_ocupados`, `expirar_pendentes`) plus an exclusion constraint; `src/lib/agenda.ts` only mirrors them for the UI. Why: the database is the single source of truth against double booking.
- Clients never write `agendamentos` directly; they go through the RPCs. Admin edits use RLS (`has_role(..., 'admin')`). Why: prices, deposit and credit must not be client-controlled.
- Unpaid bookings expire lazily: `expirar_pendentes()` runs before listings and bookings, and availability ignores expired rows. Why: no scheduled job needed.
- All times are America/Sao_Paulo (fixed UTC-03:00). Why: the studio operates in one timezone.
- Public catalogue data is read through `getCatalogo` (server function); private data through the browser Cloud client with `enabled: !!session`. Why: SSR for the public pages, RLS for the rest.
- Admin-uploaded photos go to the private `catalogo` bucket and are served by `/api/public/foto/*`. Why: public buckets are blocked in this workspace.
- Scheduled notifications run through `POST /api/public/cron/notificacoes`, which only answers requests carrying `LOVABLE_CRON_SECRET`. Why: Lovable's scheduler only calls routes under `/api/public/`, so the secret is what protects it.
- Roles live in `user_roles`, never on `profiles`. Why: prevents privilege escalation.
- Admin access for a person without an account is granted through `convites_admin` (lower-case email, single use), applied in the sign-in hook in `src/integrations/auth/auth.server.ts`. Why: the database token carries no email, and a used invite must not restore a revoked role.
- Admin accounts never see booking: links go through `SoCliente`, `/agendar` only points them to the panel and `/minha-conta` redirects there. The panel keeps `Confirmar` (deposits to check) apart from `Agenda` (bookings by day). Why: Ruthe confirms and looks up bookings on her phone, she does not make them.
