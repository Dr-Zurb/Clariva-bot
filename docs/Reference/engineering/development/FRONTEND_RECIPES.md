# Frontend Recipes (Copy-Pastable Patterns)
## Standard Patterns for Next.js, React, and API Consumption

---

## ⚠️ AI AGENT WARNING

**These recipes are CANONICAL for frontend.**

**AI agents MUST use them as written unless the user explicitly asks for a different pattern.**

**DO NOT:**
- Change naming or structure without user request
- Add extra dependencies or patterns not in project standards
- Omit loading/error handling where a recipe includes it

**DO:**
- Use recipes exactly as written when they fit the task
- Check FRONTEND_STANDARDS.md and CONTRACTS.md for alignment
- If a recipe conflicts with FRONTEND_STANDARDS.md, STANDARDS wins — update the recipe and inform the user

---

## 📌 Rule vs Example Policy

- **Text outside code blocks** = **ENFORCEMENT RULES**
- **Code blocks** = **COPY-PASTABLE PATTERNS** (use as written unless context requires minor adaptation)
- Recipes MUST align with FRONTEND_STANDARDS.md and CONTRACTS.md

---

## 📋 Related Files

- [FRONTEND_STANDARDS.md](./FRONTEND_STANDARDS.md) - Coding rules (source of truth)
- [FRONTEND_ARCHITECTURE.md](../architecture/FRONTEND_ARCHITECTURE.md) - Structure
- [CONTRACTS.md](../architecture/CONTRACTS.md) - API response shapes
- [FRONTEND_TESTING.md](./FRONTEND_TESTING.md) - Testing

---

## Recipe Index

| ID   | Name                          | Use case |
|------|-------------------------------|----------|
| F1   | Typed API client (fetch)      | Call backend API with CONTRACTS types |
| F2   | Supabase browser client       | Client-side Supabase (auth, optional data) |
| F3   | Auth guard (redirect)         | Protect dashboard layout |
| F4   | Page loading/error states     | Data fetch UI states |
| F5   | `cn()` for Tailwind classes   | Conditional/merged classes |
| F6   | Env usage in Next.js          | Safe env access (client vs server) |
| F7   | AxoAid page handoff       | A page offers a summary or a draft field |
| F8   | Section placement             | Show a SOAP tab's sections outside the tab |
| F9   | Section templates             | Offer and add saved templates in a section |
| F10  | First save of a visit         | Get the prescription's id without making a second draft |

---

## F1 – Typed API client (fetch)

**When:** Calling backend API from client or server; responses must match CONTRACTS.

**Rules:** Use CONTRACTS types for success `data` and error shape; include auth header when required.

```typescript
// lib/api.ts
const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '';

export type ApiSuccess<T> = { success: true; data: T; meta: { timestamp: string; requestId: string } };
export type ApiError = { success: false; error: { code: string; message: string }; meta: { timestamp: string; requestId: string } };

export async function apiGet<T>(path: string, token?: string): Promise<ApiSuccess<T>> {
  const res = await fetch(`${API_BASE}${path}`, {
    headers: {
      ...(token && { Authorization: `Bearer ${token}` }),
      'Content-Type': 'application/json',
    },
  });
  const json = await res.json();
  if (!res.ok) throw Object.assign(new Error((json as ApiError).error?.message ?? 'Request failed'), { status: res.status, body: json });
  return json as ApiSuccess<T>;
}
```

Use `ApiSuccess<YourType>` where `YourType` matches CONTRACTS (e.g. appointment, patient list).

---

## F2 – Supabase browser client

**When:** Client-side auth or Supabase data access (if project uses Supabase in browser).

**Rules:** Create client once per app; use env for URL and anon key; do not put service_role in client.

```typescript
// lib/supabase/client.ts
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
```

Use this client in Client Components and hooks; for Server Components use a server-side Supabase client (e.g. `createServerClient` from `@supabase/ssr`).

---

## F3 – Auth guard (redirect)

**When:** Protecting dashboard (or any) layout so unauthenticated users are redirected to login.

**Rules:** Run auth check in layout or high-level page; redirect to login when no session; optional: use middleware for path-based redirect.

```typescript
// app/(dashboard)/layout.tsx (Server Component)
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        get(name: string) { return cookieStore.get(name)?.value; },
      },
    }
  );
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) redirect('/login');
  return <>{children}</>;
}
```

Adapt cookie get/set to your Supabase SSR recipe; ensure login route path matches your app.

---

## F4 – Page loading/error states

**When:** Any page or component that fetches data; MUST show loading and handle errors.

**Rules:** No silent failures; show message or fallback UI for errors; use CONTRACTS error shape if available.

```tsx
// Example: Server Component page with loading/error
// app/(dashboard)/appointments/page.tsx
async function AppointmentsPage() {
  const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/api/v1/appointments`, { cache: 'no-store' });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    return <div role="alert">Failed to load appointments: {(err as { error?: { message?: string } }).error?.message ?? res.statusText}</div>;
  }
  const { data } = await res.json();
  return <AppointmentsList appointments={data} />;
}

export default function Page() {
  return (
    <Suspense fallback={<div aria-busy="true">Loading appointments…</div>}>
      <AppointmentsPage />
    </Suspense>
  );
}
```

For client-side fetch, use a hook that returns `{ data, error, isLoading }` and render loading/error UI accordingly.

---

## F5 – `cn()` for Tailwind classes

**When:** Merging or applying conditional Tailwind classes.

**Rules:** Use a single helper (e.g. `clsx` + `tailwind-merge`); avoid duplicating logic.

```typescript
// lib/utils.ts
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
```

```tsx
<button className={cn('btn primary', isDisabled && 'opacity-50 cursor-not-allowed')} />
```

---

## F6 – Env usage in Next.js

**When:** Reading API URL, Supabase URL/keys, or other config.

**Rules:** Client-only values MUST use `NEXT_PUBLIC_*`; server-only MUST NOT use `NEXT_PUBLIC_` for secrets; document all in `.env.example`.

```bash
# .env.example
NEXT_PUBLIC_API_URL=http://localhost:3001
NEXT_PUBLIC_SUPABASE_URL=https://xxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJ...
```

```typescript
// Client or Server (public)
const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? '';

