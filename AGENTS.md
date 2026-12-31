# Estúdio Ruthe Cristina: site de agendamento

- **Where it runs.** Cloudflare Workers (`cloudflare.config.ts`, `cf` CLI) + the owner's own Supabase project. This version does not use Lovable. The `main` branch still syncs to the old Lovable site: never merge this branch into it without the owner's say-so.
- **Database.** Every change is a new file in `supabase/migrations/`, already applied to the project with the same version number.
- **Secrets.** `SUPABASE_SECRET_KEY`, `TELEGRAM_BOT_TOKEN`, `TELEGRAM_ADMIN_CHAT_ID` live in Cloudflare (`cf workers secrets update`) and, for local tests, in `.dev.vars` (git-ignored). `.env` holds public values only.
- **"Confirm email" must stay on in Supabase Auth.** Why: admin invites are matched by e-mail, so an unconfirmed address could claim one.

## Project rules

- Scheduling and deposit rules live in Postgres functions (`criar_agendamento`, `cancelar_agendamento`, `horarios_ocupados`, `expirar_pendentes`) plus an exclusion constraint; `src/lib/agenda.ts` only mirrors them for the UI. Why: the database is the single source of truth against double booking.
- Clients never write `agendamentos` directly; they go through the RPCs. Admin edits use RLS (`has_role(..., 'admin')`). Why: prices, deposit and credit must not be client-controlled.
- Unpaid bookings expire lazily: `expirar_pendentes()` runs before listings and bookings, and availability ignores expired rows. Why: no scheduled job needed.
- All times are America/Sao_Paulo (fixed UTC-03:00). Why: the studio operates in one timezone.
- Public catalogue data is read through `getCatalogo` (server function); private data through the browser Supabase client with `enabled: !!session`. Why: SSR for the public pages, RLS for the rest.
- Admin-uploaded photos go to the private `catalogo` bucket and are served by `/api/public/foto/*`. Why: the bucket stays private and only photo folders are reachable. Photos are shrunk and re-encoded in the browser, which drops the location the phone stores in them.
- Scheduled notifications run in the `scheduled` handler of `src/server.ts`, every 30 minutes (`triggers` in `cloudflare.config.ts`, in UTC). Why: no public address to protect. Links use the `SITE_URL` binding.
- Roles live in `user_roles`, never on `profiles`. Why: prevents privilege escalation.
- Admin access for a person without an account is granted through `convites_admin` (lower-case email, single use), applied by the trigger `private.preparar_acesso` on `auth.users`, which also creates the profile, only for confirmed e-mails. Why: a used invite must not restore a revoked role.
- Admin accounts never see booking: links go through `SoCliente`, `/agendar` only points them to the panel and `/minha-conta` redirects there. The panel keeps `Confirmar` (deposits to check) apart from `Agenda` (bookings by day). Why: Ruthe confirms and looks up bookings on her phone, she does not make them.
