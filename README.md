# CA Firm Client Management (Secure Multi-User)

Production-ready TypeScript web app for CA firms to manage:
- Clients and assignments
- Encrypted credential vaults
- ITR year-wise file storage and previews
- Team work-status tracking
- Admin operations and audit logs

## Stack
- Next.js App Router + TypeScript + Tailwind CSS
- Supabase (Postgres, Auth, Storage, RLS)
- AES-256-GCM encryption for vault secrets

## Key Security Features
- AES-256-GCM encryption before DB insert (`vault_credentials`)
- No plaintext password storage
- Vault passwords never returned by list endpoints
- Audit logging for login, vault reveal/copy, file actions, status updates
- Row Level Security policies for role + assignment boundaries
- Signed file URLs (60s expiry)
- Login rate limiting (5 failed attempts -> 15 min lockout)
- CSP and hardening headers
- Zod validation on API payloads
- Append-only audit table behavior

## Roles
- `admin`
  - Manage users and client assignments
  - Manage settings and deadlines
  - View audit log
  - Delete ITR files and soft-delete clients
- `staff`
  - Manage assigned clients
  - Use vault for assigned clients
  - Update work status/remarks

## Project Structure
- `src/app/(auth)` - login/reset flows
- `src/app/(dashboard)` - dashboard pages and modules
- `src/app/api` - secured API routes
- `src/components` - reusable UI and module components
- `src/lib` - auth, supabase clients, crypto, validation, audit utilities
- `supabase/migrations/001_init.sql` - schema + RLS + storage policies
- `supabase/seed.sql` - sample seed data

## Setup
1. Install dependencies:
```bash
npm install
```

2. Create env file:
```bash
cp .env.example .env.local
```

3. Add your Supabase values in `.env.local`:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY`
- `VAULT_ENCRYPTION_KEY` (32-byte key)

4. Apply SQL migration:
- Open Supabase SQL editor
- Run `supabase/migrations/001_init.sql`
- Run `supabase/migrations/002_numeric_ids_rebuild.sql` (enforces numeric IDs across all app tables)
- Run `supabase/seed.sql` (optional)

5. Auth config in Supabase:
- Enable Email/Password provider
- Configure password reset email template
- Optional: enable MFA/TOTP and enforce via app setting

6. Start app:
```bash
npm run dev
```
Open `http://localhost:3000`.

## Storage Path Convention
ITR files are saved to:
`clients/{client_id}/itr/{AY}/{filename}`

Bucket used: `itr-files` (private).

## CSV Import
- Admin panel supports bulk import.
- Template: `/public/templates/client-import-template.csv`
- PAN validation enforced (`AAAAA9999A`).

## Deployment (Vercel)
1. Push repo to GitHub.
2. Import project in Vercel.
3. Add the same env vars in Vercel Project Settings.
4. Deploy.

## Notes
- This app uses `proxy.ts` (Next.js middleware replacement).
- Optional reminder emails can be added via Supabase Edge Functions + Resend/SendGrid.
- Ensure Supabase Auth JWT includes role metadata if you want strict proxy-level role gating; DB and page-level checks are already enforced.
