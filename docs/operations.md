# Development, onboarding and release runbook

[Module map](README.md) · [Tenant model](tenancy.md) · [Website](website.md) · [Admin](admin.md)

## Local setup

From the fitness-clubs root use Node 22.18+ and `npm ci`. Run one development server at a time on port 5180. Open [home](http://localhost:5180/) and [admin](http://localhost:5180/admin).

| Client | Development | Production build | Output |
| --- | --- | --- | --- |
| All Fitness (AF) | `npm run dev` | `npm run build` | `dist/all-fitness` |
| Tejaswini (TF) | `npx nx serve web --mode=dev.tejaswini` | `npm run build -- --mode=prod.tejaswini` | `dist/tejaswini` |

[Vite config](../apps/web/vite.config.mts) reads process variables first, then root `.env`. Automatic env directory loading is disabled. Editing `.env.local` alone will not switch the backend. Restart after configuration changes.

- Set both `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` to the intended project. With neither present, local public pages can show defaults and admin shows setup. A partial pair fails. Vercel builds require both.
- For write tests use a disposable backend. **Local admin can change production data.** The local guard covers website saves and automatic checkout. A deployed preview can perform both.
- Keep operational credentials outside Vite. Never share env contents, account handoff files, member exports or backups in issues or agent prompts.

## Add a gym

1. Choose a unique lowercase slug using letters, digits and hyphens, plus a unique member prefix. Reuse the slug exactly across filenames, build mode and organization row.
2. Add `libs/config/src/clients/<slug>.json` and `libs/theme/src/clients/<slug>/`. Include brand.css, campaign.jpg and every referenced brand file. Review shared public images, service descriptions, four benefits, contact details, schedule, layout, section order and plan IDs. Remove previous client details, including fallback data.
3. Run `node tools/verify.mjs`, then `npx nx serve web --mode=dev.<slug>` with the placeholder replaced. Check branding before connecting real data.
4. In a reviewed, tenant-specific database change create the organization, a Main branch, settings, number counters and plans. Set unconfirmed plans explicitly inactive because the database defaults to active. Confirm public catalog fields and fallback prices separately. Never copy members, payments or Auth IDs.
5. Provision distinct Auth users for owner and staff. Bind each to the intended organization and Main branch, then activate and sign in with fresh sessions. Verify assigned roles and wrong-club denial. Review the [identity constraints](tenancy.md) first.
6. Build with `npm run build -- --mode=prod.<slug>`. Add a Vercel project using the same repository root and matching output directory. Configure the public backend pair and domain. Include the new client in every build verification run.

**Provisioning limitation.** [provision.mjs](../tools/provision.mjs) loops over a fixed list of slug and prefix pairs and expects a branch named Main. [logins.mjs](../tools/logins.mjs) maps login identifiers. [fixed-logins.mjs](../tools/fixed-logins.mjs) processes the whole configured list and a private handoff file. For an existing installation, scope provisioning and credential initialization to the new identities before running them. Do not rerun bulk initialization for an expansion. The [root README](../README.md) describes the original fresh installation sequence.

## Tests and deployment

Run from the repository root. Both outputs must exist before the last check.

```sh
npm test
npm run lint
npm run build
npm run build -- --mode=prod.tejaswini
npm run verify:builds
```

[verify.mjs](../tools/verify.mjs) checks brand contracts and, with built outputs, HTML, assets and selected cross-brand strings. [isolation.mjs](../supabase/tests/isolation.mjs) runs migrations in PGlite with simulated Auth sessions. These checks do not exercise hosted Auth, DNS or actual Vercel variables. For SQL changes add a new migration, run `npm run db:types` locally and review the result before release.

| Production project | Mode | Domain |
| --- | --- | --- |
| fitness-clubs | prod.all-fitness | [allfitness.shiftold.in](https://allfitness.shiftold.in/) |
| tejaswinifitness | prod.tejaswini | [tejaswinifitness.shiftold.in](https://tejaswinifitness.shiftold.in/) |

Both projects track the same main branch. A push can release both. Keep [admin rewrites](../vercel.json) for direct links. For a shared schema change, test backward compatibility with both currently deployed builds before applying it once to the shared database. Release the frontend and verify each project's commit and alias independently.

Smoke-test each domain on mobile and desktop. Check title, logo, catalog response, duration totals, contact links, direct admin refresh, owner editor preview, staff denial and sign-out. Avoid test sales on production. If a frontend release fails, restore a known compatible deployment for each affected project. Frontend rollback leaves database changes and published designs in place.

## Troubleshooting

| Symptom | Check first |
| --- | --- |
| Wrong logo or wrong gym at a domain | Project alias, build mode and output folder. Default mode selects All Fitness. |
| Setup screen or access denied | Public env pair, exposed gym schema, organization slug, active membership, session validity and branch assignments. |
| Correct design locally but different live | Browser review key, published website JSON and catalog response. |
| Unexpected price | Compare actual catalog response, plan active flag and ID with the JSON fallback. Check whether one or multiple plans are active. |
| Missing members after sign-in | Check branch assignment and directory filters before changing database policies. |

## Legacy operations

[Source](../tools/source.mjs) uses legacy configuration and [target](../tools/target.mjs) uses operational configuration. [Backup](../tools/backup.mjs) snapshots the legacy source only. It does not protect current production. [Import rehearsal](../supabase/tests/import.mjs) and [comparison](../tools/verify-import.mjs) support the historical cutover. The one-time import was retired. Never replay the initial schema or import against populated production.
