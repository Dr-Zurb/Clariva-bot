# Clariva — Brand Reference

> **Last updated:** 2026-12-13  
> **Owner:** Design / Product (promote to a named person when the team grows).  
> This is the single source of truth for all visual and copy decisions in the dashboard. All new UI work should reference this doc before picking a colour, font size, or writing system copy.

---

## Identity

**Product:** Axolem — turn your audience into your practice. Every message, page and PDF says Axolem. HALO AID PRIVATE LIMITED is the company behind it, and appears only where the legal name belongs: invoices, the privacy policy, the terms, and the website footer.

**Tone statement:** Clinical, calm, modern. We respect the doctor's time and never patronize the patient. Every word earns its place. Write public marketing as if the doctor's own patient will read it. Prefer *patients, practice, visits* over *leads, funnel, influencer*.

**Public line:** Turn your audience into your practice. Teleconsult or in-clinic — order, not a decision. "Doctor creators" is a category word (ads, community, About) — the hero describes the behaviour, not the label.

**Second pitch:** `/clinics` — same product, clinic opener is records, visits, and prescriptions — not a receptionist replacement. `/` stays creator-first. "For clinics" in the marketing nav is an exit, not a gate.

---

## Palette

All values are defined as CSS variables in `frontend/app/globals.css`. The Tailwind config reads them via `hsl(var(--name))`. **Never hard-code hex or rgb values in components** — use the token names.

| Token | HSL | Semantic usage |
|---|---|---|
| `--background` | `0 0% 100%` | Page and card surface (white) |
| `--foreground` | `222 47% 11%` | Primary text — slate-900 weight |
| `--card` | `0 0% 100%` | Card surface (same as background in light mode) |
| `--card-foreground` | `222 47% 11%` | Text on cards |
| `--popover` | `0 0% 100%` | Dropdown / tooltip backgrounds |
| `--popover-foreground` | `222 47% 11%` | Text in popovers |
| `--primary` | `223 79% 50%` | Royal blue `#1E56E0`. Buttons, links, the doctor's accept action. Dim: `223 70% 58%`. |
| `--primary-foreground` | `0 0% 100%` | Text on primary surfaces (white). Dim: `222 47% 7%`. |
| `--secondary` | `210 40% 96%` | Secondary button / tag background — slate-100 |
| `--secondary-foreground` | `222 47% 11%` | Text on secondary surfaces |
| `--muted` | `210 40% 96%` | Muted backgrounds (disabled fields, metadata areas) |
| `--muted-foreground` | `215 16% 47%` | Muted text — slate-500 |
| `--accent` | `210 40% 96%` | Pale slate, same as `--secondary`. Hover and selected surfaces only. Dim: `217 33% 17%`. |
| `--accent-foreground` | `222 47% 11%` | Text on accent, same as `--foreground`. Dim: `210 40% 98%`. |
| `--ai` | `257 85% 55%` | Logo violet `#622BEE`. Means AI, and only AI. Dim: `257 90% 72%`. |
| `--ai-foreground` | `0 0% 100%` | Text on a solid AI surface. Dim: `222 47% 7%`. |
| `--destructive` | `0 72% 51%` | Error / destructive actions — rose-600 |
| `--destructive-foreground` | `0 0% 100%` | White text on destructive |
| `--success` | `142 71% 38%` | Positive outcome — emerald-600 |
| `--success-foreground` | `0 0% 100%` | White text on success |
| `--warning` | `38 92% 50%` | Warning / caution — amber-500 |
| `--warning-foreground` | `24 10% 10%` | Dark text on warning |
| `--info` | `199 89% 48%` | Informational — sky-500 |
| `--info-foreground` | `0 0% 100%` | White text on info |
| `--border` | `214 32% 91%` | Default border — slate-200 |
| `--input` | `214 32% 91%` | Input field border |
| `--ring` | `223 79% 50%` | Focus ring — matches primary. Dim: `223 70% 58%`. |
| `--radius` | `0.5rem` | Base border-radius (cascades to `lg / md / sm` via calc) |

