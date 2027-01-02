# Fitness Clubs

**New teammate or coding agent?** Start with the [module map](docs/README.md), [tenant isolation guide](docs/tenancy.md) and [development and release runbook](docs/operations.md).

> Check the database target before testing admin changes. Local website previews use browser storage, but member, payment and settings mutations can reach production.

One Nx project, web, runs a Vite React single-page application. The landing page at / and staff routes under /admin share a React root, browser router, client configuration and theme. Staff authentication and data queries load on demand. Install with Node 22.18+ and npm ci in the repository root.

| Task | Command |
| --- | --- |
| Develop All Fitness | `npm run dev` |
| Develop Tanya Fitness | `npx nx serve web --mode=dev.tanya` |
| Build All Fitness | `npm run build` |
| Build Tanya Fitness | `npm run build -- --mode=prod.tanya` |
| Preview All Fitness | `npm start` |
| Preview Tanya Fitness | `npm start -- --mode=prod.tanya` |
| Check source and themes | `npm test && npm run lint` |
| Check both production outputs after building | `npm run verify:builds` |

Use http://localhost:5180/ and http://localhost:5180/admin during development. Deploy the contents of dist/<client> at the domain root. Configure the static host to serve index.html for unmatched paths so direct visits to routes like /admin/members work. The build includes a _redirects rule for compatible hosts. Rebuild after changing client configuration or environment values.

## Shared backend

Both brands use VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY from the root .env or build environment. The Nx mode selects the brand. Staff sign in with their assigned email and fixed password. The example.com addresses are login names only and cannot receive email resets. Each login belongs to one organization with one or more branch assignments. Owner access covers every branch in that organization. Session checks and database policies enforce active membership.

The owner controls pricing, settings, deletions, archiving, audit history and enabling or disabling staff. Staff can manage members, attendance, discounts, payments and reports. The public catalog publishes the club phone, address, name and active prices. Verify these values before enabling public access. Tanya Fitness launched with one active ₹1,000 monthly membership and a personal training enquiry. Check the live catalog for current prices. Confirm UPI separately if the source settings lack that column.

## Database operations

The shared production schema and four account assignments are live. The historical import function was removed immediately after the initial copy. The migration files match the recorded production versions. Do not replay initial migrations against a populated project.

- Run `npm test` for local Postgres permissions and isolation tests. Regenerate database types with `npm run db:types` after changing the schema.
- Keep operational secrets outside Vite. The ignored .env.lucky file identifies the legacy source. The ignored .env.ops file identifies the shared target. Keep the original source secret securely available for decrypting backups.
- `node tools/backup.mjs` snapshots the legacy source only. Run `node supabase/tests/import.mjs <encrypted-file>` for a local restore rehearsal. `node tools/verify-import.mjs` compares the two databases at cutover. They are independent after migration.
- For fresh installations only, `node tools/provision.mjs reserve` creates the configured identities. `node tools/fixed-logins.mjs` initializes unused logins and writes credentials privately under .env.handoff. `node tools/provision.mjs bind` assigns the roles and branch. Never publish the handoff folder.

## New clients

Add matching JSON and theme folders in libs/config and libs/theme. Create an organization, default branch, counter and settings rows, then plans and separate Auth identities with organization and branch assignments. Extend the provisioning list for additional accounts. Build with the new slug. Never copy member or payment rows between clients.

## Website editor

Sign in as an owner and choose **Website** in the admin navigation. Pick Arena or Studio, change homepage and sign-in photography, edit the headline, choose visible sections and rearrange them with the arrows. The visit panel uses public club contact details and a separate weekly schedule in India time. A blank schedule hides opening hours. Disabling motion replaces WebGL with a photograph and disables the moving banner and Lottie.

Localhost and development builds save website designs to browser storage scoped to the club. Preview and Save locally never publish a website. Other admin tools still use the configured backend. The hosted website editor uses the club_websites migration. The existing settings policy permits owner updates only. Website content is public, so never include private information.
