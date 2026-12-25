# API Contracts (Locked Shapes)
## External API Response Contracts - Single Source of Truth

**⚠️ CRITICAL: These contracts are FROZEN. Do not modify without explicit approval.**

---

## 🎯 Purpose

This file locks all external API contracts. These are the shapes that frontend/backend agree on.

**This file owns:**
- Success response schema
- Error response schema
- Meta fields
- Pagination schema
- DELETE semantics
- Headers (correlation-id, idempotency-key)

**This file MUST NOT contain:**
- Implementation details (see RECIPES.md)
- Express code (see ARCHITECTURE.md)
- Business logic (see ARCHITECTURE.md)

---

## 📋 Related Files

- [STANDARDS.md](../development/STANDARDS.md) - Coding rules (references these contracts)
- [RECIPES.md](../development/RECIPES.md) - Implementation patterns
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System structure
- [API_DESIGN.md](./API_DESIGN.md) - API design principles
- [FRONTEND_ARCHITECTURE.md](./FRONTEND_ARCHITECTURE.md) - Frontend structure and data flow
- [FRONTEND_RECIPES.md](../development/FRONTEND_RECIPES.md) - Typed API client and consumption patterns

---

## 🌐 Frontend consumption

**Frontend MUST consume these contracts exactly.** No extra fields, no different shapes.

- **Types:** Use the success/error schemas in this file (or shared types) for all API responses. Type `data` and `meta` per contract; do not assume optional fields exist unless documented.
- **Errors:** Handle `success: false` and `error.code` / `error.message`; show user-facing message; do not log full response without redacting PII.
- **Auth:** Send backend-required headers (e.g. `Authorization: Bearer <token>`) for protected endpoints; see backend API docs and [FRONTEND_RECIPES.md](../development/FRONTEND_RECIPES.md) (F1).
- **Base URL:** Use env (e.g. `NEXT_PUBLIC_API_URL`); never hardcode.

**See:** [FRONTEND_RECIPES.md](../development/FRONTEND_RECIPES.md) for typed fetch client (F1) and [FRONTEND_STANDARDS.md](../development/FRONTEND_STANDARDS.md) for API compliance rules.

---

## ⚠️ Contract Freeze Policy

**AI Agents MUST:**
- Follow these contracts exactly - no variations allowed
- Use helpers from `utils/response.ts` to ensure compliance
- Never return manual response formats
- Never modify these contracts without explicit user approval

**If a contract needs to change:**
1. Discuss impact on frontend/backend
2. Get explicit approval
3. Update this file
4. Update STANDARDS.md if needed
5. Update RECIPES.md if needed

---

## 📌 Rule vs Example Policy

**CRITICAL FOR AI AGENTS:**

- **Text outside code blocks** = **ENFORCEMENT RULES** (must be followed exactly)
- **Code blocks** = **ILLUSTRATIVE EXAMPLES ONLY** (show format, not mandatory implementation)
- **If an example conflicts with rules, the rule always wins**

**Rationale:**
- Prevents AI from treating examples as mandatory implementation
- Clarifies that examples are illustrative, not prescriptive

**AI Agents:** 
- Follow rules (text) exactly
- Use examples (code blocks) as format guidance only
- If example shows pattern that violates rule, follow rule instead

---

## 🔁 Contract Versioning Rule

**Breaking changes require a new API version (e.g., `/v2`).**

**Rules:**
- **Breaking changes** (removal, renaming, type changes) → **MUST** create new API version (`/v2`, `/v3`, etc.)
- **Non-breaking additions** (optional fields) → Allowed within same version
- **Removal or renaming of fields** → **ALWAYS** breaking (requires version bump)

**AI Agents MUST:**
- Refuse contract-breaking changes without version bump
- Identify breaking vs non-breaking changes before implementation
- Ask for approval before creating new API versions

**Breaking Change Examples:**
- ❌ Removing a field: `{ data: { id, name } }` → `{ data: { id } }` (BREAKING)
- ❌ Renaming a field: `{ data: { userId } }` → `{ data: { user_id } }` (BREAKING)
- ❌ Changing field type: `{ data: { count: number } }` → `{ data: { count: string } }` (BREAKING)
- ❌ Changing response shape: `{ success: true, data }` → `{ result }` (BREAKING)

**Non-Breaking Change Examples:**
- ✅ Adding optional field: `{ data: { id } }` → `{ data: { id, metadata?: {...} } }` (SAFE)
- ✅ Adding to meta: `{ meta: { timestamp } }` → `{ meta: { timestamp, version? } }` (SAFE)

**Rationale:**
- Prevents silent frontend breakage
- Forces discipline early
- Maintains backward compatibility

---

## ✅ Success Response Contract (MANDATORY)

