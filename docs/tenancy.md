# Tenant isolation, authentication and data

[Module map](README.md) · [Admin workflows](admin.md) · [Onboarding](operations.md)

## Follow one request

1. [Vite](../apps/web/vite.config.mts) resolves the build mode to a slug. For example, `prod.tejaswini` injects `VITE_CLUB_SLUG=tejaswini`, aliases `#client` and `#theme-client`, and emits one brand's assets. There is no runtime tenant picker.
2. A visitor calls [gym.catalog](../libs/api/src/catalog.ts) with a slug. Anyone can request another active club's public catalog. Treat every returned field as public. The [website migration](../supabase/migrations/20261213152949_club_websites.sql) contains the current projection.
3. On an admin route, [Admin](../apps/web/src/Admin.tsx) loads the auth layer. The [Supabase client](../libs/api/src/supabase.ts) targets schema `gym` and scopes browser session storage by Supabase hostname and club slug.
4. [AuthProvider](../libs/auth/src/access.tsx) looks up the signed-in user in `organization_users`, joining organizations by the built slug. A missing match denies access and signs out locally. Auth events and a 60-second recheck refresh access. The React Query cache is recreated when organization, user or owner status changes.
5. PostgreSQL evaluates privileges and row-level security (RLS) for private queries. The authenticated identity determines the accessible organization. A slug, hostname, hidden button or supplied row ID cannot grant another organization's privileges.

## Database relationships

Read the [tenant migration](../supabase/migrations/20261213133600_fitness_clubs_tenant_access.sql) alongside later migrations. The exposed API uses `gym`. Internal policy helpers live in `club_private`.

| Scope | Tables and rules |
| --- | --- |
| Organization | `organizations` has unique slug and prefix. Settings and number counters each have one row per organization. Plans are keyed by organization and plan ID. Member and receipt numbering is organization-wide. |
| Identity | `organization_users.user_id` is the primary key referencing Auth. One identity can belong to only one organization. A person working for two clients needs separate identities under this schema. |
| Branch | `branches` belongs to an organization. `branch_users` assigns staff to one or more branches. Owners cover all branches of their own organization. |
| Operations | Members, memberships, payments and attendance carry organization and branch IDs. Composite foreign keys prevent mixing a member, membership or payment from different scopes. |
| Control | `sale_requests` stores retry results per organization and request ID. `audit_logs` records actions with organization and actor. Audit reads are owner-only. |

`club_private.org()` checks the Auth user, JWT session ID, live session creation time against `valid_from`, and active account and organization flags. `owner()` checks that same scope. `allowed_branches()` orders branches by name then ID. `home_branch()` selects the first allowed branch. New members default there. Sales follow the member's branch. **Before adding a second branch**, review default assignment and the UI. Renaming branches can change the default and the app has no explicit branch picker.

## Access matrix

| Action | Public | Staff | Owner |
| --- | --- | --- | --- |
| Read public catalog and website | Yes | Yes | Yes |
| Members, attendance, sales, discounts, payments, reports and receipts | No | Assigned branches | All own branches |
| Read operational settings and plans | No | Own organization | Own organization |
| Archive or delete members, delete payments | No | No | Yes |
| Change settings, plans and published website | No | No | Yes |
| Read audit history and enable or disable staff | No | No | Yes |

Changing staff status through `gym.set_staff_active` advances `valid_from`. Re-enabled staff must sign in again. The UI may take time to refresh. Database checks apply independently of that refresh. Organization membership and branch assignments are separate, so a valid login can have no visible members.

## Adding a tenant-owned table or RPC

- Add a new timestamped migration. Decide whether the data belongs to the whole organization or a branch. Follow the corresponding settings or members pattern, including scoped uniqueness, composite references and indexes.
- Enable RLS, grant only necessary operations and columns, and check both existing and proposed row scope for updates. Preserve organization and branch ownership on writes. Use invoker views for reports.
- Prefer invoker functions. For privileged helpers, pin the search path, fully qualify objects, restrict execute permissions and validate actor, scope and inputs inside the function. Keep service credentials outside the browser.
- Extend [isolation tests](../supabase/tests/isolation.mjs) with allowed and denied reads and writes, wrong-branch and wrong-organization IDs, inactive sessions and aggregates. Assert affected row counts because RLS may silently return zero rows.
- Run `npm run db:types` and review the generated diff. Check [app types](../apps/web/src/lib/types.ts) and query payloads separately. Run the [release checks](operations.md).

A future cross-organization login would require revisiting the user primary key, session scope, policies, single-row queries and cache boundaries together. Changing the client slug alone would leave those assumptions intact.