**Status colors** (`--success`, `--warning`, `--info`, `--destructive`) are used in chips and banners only. Never as full-page backgrounds. `--warning` stays amber. It is not the hover colour.

**Dark mode:** The `.dark` block in `globals.css` is the dim palette. The profile menu switches light and dim, and the choice is kept in this browser under `clariva.theme`. Do not add per-component dark overrides — the `.dark` class owns the palette.

On the visit screen, dark mode gives every typing box and dropdown the page background (a base rule in `globals.css`), because a browser otherwise paints them white under near-white text. A box on an always-light card sets `bg-white` and a dark text colour itself.

## Section colour rule

One quiet colour for each part of a visit, so a doctor finds a section before reading its title (owner, 13 Dec 2026).

| Token | Part | Light | Dark |
|---|---|---|---|
| `--soap-subjective` | Subjective, blue | `215 75% 41%` | `213 80% 70%` |
| `--soap-objective` | Objective, teal | `180 80% 23%` | `176 50% 55%` |
| `--soap-assessment` | Assessment, pink | `325 65% 41%` | `325 70% 74%` |
| `--soap-plan` | Plan, orange-brown | `20 75% 35%` | `22 70% 67%` |

- Used on the section icon and its tile, the left edge, the "has data" dots, the tab icon and the S · O · A · P buttons. The Rx pad and the SOAP tabs share them.
- Never on titles, writing areas, or as a card or page background.
- One colour per part, not per section. Do not add a fifth.
- Colour is never the only marker: the icon, letter and title stay.

## AI colour rule

Violet means AI, and only AI.

- Drafts and proposals use a pale AI tint, an AI border, and a text label.
- Icon triggers in a dense clinical row stay muted until hover or keyboard focus.
- Persistent AI entry points (the header AxoAid button, Chart Sense, the medication Refine button) use the AI colour at rest.
- The doctor's accept, apply, or add action stays primary blue.
- Colour is never the only marker. A proposal still needs words.

## Marketing colour

The public pages use a separate `.halo` scope in `globals.css`. Do not rename those tokens.

- Decorative gradient: cyan `#03BEF6` → royal blue → violet `#7C4AFB`.
- Text on a gradient uses the deeper `.halo-gradient-text` (blue → indigo → violet). White body text must stay at or above 4.5:1.
- Wordmark and marketing headings: navy `#0B1020`.

---

## Typography

**Font:** Inter — loaded via `next/font/google` in `frontend/app/layout.tsx`. Self-hosted by Next.js at build time; no runtime Google Fonts request.

**Type scale** (Tailwind defaults — do not introduce custom sizes unless a specific design token is approved):

| Class | Size | Use |
|---|---|---|
| `text-xs` | 12px | Metadata, badges, timestamps |
| `text-sm` | 14px | Default body, form labels, descriptions |
| `text-base` | 16px | Emphasized body, input values |
| `text-lg` | 18px | Small headings |
| `text-xl` | 20px | Section headings |
| `text-2xl` | 24px | Page headings |
| `text-3xl` | 30px | Hero / modal titles |

**Default body:** 14px (`text-sm`) / 1.5 line-height. Set globally on `<body>` in `globals.css`.

**Numeric tables:** Apply `font-tabular` utility class (defined in `globals.css`) to vitals tables, dosage rows, and queue wait-time counters. This enables `tnum` + `lnum` OpenType features so digits don't jitter as values update.

---

## Spacing rhythm

Source: U0.4 / U1.6 in `plan-ui-system-redesign.md`. Do not deviate without a product decision.

| Context | Value |
|---|---|
| Page horizontal padding | `px-6` |
| Page vertical padding | `py-5` |
| Card internal padding | `p-4` |
| Section / stack gap | `gap-4` |
| Inline icon gap | `gap-2` |

---

## Iconography

**Library:** `lucide-react` only. No Heroicons, Tabler, Phosphor, or other icon libraries.

