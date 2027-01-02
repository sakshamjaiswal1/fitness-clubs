# Engineering handoff

Fitness Clubs has one React application, two branded deployments and one shared Supabase backend. A tenant is a gym organization. Each organization can have branches. Each deployment serves both its public website and its admin tools.

| Start here when you need to… | Guide |
| --- | --- |
| Run the app, onboard a gym, test or release | [Operations](operations.md) |
| Understand which rows a login can see, add a table or debug access | [Tenancy, Auth and database](tenancy.md) |
| Change a logo, theme, landing section, price display or owner editor | [Website and branding](website.md) |
| Change a member workflow, sale, report, receipt or staff permission | [Admin modules](admin.md) |

## Nx project map

| Project | Responsibility | First file to open |
| --- | --- | --- |
| web | Vite build, React routes, admin pages and queries | [project targets](../apps/web/project.json), [App](../apps/web/src/App.tsx), [admin routes](../apps/web/src/AdminRoutes.tsx) |
| config | Client defaults, plans, editable design and hours | [site](../libs/config/src/site.ts), [website](../libs/config/src/website.ts), [hours](../libs/config/src/hours.ts) |
| theme | Shared tokens, per-client CSS and images | [tokens](../libs/theme/src/tokens.css), [brands](../libs/theme/src/clients/) |
| modules | Public components, including pricing, motion and location | [components](../libs/modules/src/components/) |
| api | Anonymous catalog, authenticated client and generated row types | [catalog](../libs/api/src/catalog.ts), [client](../libs/api/src/supabase.ts), [schema](../libs/api/src/schema.ts) |
| auth | Session checks, role context and query cache lifetime | [access](../libs/auth/src/access.tsx) |
| ui | Shared account status label | [AccountStatus](../libs/ui/src/AccountStatus.tsx) |

Most admin controls live in [web components](../apps/web/src/components/). Database behavior lives in [ordered SQL migrations](../supabase/migrations/). [Tools](../tools/) includes both offline verification and scripts with live administrative privileges. Check the runbook before running a script.

## Trace a change

**Example — change the Tanya Fitness membership price.** An owner edits the plan in Settings. The mutation updates the visible plan under database policy. Reload the public page and inspect the catalog response for that slug. The pricing component multiplies the monthly amount by the selected duration. Check a new sale against the current plan and confirm existing membership amounts are unchanged. If shipped fallback prices also need changing, update that client's JSON and rebuild. Verify All Fitness separately because the same plan ID can exist in both organizations.

**Example — add a report.** Start at Dashboard, follow its hook to the underlying view and check how the view preserves row-level security. Add a test with two organizations and a restricted branch assignment before displaying totals. Include a staff login in the review because owners can see more branches.
