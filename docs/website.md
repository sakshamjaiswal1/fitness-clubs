# Branding, public modules and website editor

[Module map](README.md) · [Tenant model](tenancy.md) · [Operations](operations.md)

## Where to make a change

| Change | Source | When it takes effect |
| --- | --- | --- |
| Brand identity, services, benefits, gallery content, coaching, default copy and plan features | [All Fitness](../libs/config/src/clients/all-fitness.json) or [Tejaswini](../libs/config/src/clients/tejaswini.json) | Rebuild that brand. Saved designs can override defaults. |
| Colors and brand assets | [Shared tokens](../libs/theme/src/tokens.css), [All Fitness theme](../libs/theme/src/clients/all-fitness/), [Tejaswini theme](../libs/theme/src/clients/tejaswini/) | Rebuild. Keep token names identical across themes. |
| Public name, address, phone, Instagram username, active plan prices | Owner Settings → database settings and plans | Refetch catalog, normally by reloading the page. Build-time titles and logos remain separate. |
| Layout, headlines, intro, photos, optional Instagram reels, motion, chat, logo visibility, section order and opening hours | Owner Website → [editor](../apps/web/src/pages/Website.tsx) | Preview renders the draft. Hosted Publish saves the design for that organization. |

## Page composition

[Home](../apps/web/src/pages/Home.tsx) builds the page using [catalog data](../libs/api/src/catalog.ts) and [design settings](../libs/config/src/website.ts). [club.css](../apps/web/src/pages/club.css) controls presentation. Use theme variables throughout shared components. The verifier checks raw colors in web and module source.

| Module | Behavior and change checks |
| --- | --- |
| [Brand](../libs/modules/src/components/Brand.tsx) and [Navbar](../libs/modules/src/components/Navbar.tsx) | Check logo visibility, mobile navigation, section anchors and footer links after hiding or reordering sections. |
| Hero, ticker, why, services and gallery | Home renders Arena and Studio variants. Verify narrow screens, keyboard use, photo cropping and both short and long copy. |
| [Plate](../libs/modules/src/components/Plate.tsx), [Pulse](../libs/modules/src/components/Pulse.tsx) and [Reveal](../libs/modules/src/components/Reveal.tsx) | 3D, Lottie and entrance effects. Check motion-off rendering and the photo fallback. Keep essential content accessible without animation. |
| [Pricing](../libs/modules/src/components/Pricing.tsx) | Duration buttons multiply monthly INR by 1, 3 or 6. One plan plus coaching renders a membership and personal training enquiry. Activating another plan switches the layout. Coaching is not a separately billed product. |
| [Visit](../libs/modules/src/components/Visit.tsx) | Home omits Visit when address, WhatsApp, schedule, email and Instagram handle are all absent. Check map, phone, email, Instagram and WhatsApp targets without sending a message. |
| [ReelShowcase](../libs/modules/src/components/ReelShowcase.tsx) | Optional white-labeled Instagram Reels showcase. Renders only when `reels` is visible and the club has an Instagram username (from Settings or brand defaults) or featured reels configured. Uploaded HD MP4 clips auto-play muted when in view; Reel links open cleanly on Instagram. |
| [Login](../apps/web/src/pages/Login.tsx) | Uses the same brand and saved login photo (including any client-only `extraPhotos` declared in `<slug>.json`). Check the signed-out page separately from the homepage preview. |

## Defaults, overrides and failures

The catalog request sends the build slug to `gym.catalog`. While loading, with no key, or if the response fails, the page uses bundled defaults. A successful result replaces the plan list and merges features by plan ID. A successful empty list stays empty on hosted builds. Local review can substitute fallback plans for an empty list. Inspect the network response before concluding that a price has been published. Keep fallback content suitable for public display even when a plan is inactive.

Development mode and localhost, 127.0.0.1 or IPv6 loopback use local review. A saved browser design at `club-website-v1:<slug>` takes precedence there. To see the remote design, remove only that club's review key and reload. A hosted preview using a production build can write to its configured database. Website JSON is public.

[Hours](../libs/config/src/hours.ts) use Asia/Kolkata. An empty array omits hours. Otherwise supply seven entries from Monday to Sunday. Use an empty string for a closed day or a same-day range such as `05:30-22:30`. Opening is inclusive and closing exclusive. Attendance uses its own close time.

## Adding a section

1. Add the section key and display label to the website config, then update every client order. Current keys are ticker, services, zones, why, lab, plans, reels, gallery and visit.
2. Render it in Home, update navigation where relevant and test editor move, hide, preview and restore actions.
3. Plan compatibility for stored designs. The frontend requires a complete order and falls back to defaults for invalid designs. The [database validator](../supabase/migrations/20261213152949_club_websites.sql) also checks allowed keys, photos and order. Add a forward migration accepting the transition, preserve existing owner choices and test old and new designs before tightening validation.
4. Update [verification](../tools/verify.mjs) and [database fixtures](../supabase/tests/isolation.mjs). Check both layouts on mobile and desktop.
