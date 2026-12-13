# Admin modules

[Module map](README.md) · [Permissions](tenancy.md) · [Website editor](website.md)

[App](../apps/web/src/App.tsx) lazy-loads admin when both public backend values exist. [AdminRoutes](../apps/web/src/AdminRoutes.tsx) handles session states, page loading and owner-only routes. [AppShell](../apps/web/src/components/AppShell.tsx) owns navigation. Signed-out visitors see Login. An unauthorized admin route falls back to the dashboard for a signed-in user.

## Routes and data dependencies

All paths below start at `/admin`. Follow hook names in [queries.ts](../apps/web/src/lib/queries.ts). Database views and RPCs are defined in [migrations](../supabase/migrations/).

| Page | What to follow | Regression check with synthetic data |
| --- | --- | --- |
| [Dashboard](../apps/web/src/pages/Dashboard.tsx) at the index | Member summaries, dues, recent payments, daily visits and monthly collections feed [charts](../apps/web/src/components/charts.tsx). | Compare totals with a restricted staff user and owner. Include a month with no payments. |
| [Members](../apps/web/src/pages/Members.tsx) at `/members` | Directory search, filters and pagination via `gym.directory`. Member form uses `useSaveMember`. | Search by name and number, change filters, check the empty result and page boundaries. |
| [MemberProfile](../apps/web/src/pages/MemberProfile.tsx) at `/members/:id` | Overview, membership status, payments and attendance history. Archive and deletion are owner actions. | Renew, record a partial payment and check the balance. Test inaccessible IDs. |
| [Fees](../apps/web/src/pages/Fees.tsx) at `/fees` | Dues and payment workflows use membership status and payments. | Check discounts, overdue balances, partial and full settlement. |
| [Receipt](../apps/web/src/pages/Receipt.tsx) at `/receipt/:no` | A protected page outside AppShell. `useReceipt` resolves a receipt number within accessible payments and loads related membership data. | Open directly, refresh and print. The same number can exist at another gym. |
| [CheckIn](../apps/web/src/pages/CheckIn.tsx) at `/check-in` | Attendance inserts a member ID and updates checkout on the visit row. | Check duplicate visits, checkout and previous-day open visits. |
| [Settings](../apps/web/src/pages/Settings.tsx) at `/settings` | Owner edits organization settings and plan price or activation. [Accounts](../apps/web/src/pages/Accounts.tsx) is embedded here and queries accounts and audit logs directly. | Verify staff cannot mutate settings. Disable and re-enable a test staff account and require fresh sign-in. |
| [Website](../apps/web/src/pages/Website.tsx) at `/website` | Owner edits a draft and previews Home. See [publishing behavior](website.md). | Check both local persistence and hosted publication against a test backend. |

## Sale and payment lifecycle

1. [Dialogs](../apps/web/src/components/dialogs.tsx) collect the member, plan, duration, fees, discount and payment. Check [formatting](../apps/web/src/lib/format.ts) when changing date or currency display.
2. `useCreateMembership` submits a membership with optional payment. `useRecordPayment` submits a payment against an existing membership. Both use `gym.record_sale`.
3. The database locks the accessible member, checks the request, validates applicable plan and payment rules and allocates receipt numbers for payments. Keep these writes together. Retry an uncertain result with the same request ID and identical payload. A different actor or payload using that ID conflicts. A new sale needs a fresh ID.
4. Check query invalidation after changes. Reconcile member history, dues, dashboard totals and the receipt. Test a rejected overpayment and confirm no partial sale remains.

**Deletion has consequences.** Member deletion cascades to memberships, payments and attendance. Prefer archiving for retention. Test deletion only on disposable records.

## Attendance and communication

The hosted admin session triggers `gym.auto_checkout` for previous-day open visits using the organization's close time in India time. It runs on session availability, without a guaranteed midnight schedule. The local review guard skips this automatic call. Manual check-in and checkout still use the configured backend.

[MessageButtons](../apps/web/src/components/MessageButtons.tsx) and [messaging helpers](../apps/web/src/lib/messaging.ts) compose links for messaging apps. Check recipient normalization, club name, amount and encoded text with fictitious details. Opening a composer does not establish delivery.

## Adding an admin page

Add a lazy route and matching navigation item. Apply owner visibility in both places when required. Enforce the permission again in SQL. Keep query keys specific to the filters and record IDs, invalidate related summaries after mutations and handle loading, missing and denied results. Verify direct links and sign-out with both roles.