// Server only (never NEXT_PUBLIC_ for secrets)
const secret = process.env.SOME_SECRET;
```

---

## F7 – AxoAid page handoff

**When:** A page wants AxoAid to see a short summary, or to drop a draft into a field. The open idea sheet hands the title, the topic, and the note. The note is the draft field. Insert does not save the card.

**Rules:**

- Call `useHaloSenseHandoff` from a page inside the dashboard shell.
- Pass the page kind. `patient-list` and `one-patient` throw if they pass a summary or a field.
- Build the summary with `buildHaloSenseSummary` from the fields the page lists. Do not pass the rest of the page.
- A field has the label the doctor sees, `getValue`, and `insert`. Insert writes into the field. The doctor saves the way they already do.
- If the field already has text, the panel asks before replacing it.
- Leaving the page clears the summary and the field.
- On the Social board, **Add to Ideas** creates idea cards from a title list. That is not a draft insert. An open idea sheet still drafts the note.
- Do not write the summary, the draft, or the question to storage or the console.

The backend skill recipe is RECIPES §21.

---

## F8 – Section placement

**When:** A container needs some of a SOAP tab's sections in an order it chooses, mixed with sections from other tabs (the Prescribe page). Files: `components/cockpit/rx/placement/SectionPlacement.tsx`.

**Rules:**

- Wrap the container and the tab mounts in one `SectionPlacementProvider`.
- The container renders one `SectionSlot` per section (`tab` + section id), in its own order. Slots are empty portal targets.
- Mount the tab once with `placedSectionIds`. It renders only those sections, each through `PlacedSection`, portalled into its slot. A section with no slot renders nothing.
- Never copy or rebuild a section for another container. The section stays in its tab's React tree, so its state and contexts are the tab's own, and the tab's logic runs once.
- In placed mode a tab shows no heading, tab chrome, reorder grip, empty state, or custom-section chrome. Its own hidden list is ignored: the container decides what shows.
- Each placed section keeps its `data-<tab>-section-id` wrapper, so field jumps can find it.
- Do not mount a tab in placed mode and in tab mode at the same time.
- Plan is mounted by the visit form (`PrescriptionFormCompositionRoot`), not by a tab. Place its sections by passing `placedSectionIds` through the form, so the medicine rows, the checks and Send stay the form's.
- A placed tab draws nothing until its layout has loaded. The container shows its own loading state.

---

## F9 – Section templates

**When:** A section on the visit can be saved as a template, or its search box should offer saved ones. The behaviour the doctor sees is TPL-D1 in `docs/Reference/product/cockpit/COCKPIT.md`.

**Rules:**

- Write the section's add rule once, in its `lib/cockpit/apply-*-template.ts`, as `(template, fields) => TemplateAdd`. It returns the reducer actions plus how many things were added and skipped. It never replaces what is written, and it leaves out what belonged to the old patient, such as dates and results. `lib/cockpit/template-add.ts` has the helpers for text and custom sections.
- Use that one rule from the search box, the Templates drawer, the whole tab and the whole visit. Do not write a second one.
- In the search box, call `useTemplateSearch(scope, query, add)` (`hooks/useTemplateSearch.ts`). Show `suggestions` above the box's other rows and call `pickTemplate`. Add the scope to `SearchableTemplateScope` and to `sectionTemplateItems`.
- Never let a template be the row Enter takes by default. Pass `pickOnly` through the shared boxes, or start the highlight below the templates. Do not select a template on hover.
- For a drawer or a button, call `useAddFromTemplate()`. Pass `quiet` when a larger template reports the result: the returned `TemplateAdd` still carries its `undo`.
- For a template in several parts, join them with `joinTemplateAdds` (it makes one Undo of them) and report once with `showTemplateNotice`. A part that saves to the chart returns its own `undo.onUndo`. Before removing rows, it uses `lib/chart/template-chart-undo.ts` to leave the ones the doctor has changed.
- Render one `<TemplateNoticeLine scope="…" />` under the box, or with `inline` beside a whole tab's buttons. It shows the result and Undo.
- Save with `useSaveRxTemplate` and render its `sameNameDialog`. It asks before changing a template with the same name.
- `useSectionTemplates` shares one request for the whole page. Call `refreshSectionTemplates()` after saving, changing or archiving a template.
- Tests: add the box to `components/cockpit/rx/templates/__tests__/template-search-boxes.test.tsx`, which checks every box the same way.

---

## F10 – First save of a visit

**When:** Something on the visit needs the prescription's id and may be the first thing saved: autosave, a handout, a file, a promoted document.

**Rules:**

- In a component, call `useEnsurePrescription()` (`components/cockpit/rx/useEnsurePrescription.ts`). It gives the id and makes the draft when there is none.
- Outside it, call `makeVisitDraft` (`lib/cockpit/visit-draft.ts`). Never call `createPrescription` from anywhere else: two first saves at the same moment then make two drafts, and the visit is split between them.
- When `isMine` is false, another caller made the draft. What this caller wanted to save still has to be written on it.
- Test: `components/cockpit/rx/__tests__/oneDraftPerVisit.test.tsx`.

---

**Last Updated:** 2026-12-21  
**Version:** 1.4.0