**Import pattern — named imports only:**
```ts
import { Bell, Menu, MessageSquare } from "lucide-react";
```
Never `import * as Icons from "lucide-react"` — defeats tree-shaking.

**Default sizes:**

| Context | Class |
|---|---|
| Inline (next to text) | `h-4 w-4` (16 px) |
| Button-sized | `h-5 w-5` (20 px) |
| Card header / section | `h-6 w-6` (24 px) |

**Default stroke:** `2` (lucide default). Use `strokeWidth={1.5}` for finer lines in chart-rail headers only.

**No new inline `<svg>` blocks.** If a lucide icon doesn't exist for a use case, open a ticket to evaluate — don't roll an inline SVG.

---

## Voice & tone for system copy

Write for a doctor who has 10 seconds. Prefer verbs over nouns. Drop filler. Respect clinical register without being cold.

| ❌ Don't | ✅ Do |
|---|---|
| "Successfully transmitted prescription to patient via Instagram channel." | "Sent · 2 mins ago" |
| "An error has occurred. Please try again later." | "Couldn't send. Tap to retry." |
| "Please wait while your data is loading." | "Loading…" |
| "Click here to begin a new consultation session." | "Start consult" |
| "Your changes have been saved successfully!" | "Saved" |
| "No appointments found for this date range." | "No appointments" |
| "The patient has not yet provided consent." | "Awaiting consent" |

**Do not / never:**
- No emoji in product copy unless brand-sanctioned (only `✓`, `·` separators, and status glyphs are allowed in V1).
- No exclamation marks except in positive toast confirmations (`Sent!`).
- No "please" or "kindly" in clinical UI — the interface is a tool, not a request.
- No medical jargon (`ICD-10 coding`, `SOAP note`) in patient-visible surfaces.
- No passive voice for error states — "Couldn't send" not "Prescription could not be sent".

---

## Brand assets

Live files are in `frontend/public/brand/axolem/`. The source package is `Axolem/Brand Package/Axolem_Axial_Center_05/`. That package is a design reference, not legal clearance. Confirm the device and word mark with trademark screening before treating it as final.

| File | Use |
|---|---|
| `logo-light-navbar.svg` / `logo-dark-navbar.svg` | Dashboard, marketing nav, desk, admin, editor. Height only, width auto. |
| `logo-light.svg` / `logo-dark.svg` | Sign-in and public clinic, where the page stays light. |
| `symbol-colour.svg` | Compact mark. Same file on light and dark. |
| `logo-light-1200w.png` | Social preview image. |
| `favicon.svg`, `favicon-16.png`, `favicon-32.png`, `app-icon-dark-180.png`, `app-icon-dark-192.png`, `app-icon-dark-512.png` | Browser icon, Apple touch icon, manifest, call artwork. |

---

## Versioning

| Date | Change | By |
|---|---|---|
| 2026-12-13 | Product name on this doc is Axolem. Patient messages, the sender name and PDFs changed from Halo Aid. | Owner |
| 2026-11-29 | Primary recorded as royal blue. Accent is the hover slate. AI violet added. Marketing gradient is cyan → blue → violet, with navy `#0B1020`. Assets point at Axial Center. | Agent (AXT-01) |
| 2026-09-12 | Clinic opener is records / visits / Rx, not receptionist. | Agent (clinics pitch) |
| 2026-09-12 | `/clinics` noted as the second public pitch. `/` stays creator-first. | Agent (clinic-path P1) |
| 2026-09-12 | Public line set to "Turn your audience into your practice." Product name on this doc is Halo Aid. | Agent (marketing reposition) |
| 2026-05-06 | Initial version — authored during Sub-batch A (UI redesign batch). Default palette, typography, spacing, iconography, voice/tone. | Agent (UI sub-batch A execution) |

Promote updates here when any brand decision changes. Three-way sync: this file → `globals.css` CSS vars → `tailwind.config.ts` theme extension.