**Format:**
```json
{
  "success": true,
  "data": { ... },
  "meta": {
    "timestamp": "2026-01-17T10:30:00.000Z",
    "requestId": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

**Schema:**
```typescript
interface SuccessResponse<T> {
  success: true;
  data: T;
  meta: {
    timestamp: string;      // ISO 8601
    requestId: string;      // Correlation ID (UUID)
    [key: string]: unknown; // Optional additional meta fields
  };
}
```

**Implementation:**
- Use `successResponse(data, req)` helper from `utils/response.ts`
- **MUST** include `success: true`
- **MUST** include `meta.timestamp` and `meta.requestId`
- **MUST NOT** skip meta fields

---

## ❌ Error Response Contract (MANDATORY)

**Format:**
```json
{
  "success": false,
  "error": {
    "code": "ValidationError",
    "message": "Human-readable message",
    "statusCode": 400
  },
  "meta": {
    "timestamp": "2026-01-17T10:30:00.000Z",
    "requestId": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

**Schema:**
```typescript
interface ErrorResponse {
  success: false;
  error: {
    code: string;       // Error class name (e.g., "ValidationError")
    message: string;    // Human-readable message
    statusCode: number; // HTTP status code
    // NO index signature - TypeScript enforces exact contract
  };
  meta: {
    timestamp: string;
    requestId: string;
    [key: string]: unknown; // Optional additional meta fields allowed
  };
}
```

**Implementation:**
- Throw typed errors (AppError subclasses) - error middleware formats automatically
- **MUST NOT** add extra fields to error object (TypeScript enforces this)
- **MUST NOT** manually format error responses
- **MUST** include `meta.timestamp` and `meta.requestId`

**CRITICAL:** Error object has NO index signature - TypeScript prevents extra fields. Meta object allows additional fields (for pagination, etc.).

---

## 📊 Meta Fields Contract

**Required Fields:**
- `timestamp`: ISO 8601 string (required)
- `requestId`: Correlation ID from `X-Correlation-ID` header or generated UUID (required)

**Optional Fields:**
- Only add with explicit user request
- Document any new meta fields in API_DESIGN.md
- Never remove required fields

**Example:**
```json
{
  "meta": {
    "timestamp": "2026-01-17T10:30:00.000Z",
    "requestId": "550e8400-e29b-41d4-a716-446655440000",
    "page": 1,
    "pageSize": 20
  }
}
```

---

## 📄 Pagination Contract

**Format:**
```json
{
  "success": true,
  "data": {
    "items": [ ... ],
    "pagination": {
      "page": 1,
      "pageSize": 20,
      "total": 100,
      "totalPages": 5,
      "hasNext": true,
      "hasPrevious": false
    }
  },
  "meta": {
    "timestamp": "2026-01-17T10:30:00.000Z",
    "requestId": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

**Schema:**
```typescript
interface PaginatedResponse<T> {
  success: true;
  data: {
    items: T[];
    pagination: {
      page: number;        // Current page (1-indexed)
      pageSize: number;    // Items per page
      total: number;       // Total items
      totalPages: number;  // Total pages
      hasNext: boolean;    // More pages available
      hasPrevious: boolean; // Previous pages available
    };
  };
  meta: Meta;
}
```

**Query Parameters:**
- `page`: Positive integer (default: 1)
- `pageSize`: 1-100 (default: 20)

---

## 🗑️ DELETE Endpoints Contract (MANDATORY)

**Response Rule:**
- Successful DELETE **MUST** return `200 OK` with canonical success response
- **MUST NOT** return `204 No Content` (breaks client expectations & meta fields)
- **Format:** `{ success: true, data: null, meta: { timestamp, requestId } }`

**Rationale:**
- Clients need `meta.requestId` for request tracing
- Consistent format across all endpoints simplifies frontend logic
- `204 No Content` provides no information about the operation result

**Example:**
```json
{
  "success": true,
  "data": null,
  "meta": {
    "timestamp": "2026-01-17T10:30:00.000Z",
    "requestId": "550e8400-e29b-41d4-a716-446655440000"
  }
}
```

**Error Case:**
- If resource doesn't exist → `404 Not Found` (not success)
- Format: Standard error response with `error.code: "NotFoundError"`

---

## 🔑 Headers Contract

### X-Correlation-ID

**Purpose:** Request tracing across services

**Format:** UUID v4

**Behavior:**
- Client MAY provide `X-Correlation-ID` or `X-Request-ID` header
- Server MUST validate format (must be valid UUID)
- Server MUST generate UUID if not provided or invalid
- Server MUST return `X-Correlation-ID` header in response

**Example:**
```
Request:  X-Correlation-ID: 550e8400-e29b-41d4-a716-446655440000
Response: X-Correlation-ID: 550e8400-e29b-41d4-a716-446655440000
```

### Idempotency-Key

**Purpose:** Prevent duplicate webhook processing

**Format:** Platform-specific ID OR hash-based identifier

**Platform-Specific IDs:**
- **Facebook/Meta:** `req.body.entry?.[0]?.id` (message events) OR `req.body.entry?.[0]?.messaging?.[0]?.message?.mid` (messaging)
- **Instagram:** `req.body.entry?.[0]?.id` (media events)
- **WhatsApp:** `req.body.entry?.[0]?.changes?.[0]?.value?.messages?.[0]?.id` (message ID). `/webhooks/whatsapp` stores and logs a SHA-256 of it, never the raw ID, because the raw ID contains the patient's phone number

**Fallback (if platform doesn't provide stable ID):**
- Hash normalized payload + timestamp bucket (5-minute window)
- Format: `hash(payload + floor(timestamp/300000))`

**Storage:**
```json
{
  "event_id": "platform-specific-id",
  "provider": "facebook|instagram|whatsapp|razorpay|paypal",
  "received_at": "2026-01-17T10:30:00.000Z",
  "status": "processed|failed|pending"
}
```

---

## 🔄 Idempotency Contract (Webhooks)

**Behavior:**
- Check idempotency BEFORE processing
- Return `200 OK` if already processed (idempotent)
- Store: `{ event_id, provider, received_at, status }`

**Response:**
- If already processed → `200 OK` with `{ success: true, data: { idempotent: true } }`
- If new → Process and return normal response

---

## 📅 Public booking — slot page info (ARM-09)

**Auth:** Query param `token` = signed **booking token** scoped to one `conversationId` + `doctorId`.

### GET `/api/v1/bookings/slot-page-info?token=`

**Success `data`** includes existing fields (`doctorId`, `practiceName`, `conversationId`, `mode`, `opdMode`, optional `serviceCatalog`, etc.). **Optional non-PHI hints** (backward compatible — older clients ignore unknown keys):

| Field | Type | Meaning |
|--------|------|---------|
| `suggestedCatalogServiceKey` | string | Catalog `service_key` (lowercase) pre-filled from chat when selection is final. |
| `suggestedCatalogServiceId` | string | Optional stable id from doctor catalog. |
| `suggestedConsultationModality` | `text` \| `voice` \| `video` | Optional modality aligned with conversation state. |
| `matchConfidence` | `high` \| `medium` \| `low` | Last matcher band (for UI messaging only). |
| `serviceSelectionFinalized` | boolean | True when hints come from a finalized catalog selection. |
| `servicePickerLocked` | boolean | When true, `/book` should not let the patient pick a different service row (visit type fixed in chat). |
| `bookingAllowed` | boolean | **ARM-10:** `false` when payment must not run until chat/staff gate clears (book mode only; reschedule is always `true`). |
| `bookingBlockedReason` | `staff_review_pending` \| `service_selection_not_finalized` | Present when `bookingAllowed` is `false`. |
| `recordingMode` | `off` \| `twilio` \| `browser` | Whether consults are recorded, and how (browser-recording `bvr-04`; `browser` added in `bvr-09`). Always present. `/book` shows the Twilio recording line for `twilio` and the browser voice notice for `browser` (added in `bvr-11`). |

**Omitted** when staff review still blocks alignment (`pendingStaffServiceReview` without finalization), when `serviceSelectionFinalized` is not true, when `consultationType` is `in_clinic`, or when the suggested key is not in the token-scoped `serviceCatalog` (e.g. stale state after catalog edit).

### GET `/api/v1/bookings/public/page-info?slug=` (clk-02)

**Auth:** Public slug on `doctor_settings.public_slug`. No booking token. Rate limit matches other public patient routes (100 / 15 min / IP).

**Success `data`:**

| Field | Type | Meaning |
|--------|------|---------|
| `doctorId` | uuid | The practice the slug resolved. Unknown slug is **404**, not another practice. |
| `practiceName` | string | Practice name, or `Axolem` when blank. |
| `timezone` | string | Practice timezone. |
| `mode` | `book` | Always book. Reschedule stays on the token page. |
| `opdMode` | `slot` \| `queue` | That practice’s mode for today in its timezone. |
| `dayModes` | map of `YYYY-MM-DD` to `slot` \| `queue` | Optional. The next 14 clinic days. A saved day wins, then the schedule, then the clinic default. |
| `bookingAllowed` | boolean | `false` only when the doctor is not license-verified. |
| `bookingBlockedReason` | `doctor_not_verified` | Present when `bookingAllowed` is `false`. |
| `serviceCatalog` | object | Same catalog shape as the token page, when the practice has an active catalog. |
| `clinicAddress` | string | Work address, shown to patients as the clinic address. Omitted when blank. |
| `specialty` | string | Practice specialty. Omitted when blank. |
| `recordingMode` | `off` \| `twilio` \| `browser` | Whether consults are recorded, and how (browser-recording `bvr-04`; `browser` added in `bvr-09`). Always present. `/book` shows the Twilio recording line for `twilio` and the browser voice notice for `browser` (added in `bvr-11`). |

No `conversationId`, patient id, name, phone, reason, or chat booking hints.

### GET `/api/v1/bookings/public/day-slots?slug=&date=`

**Auth:** Same public slug and rate limit. `date` is `YYYY-MM-DD`.

**Success `data`:** `{ slots, timezone, opdMode, queue? }` — the same day-slot payload as `GET /api/v1/bookings/day-slots` for that doctor and date. When `opdMode` is `queue`, `queue` is `{ windows: [{ start, end }], nextToken, avgMinutes, expectedAt }`. `windows` are the doctor's open hours for that day. `nextToken` is the place the next person would take. `expectedAt` is that token's time from the window start and the average visit. Slot days omit `queue`. The person does not pick a clock time on a queue day.

Token routes `slot-page-info` and `day-slots` stay token-only.

### GET `/api/v1/bookings/public/chat-visits?slug=&c=`

**Auth:** Public slug, plus `c` (the short clinic-link code or the signed chat token). Same rate limit as the other public slug reads. `c` is a capability. Do not log it.

**Success `data`:** `{ visits }` where each visit is `{ at, token }`. `at` is the visit start as an ISO timestamp. `token` is the queue number, or `null` on a clock-time day. Only pending or confirmed visits that have not started, for the conversation that code belongs to, and only when that conversation is this practice's. An unknown, expired, or other-practice code returns `{ visits: [] }`. An unknown slug is **404**.

No name, phone, reason, appointment id, or actions.

### POST `/api/v1/bookings/public/checkout` (clk-03)

**Auth:** Public slug. No booking token. Same rate limit as the slug reads. Reschedule stays on `POST /api/v1/bookings/select-slot-and-pay`.

**Body:**

| Field | Type | Meaning |
|--------|------|---------|
| `slug` | string | Practice slug. Unknown slug is **404**. |
| `slotStart` | ISO datetime | Slot start. Past times are **400**. |
| `patientName` | string | Required. |
| `patientPhone` | string | Required. |
| `patientAge` | number | 1–120. Stored on `patients.age`. `date_of_birth` stays null. |
| `patientSex` | `male` \| `female` \| `other` | Stored on `patients.gender`. |
| `reasonForVisit` | string | Required. Stored on the appointment. Not sent to the payment description. |
| `consentGranted` | `true` | Required. Consent method `owned_booking_page`. |
| `catalogServiceKey` | string | Optional. Required when the practice catalog has more than one service. |
| `catalogServiceId` | uuid | Optional catalog id. |
| `consultationModality` | `text` \| `voice` \| `video` | Optional. Required when the chosen service has more than one mode. |
| `conversationToken` | string | Optional. The `?c=` value: either the signed booking token or an 8-character visit-page code. When it verifies for this slug's doctor and is not a reschedule token, the appointment's `conversation_id` is set and the token checkout's conversation confirmation runs. Missing, expired, or other-doctor tokens still book with `conversation_id` null and add nothing about the other practice. A reschedule token for this doctor is **400** and does not create a second appointment. |

**Success `data`:** `{ paymentUrl, redirectUrl, appointmentId, mode: "book", opdMode, tokenNumber?, prepPath? }`. `prepPath` is a relative `/book/prep?t=` history-form link for the same session. The booking SMS carries the absolute form of that link. One SMS. The reason is not in the message.

- Creates one patient (`registered_via = public_clinic`, `platform` null, `conversation` none) and one appointment (`conversation_id` null, `booking_origin` `booked`).
- `bookingAllowed` is doctor verification only. An unverified doctor is **403** `DoctorNotVerifiedError`. Staff-review and chat catalog-finalized gates do not apply. The catalog fields on this body are the selection.
- Prepaid and zero-fee follow the token checkout. `redirectUrl` is the booking success page (`{BOOKING_PAGE_URL}/success`), not Instagram.
- A second pending or confirmed visit for the same phone on that UTC date is **400**. A taken slot is **409**.

### GET `/api/v1/bookings/public/history?token=` (clk-12)

**Auth:** History-form token in the query. Same public rate limit. A booking token or a join token is **401** and returns no lists. Expired or cancelled is **410** and returns no lists.

**Success `data`:** `{ listsEditable, listsHidden, alreadySent, consultationType, chips }` plus `allergies`, `medicines`, and `conditions` only when the form is empty or the patient already sent their own row. `consultationType` is `video`, `voice`, `in_clinic`, `text`, or null. This response has no open orders, no test label, and no patient name.

- No sidecar row: the three lists are empty (`{ none: false, items: [] }`) and `listsEditable` is true. The chart is not read.
- A patient row: `alreadySent` is true and `listsEditable` is false. Medicine and condition items include `name` and, when the patient answered, `durationValue` plus `durationUnit` (`days`, `months`, or `years`). Allergy items are names only. `accepted_at` is not returned.
- A `front_desk` or `assistant` row: `listsHidden` is true and the three lists are omitted. `chips` still return. The desk row is not changed.
- No patient name, phone, age, or chart rows.

### POST `/api/v1/bookings/public/history` (clk-11)

**Auth:** History-form token in the body. Same public rate limit. A booking token or a join token is **401**. Expired or cancelled is **410**.

**Body:** `token`, `noticeVersion`, `allergies`, `medicines`, `conditions`, optional `chips` (`since`, `course`, `tried`, `aim`). Allergy items are `{ name }`. Medicine and condition items are `{ name }` plus optional `durationValue` and `durationUnit` (`days`, `months`, or `years`). Both duration fields are sent together, or neither. A number without a unit is **400**. `{ none: false, items: [] }` means the patient skipped that list. `{ none: true, items: [] }` means they said none. A none list that also has items is **400**. Accepting a new chart row copies that how-long onto the medicine `started_ago_*` or the condition `diagnosed_ago_*`.

**Success `data`:** `{ listsStored, chipsSaved }`. No chart rows. No list contents in the response.

- First submit inserts `patient_history_submissions` with `source = patient` and `actor_id = patients.id`. `why_today` is the booking reason. `notice_version` is the version key only. The sentence shown on the page stays counsel-owned.
- A second submit for a patient row is **409**. A `front_desk` or `assistant` row is not updated (`listsStored: false`). Chips still save on `appointments.previsit_context` in that case. Chips are not copied into `reason_for_visit`.

### GET `/api/v1/bookings/public/history/medicines?token=` 

**Auth:** History-form token in the query. Same public rate limit. A booking token or a join token is **401**. Expired or cancelled is **410**.

**Success `data` without `q`:** `{ drugs: [{ id, genericName, brandNames, strength }] }`. The prep page loads this once and filters it while the person types, the same way the cockpit filters its catalog. No dose line, no doctor ranking, and the list is not logged.

**Success `data` with `q`:** `{ suggestions: [{ label, hint }] }`. `q` is at most 80 characters. A one-letter `q` returns an empty list and does not dump the catalog. `label` is the brand plus strength when the query matches a brand, otherwise the generic plus strength. `hint` is the generic when the label is a brand, otherwise null. The query is not logged.

### POST `/api/v1/bookings/public/history/photos?token=&documentType=` (clk-15)

**Auth:** History-form token in the query. Same public rate limit. A booking token or a join token is **401**. Expired or cancelled is **410**. Body is the raw file. `Content-Type` is `image/jpeg`, `image/png`, `image/webp`, or `application/pdf`. `documentType` defaults to `other` and must be one of the existing visit-document types.

**Success `data`:** `{ documentId }` (**201**). No storage path.

- Stores `visit_documents` with `source = patient`, `actor_id = patients.id`, `ordered_by = outside`. Object prefix `{doctor_id}/patient/{appointment_id}/`. Check-in is not required.
- A body over 10 MB is refused. A sixth patient file on that visit is **409**. Desk files do not count toward the five.
- Does not extract the file and does not call the desk upload.

### GET `/api/v1/bookings/public/history/photos?token=` (clk-16)

**Success `data`:** `{ photos: [{ id, documentType, downloadUrl }], canRemove }`. Only `source = patient` rows. No `file_path`. Desk documents are omitted. `canRemove` is false once `patient_checked_in_at` is set. A bad token returns no list.

### DELETE `/api/v1/bookings/public/history/photos/:documentId?token=` (clk-16)

Deletes that patient file and its object while `patient_checked_in_at` is null. After check-in the response is **409** and the file stays. A desk document id is **404** and is not deleted.

### POST `/api/v1/bookings/select-slot-and-pay` (ARM-10)

When the gate denies payment, response **403** with `error.code` = `StaffServiceReviewPendingPaymentError` or `ServiceSelectionNotFinalizedPaymentError` (canonical error envelope).

**mca-13 — optional owned-page intake** (backward compatible; omitted on returning patients):

| Field | Type | Meaning |
|--------|------|---------|
| `patientName` | string | Writes the existing conversation patient when that row has no name yet. |
| `patientPhone` | string | E.164-like phone; same row. |
| `reasonForVisit` | string | This visit’s reason when chat never collected one. |
| `consentGranted` | boolean | Must be `true` to write a placeholder row. |

When the patient row is missing name or phone and these fields are incomplete, response **400** `ValidationError` (message tells the user to finish on the booking page, not in chat). A row that already has name + phone ignores a new identity on the body. No second patient row is created.

**ARM-11:** If the doctor has an active teleconsult **catalog** but the conversation cannot resolve a catalog service for quoting, checkout returns **400** `ValidationError` (no silent fallback to legacy flat fee). See [RECIPES.md](../development/RECIPES.md) ARM-11.

---

## 🩺 Doctor OPD session snapshot (pdm-02 / pdm-12)

**Auth:** Doctor JWT (`requireDoctorAuth`). Returns PHI for the authenticated doctor's appointments on the requested date.

### GET `/api/v1/opd/session?date=YYYY-MM-DD`

> **Replaces** legacy `GET /api/v1/opd/slot-session` and `GET /api/v1/opd/queue-session` (deprecated 2026-05-17; sunset **2026-08-01**). See [plan-opd-per-day-mode.md](../Work/Daily-plans/May%202026/17-05-2026/opd-per-day-mode/plan-opd-per-day-mode-batch.md) (DL-11).

**Success `data`:** discriminated union on `mode` (`OpdSessionPayload`).

Shared fields on both variants:

| Field | Type | Meaning |
|--------|------|---------|
| `date` | string | `YYYY-MM-DD` echo |
| `snapshotAt` | string | ISO 8601 server snapshot time |
| `modeSource` | `fact` \| `policy` \| `doctor_settings` \| `default` | DL-9 resolver cascade tag |
| `modeChangeCount` | number | Flips on this date (`doctor_opd_session_modes.change_count`); UI soft-nudge when ≥ 2 (DL-14) |
| `entries` | array | Slot rows or queue rows (doctor-scoped PHI) |
| `counts` | object | Mode-specific aggregate counts |

**Slot mode** (`mode: "slot"`):

- `entries` — `SlotSessionRow[]` (`appointmentId`, `slotStatus`, `scheduledAt`, patient identity, `opdEventType`, delay/early-invite fields, …).
- `counts` — `{ all, upcoming, running_late, in_consultation, completed, missed, cancelled, overflow }` (`upcoming` includes `grace`).

**Queue mode** (`mode: "queue"`):

- `entries` — `QueueSessionRow[]` (`appointmentId`, `tokenNumber`, patient identity including `patientPhone`, `guardianName`, `guardianRelation`, status, …).
- `counts` — `{ all, active, done, missed }`.

**Mode resolution (DL-9)** — first match wins:

1. `doctor_opd_session_modes` fact row for `(doctor_id, date)`, if present.
2. `opd_policies.mode_schedule.date_overrides` (later array entry wins on overlap).
3. `opd_policies.mode_schedule.date_range_overrides` (later wins on overlap).
4. `opd_policies.mode_schedule.weekly_overrides[weekday]`.
5. `opd_policies.mode_schedule.default_mode`.
6. `doctor_settings.opd_mode` (legacy column fallback).
7. `'slot'` ultimate default.

Past dates return the **materialised** fact mode when a row exists; today/future use the resolver when no fact row.

### Deprecated doctor session endpoints

| Endpoint | Behaviour | Deprecation headers |
|----------|-----------|---------------------|
| `GET /api/v1/opd/slot-session?date=` | Same payload shape as unified endpoint when resolved mode is `slot`; **409** if day is queue mode | `Sunset`, `Deprecation`, `Link` → `/api/v1/opd/session?date=YYYY-MM-DD` |
| `GET /api/v1/opd/queue-session?date=` | Same when mode is `queue`; **409** if day is slot mode | Same |

Clients should migrate to `GET /api/v1/opd/session` before **2026-08-01**.

---

## 🏥 Patient OPD session snapshot (e-task-opd-04)

**Auth:** Query param `token` = signed **consultation token** (same as patient video join link). Signature must be valid; `exp` may be expired for read-only snapshot polling.

**Rate limit:** 100 requests / 15 minutes / IP on session routes (see [RATE_LIMITING.md](../development/RATE_LIMITING.md)).

### GET `/api/v1/bookings/session/snapshot?token=`

**Success `data`:**
- `snapshot` — **PatientOpdSnapshot** (object):
  - `appointmentId` (uuid)
  - `status` — `pending` | `confirmed` | `cancelled` | `completed` | `no_show`
  - `opdMode` — `slot` | `queue`
  - `consultationType` — `video` | `voice` | `in_clinic` | `text` | null. Modality only. This poll does not include a prep token.
  - `suggestedPollSeconds` — number (hint for client polling; also aligns with `Cache-Control: public, max-age=…`)
  - `delayMinutes` — number | null — minutes past scheduled start while still waiting (pending/confirmed, consult not started)
  - `doctorBusyWith` — optional: `you` | `other_patient` — in-progress consult context
  - **Slot mode:** `slotStart`, `slotEnd` (ISO 8601), `earlyInviteAvailable` (boolean), `earlyInviteExpiresAt` (ISO or null)
  - **Queue mode:** `tokenNumber`, `aheadCount`, `etaMinutes`, `etaRange` `{ minMinutes, maxMinutes }` — omit or undefined when no queue row exists
  - **`inAppNotifications`** (optional, OPD-09): array of `{ type }` where `type` is `delay_broadcast` | `early_invite` | `your_turn_soon` | `queue_position_changed` — hints for banners / a11y; **queue order changes** are also detectable by comparing `tokenNumber` / `aheadCount` between polls

**No PHI** in `snapshot` (no patient name/phone). No open-order list in this phase.

### GET `/api/v1/bookings/session/prep-link?token=` (clk-21)

**Auth:** Consultation token in the query. A booking token or a history-form token is **401**. A cancelled or no-show visit, or a visit whose prep window has ended, is **410**.

**Success `data`:** `{ prepPath }`. `prepPath` is `/book/prep?t=` for that same appointment. The consultation token is not in the path.

Called when the patient taps share. `GET /session/snapshot` does not mint this token.

### POST `/api/v1/bookings/session/early-join/accept?token=`

**Success `data`:** `{ "accepted": true }`  
Idempotent if already accepted.

### POST `/api/v1/bookings/session/early-join/decline?token=`

**Success `data`:** `{ "declined": true }`  
Idempotent if already declined.

**Errors:** Standard error envelope; `ValidationError` when no active early join offer or invalid state transition.

---

## 📋 Dated appointment list — desk visit-prep flags (dvp P3)

**Auth:** Doctor JWT or staff via `allowStaff` + acting doctor (`GET /api/v1/appointments?date=YYYY-MM-DD`).

When `date` is present, each appointment may include presence-only flags (no PHI values):

| Field | Type | Meaning |
|--------|------|---------|
| `has_desk_vitals` | boolean | A non-archived `patient_vitals` row exists for this appointment |
| `has_history_submission` | boolean | A `patient_history_submissions` row exists for this appointment |
| `visit_document_count` | number | Count of `visit_documents` rows for this appointment |
| `has_visit_documents` | boolean | `visit_document_count > 0` |

Omitted on non-dated list reads and on single-appointment fetches. If the 233/234 embeds are unavailable the list still returns; flags are omitted and desk dots stay hollow.

---

## 🧪 Desk visit-document lab extract (dvp / migration 236)

**Auth:** Doctor JWT or staff via `staffCapability('internal_labs', 'papers')` + acting doctor. A staff login may write only the document kinds its seats allow (`lab_report` + `us` needs `internal_labs`; everything else needs `papers`).

`GET /api/v1/appointments/:id/documents` includes `extracted_results` on each document (array, default `[]`). Each panel is keyed by `pageId` and holds a LabReport-shaped `report`, confirmed `rows`, `confirmed_at`, and `confirmed_by`.

| Method | Path | Writes | Notes |
|--------|------|--------|--------|
| `POST` | `/api/v1/appointments/:id/documents/:documentId/pages/:pageId/extract-lab` | No | Suggestion rows only. Same MIME readers as prescription extract-lab. A PDF page with no rows is rendered and sent to the gated vision reader only when that reader is enabled. Rate-limited. |
| `PUT` | `/api/v1/appointments/:id/documents/:documentId/extracted-results` | Yes | Body `{ panels: […] }`. Merges by `pageId`; does not wipe other pages. |

Desk does not create a prescription. The doctor hydrates confirmed panels into Objective Reports and may still edit.

---

## Desk lab-order projection (dvp Phase 4)

**Auth:** Doctor JWT or staff via `staffCapability('internal_labs')` + acting doctor. A `papers`-only login gets 403 on these routes. Staff never read `/api/v1/prescriptions/*`.

Appointment demographic fields match the desk list (`Appointment` snake_case). Order projection is camelCase.

| Method | Path | Notes |
|--------|------|--------|
| `GET` | `/api/v1/appointments/lab-pending` | Register before `/:id`. Doctor-scoped, last 60 days, not date-scoped. Oldest pending first. |
| `GET` | `/api/v1/appointments/:id/lab-orders` | Latest non-superseded prescription only. Empty when unattested, missing, or no investigation orders. |
| `PUT` | `/api/v1/appointments/:id/lab-orders` | Body `{ updates: […] }`. Close or reopen attested orders. |

Each order:

```
{
  orderId: string;
  label: string;
  kind: string;
  status: 'pending' | 'uploaded' | 'not_done';
  reasonCode: string | null;
  reasonNote: string | null;
  documentId: string | null;
}
```

`GET /lab-pending` `data`:

```
{
  items: Array<{
    id: string;
    patient_id: string | null;
    patient_name: string;
    patient_phone: string;
    patient_mrn: string | null;
    patient_age: number | null;
    patient_sex: string | null;
    appointment_date: string;
    status: string;
    patient_checked_in_at: string | null;
    days_pending: number;
    report_uploaded: boolean;
    orders_closed: number;
    orders_total: number;
    orders: Array<{
      orderId: string;
      label: string;
      kind: string;
      status: 'pending' | 'uploaded' | 'not_done';
      reasonCode: string | null;
      reasonNote: string | null;
      documentId: string | null;
    }>;
    has_visit_documents: boolean;
    visit_document_count: number;
  }>
}
```

`GET` / `PUT /:id/lab-orders` `data`: `{ orders: Array<order> }`.

`PUT` body `{ updates: Array<{ orderId, status, documentId?, reasonCode?, reasonNote? }> }`. `uploaded` requires `documentId` on a same-visit in-house `lab_report` or `imaging`. `not_done` requires `reasonCode` (`sample_not_collected` | `patient_refused` | `sample_rejected` | `machine_down` | `done_outside` | `other`); `other` requires `reasonNote`. `pending` deletes the fulfillment row.

Day list (derived): latest attested Rx has ≥1 investigation order. `report_uploaded` is true when every order is `uploaded` or `not_done`. Cancelled appointments are excluded. The mixed-login Labs pending chip hides closed rows; the lab-only date list shows both.

---

## Social cards (soc-03, soc-05, soc-07, soc-10, soc-11, soc-12, soc-13, soc-20)

Doctor-owned marketing cards. Authenticated. No patient fields. The file is a photo, a video, audio, or a document in the `social-card-files` bucket. The card response says `hasFile`, `fileKind` (`photo`, `video`, `audio`, `document`, or null), and `postable`. It does not return the object key. `postable` is true only for JPEG, PNG, WebP, MP4, and MOV.

`GET /api/v1/social/cards` returns each card with `unread`. It is how many lines the editor wrote after the doctor’s read time, and only on a Making card handed to an editor login. Every other card is 0. No read row counts every editor line. The count is a number. The list does not include the words of a line.  
`POST /api/v1/social/cards`  
`PATCH /api/v1/social/cards/:id`  
`POST /api/v1/social/cards/:id/reuse` returns `201` with `{ card }`.  
`DELETE /api/v1/social/cards/:id` returns `200` with `data: null`. That move puts the card in the bin.  
`GET /api/v1/social/cards/registration-line` returns `{ line, status }` for this doctor. `line` is the name, qualification, council, and number a post must show, or null until the registration is verified. `status` is `ready`, `no_qualification`, `in_review`, or `not_verified`. Do not log `line`.  
`GET /api/v1/social/cards/bin` returns `{ cards }` still in the bin.  
`POST /api/v1/social/cards/:id/restore` returns `{ card }` and clears `deletedAt`.  
`DELETE /api/v1/social/cards/bin/:id` removes one binned card, its file, and its code. A card still on the board is not removed. Returns `200` with `data: null`.  
`DELETE /api/v1/social/cards/bin` removes every binned card for this doctor. Returns `200` with `data: null`.

`GET /api/v1/social/columns` returns `{ columns }`.  
`POST /api/v1/social/columns` body `{ name }` returns `201` with `{ column }`. The new column sits immediately before Ready.  
`PATCH /api/v1/social/columns/:id` body `{ name }` renames a named column. The four opening columns stay.  
`DELETE /api/v1/social/columns/:id` returns `200` with `data: null`. Cards in that column go back to Thoughts and ideas. The column name is not logged.

`POST /api/v1/social/cards/uploads` body `{ contentType }` returns `{ path, token }` for a file that will be attached on create.  
`POST /api/v1/social/cards/:id/file/upload` is the same mint for a card that already exists.  
`POST /api/v1/social/cards/:id/file` body `{ path }` attaches that object and leaves the column as it is.  
`DELETE /api/v1/social/cards/:id/file` removes the object. A Ready card moves to `making`. Any other column stays. Returns `{ card }`.  
`GET /api/v1/social/cards/:id/file` returns `{ downloadUrl }` for the owner. Another doctor gets nothing. A QuickTime file is kept as an MP4 first, so the preview can play it. The path is not logged.

A thought can also keep reference files. These are not the file that posts. Photos, videos, audio, and documents each have their own cap of ten.  
`POST /api/v1/social/cards/:id/scraps` body `{ path }` returns `201` with `{ scrap }`. An eleventh file of that kind is refused with `The pile is full`.  
`GET /api/v1/social/cards/:id/scraps/:scrapId` returns `{ downloadUrl }`.  
`DELETE /api/v1/social/cards/:id/scraps/:scrapId` removes that reference and its object. Returns `200` with `data: null`.  
The path is not logged and is not in the response.

**Card:**

```json
{
  "id": "uuid",
  "stage": "thoughts",
  "title": "Fees for a first visit",
  "format": null,
  "topic": null,
  "words": {},
  "hasFile": false,
  "fileId": null,
  "fileKind": null,
  "postable": false,
  "scraps": [],
  "frames": [],
  "sourceUrl": null,
  "scheduledAt": null,
  "makeAt": null,
  "editorName": null,
  "handoff": null,
  "publishError": null,
  "instagramUrl": null,
  "visitCount": 0,
  "columnId": null,
  "pagePath": "/d/clinic",
  "createdAt": "2026-10-11T00:00:00.000Z",
  "updatedAt": "2026-10-11T00:00:00.000Z"
}
```

`stage` is `thoughts`, `chosen`, `making`, `ready`, `custom`, or `posted`. `custom` means the card sits in a column the doctor named. Create defaults to `thoughts`. `ready` is accepted only when `filePath` is a JPEG, PNG, WebP, MP4, or MOV. A GIF, HEIC, WebM, voice note, or document can sit on an earlier column and cannot land on Ready. A later move to `ready` needs a photo or a video already on the card. A file may also sit on any earlier column. Adding a file does not change the column. `posted` is not a column the doctor moves to. `columnId` is the column the card sits in, or null when the card is posted or has not been placed in one. Create and PATCH may send `columnId` to put the card in that column. Moving a card off Ready clears the time and keeps the file.

**Column:**

```json
{
  "id": "uuid",
  "kind": "custom",
  "name": "Film on Sunday",
  "position": 3
}
```

`kind` is `thoughts`, `chosen`, `making`, `ready`, or `custom`. The first four exist once per doctor, in that order. A `custom` column is inserted immediately before Ready. `name` is 1–80 characters. The response does not include `doctor_id`.

`format` is `post`, `reel`, or `story`, or null. A post does not need `shots`.

`words` may include `note`, `caption`, `altText`, `firstComment`, `hook`, `script`, `coverLine`, `shots` (up to three strings), `line`, `location`, `collaborator`, `crop` (`original`, `square`, `portrait`, or `landscape`), `storyPlace` (`fill` or `fit`). `portrait` is 4:5, `square` is 1:1, `landscape` is 16:9, and `original` is the photo's own ratio inside 4:5 to 1.91:1, `aiGenerated`, `shareToFeed`, `shareToStory`, `commentsOff`, `noRegistrationLine`, `music`, `stickers`, `productTag`, and `handNote`. `noRegistrationLine` takes the registration line off this one post. A copy of the card has the line again. `altText` is the optional description of a picture, up to 500 characters. `music` or `productTag` means the card is finished on the phone. An older `stickers` value is ignored. `handNote` is a reminder for a card the doctor posts from the phone, up to 500 characters. It is not sent. `brief` is the line the editor reads on a handed card, up to 2000 characters. It is not the note, and it is not sent. `note` is the idea on a thought, up to 4000 characters. It is not the caption. `caption` may be 2200 characters. Saving a different format keeps the words of the formats that are hidden. Lines wrap. A heading line starts with `# `. A to-do line starts with `- [ ] ` or `- [x] `; an older line that starts with `- ` is an unticked to-do. A bullet line starts with `* `. A numbered line starts with `1. ` and the numbers are rewritten in order. A quote line starts with `> `. A whole line `!hr` is a divider. Two columns are a whole line `!cols`, the left lines, a whole line `!|`, the right lines, then a whole line `!/`. A whole line `!file:` plus a scrap id points at one reference already on that card. `!file:piece` points at the card’s own file. Deleting that line does not delete the file. A whole line `!link:` plus a link id points at one inspiration link on that card. Unknown keys are rejected, including `patientId`, `patientName`, `phone`, `name`, `complaint`, and `diagnosis`.

`scraps` is an array of `{ id, fileKind, postable, face }`, at most ten of each kind. `fileKind` and `postable` use the same meanings as on the card. `face` is `sheet` for a spreadsheet, `slides` for a deck, `page` for another document, or null. The array is empty when the card has no reference files. Ready still posts the single card file, not a scrap.

`frames` is the rest of a post or a story, after the card file, in order. Each item is `{ id, fileKind }`. `fileId` is the id of the card file when the card has one. That id stays on that picture when the order changes. A post or a story holds ten pictures in all, so `frames` holds at most nine. Only a JPEG, PNG, or WebP can be added. `POST /api/v1/social/cards/:id/frames` body `{ path }` returns `201` with `{ card }`. `PUT /api/v1/social/cards/:id/frames/order` body `{ ids }` lists `fileId` and every frame id in the new order. The first picture becomes the card file. The ids stay the same. An older request may send `piece` for the card file; the saved `fileId` replaces it. `GET /api/v1/social/cards/:id/frames/:frameId` returns `{ downloadUrl }`. `DELETE /api/v1/social/cards/:id/frames/:frameId` removes that picture. The path is not logged and is not in the response. A send posts every picture on the card, in order. One picture uses that file. More than one picture on a post goes as one carousel. More than one picture on a story goes up as its own story, in that order. A reel still sends only the card file. Before a photo is sent it is made into a JPEG that Instagram will take: at most 1440 pixels wide, between 4:5 and 1.91:1, at most 8 MB. A chosen crop of 4:5, 1:1, or 16:9 is used. Original keeps the photo's ratio inside that range. A story photo is 9:16. Fill crops it to cover that frame. Fit keeps the whole photo, centered, on a black 9:16 frame. `storyPlace` is `fill` or `fit`; a missing value is fill. A photo used as a reel uses the same fill or fit inside 9:16. A video reel is sent as the file. Every picture in one carousel uses the first picture's ratio. The doctor's saved file is left as it was.

`contentType` is a photo (JPEG, PNG, WebP, GIF, HEIC, AVIF, BMP, TIFF), a video (MP4, MOV, WebM, M4V, 3GP, AVI, MKV), audio (MP3, M4A, WAV), or a document: PDF, Word, PowerPoint, Excel, plain text, CSV, RTF, or OpenDocument. A photo is at most 8 MB. A video is at most 50 MB. Audio is at most 15 MB. A document is at most 10 MB. On a post, a reel, or a story, the card file and a reference are a photo or a video. A document or an audio file is refused. The card file is a JPEG, PNG, WebP, MP4, or MOV. A photo chosen for a reel is held as a short MP4 when it is sent.

`publishError` is null, `not_connected`, or `meta_rejected`. It is set when a scheduled send does not go out. `not_connected` also covers an Instagram login that no longer works. The card stays on its day and is tried again 15 minutes later. The running API checks every minute and sends a due Ready card that can go out on its own. A passing Instagram error, a 5xx, or a dropped connection is tried up to three times within one send. A container Instagram is still preparing (a video can take minutes) is waited on for up to 5 minutes. Before a publish call is repeated, Instagram is asked whether the post already went up, so a card is not posted twice. Once a post is up, the card leaves Ready even when the link does not come back; it is then Posted with `instagramUrl` null. The card is marked Posted as soon as the post is up; the first comment, comments off, and a story copy follow. A story copy of a video goes first, because marking the card Posted removes the stored file. A card the doctor will post, or one with music or a product tag, is left for the phone. A photo on a reel is held as a short video and sent as a reel. A photo send includes alt text when it is set, on that picture, or on the first picture of a carousel. A post or a reel includes up to three collaborator usernames. An AI-generated card is marked as such. A reel can also be shared to the feed. When Your story is on, a post or a reel is also sent as a story: a photo is 9:16, each photo in a set is its own story, and a reel is a video story. A story card with several photos sends each one as its own story, in order. The caption, the first comment, and collaborators stay on the post. A post or a reel can have comments turned off after it is up. A post or a reel posts the first comment after it is up, unless comments are turned off. Turning comments off keeps the saved first comment. A place name, music, a product tag, and a hand note are not sent. `POST /cron/social-card-publish` does the same send. It logs counts and a status code only.

`makeAt` is an ISO time, or null. It is when to start making the card. PATCH may set it only while the card is Chosen or Making. Null clears it. Moving the card off Chosen and Making clears it. Starting a Chosen card, by moving it to Making, also clears it. A time set again on Making is when to work on that card. It is not the publish time, and storing it does not publish. The card stays in its column when the time arrives. On the day the tag reads start today. After the time passes it reads late, and a late or today card sorts to the top of Chosen. The Schedule shows the card on that day. If that day arrives and the card is still Chosen or Making, it stays there.

`editorName` is the display name of the editor this Making card was handed to, or null. PATCH `{ editorStaffId }` on a Making card sets `handoff` to `with_editor`. The id is that editor’s staff link. The name on the card is their current display name. A typed name is refused. A receptionist, an editor of another practice, and a suspended editor are refused. Null clears the name, the handoff, and the staff link. Moving the card off Making does the same and clears that card’s review messages. A card saved earlier with only a typed name keeps that label and is not matched to a login. The note is not copied. The name is not logged. `handoff` is `with_editor` or null.

`GET /api/v1/social/cards/:id/turns` returns `{ turns }` for that doctor. An optional `after` query, an ISO time, returns lines saved at that time or later. Omit it for the whole thread. A bad `after` is refused. `POST` body `{ text, marks, atMs, endMs, atIndex, scrapId, stillPath, stillMs, stillMarks, stills }` adds one message and returns `{ turn }`. `writer` on that turn is `doctor`. A body that names anyone else is refused. Omitting `writer` still saves the line as the doctor’s. The editor does not use this route. `text` is 1–500 characters. `marks` is the list of times in that message, at most 20, in the order they sit in the sentence. Each mark is `{ atMs, endMs, atIndex }`. `atMs` is a moment on the file under review, in milliseconds. `endMs` is the end of a stretch and must be later than that mark’s `atMs`, or null. `atIndex` is the character offset of that time in `text`, and it is at most the length of `text`. A message with no times omits `marks`. The turn’s `atMs`, `endMs`, and `atIndex` repeat the first mark, so a message saved with one time still reads the same way. `scrapId` points at one Resource already on that card. `stillPath` is a JPEG already uploaded for this card. `stillMs` is that frame’s time in milliseconds. A still needs `stillMs`, or a time already on the message. `stills` is optional, at most six. Each item is `{ stillPath, stillMs, stillMarks }`. A message can keep several frames. The first is also stored as `stillPath` and `stillMs`, so an older message with one frame still reads the same way. `stillMarks` is optional and only comes with a still. It is `{ marks }`, at most 30. Each mark is an arrow `{ type, color, x1, y1, x2, y2, head, weight }`, a circle, box, rounded box (`round`), or triangle `{ type, color, x, y, w, h, weight }`, a highlight `{ type, color, x, y, w, h }`, a pen `{ type, color, points, weight }` of 2–80 points, or a label `{ type: "text", color, x, y, size, text, angle, bold, highlight }`. A line is an arrow with `head` false. `weight` is `thin`, `medium`, or `thick`. A missing weight is medium. `text` is 1–2000 characters and at most 20 lines. `size` is the text height as a fraction of the frame, from 0.01 to 0.2. `angle` is degrees from -180 to 180. A missing angle is 0. `bold` is optional. `highlight` is optional. When it is true the words sit on a plate of `color`. `color` is `#rrggbb`. Older notes used `red`, `yellow`, `white`, and `black`, and those are read back as hex. Each other number is from 0 to 1, as a fraction of the frame. An empty list is omitted. The JPEG stays clean. The response gives `stillUrl`, `stillMs`, and `stillMarks` for the first frame, and `stills` for every frame. Each item in `stills` is `{ url, ms, marks }`. A still saved earlier as one circle and one arrow is read back as this list. `stillUrl` is null when there is no picture. The path is not in the response and is not logged. The still is a note about this cut. It is not a Resource and it does not post. The message does not change the file that posts. The text is not logged. A card that has not been handed over is refused. `PATCH /api/v1/social/cards/:id/turns/:turnId` replaces the drawing on one frame already on that line. The editor uses `PATCH /api/v1/editor/cards/:id/turns/:turnId`. The body is `{ index, stillMarks }`. `index` is which frame on the line, from 0, and it defaults to 0. `stillMarks` is the same `{ marks }` list as on a new line, or null to clear that frame. The words, the time, and the picture stay. The response is `{ turn }`. A card that has not been handed over is refused. The marks are not logged. Each mark may include `by`, `doctor` or `editor`. A missing `by` belongs to the person who sent the line. A save cannot change the other person's marks. Moving the card off Making deletes the messages, their stills, and that card’s read times. The response also includes `reads`: `{ doctor, editor }`. Each value is an ISO time or null. It is when that side last had the thread open at the bottom. It holds no words. `POST /api/v1/social/cards/:id/read` body `{ at }` moves the doctor’s time. `at` is an ISO time. A bad `at` is refused. A `reader` in the body is ignored. The stored time is the earlier of `at` and the newest line on the card, and it never moves backward. A card that has not been handed over is refused.

`GET /api/v1/social/cards/:id/changes` and `GET /api/v1/editor/cards/:id/changes` return `{ changes }` for a Making card handed to an editor. The editor’s route uses the same Cut check as sending a line. Each item is `{ id, text, by, turnId, atMs, endMs, stillIndex, doneBy, doneAt, cut, round, createdAt }`. `by` and `doneBy` are `doctor` or `editor`. `cut` is null while the row is current, and a number once **Next cut** has folded it. `round` is null while the row is a draft, `0` for the brief, and `1` or more once it belongs to a sent round. Current rows come first, oldest first. Folded rows follow, oldest cut first. `POST` body `{ text, turnId? }` adds one row and returns `{ change }`. `text` is 1–200 characters and one line. The route sets `by`. A `by` in the body is refused. When `turnId` is set, it is a line on this card, and the server copies that line’s time and, when the line has one frame, frame index 0. The client cannot send the time. A round holds at most 30 rows, drafts counted together, and a card holds at most 150. `PATCH` body `{ text }` rewords a draft row, and only the person who added it. A row that already has a round cannot be reworded or removed. `PATCH` body `{ done }` ticks or opens a current row. Either side may tick. `done: true` stores who and when. `done: false` clears both. Text and a tick do not travel together. `DELETE` removes a current row, and only the person who added it. A folded row cannot be reworded, ticked, or removed. The words are not logged. Moving the card off Making deletes the rows with the review lines. The editor’s **Next cut**, when it replaces a file already on the card, folds every ticked current row under the cut that just ended. The first file folds nothing. A doctor’s file replace does not fold the list. Open rows stay current. A handed Making card carries `round`: `{ holder, since, cut, sent, included, extra }`. `holder` is `doctor` or `editor`. `since` is when that side received the card. `cut` is the latest cut number, or null before Cut 1. `sent` is how many rounds were sent in this handoff. `included` is the number copied from the editor at handoff, or null. `extra` is how many of those sent rounds were past that number. A card that is not handed omits `round`. The editor’s list carries the same `round` once the card has a step. A new line stores `cut`, the cut that was on the card, and omits it before Cut 1. `POST /api/v1/social/cards/:id/rounds` sends the open rows as one round and returns the card. The body is empty, or `{ extra: true }` and nothing else. The card must be with the doctor. While it is with the editor the route answers 409. No open row answers 400: add a change first. Past the number copied at handoff, the route answers 409 unless `extra` is true, and that round is stored as extra. Draft rows take the new round. An open row that already has a round keeps it. A second send of the same round answers 409. The editor has no such route. No email is sent. `GET /api/v1/social/cards/:id/timeline` returns `{ steps }` for the doctor’s own card at any stage. `GET /api/v1/editor/cards/:id/timeline` returns the same shape for the current handoff only, and uses the same Cut check as a line. After the handoff ends the editor is refused. A step is `{ step, number, requested, extra, who, when, handoff }`. `who` is `doctor` or `editor`. No staff id is returned. `PATCH /api/v1/editor/settings` body `{ roundsIncluded }` stores null or an integer 1–10 on the signed-in editor only. `GET /api/v1/clinic-staff/editor-session` includes `roundsIncluded`. The doctor’s staff list includes `roundsIncluded` on an editor. The doctor’s staff PATCH refuses `roundsIncluded`. A Ready or Posted card shows the doctor one summary line from the timeline. The editor does not receive that line.

`scheduledAt` is an ISO time, or null. PATCH may set it only when the card is Ready and has a file. Null clears it and leaves the card Ready. Storing the time does not publish. `postNow: true` sets the time to now, clears `publishError`, and starts sending that one card in the background. The response returns before Instagram answers; the client reads the card list until the card is Posted or has a `publishError`. `postNow` may come with `words`, which are saved first. A card the doctor will post, or one with music or a product tag, is refused. A card already being sent (claimed in the last 10 minutes with no error) is refused with 409. Setting a time gives the card one durable code if it does not have one. Clearing the time does not retire that code. A posted card keeps its time and stays on that day in Schedule, marked Posted. Deleting the card does.

`pagePath` is `/d/:slug`, or `/d/:slug?c=` plus that card’s code once the code exists. It is null when the doctor has no public slug. It is not copied into the first comment. The code is not a separate response field and is not logged. Chat codes in `visit_page_links` still expire after one hour.

`sourceUrl` is an inspiration link, or null. Create and PATCH may send it. A non-empty value is an `http` or `https` link, at most 500 characters. It is not the Instagram post. Halo Aid does not fetch it and does not log it.

`links` is the inspiration links kept on the card, each `{ id, url }`. There is no fixed count. PATCH may send the list. Each url follows the `sourceUrl` rule. The first link is also stored as `sourceUrl`. The values are not logged.

`instagramUrl` is set by PATCH `{ instagramUrl }` on a Ready card that has a file. The value must be an `https` link to an Instagram post, reel, or story. That PATCH sets `stage` to `posted`, clears the time and the file, and keeps the page code, minting one if the card does not have one. The card leaves Schedule. Halo Aid does not fetch the URL and does not log it.

`visitCount` is how many public bookings started from that card’s `?c=` code. A booking with no code, a retired code, or another doctor’s code does not change the card. The count is a number. The card does not receive a patient name, phone, patient id, or appointment id. The same booking also stores the calendar day, in the doctor’s timezone, so Analytics can place it in a week. That day row is not on the card. If the count fails, the booking still succeeds. `POST /api/v1/social/cards/:id/reuse` copies a posted card into a new `thoughts` card with the same title, format, topic, and words. The copy has no file, time, Instagram URL, page code, or visit count. The posted card stays as it is.

`GET /api/v1/social/analytics?from&to` reads one doctor’s clinic numbers for an inclusive period of at most 90 days. `from` and `to` are `YYYY-MM-DD`. The response is counts, the doctor’s titles, the caption’s first line, and a short-lived picture address when a send kept one. Enquiries are new Instagram chats. Bookings are appointments from those chats, plus bookings from a card’s page link, each appointment once. A cancelled appointment is left out. Conversion is omitted when the period has no enquiries. A post’s own bookings are the link bookings for that card, plus a chat booking whose comment lead names that post, still one appointment once. Days follow the doctor’s timezone. The response has no patient, no phone, no appointment id, no comment, and no Instagram media id. When this account has granted insights, the same response adds `instagram.tiles` for views, reach, interactions, and followers gained, plus `shares` and `watchSeconds` (average watch time) of the posts in the period, a `views` number on each day, and views, likes, comments, and saves on each post in the period. A missing measurement is null. An account that has not granted insights omits `instagram`. Those numbers are read from stored rows. Opening the tab does not call Instagram. `sentence` is one line computed from those same counts. `sentence.title` is set only when the line compares views by format. A booking or an enquiry never suggests a post. The line does not call a model, and it is not logged.

### Instagram check-up and posting plan

Doctor only, and only on a plan with Social. The shapes are in `backend/src/types/social-check-up.ts`.

`GET /api/v1/social/check-up` reads the doctor’s own Instagram account when it is called and returns `{ instagram, username, postsRead, done, total, lines, fixes, checkedAt }`. `instagram` is `connected`, `not_connected`, `reconnect`, or `unavailable`; the last three return no lines and no fixes, with status `200`. `lines` are the nine checks, each `{ id, label, state, note }`, where `state` is `done`, `todo`, or `unknown`. `total` leaves out `unknown`. `fixes` are three at most, most important first, each `{ id, title, detail, bio, links }`. `bio` is a new bio to copy, 150 characters at most, on the bio fix only. The rules are plain code. Nothing is sent to an AI provider.

It asks Instagram for the bio, the link, the name, and the last 50 posts with their date, type, address, and caption. It never asks for a photo or a video. When Instagram refuses a field, those lines are `unknown`. What it read is kept in memory for 10 minutes and is not stored. `?again=1` reads again after 30 seconds. Disconnecting Instagram drops it. The link in the bio is opened once to see that it works, only at a public address, and the page is not read. Do not log the bio, the link, a caption, or the token.

`GET /api/v1/social/check-up/plan` returns `{ plan }`, or `{ plan: null }` before the first save. `PUT` with `{ topics, audience, language, postsPerWeek, series, weeklyIdeas? }` returns `{ plan }`. `topics` is one to three, `postsPerWeek` is 1 to 7, and the other lines may be empty. `weeklyIdeas` is whether AxoAid adds ideas each week. It is on from the start, and left as it was when it is not sent. The plan also has `paceSince`, which moves only when `postsPerWeek` changes. It works with no Instagram connected, and disconnecting does not delete it.

`POST /api/v1/social/check-up/plan/suggestion` returns `{ plan, asksLeft }` from AxoAid and saves nothing. It sends the AxoAid profile and the month, and no Instagram data. It needs the AxoAid agreement and counts as one question. A line with a claim on the never list comes back empty.

### What worked, and AxoAid's weekly ideas

Doctor only, and only on a plan with Social. The shapes are in `backend/src/types/social-next-ideas.ts`.

`GET /api/v1/social/next/what-worked` returns `{ state, need, posts, pattern }`. It covers cards marked posted and posts put up straight from Instagram, and a post that is both counts once, as its card. The numbers are saved ones. For a direct post the title (the first line of its caption), the date and the link are read from Instagram, kept in memory for ten minutes with the check-up, and not saved. No model is called. `posts` is at most three posts that did clearly better than this doctor's own usual (the median of their other posts of the same format), from the last 180 days, each at least 7 days old. `onBoard` is false for a direct post, and its `topic` is a topic of the plan that its caption names, or null. `facts` are finished sentences written by rules. Watch time, saves, and shares count before views, and a booking is never a fact. `state` is `off` (not connected), `reading` (connected, and numbers are still being read), `unavailable` (Instagram did not answer and the board alone has too few posts), `reconnect` (Instagram does not let us read numbers), `early` (fewer than six other posts of a format, with `need`), `steady` (none did better), or `ready`. `pattern` names a topic that two or more of the posts share, or is null.

`GET /api/v1/social/next/ideas` returns `{ state, ideas, perWeek, nextOn }`. `ideas` are the AxoAid cards in `thoughts` that nobody has edited or moved, each with its `reason`. `perWeek` is one more than the posts a week in the plan, at most six. `nextOn` is the next Monday in the doctor's timezone. `state` is `no_plan`, `off`, `not_agreed`, `unavailable`, `ready`, `working`, `full` (six are waiting), or `done`.

`POST /api/v1/social/next/ideas` adds this week's ideas when `state` is `ready`, and returns the same shape. Otherwise it changes nothing. It counts as one AxoAid question. An hourly job does the same for every doctor with a plan. A week is taken once in `social_idea_weeks`, so a restart cannot add it twice, and the job tries a failed week again after a day. The model gets the AxoAid profile, the plan's words, the month, and up to 60 card titles with patient names hidden. It gets no number, caption, or reason. Captions are looked at on the server to see which topics were left alone, and a reason never quotes one. A title on the never list, or already on the board or in the bin, is dropped. The new cards are ordinary cards with `axoaidReason` set. One nobody touches for 14 days goes to the bin.

List and create wrap the card as `{ cards }` and `{ card }`. Update returns `{ card }`.

---

## Editor login

`POST /api/v1/clinic-staff/editors` with `{ email, displayName, capabilities? }` creates an editor login for this doctor and returns `temporaryPassword` once when the account is new. `capabilities` is any non-empty mix of `write`, `cut`, and `schedule`. Omitted means `cut`. A desk job is refused. An editor row that already has an empty list is read as `cut` and is not rewritten just to show that. List, suspend, and delete stay on the existing staff calls. `PATCH /api/v1/clinic-staff/:id` with `capabilities` updates those three checks on an editor, and still updates desk jobs on a desk login. The password, the email, and the name are not logged. `GET /api/v1/clinic-staff/editor-session` returns `{ ready: true, capabilities }` for an active editor. A suspended or missing link is refused. That call does not return cards.

`GET /api/v1/editor/cards` returns `{ cards }` for the signed-in editor. Each card is `{ id, title, hasFile, unread }` and is a Making card handed to that login. `unread` is how many of the doctor’s lines were saved after the editor’s read time. A line with no writer counts as the doctor’s. No read row counts every one of those lines. The editor’s own lines do not count. The number is not the words. A typed name with no login is not included. The note, the caption, and the thread are not in the response. `GET /api/v1/editor/cards/:id` returns `{ card }` in the same shape as the doctor’s card: stage, title, format, topic, words, the file, scraps, frames, and links. `words` includes the note and the caption so Draft can show them. The note stays uneditable. `PATCH /api/v1/editor/cards/:id` may send `hook` and `script` when the login has `write`, and `caption`, `line`, and `scheduledAt` when it has `schedule`. The card stays in Making. A time on Making does not send. The list above still leaves the note, the caption, and the thread out. A card handed to someone else is refused. `GET /api/v1/editor/cards/:id/file`, `GET /api/v1/editor/cards/:id/scraps/:scrapId`, and `GET /api/v1/editor/cards/:id/frames/:frameId` return `{ downloadUrl }` for that same card when the login has `cut`. Without `cut`, no file address is returned. The thread, the next cut, and a review frame also require `cut`. An empty capabilities list still counts as `cut`. The path is not logged. `GET /api/v1/editor/cards/:id/turns` returns `{ turns, reads }` for a card handed to this editor. `reads` is `{ doctor, editor }`, each an ISO time or null, the same as the doctor’s list. An optional `after` query, an ISO time, returns lines saved at that time or later. Omit it for the whole thread. A bad `after` is refused. `POST /api/v1/editor/cards/:id/read` body `{ at }` moves the editor’s time. The same rules as the doctor’s read route apply, and the body cannot choose the side. The login needs `cut`. An empty capabilities list still counts as `cut`. A card handed to someone else is refused. `POST /api/v1/editor/cards/:id/turns` uses the same message body as the doctor’s route and omits `writer`. The saved line’s `writer` is `editor`. A body that names the doctor is refused. `POST /api/v1/editor/cards/:id/stills` with `{ contentType: "image/jpeg" }` returns `{ path, token }` for one frame. It does not set the card’s file. A video is refused. `POST /api/v1/editor/cards/:id/file/upload` with `{ contentType }` of JPEG, PNG, WebP, MP4, or MOV returns `{ path, token }` for the next file on a card handed to this editor. `POST /api/v1/editor/cards/:id/file` with `{ path }` makes that object the card’s file and returns `{ card }` in the same shape as the open page. The card stays in Making. The caption, the schedule, the handoff, the review lines, and Resources stay. The previous object is removed. The path is not logged and is not in the response. A WebM, a path from another card, and a card handed to someone else are refused. A card handed to someone else is the same not-found as opening the card. Do not log the message or the path. Mark ready and Post stay off this login. The path, the note, the caption, and the script are not logged.

---

## Handout library (migrations 302 to 304)

**Doctor's library**, signed-in doctor only. Guides are files in folders, and folders can be inside folders. `GET /api/v1/doctors/me/handouts` returns `{ folders, handouts }`, the trash included. A folder is `{ id, parentId, name, removedAt }`. A guide is `{ id, title, folderId, kind, linkHost, youtubeId, version, versionAddedAt, useCount, lastUsedAt, removedAt, hiddenFromPatients }`. `parentId` and `folderId` are null at the top level. `removedAt` is set in the trash, and is the same for everything thrown away together. `kind` is `pdf`, `image`, `video` or `link`. `youtubeId` is set when YouTube can play the link inside the app. A video with no `linkHost` is an uploaded file.

- `POST /upload-url` with `{ fileType }` returns `{ path, token }` for the `doctor-handouts` bucket. PDF, JPEG, PNG, WebP, MP4 or MOV.
- `POST /link-info` with `{ url }` returns `{ link: { linkHost, youtubeId, title, problem } }`. Only YouTube is asked, so `title` is null for other sites. `problem` is `not_found`, `private` or null. It is a help for the form and never stops a link from being saved.
- `POST /` with `{ title, folderId, source }` returns `{ handout }`, 201. `source` is `{ type: "file", filePath, fileType }` or `{ type: "link", url }`. The server checks that the file is the doctor's own, that it was uploaded, and that it is 10 MB or less, or 50 MB for a video. A link must be https on a public site.
- `PATCH /:id` with `{ title }` renames. `POST /:id/replace` with `{ source }` adds a version. Both return `{ handout }`.
- `POST /folders` with `{ name, parentId }` returns `{ folder }`, 201. `PATCH /folders/:id` with `{ name }`. Two folders in the same place cannot have the same name, 409.
- `POST /move` with `{ handoutIds, folderIds, toFolderId }`. A folder cannot go into itself. `POST /remove` with `{ handoutIds, folderIds, hideFromPatients }` takes everything inside the folders too. `POST /restore` with `{ handoutIds, folderIds }` brings back what went together, and gives a folder a new name when its name is taken.
- `GET /:id/open-url` returns `{ url }` for the current file, valid for one hour, or the link.

**At a visit.** `GET` and `POST /api/v1/prescriptions/:id/handouts` return `{ handouts }`. `POST` takes `{ handoutIds }`, 1 to 8, and gives all or none. Giving the same guide twice changes nothing. A visit holds 8. Each item is `{ handoutId, title, kind, linkHost, youtubeId, replacedSince, hiddenFromPatients }`. `DELETE /:handoutId` takes one back. `GET /:handoutId/open-url` opens the version given that day. The same lock as other prescription edits applies. A corrected prescription gets a copy of the list.

**On paper.** `GET /api/v1/prescriptions/:id/handouts/printable` returns `{ handouts: [{ handoutId, title, pages }] }`: the PDFs and photos that patients may see. `pages` is null when the file cannot be read, for example a PDF with a password. `GET /api/v1/prescriptions/:id/pdf?handouts=id,id` adds those guides after the prescription, and `GET /api/v1/prescriptions/:id/handouts/pdf?ids=id,id` returns them alone. Both use the newest version. A guide that fails becomes a page that says one is missing, so the prescription still prints.

**Patient, no sign-in.** The code in the link is the key. `GET /api/v1/public/handouts/:code` returns `{ clinicName, expiresAt, handouts }`, each `{ id, title, kind, linkHost, youtubeId, updatedAt, linkUrl }`, always the newest version. It must not return anything about the patient, or a file added for one patient. `GET /:code/:handoutId/open` redirects to the file. An unknown code is 404 and an expired one is 410. 120 requests a minute for each address. The request log shows `:code` in place of the code.

The private prescription link lists library guides in `advice_handouts`, before files added for that patient.

---

## My notes (migrations 307, 308)

The pages a doctor writes for themselves. Signed-in doctor only, and only their own. Not part of a patient's record.

A page is `{ id, day, title, lines, version }`. A daily page has a `day`, `YYYY-MM-DD`, and a null `title`. A page the doctor named has a `title`, which can be `""`, and a null `day`. The client makes the `id` of a line, of a picture, and of a page the doctor names, all UUIDs.

A line is `{ id, kind, text, done }`, and these only when it has them:

- `kind` is `heading`, `tick`, `list`, `number`, `plain` or `picture`. The numbers in front of `number` lines are counted on the screen, not saved.
- `indent`, 1 to 4.
- `marks`, a list of `{ kind, from, to }` on letters `from` up to `to` of `text`. `kind` is `bold`, `italic`, `underline`, `strike`, `highlight` or `link`. A `link` also has `href`, which starts with `http://`, `https://`, `mailto:` or `tel:`.
- `picture`, `{ id, width, height }` in pixels, on a `picture` line and no other.

All paths are under `/api/v1/doctors/me/own-notes`.

- `POST /open` with `{ today }`, the doctor's own calendar day, returns `{ pages, today }`. `today` is that day's page, made if needed. `pages` is `{ id, day, title }` for each named page, last changed first, then each day with writing on it, newest first. The first call ever also makes two pages, Topics to study and Fix in clinic. They do not come back once deleted.
- `GET /pages/:id` returns `{ page }`.
- `POST /pages` with `{ id, title, lines }` returns `{ page }`, 201. It needs a title or a line, or it is 400, so a page nobody wrote on is never kept. The same `id` twice gives back the page already there, unchanged. 100 named pages is the most, 400.
- `PATCH /pages/:id` with `{ version }` and `title`, `lines` or both returns `{ page }` with the next version. `lines` replaces the whole list. When the page has moved past `version` it is 409: read it again, put the two together by line id, and save that.
- `POST /pages/:id/lines` with `{ lines }` puts them at the end and returns `{ page }`. A line id already on the page is not added again.
- `DELETE /pages/:id` returns `{ deleted: true }`. It cannot be undone.

- `PUT /pictures/:id` with the file as the whole body, `Content-Type` `image/jpeg`, `image/png` or `image/webp`, up to 4 MB. The server goes by the file's first bytes. Sending the same id again is safe. 300 pictures is the most, 400.
- `GET /pictures/:id` returns `{ url }`, a link that works for one hour. Ask again when it runs out.

A title is up to 80 characters, a line up to 5000, and a page up to 500 lines. A page or picture that is not the doctor's own is 404. There is no call to delete a picture: a job deletes one that has been on no page for a day.

Text on these paths is kept as typed. The app-wide `sanitizeInput` skips them, so the client must show it as text, never as HTML.

---

## Help requests (migration 309)

What a clinic sends to the Axolem team, and the answers. Text on these paths is kept as typed. The app-wide `sanitizeInput` skips them, so the client must show it as text, never as HTML.

**The clinic.** The doctor and any active front desk seat, under `/api/v1/support`. Each person gets only what they sent. Another person's request is 404.

A request is `{ id, kind, urgency, text, screen, hasPhoto, status, unread, createdAt, messages }`. `kind` is `problem`, `question`, `idea`, `complaint`, `person` or `account`. `urgency` is `normal`, `stuck`, `wrong_record` or `other_clinic`, and only a `problem` can be anything but `normal`. `status` is `sent`, `seen` or `done`. A message is `{ id, fromTeam, text, createdAt }`.

- `GET /requests` returns `{ requests, urgentPhone }`, the last 50, last asked first. `urgentPhone` is null when the server has none.
- `POST /requests` with `{ id, kind, urgency, text, screen, device, version }` returns `{ request }`, 201. The client makes the `id`. The same `id` twice keeps the first. `text` is up to 4000. `screen` is a name, never an address.
- `POST /requests/read` marks every answer as read and returns the same as `GET /requests`.
- `POST /requests/:id/messages` with `{ id, text }` returns `{ request }`. It goes back to `sent`, also when it was done.
- `PUT /requests/:id/photo` with the file as the whole body, `image/jpeg`, `image/png` or `image/webp`, up to 4 MB. The server goes by the file's first bytes. Sending it again puts the new one in its place. 400 when the urgency is `other_clinic`.
- `POST /crashes` with `{ screen, kind, place, version }` returns `{ recorded: true }`, 201. `kind` is letters only. `place` is null, `digest:…`, or a file of ours under `_next/` with its line and column. Anything else is 400. Never send the error's message.

40 sends in 15 minutes and 10 crashes a minute for each person, then 429.

**The Axolem team.** An admin's own sign-in, under `/api/v1/admin/support`. The shared ops secret does not work here.

- `GET /?view=open|done` returns `{ requests, bugs }`. A request also has `practice` (null when the clinic has no name), `fromDesk`, `device`, `version`, `askedAt` and `bugId`, and has no `unread` or `messages`. A bug is `{ id, title, details, source, screen, errorKind, place, version, times, lastSeenAt, openedAt, fixed, clinics, seenOn }`. `done` gives the last 100 of each.
- `POST /requests/:id/open` returns `{ request }` with `email`, `photoUrl` (works for 10 minutes) and `messages`, and makes it `seen`. The next three return the same.
- `POST /requests/:id/messages` with `{ id, text }` answers it. The answer also goes to that person by email.
- `PUT /requests/:id/done` with `{ done }`.
- `PUT /requests/:id/bug` with `{ bugId }`, which can be null, or `{ title, details }` for a new bug. 409 when that bug is marked fixed.
- `PUT /bugs/:id/fixed` with `{ fixed }` returns `{ told }`. `true` answers every open request under the bug, marks it done, and emails each person once.

---

## Dashboard counts

`GET /api/v1/dashboard/counts`

Auth: the signed-in doctor. The doctor id is that session. There is no query string and no body.

Response `data`:

```json
{
  "bookingReviewsUnconfirmed": 0,
  "opdLive": 0,
  "dashboardEventsUnread": 0
}
```

`bookingReviewsUnconfirmed` is how many service-staff review requests for that doctor are still `pending`.

`opdLive` is how many of today's queue rows are `waiting`, `called`, or `in_consultation`. Today is the clinic day in the doctor's timezone. A doctor with no saved timezone uses `Asia/Kolkata`.

`dashboardEventsUnread` is how many dashboard events have no acknowledgement. The number is not capped at a page size.

The header bell and the sidebar badges read this response. They poll every 30 seconds while the tab is visible.

---

## AxoAid

Doctor only. `authenticateToken` refuses a desk login and an editor login. The server switch `LIORA_ENABLED` defaults off. When it is off, status says so and the other routes return 403 `AxoAid is off.` Profile routes do not require the agreement. They do require the switch and a doctor login.

No route stores or logs the question or the answer.

### `GET /api/v1/liora/status`

```json
{
  "success": true,
  "data": {
    "enabled": true,
    "agreed": false,
    "agreementVersion": "2026-11-29",
    "asksLeft": 100,
    "asksLimit": 100,
    "freeLeft": null,
    "freeLimit": 300,
    "resetsAt": "2026-11-18T18:30:00.000Z",
    "earlierLimit": 6
  }
}
```

`resetsAt` is the next local midnight in the practice timezone, or null when she is off. `asksLeft` is how many AxoAid questions remain today, on every page and on visits together. A reply's `asksLeft` is the same count. `freeLeft` is how many a doctor on the free start has left in total, out of `freeLimit` (`LIORA_FREE_QUESTIONS`, default 300); it is null for a paying doctor. For a free doctor `asksLeft` is the smaller of today's and the total.

### `POST /api/v1/liora/agreement`

Empty body. Records the current wording version.

```json
{ "success": true, "data": { "agreed": true, "agreementVersion": "2026-11-29" } }
```

### `DELETE /api/v1/liora/agreement`

Records that the doctor turned her off. The notes are deleted. The profile stays. The next ask is refused until they agree again.

```json
{ "success": true, "data": { "agreed": false } }
```

### `GET /api/v1/liora/notes`

Doctor only. Desk and editor are refused. The switch applies. Agreement is not required, so a doctor can always see and clear notes.

```json
{ "success": true, "data": { "notes": [{ "id": "uuid", "text": "I post twice a week", "updatedAt": "2026-11-25T12:00:00.000Z" }] } }
```

### `POST /api/v1/liora/notes`

```json
{ "text": "I post twice a week" }
```

`text` is 1–160 characters. The doctor must have agreed to the current wording. A line the mask would change, a line about a patient, or a line about anyone's health is refused and is not stored. At most 20 notes.

```json
{ "success": true, "data": { "note": { "id": "uuid", "text": "I post twice a week", "updatedAt": "2026-11-25T12:00:00.000Z" } } }
```

### `PATCH /api/v1/liora/notes/:id`

Same body and same checks as create. Another doctor's id is not found.

### `DELETE /api/v1/liora/notes/:id`

Deletes one note. Agreement is not required.

```json
{ "success": true, "data": { "deleted": true } }
```

### `DELETE /api/v1/liora/notes`

Deletes every note for this doctor. Agreement is not required. The profile stays.

```json
{ "success": true, "data": { "cleared": true } }
```

### `POST /api/v1/liora/ask`

```json
{
  "question": "Where do I set my fee?",
  "pageKey": "/dashboard/settings",
  "pageSummary": "Pricing: one fee",
  "earlier": [{ "role": "doctor", "text": "What is a slot?" }]
}
```

`question` is 1–2000 characters. `pageKey` is a key from the server page list. `pageSummary` is optional and at most 500 characters. On the visit page the body may also include `appointmentId` (uuid), `patientId` (uuid), and `draft` (the masked chart snapshot, at most 8000 characters). `earlier` is at most 20 messages; the server sends only the configured count (default 6). Each message `text` is at most 2000 characters. `role` is `doctor` or `assistant`. `titles` is optional, at most 40 strings, each at most 200 characters. On the Social board those are titles already in Ideas. `shown` is optional, at most 40 strings, each at most 200 characters. On the Social board those are titles already shown in this chat, newest list first. A request with more than 40 is rejected. The server does not store them. A title list skips a title already in `titles` or `shown`. The draft and the operation values are not logged.

The model receives the instructions first, then each earlier line as its own turn, then the question. Every line is masked, then redacted, before it is sent. The mask hides a person, a contact, a place smaller than the doctor's city, an exact date, and an ID. Age, sex, and the condition stay. When a rare-list condition is in the line, the age becomes a ten-year band and a place smaller than the doctor's city is dropped. The doctor's city stays. If the line named a smaller place, that place is replaced by the city.

A one-patient page key other than the visit page `/dashboard/appointments/:id`, including an unknown key, returns 403 `AxoAid is not on this page.` before the switch, the agreement, and the model. The visit page is the chart exception. It uses the clinical switch, the clinical agreement, and consent. It does not use `LIORA_ENABLED` or the Social agreement. A missing appointment or patient id returns 400 `Open a visit before asking.` Clinical AI off returns 403 `Clinical AI is off.` No current clinical agreement returns 403 `Agree to clinical AI before asking on a visit.` A withdrawal returns 403 `Clinical AI is paused for this patient.` Social pages still require `LIORA_ENABLED` and the Social agreement. No agreement, or an older wording version, returns 403 `Agree before asking AxoAid.` Over the daily limit (`LIORA_DAILY_ASKS`, default 100) returns 429 `You have used today's 100 AxoAid questions. They start again at midnight.` The refusal sends nothing to the model and counts nothing. A doctor on the free start who has used the total gets 429 `You have used your 300 free AxoAid questions. The rest of the app works as before. To keep using AxoAid, write to founder@axolem.com.` The total does not refill. There is one daily limit for every page and every plan: a visit ask and any other ask both use it. They are stored in two tables so visit use can be measured, and the server adds the two. A model failure returns 503 `AxoAid could not answer just now.` That ask is counted. An ask that never reaches the model is not counted.

```json
{
  "success": true,
  "data": {
    "reply": {
      "kind": "link",
      "text": "Fees are on Pricing.",
      "pageKey": "/dashboard/settings/practice-setup/services-catalog",
      "pageName": "Practice setup → Pricing"
    },
    "asksLeft": 49,
    "resetsAt": "2026-11-18T18:30:00.000Z"
  }
}
```

`asksLeft` is how many questions remain today on every page together (`LIORA_DAILY_ASKS`). For a doctor on the free start, the reply, the title list, and the `end` and `error` events also carry `freeLeft`, the number left in total. It is left out for a paying doctor. `resetsAt` is the next local midnight in the practice timezone.

The model depends on the job: a visit uses `CLINICAL_AI_MODEL` (default `gpt-6.1-terra`), a question about using the app uses `OPENAI_LIORA_HELP_MODEL` (default `gpt-6-luna`), and Social uses `OPENAI_LIORA_MODEL`.

`sentAs` is present only when the question that was sent differs from what the doctor typed. It is that masked question, and it goes back only on this response. It is omitted when nothing in the question was masked. It is not stored and not written to the audit. The audit records counts (`mask_person`, `mask_contact`, `mask_email`, `mask_place`, `mask_date`, `mask_id`, `mask_handle`, `mask_link`, `mask_rare`) and `mask_list_ready`. The count keys do not use the words name or phone, so the audit writer can store them. Never a name, a number, or the masked text.

`reply.kind` is `text`, `draft`, `link`, `titles`, or, on the visit page, `changes`. A draft also has `draft`. A link also has `pageKey` and `pageName`. A `changes` reply also has `operations`, at most 40 typed chart edits. An empty operation list comes back as text. Operation values are not logged. A reply outside the skill's kinds comes back as text: `AxoAid cannot help with that here.`

A visit reply also has `turnType` and may have `undo`. `turnType` is `chat`, `document`, `edit`, `read-back`, `clinical question`, `out of scope`, or `undo`. `undo` is true only when the doctor asked to undo the last accepted set. Other pages omit both. The words still pass the server checks before they are returned.

A reply that called the model also has `rate`. A local refusal omits it. `rate` is how the panel rates that reply. It holds no words from the chat.

```json
{ "id": "11111111-1111-4111-8111-111111111111", "skill": "app-help", "model": "gpt-4o-mini", "pageKind": "app" }
```

`id` identifies that reply while the chat is open. `skill` is `app-help`, `coach`, `idea-note`, `idea-titles`, or `writing`. `model` is the model name, at most 64 characters, with no spaces. `pageKind` is `app`, `content`, `counts`, or `patient-list`. The server does not store this until the doctor rates it. Chat text is still not stored. The owner accepted this wording on 25 Nov 2026 and applied migration `290` the same day.

The coach and the writing skill may also add `note`: one short line, at most 160 characters, about the doctor or their social work. It is a question, not a save. The panel shows it as "Remember this?" Yes saves it through the notes route. Edit changes the line, then saves. No drops it. A line about a patient, a line about anyone's health, a line the mask would change, a line already saved, or a line already marked `Proposed:` in this conversation is left off the reply. The reply text still comes back. The proposed line is not stored and not written to the audit. App help, the idea note, and the title list do not propose a note.

On an open Making or Ready card, one ask returns one reply. A Reel draft may also include `hook` (one line) and `checks` (medical-fact sentences). A Post draft has `draft` and no `hook`. A Story returns text `Not yet.` and does not call the model. **Check this** is `checks`. Insert uses `hook` or `draft` only. A caption over 2200 characters, or an empty caption, comes back as text. The idea-note draft still clips at 2000 characters. A draft that contains a never-list phrase, or a line from the profile's will-not-claim list, is not offered: the reply is text that says why.

On the Social board, the default skill is the coach. She talks about the board and about posting. An app question is still answered from the guide, with a link to a page on the list. She does not invent a page, a setting, a price, or a feature. She may return `kind: "titles"`. `text` is one short line. `titles` is the list. A question that names a count still returns that many, at most 20, from the title list. One reply holds at most 20 titles. Asking for more returns 20, and `text` says another ask can do the rest. An unnamed count is 5. With no specialty saved, and none given earlier in this chat, she asks once what the doctor practises and links Practice info. That ask does not reach the model and is not counted. The open idea sheet stays a note draft. Other pages stay on app help. This reply does not create a card.

The same ask is a stream when the request `Accept` header includes `text/event-stream`. Approved 25 Nov 2026. The body, the login, and the limiter are unchanged. Any other `Accept` still returns the JSON body above. Desk and editor are still refused by `authenticateToken` with that route's usual JSON error, before any event.

The stream is `text/event-stream`. Each event is one `event` line and one JSON `data` line. Nothing in an event is logged or stored.

- `error` — `{ "message": "AxoAid is off.", "status": 403 }`. This is the only event when the ask is refused before the model. Nothing is counted. When the model was called and then failed, the same event also has `asksLeft` and `resetsAt`, and there is no `reply`.
- `start` — `{ }` or `{ "sentAs": "Patient A asked about PCOS" }`. Sent once the ask is going ahead, before the model. `sentAs` follows the same rule as the JSON body.
- `text` — `{ "text": "Fees are " }`. The new words only. Coach prose only. A title list, a draft, app help, and a local refusal send no `text` event. On the visit page each `text` event is one whole sentence that already passed the visit reply check. A sentence that fails that check is not an event. The operations and the turn type are not written into `text`.
- `reply` — `{ "reply": { "kind": "link", "text": "Fees are on Pricing.", "pageKey": "/dashboard/settings/practice-setup/services-catalog", "pageName": "Practice setup → Pricing" }, "replaced": true }`. `reply` is the checked reply, the same shape as the JSON body. On a visit it includes the checked words and any changes. `replaced` is present only when that text differs from the words already sent. The panel then shows this text instead.
- `end` — `{ "asksLeft": 49, "resetsAt": "2026-11-18T18:30:00.000Z" }`.

Order for a coach reply: `start`, zero or more `text`, `reply`, `end`. The visit page uses the same order, with each `text` event a checked sentence. A stopped call, after the model was called, is `start`, the `text` already sent, then `end`. It is counted. The audit outcome is `stopped`. A stopped visit ask is counted and carries no changes. A refusal before the model is one `error` and is not counted.

### `POST /api/v1/liora/idea-titles`

A counted list of idea titles. The same switch, agreement, and daily limit as an ask. One request is one ask. It does not create, edit, or delete a card.

```json
{ "count": 3, "steer": "parents", "titles": ["Winter skin"] }
```

`count` is optional and 1–20. The quick control still sends 1–5. `steer` is optional and at most 80 characters. `titles` is optional, at most 40 strings, each at most 200 characters. Those are titles already in Ideas. `question` is optional, 1–2000 characters. `earlier` is the same shape as an ask. A count or a question is required. When a question is present, the count named in it wins, and a request past 20 comes back as 20 with `capped: true`. A note, a file, or a patient is rejected. The response titles, the topic, the question, and the earlier lines are not logged.

```json
{
  "success": true,
  "data": {
    "titles": ["What to bring", "Fees in one line", "A day in clinic"],
    "asksLeft": 49,
    "resetsAt": "2026-11-20T18:30:00.000Z",
    "capped": false
  }
}
```

`sentAs` follows the same rule as an ask. On this route it is the masked question, or the masked steer when the request has no question. The profile text is not masked. A care question in the steer returns 403 `AxoAid helps with the app, not with patient care.` and is not counted. A failed profile read still returns titles. Over the daily limit returns 429 and nothing is sent to the model. A model failure returns 503 `AxoAid could not answer just now.` That ask is counted.

### `POST /api/v1/liora/ratings`

Doctor only. Desk and editor are refused. The switch applies. Agreement is not required. The body is strict. A field named `text`, or any field other than these five, is rejected.

```json
{
  "id": "11111111-1111-4111-8111-111111111111",
  "skill": "coach",
  "model": "gpt-4o-mini",
  "pageKind": "content",
  "rating": "up"
}
```

`rating` is `up` or `down`. The same id again changes the rating and keeps the skill, model, and page kind from the first save. An id that belongs to another doctor is not found.

```json
{
  "success": true,
  "data": {
    "rating": {
      "id": "11111111-1111-4111-8111-111111111111",
      "skill": "coach",
      "rating": "up",
      "model": "gpt-4o-mini",
      "pageKind": "content",
      "ratedAt": "2026-11-25T12:00:00.000Z"
    }
  }
}
```

Nothing in this body or this response is a question or an answer.

### `DELETE /api/v1/liora/ratings/:id`

Clears that doctor's rating. Another doctor's id is not found. The switch applies.

```json
{ "success": true, "data": { "cleared": true } }
```

### `GET /api/v1/liora/profile`

```json
{
  "success": true,
  "data": {
    "specialty": "Dermatology",
    "city": null,
    "languages": [],
    "claims": []
  }
}
```

`specialty` is read from Practice setup. It is not stored on this record and cannot be changed here. `city` is null or a string of at most 80 characters. `languages` is at most 8 strings, each 1–40 characters. `claims` is at most 12 strings, each 1–160 characters. A missing row returns the empty lists and a null city.

### `PATCH /api/v1/liora/profile`

Send one or more of `city`, `languages`, and `claims`. A field left out stays as it is. `city` may be null. The body is strict: `specialty` is rejected.

```json
{ "city": "Pune", "languages": ["English", "Hindi"] }
```

The response is the same shape as the GET.

### `DELETE /api/v1/liora/profile`

Clears city, languages, and claims. Specialty stays. The response is the same shape as the GET.

---

## Chart edit operations

The chart agent proposes edits. It does not write the prescription. The browser validates this payload again, then dispatches the form's existing reducer actions. Autosave is that reducer's ordinary path. A prescription the write guard rejects produces no actions.

No route stores this payload. Audit for a later decision records counts only, never a value.

An operation is one of `add`, `change`, or `remove`.

| Field | Meaning |
| --- | --- |
| `section` | `complaints`, `vitals`, `examination`, `diagnoses`, `investigations`, `medicines`, `advice`, `followUp`, `referral`, `clinicalNotes` |
| `itemId` | Required for change or remove on a list or a vital. Medicine ids are `medicine:<index>` from the draft snapshot. Vital ids are `bpSystolic`, `bpDiastolic`, `hr`, `tempC`, `spo2`, `weightKg`, `heightCm`, `rr`, `glucoseMgDl`. |
| `value` | The new value. Absent on remove. |
| `expected` | The value the edit replaces. Absent on add. If the draft no longer matches, the browser applies nothing for that item. |
| `source` | `doctor`, `draft`, `record`, `document`, or `template` |
| `notInCatalog` | On a medicine, test, or diagnosis value only. `true` when the doctor said a name that no catalog knows. The name is kept as said. Absent when the name is in a catalog. |

Not in this payload: family history, social history, past surgical history, custom sections, structured exam, lab reports, patient education, history of present illness, and the free-text chief complaint.

```json
{
  "operations": [
    {
      "op": "add",
      "section": "complaints",
      "value": { "name": "Fever", "duration": "3 days" },
      "source": "doctor"
    },
    {
      "op": "change",
      "section": "medicines",
      "itemId": "medicine:0",
      "value": { "name": "Metformin", "strengthValue": 500, "strengthUnit": "mg", "frequencyCode": "BID" },
      "expected": { "name": "Metformin", "strengthValue": 1000, "strengthUnit": "mg" },
      "source": "doctor"
    }
  ]
}
```

Complaint `name` is at most 80 characters. It is the doctor's own words in the doctor's own language, without the duration; the server puts those words back when the model rewords them. Medicine `name` is at most 120. Diagnosis and investigation labels are at most 200 and 120. Advice, examination, referral, and clinical notes are at most 4000. Vitals must sit in a clinical range (heart rate 20–300, temperature 30–45 °C, and the same kind of bound for the other keys). At most 40 operations.

---

## Terms and privacy agreement

Doctor auth. A `receptionist` or `editor` login gets 403. The doctor comes from the token. All three return `{ agreed, documents: [{ document, version, agreedAt }], laterUntil, canChooseLater }`. `document` is `terms` or `privacy`, and `version` is the date on that page. No other route checks this: a doctor who has not agreed is asked on screen, never during a visit.

### `GET /api/v1/agreements`

What is agreed at the versions in force.

### `POST /api/v1/agreements`

Body `{ documents: [{ document, version }] }`: every document in force, at the version the website showed. Any other version, or a missing document, is 409 and saves nothing. Agreeing twice changes nothing.

### `POST /api/v1/agreements/later`

"Later". It works for 14 days from the first time (`laterUntil`). Choosing it again adds no days.

---

## Doctor plan and Social

The plan decides whether Social is open. Every call returns `DoctorPlan`:

```ts
{
  plan: 'clinic' | 'creator' | 'standard' | 'custom';
  monthlyMinor: number;            // before GST, in paise
  socialOpen: boolean;             // false = Social can be read and not changed
  next: { plan: 'clinic' | 'creator'; from: 'YYYY-MM-01' } | null;
  freeUntil: 'YYYY-MM-01' | null;  // the last free month
  canChange: boolean;              // false on an agreed price
  paying: boolean;                 // false on the free start
  owner: boolean;                  // the owner's own account: everything open, nothing charged
}
```

| Call | Body | What it does |
|---|---|---|
| `GET /api/v1/billing/plan` | none | The signed-in doctor's plan |
| `POST /api/v1/billing/plan` | `{ plan: 'clinic' \| 'creator' }` | Creator starts at once. Clinic starts on the first of next month. Creator again cancels a waiting move. 409 on an agreed price |
| `PATCH /api/v1/admin/doctors/:doctorId/plan` | `{ plan?, freeUntil?: 'YYYY-MM-01' \| null, paying? }` | Admin only. Starts at once. Only this sets `paying`. Refuses a staff login |

`GET /api/v1/admin/doctors` rows carry `isStaff` and `plan: DoctorPlan | null`. `GET` onboarding status carries `socialInPlan`; when it is false, `instagramRequired` is false.

**The owner's account** is the one with `app_metadata.role = 'admin'`, which only the server can set. `owner` is true and the plan reads as open, paying and free of charge, whatever its row says. AxoAid has no question limit (`asksLeft` is 1,000,000), the hourly and per-minute limits on AxoAid, report reading, visit transcripts and staff logins do not apply, no invoice is raised (409), and `POST /api/v1/billing/plan` is 409. New limits, locks and prices must ask `owner-account-service.ts` first. Consent, hidden patient names and the audit log are not limits and apply there too.

**While Social is locked** the reads still work and every change is 403 `SocialLockedError`. That covers social cards and columns, an editor's cards (by the doctor's plan), adding an editor, connecting Instagram or Facebook, and post ideas from AxoAid. Timed posts are not sent, and their time is cleared.

---

## Clinical AI

The agent is off unless `CLINICAL_AI_ENABLED` is on and the doctor has agreed to the current wording. The browser flag `NEXT_PUBLIC_CLINICAL_AI_ENABLED` hides the entry. Both default off. Chart parsers keep running when the switch is off. Consent mode is `agreement`: missing patient consent does not stop the agent or the parsers. A withdrawal does.

The agreement and the patient notice were approved by the owner on 28 Nov 2026 (`approval: owner_approved`). A lawyer has not reviewed them. The reading copies live in `docs/Legal/`. Languages on the notice are English and Hindi. Versions are date stamps the server chooses. The current version is `2026-11-26`. Provider terms are returned on status. Zero data retention is `not_confirmed` and `confirmedOn` is null until the owner records a grant.

Optional `patientId` (uuid) on `POST /api/v1/complaints/parse`, `POST /api/v1/medicines/parse`, `POST /api/v1/diagnoses/parse`, and `POST /api/v1/investigations/parse`. When it is set and clinical AI is withdrawn for that patient, the call is refused. When it is omitted, the parser runs as it does today.

`complaints/parse` returns each complaint `name`, and each associated name, in the doctor's own words and language. It does not translate or reword them.

### `GET /api/v1/clinical-ai/status`

Doctor auth. `{ enabled, inForce, needsAgreement, agreementVersion, agreementApproval, agreementPoints, consentMode, noticeVersion, noticeApproval, providers, entry }`. `entry` is `open`, `switch_off`, or `agreement_required`.

### `POST /api/v1/clinical-ai/agreement`

Doctor auth. Agrees to the current version. Refuses when the switch is off.

### `DELETE /api/v1/clinical-ai/agreement`

Doctor auth. Sets `withdrawn_at`. The agreement is no longer in force.

### `GET /api/v1/clinical-ai/consents?patientId=`

Doctor auth. `{ consents: [{ purpose, status, capture }] }`. Status is `missing`, `current`, `withdrawn`, or `stale`. Another doctor gets no rows. A patient the doctor does not have returns not found.

### `POST /api/v1/clinical-ai/consents`

Doctor auth. Records verbal consent. Body: `{ patientId, purpose, noticeVersion }`. `purpose` is `chart` or `teleconsult`. `noticeVersion` must be the current notice.

### `POST /api/v1/clinical-ai/consents/withdraw`

Doctor auth. Body: `{ patientId, purpose }`. Stops future clinical AI for that purpose. Does not delete the visit note.

### `POST /api/v1/clinical-ai/decisions`

Doctor auth. One audit row for a chart decision. Body: `{ action, section, count, model? }`. `action` is `accept`, `edit`, `reject`, `undo`, or `discard`. `section` is a chart section. `count` is 1–40. `model` is optional, at most 64 characters, with no spaces. The row stores the action, the section, the count, the model when sent, and the day. It does not store a value.

### `GET /api/v1/public/clinical-ai/notice`

No auth. `{ enabled, version, approval, items }`. Each item has `id`, `en`, and `hi`. Languages are English and Hindi, set 28 Nov 2026.

### `GET /api/v1/public/clinical-ai/consents?token=&purpose=`

Consultation token. `{ status }`. No patient id.

### `POST /api/v1/public/clinical-ai/consents`

Body: `{ token, purpose, capture, noticeVersion }`. `capture` is `join`, `link`, or `qr`. The visit is taken from the token.

### `POST /api/v1/public/clinical-ai/consents/withdraw`

Body: `{ token, purpose }`.

---

## Consult voice capture (browser recording, bvr-09)

Added 6 Dec 2026, approved by the owner. Active only when `RECORDING_MODE` is `browser`. In any other mode, the two reads (`POST /answer/status`, `GET /`) still answer and report `recordingMode`; every write except `PUT /keep` refuses with `409` `RECORDING_OFF`, and the cron job does nothing. The patient's answer defaults to no. Audio goes to the private `consult-voice` bucket and is never shown to the patient (`patient_self_serve_visible = false`).

All routes are under `/api/v1/consultation/:sessionId/voice-capture`. Errors use the standard error shape; a `409` carries `details.code`.

| Method and path | Auth | Body | 200 `data` |
|---|---|---|---|
| `POST /answer/status` | none; consultation token in body | `{ token }` | `{ recordingMode: 'off'\|'twilio'\|'browser', answer: 'yes'\|'no'\|'withdrawn'\|null, canAnswer: boolean, noticeVersion: 'YYYY-MM-DD', saving: boolean }` |
| `POST /answer` | none; consultation token in body | `{ token, answer: 'yes'\|'no', answeredBy: 'patient'\|'guardian', noticeVersion, noticeLanguage }` | `{ answer: 'yes'\|'no'\|'withdrawn' }` |
| `GET /` | doctor JWT | none | `{ recordingMode, answer, state: <capture state>\|null, recordedSeconds, maxSeconds, saving: boolean, keepChoice: <keep view>\|null }` |
| `POST /start` | doctor JWT | `{ stretch: <epoch ms> }` | `{ state: 'capturing', stretch, pieceSeconds, maxSeconds, maxPieceBytes }` |
| `POST /pieces` | doctor JWT | `{ stretch, seq, mimeType: 'audio/webm'\|'audio/mp4'\|'audio/ogg' }` | `{ bucket: 'consult-voice', path, token }` |
| `POST /pieces/confirm` | doctor JWT | `{ stretch, seq, mimeType }` | `{ recordedSeconds }` |
| `POST /finish` | doctor JWT | none | `{ state, durationSeconds }` |
| `PUT /keep` | doctor JWT | `{ keep: boolean }` | `{ status, keep, chosen, locksAt, hasGaps, gapSeconds }` |

`saving` (added in `bvr-11`, approved by the owner 6 Dec 2026) is true while the capture is open and a piece, or the start, reached the server within the last 20 seconds. Both sides' "being saved" mark shows it. `POST /answer/status` has its own rate limit of 30 a minute per IP and session, so the patient's page can read it every 5 seconds. The answer status is a POST so the token stays out of the URL. Capture states are `declined`, `not_captured`, `capturing`, `awaiting_choice`, `kept`, `pending_deletion`, `deleted`. The client uploads each piece with Supabase `uploadToSignedUrl(bucket, path, token)` and then confirms it.

`409` codes: `RECORDING_OFF`, `VOICE_NOTICE_OUTDATED`, `VOICE_CAPTURE_CONSULT_OVER`, `VOICE_ANSWER_LOCKED`, `VOICE_CAPTURE_WITHDRAWN`, `VOICE_CAPTURE_NO_CONSENT`, `VOICE_CAPTURE_SESSION_NOT_LIVE`, `VOICE_CAPTURE_CLOSED`, `VOICE_CAPTURE_UNKNOWN_STRETCH`, `VOICE_CAPTURE_ANOTHER_RECORDER`, `VOICE_CAPTURE_MAX_LENGTH`, `VOICE_CAPTURE_PAUSED`, `VOICE_KEEP_NOTHING_SAVED`, `VOICE_KEEP_NO_CONSENT`, `VOICE_KEEP_LOCKED`, `VOICE_KEEP_CHANGED`. A recorder treats `VOICE_CAPTURE_CLOSED`, `VOICE_CAPTURE_MAX_LENGTH` and `VOICE_CAPTURE_ANOTHER_RECORDER` as final and stops; it retries any other failure, except `VOICE_CAPTURE_PAUSED`.

`VOICE_CAPTURE_PAUSED` (added in `bvr-12`, approved by the owner 6 Dec 2026): the piece was cut while the consult's recording was paused. It is not kept. A recorder drops the piece and carries on. In browser mode the pause, resume, extend and state routes under `/recording/` work as in Twilio mode and make no Twilio call.

`PUT /keep` (added in `bvr-13`, approved by the owner 6 Dec 2026): the doctor's "keep the voice recording" tick. Unticked by default (`keep: false`, `chosen: false`). Allowed only to the consult's doctor, only while the capture is `capturing` or `awaiting_choice` and the patient's answer is `yes`, and only until `locksAt`: 24 hours after the consult ended (null while the consult is live). It works in every `RECORDING_MODE`, like the clean-up job, so a rollback never deletes a recording the doctor wanted to keep. A tick sent before the file is joined counts. The server enforces the lock. Every choice and change writes `voice_keep_choice_made` or `voice_keep_choice_changed` to the recording ledger with `from` and `to`; repeating the current choice changes nothing. `status` is `open`, `kept`, `not_kept`, `nothing_captured`, `patient_said_no` or `patient_withdrew`; once `locksAt` passes it reads `kept` or `not_kept` even before the clean-up job runs. `GET /` returns the same object as `keepChoice` whenever the consult has a capture record, in every mode, and `null` when it has none. `409` codes: `VOICE_KEEP_NOTHING_SAVED`, `VOICE_KEEP_NO_CONSENT`, `VOICE_KEEP_LOCKED`, `VOICE_KEEP_CHANGED` (another window set the other value first).

In the patient consult timeline (`GET /api/v1/patients/:id/consult-timeline`), each item gains `voice: { status, locksAt } | null` (same `status` values; null when the consult has no voice record). Added in `bvr-13`, approved by the owner 6 Dec 2026.

`404`: another doctor's consult. `401`: a token for another consult. `400`: a non-audio type, a piece not found in storage, or a piece over 1 MB.

Cron: `POST /cron/voice-capture-finish` (`CRON_SECRET`) returns `{ scanned, finished, failed }`.

Cron: `POST /cron/voice-cleanup` (`CRON_SECRET`, `bvr-14`, approved by the owner 6 Dec 2026) returns `{ finishSkipped, finished: { scanned, finished, failed }, locked: { kept, notKept }, deleted: { notKept, patientWithdrew, failed }, orphanPieces: { folders, removed, failed }, overdue, phaseErrors }`. `500` when a whole step failed. Locking and deleting run in every `RECORDING_MODE`; `finishSkipped` is true when the mode is not `browser` and unfinished captures were not joined.

### Admin consult voice (bvr-18)

Added in `bvr-18`, approved by the owner 6 Dec 2026. Erasure of one kept recording at the patient's request, and the complaint or claim hold. All four routes take an admin JWT or `CRON_SECRET`. `:sessionId` is a uuid. `requestRef` matches `^[A-Za-z0-9][A-Za-z0-9_-]{2,63}$` and is a ticket reference, never patient detail. Bodies are strict.

| Method and path | Body | 200 `data` |
|---|---|---|
| `GET /api/v1/admin/consult-voice/erasure-requests?limit=1..200` (default 50) | none | `{ items: [{ sessionId, state, source, requestedAt, held, holdReason }] }` |
| `POST /api/v1/admin/consult-voice/:sessionId/erase` | `{ requestRef, doctorAsked: true }` | `{ sessionId, deleted: true, files, pieces }` |
| `POST /api/v1/admin/consult-voice/:sessionId/hold` | `{ requestRef, reason: 'complaint'\|'claim' }` | `{ sessionId, held: true, holdReason }` |
| `POST /api/v1/admin/consult-voice/:sessionId/hold/clear` | `{ requestRef }` | `{ sessionId, held: false, holdReason: null }` |

Errors: `400` validation; `404` no capture record; `409` with `details.code`, one of `VOICE_ERASURE_HELD`, `VOICE_ERASURE_CHOICE_OPEN`, `VOICE_ERASURE_NOT_KEPT`, `VOICE_ERASURE_ALREADY_DELETED`, `VOICE_HOLD_NOT_KEPT`, `VOICE_HOLD_ALREADY_SET`, `VOICE_HOLD_NOT_SET`. A hold blocks both erasure and the end-of-retention deletion.

The voice keep `status` (`PUT /keep`, `GET /` `keepChoice`) and the timeline's `voice.status` gain `deleted_retention` and `deleted_on_request`. `not_kept` stays for every other deletion.

---

## Consult recording replay (bvr-16)

Added in `bvr-16`, approved by the owner 6 Dec 2026. All routes are under `/api/v1/consultation/:sessionId`. The replay routes take either the doctor's Supabase JWT or the patient's scoped JWT from `POST /replay-token`. The caller's role comes from which one matched.

| Method and path | Auth | Body / query | 200 `data` |
|---|---|---|---|
| `POST /replay-token` | none; consultation token in body | `{ token }` | `{ token, expiresAt }`: a patient JWT scoped to this consult, valid 15 minutes |
| `GET /replay/status` | doctor or patient | none | `{ available, reason?, source: 'twilio'\|'consult_voice', voice?: { durationSeconds, hasGaps, gapSeconds }, keepLocksAt?, selfServeExpiresAt?, hasVideo, audioCompositions: [{ compositionSid, startedAt, durationSeconds }], videoCompositions: [...] }` |
| `POST /replay/audio/mint` | doctor or patient | query `artifactKind?: 'audio'\|'video'`, `compositionSid?: CJ…` | `{ signedUrl, expiresAt, artifactRef, artifactKind }` |
| `GET /replay/gaps` | doctor or patient | none | `{ schemaVersion: 1, gaps: [...] }` |

**The link and the audit trail.** The mint returns a link that lives 15 minutes. It is rate limited to 10 an hour per IP and consult (`429`). Every mint, granted or refused, writes a `recording_access_audit` row, and a granted row is written before the link is made. A doctor's play tells the patient; a patient's play shows on the doctor's dashboard. The status route writes no audit row.

**Browser voice** (`source: 'consult_voice'`): a consult whose voice was captured in the doctor's browser plays from the private `consult-voice` bucket, in every `RECORDING_MODE`. `artifactRef` is the voice file's index entry id.
- **The doctor** may play a kept recording, and before the choice locks while the keep tick is on.
- **The patient** may play a kept recording once the choice has locked, until their window ends. The window is 90 days after the consult ended, from the retention policy.
- **No one else** may play.
- There is no video and no "being prepared" state. `voice` is present when `available` is true.
- **A patient whose account is marked for deletion** is refused as `revoked`. The doctor keeps access until the erasure request is handled.
- **Gaps:** they are placed against the capture record.

**Refusals** use the standard error shape with `error.code`. The status route returns the same codes as `reason`, with `available: false`.

| Code | Status | Meaning |
|---|---|---|
| `not_a_participant` | 403 | Not this consult's doctor or patient |
| `artifact_not_found` | 404 | Nothing was recorded, or the file is missing |
| `no_video_artifact` | 404 | No video for this consult |
| `voice_not_kept` | 404 | The recording was not kept |
| `artifact_not_ready` | 409 | Twilio only: not ready yet |
| `beyond_self_serve_window` | 409 | The patient's window has ended; ask the clinic |
| `voice_choice_open` | 409 | Patient: the doctor's keep choice has not locked yet |
| `voice_keep_open` | 409 | Doctor: the tick is off but can still be turned on. Carries `details.locksAt` on the mint and `keepLocksAt` on status |
| `revoked` | 410 | Access was revoked |
| `voice_deleted` | 410 | Kept, then deleted at the end of retention or on request |
| `video_otp_required` | 403 | Twilio video only. Carries `details.lastVerifiedAt` |

**Post-call summary.** For a consult with a browser voice capture record, `recording.status` is `available` when the caller may play it. It is `not-available` for `revoked`, `beyond_self_serve_window` and `not_a_participant`, and `not-recorded` for any other refusal, in every mode. It is never `processing`.

---

## 📝 Version

**Last Updated:** 2026-12-06  
**Version:** 1.6.0

---

## See Also

### Tier 1 (Must-Have):
- [STANDARDS.md](../development/STANDARDS.md) - Coding rules (references these contracts)
- [ARCHITECTURE.md](./ARCHITECTURE.md) - System structure
- [AI_AGENT_RULES.md](../development/AI_AGENT_RULES.md) - AI behavior rules

### Tier 2 (Required for Safe Coding):
- [RECIPES.md](../development/RECIPES.md) - Implementation patterns
- [API_DESIGN.md](./API_DESIGN.md) - API design principles

### Tier 4 (Operational Safety):
- [WEBHOOKS.md](../operations/WEBHOOKS.md) - Webhook idempotency contract

### Change Management:
- [MIGRATIONS_AND_CHANGE.md](../development/MIGRATIONS_AND_CHANGE.md) - Contract evolution rules