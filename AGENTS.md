# Working in Fitness Clubs

Read the [module map](docs/README.md) and [tenant model](docs/tenancy.md) before changing shared behavior. The [runbook](docs/operations.md) covers setup, onboarding and releases.

- Run commands from this directory. Keep one Nx web app for both public and admin routes. Changes to shared code affect every build.
- Put brand differences in client JSON, theme tokens and owner settings. Check both clients when changing a shared component.
- Determine the backend target before any writes. Local review isolates only website edits. Use synthetic data and local isolation tests for permission changes.
- Keep credentials, member data, backups and handoff files out of commits, logs and examples. Provisioning, migrations against hosted databases and production pushes are separate operational actions.
- Add forward migrations for schema changes. Update generated types and isolation tests. Document changes to routes, public fields, roles and setup alongside the implementation.
- Report which clients and roles you tested, what remains unverified and whether any hosted state changed.
