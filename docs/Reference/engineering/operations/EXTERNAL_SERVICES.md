# External Services Integration Rules
## Patterns for Third-Party Service Integration

**⚠️ CRITICAL: External services are where production fires start. Follow these rules exactly.**

---

## 🎯 Purpose

This file governs integration with external services (Supabase, Meta platforms, AI services, etc.).

**This file owns:**
- Timeout defaults
- Retry policies
- Rate limit handling
- Cost protection
- Error handling patterns
- Idempotency requirements

**This file MUST NOT contain:**
- API contracts (see CONTRACTS.md)
- Implementation recipes (see RECIPES.md)
- Compliance rules (see COMPLIANCE.md)

---

## 📋 Related Files

- [COMPLIANCE.md](../compliance/COMPLIANCE.md) - Privacy and data handling requirements
- [SAFE_DEFAULTS.md](../development/SAFE_DEFAULTS.md) - Default timeout and retry values
- [STANDARDS.md](../development/STANDARDS.md) - Error handling and logging rules
- [RECIPES.md](../development/RECIPES.md) - Integration implementation patterns

---

## ⚡ Defaults (Global-Safe)

**Timeout:**
- Default: **3-8 seconds** (see SAFE_DEFAULTS.md for specific values)
- External API: 3-8 seconds
- Database queries: 3-5 seconds
- HTTP requests: 10-15 seconds

**Retries:**
- **Idempotent operations only** (GET, safe operations)
- **Writes require idempotency keys** before retry
- Max retries: 3 attempts
- Backoff: Exponential (1s, 2s, 4s)

**Rationale:**
- Prevents runaway costs from retries
- Prevents duplicate writes
- Fails fast to avoid blocking requests

---

## ✅ MUST Rules

### Handle Rate Limits Explicitly

**Rule:** All external service calls MUST handle rate limits explicitly.

**Implementation:**
- Check rate limit headers (X-RateLimit-Remaining, Retry-After)
- Implement exponential backoff on 429 responses
- Log rate limit hits (without payloads)
- Queue requests if rate limit is hit (don't fail immediately)

**Example:**
```typescript
// ✅ CORRECT - Handle rate limits
try {
  const response = await externalApi.call(data);
  return response;
} catch (error) {
  if (error.statusCode === 429) {
    const retryAfter = error.headers['retry-after'] || 60;
    // Queue for retry or return rate limit error
    throw new TooManyRequestsError(`Rate limit exceeded. Retry after ${retryAfter}s`);
  }
  throw error;
}
```

### Log Failures Without Payloads

**Rule:** Log external service failures with metadata only (no payloads, no secrets).

**Allowed Logging:**
- Service name (e.g., 'openai', 'supabase')
- Error type (e.g., 'rate_limit', 'timeout', 'auth_error')
- Status code
- Correlation ID
- Retry attempt number

**FORBIDDEN Logging:**
- Request payloads (may contain PHI)
- Response payloads (may contain PHI)
- API keys or secrets
- User identifiers (unless anonymized)

**Example:**
```typescript
// ✅ CORRECT - Log metadata only
logger.error('External API call failed', {
  service: 'openai',
  errorType: 'rate_limit',
  statusCode: 429,
  correlationId: req.correlationId,
  retryAttempt: 1,
  // ❌ NEVER: requestPayload, responsePayload, apiKey
});
```

### Protect Against Runaway Costs

**Rule:** Implement cost protection for paid external services.

**Protection Mechanisms:**
- Daily/monthly spending limits
- Per-request cost tracking
- Alert on cost thresholds
- Circuit breaker on repeated failures (prevents retry storms)

**Example:**
```typescript
// ✅ CORRECT - Cost protection
const dailyLimit = 100; // $100/day
const todaySpent = await getDailySpend('openai');

if (todaySpent >= dailyLimit) {
  throw new TooManyRequestsError('Daily API cost limit reached');
}

// Track cost after successful call
await trackApiCost('openai', estimatedCost);
```

---

## ❌ DO NOT Rules

### Retry Non-Idempotent Writes

**Rule:** NEVER retry non-idempotent writes without idempotency keys.

**Non-Idempotent Operations:**
- POST requests (creates new resources)
- PUT requests (updates resources)
- DELETE requests (removes resources)
- Any operation that changes state

**Exception:**
- Only retry if idempotency key is provided
- Idempotency key must be unique per operation
- Service must support idempotency (check service documentation)

**Example:**
```typescript
// ❌ WRONG - Retry without idempotency key
await retry(() => createAppointment(data), { maxRetries: 3 }); // DANGEROUS

// ✅ CORRECT - Retry with idempotency key
await retry(
  () => createAppointment(data, { idempotencyKey: req.correlationId }),
  { maxRetries: 3 }
);
```

### Log Secrets or Payloads

**Rule:** NEVER log API keys, secrets, or request/response payloads.

**FORBIDDEN:**
- API keys in logs
- Request bodies (may contain PHI)
- Response bodies (may contain PHI)
- Authentication tokens
- Webhook payloads

**See:** [COMPLIANCE.md](../compliance/COMPLIANCE.md) "Global Privacy Baseline" section

### Hard-Code Provider-Specific Logic in Controllers

**Rule:** Provider-specific logic MUST be in service layer, not controllers.

**Architecture:**
- Controllers → Services → External Service Adapters
- Adapters handle provider-specific logic
- Services are provider-agnostic
- Controllers are framework-specific (Express)

**Example:**
```typescript
// ❌ WRONG - Provider logic in controller
export const createAppointment = asyncHandler(async (req, res) => {
  // Provider-specific logic in controller
  if (provider === 'openai') {
    const response = await openai.chat.completions.create({...});
  } else if (provider === 'anthropic') {
    const response = await anthropic.messages.create({...});
  }
});

// ✅ CORRECT - Provider logic in service/adapter
export const createAppointment = asyncHandler(async (req, res) => {
  const result = await appointmentService.create(validated); // Provider-agnostic
  return res.status(201).json(successResponse(result, req));
});
```

---

## 🔌 Service-Specific Patterns

### Supabase Integration

**Patterns:**
- Use connection pooling (automatic in Supabase client)
- Handle RLS policies (service role bypasses RLS - use carefully)
- Use transactions for multi-table writes (or compensating logic)
- Select specific fields (no `select *`)

**Error Handling:**
- Supabase errors are typed (PostgrestError, AuthError)
- Map to application errors (see ERROR_CATALOG.md)
- Handle connection errors gracefully

**See:** [DB_SCHEMA.md](../architecture/DB_SCHEMA.md) for schema patterns
**See:** [RLS_POLICIES.md](../compliance/RLS_POLICIES.md) for RLS patterns

### Meta Platform Integration (Facebook/Instagram/WhatsApp)

**Patterns:**
- Always verify webhook signatures
- Use platform-specific ID extraction for idempotency
- Handle rate limits (Meta has strict limits)
- Queue webhook processing (async)
- Comment outreach is a Send API **private reply** (`recipient.comment_id`), never a user-id `RESPONSE` DM to someone who only commented
- **Rules checked 15 Sep 2026** ([private replies](https://developers.facebook.com/docs/instagram-platform/private-replies/), [error codes](https://developers.facebook.com/docs/messenger-platform/error-codes/)): one private reply per comment within 7 days; Live only during the broadcast; a further DM only after they reply, then 24h. Payload is `recipient.comment_id` + `message.text` (omit `messaging_type`). Graph `code` 10 + `2534022` / `2018278` / `2018065` = outside window. Do not tag automated sends `HUMAN_AGENT`.
- **Full Meta terms snapshots + clause-by-clause audit (15 Sep 2026):** [`compliance/meta-terms/2026-09-15/AUDIT.md`](../compliance/meta-terms/2026-09-15/AUDIT.md) — includes the Dev Policies §5 Healthcare clause (with counsel), the opt-out gap, and the Tech Provider contract duty. Engineering alignment: [`plan-meta-channel-align.md`](../../../Work/Product%20plans/plan-meta-channel-align.md).
- **Prescription on Instagram (MCA-DL-1, 15 Sep 2026):** IG gets a generic ready-notice + HMAC share URL only. Do not attach the PDF, images, or medicine list on Meta. Email still carries the artifact. If the share URL cannot be minted, skip IG (fail closed).
- Cap comment private replies at **40 per doctor per UTC day** (`comment_leads.dm_sent`); fail closed if the count is unavailable. Public reply is also skipped when the cap is hit (copy would otherwise say “check your DM”)
- Incident kill switch: `OUTBOUND_MESSAGING_DISABLED=true` on the backend (Render env + redeploy). Throws `ServiceUnavailableError` before any Graph send. Inbound processing continues.
- Failure spike: `POST /cron/outbound-spike` every 10 minutes. Counts `send_message` audit failures with `metadata.doctor_id` (DM replies + comment private replies). Ignores window-expired / kill-switch / not-found. Threshold 8 / 15 min → email + optional auto-pause (`instagram_receptionist_paused`).

**Error Handling:**
- 401 → Invalid signature (log and reject)
- 429 → Rate limit (queue for retry)
- 500 → Platform error (dead letter queue)

**Config:** When using webhooks and dead letter storage, `ENCRYPTION_KEY` is required (see [WEBHOOKS.md](./WEBHOOKS.md)).

**See:** [WEBHOOKS.md](./WEBHOOKS.md) for complete webhook patterns

### Payment Gateway Integration (Razorpay, PayPal)

**Dual Gateway Strategy (Best Customer Experience):**
- **India (INR):** Razorpay — UPI, cards, netbanking; amount in paise
- **International (USD/EUR/GBP):** PayPal — cards, Apple Pay, PayPal balance; amount in cents
- **Future:** Stripe preferred for international (lower fees) but invite-only in India; gateway abstraction enables swap when Stripe opens

**Patterns:**
- Use gateway abstraction layer (`PaymentGateway` interface) for future Stripe migration
- Route by `doctor.country` or `doctor.currency`: India → Razorpay; US/UK/EU → PayPal
- Always verify webhook signatures (raw request body); idempotency with `provider='razorpay'` or `'paypal'`
- Store only metadata: order_id, gateway_ref, amount_minor, currency, status; never card data (PCI)

**Error Handling:**
- 401 → Invalid signature (log and reject)
- 409 → Conflict/duplicate (idempotent 200, skip processing)
- 500 → Gateway error (dead letter queue, retry per WEBHOOKS.md)

**Config:** RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET; PAYPAL_CLIENT_ID, PAYPAL_CLIENT_SECRET

**See:** [WEBHOOKS.md](./WEBHOOKS.md) for webhook patterns; [DB_SCHEMA.md](../architecture/DB_SCHEMA.md) for payments table

### AI Service Integration (OpenAI, Anthropic, etc.)

**Patterns:**
- Implement cost tracking per request
- Use streaming for long responses (better UX)
- Handle token limits (input and output)
- Implement prompt injection protection

**Error Handling:**
- 429 → Rate limit (exponential backoff)
- 401 → Invalid API key (fail fast, alert)
- 500 → Service error (retry with backoff)
- 400 → Invalid request (don't retry, log error)

**Cost Protection:**
- Track tokens used per request
- Implement daily/monthly limits
- Alert on cost thresholds
- Circuit breaker on repeated failures

**PHI Handling:**
- Redact PHI before sending to AI services
- Log AI interactions (without PHI)
- Require explicit consent for PHI in AI prompts

**See:** [COMPLIANCE.md](../compliance/COMPLIANCE.md) "External AI" section

### Sign-in bot check (Cloudflare Turnstile)

**Why:** anyone can ask for a sign-in code for any address. Codes sent to strangers bounce or get marked as spam, and Resend can pause the account for that.

**Patterns:**
- Supabase enforces it (its CAPTCHA switch, with the secret key). `frontend/lib/auth/bot-check.ts` only fetches a token and `components/auth/BotCheck.tsx` shows the box when Cloudflare wants one ticked.
- Every form that calls `sendEmailOtp`, `sendPasswordResetOtp`, `signInWithPassword` or `signUpWithPassword` must mount `BotCheck` and pass a token. Each token works once. Entering a code and Google sign-in need none.
- No token (script blocked, wrong setup): the call goes out without one and Supabase decides. `AuthResult.reason` is `bot_check` when Supabase refuses, so a form never blames the password for it (`wrong_password` is the other one).
- Cloudflare's script loads only on the sign-in and sign-up pages, and in Settings when a password is being changed. Cloudflare sees the visitor's IP address and browser details, never what is typed. Do not add it to pages with patient data.
- Supabase's "Confirm email" is off, so a user row exists, is marked confirmed and has a sign-in time as soon as a sign-up code is asked for. Never read those as a real account. `POST /api/v1/auth/email-status` answers `finished` for that (profile done, or a staff or admin role); sign-up is refused only when it is true, so a doctor who left halfway gets a new code.

**Config:** NEXT_PUBLIC_TURNSTILE_SITE_KEY (frontend; unset = off). Switching it on: [deployment-runbook.md](./setup/deployment-runbook.md) §4, in that order.

### Email (Resend) — e-task-5

**Provider:** Resend (https://resend.com). TLS 1.2+ by default (HTTPS).

**Patterns:**
- Use `config/email.ts` sendEmail helper; when RESEND_API_KEY is not set, no-op (log and skip, don't block flows)
- Inline templates for Phase 0; no PII in logs (only metadata: correlationId, emailId)
- **Prescription email (23 Dec 2026):** `utils/prescription-email.ts` only says that the prescription is attached; there is no link in it. The prescription PDF and the visit's guides and files are attached, the files up to 15 MB in all (`services/prescription-email-files.ts`). Videos, pasted links and what does not fit are not sent, and the email tells the patient to ask the clinic. The share page (`/r/[id]`, 24 hours) is only WhatsApp's fallback; it draws the PDF itself, so the patient sees the same A4 pages. No medicine, diagnosis, test or advice goes in the subject or the text. Without a PDF, no email is sent and the doctor sees that it was not sent.
- Notification failures must not block booking or payment (fire-and-forget with catch log)

**Config:** RESEND_API_KEY (optional); EMAIL_FROM_ADDRESS (live server only: the sender, at a domain verified in Resend; unset means Resend's test address, which reaches only the owner of the Resend account); DEFAULT_DOCTOR_EMAIL (optional fallback when doctor not in auth)

**See:** [COMPLIANCE.md](../compliance/COMPLIANCE.md) — no PII in logs; audit all notification events

---

## 🔄 Retry Strategy

### When to Retry

**Retry:**
- Network errors (ECONNREFUSED, ETIMEDOUT)
- 5xx server errors (temporary failures)
- 429 rate limit errors (with backoff)

**Don't Retry:**
- 4xx client errors (400, 401, 403, 404) - client error, not retryable
- Non-idempotent writes without idempotency keys
- Validation errors

### Retry Configuration

**Default:**
- Max retries: 3
- Backoff: Exponential (1s, 2s, 4s)
- Timeout: Per-service default (3-8 seconds)

**Example:**
```typescript
const retryConfig = {
  maxRetries: 3,
  backoff: {
    type: 'exponential',
    initialDelay: 1000, // 1 second
    maxDelay: 4000, // 4 seconds
  },
  retryable: (error) => {
    // Only retry on network or 5xx errors
    return error.code === 'ECONNREFUSED' ||
           error.code === 'ETIMEDOUT' ||
           (error.statusCode >= 500 && error.statusCode < 600);
  },
};
```

---

## 💰 Cost Management

### Cost Tracking

**Track:**
- Per-service costs (daily, monthly)
- Per-request costs (if available)
- Token usage (for AI services)
- API call counts

**Alert Thresholds:**
- 80% of daily limit → Warning
- 100% of daily limit → Block requests
- Unusual spike → Alert immediately

### Cost Protection

**Mechanisms:**
- Daily/monthly spending limits
- Per-user rate limits (prevent abuse)
- Circuit breaker on cost spikes
- Automatic shutdown on limit exceeded

**Example:**
```typescript
// Cost protection middleware
export async function checkCostLimit(service: string, estimatedCost: number) {
  const dailySpend = await getDailySpend(service);
  const dailyLimit = getDailyLimit(service);
  
  if (dailySpend + estimatedCost > dailyLimit) {
    throw new TooManyRequestsError(`Daily cost limit for ${service} exceeded`);
  }
}
```

---

## 🚨 Error Handling

### Error Mapping

**Map external service errors to application errors:**

- Network errors → `InternalError` (500)
- Timeout errors → `InternalError` (500)
- Rate limit errors → `TooManyRequestsError` (429)
- Auth errors → `UnauthorizedError` (401)
- Validation errors → `ValidationError` (400)
- Not found errors → `NotFoundError` (404)

**See:** [ERROR_CATALOG.md](../development/ERROR_CATALOG.md) for error classes

### Error Logging

**Log:**
- Service name
- Error type
- Status code
- Correlation ID
- Retry attempt

**Never Log:**
- Request payloads
- Response payloads
- API keys
- Secrets

**See:** [OBSERVABILITY.md](./OBSERVABILITY.md) "Metrics Baseline" section

---

## 📝 Version

**Last Updated:** 2026-01-17  
**Version:** 1.0.0

---

## See Also

- [COMPLIANCE.md](../compliance/COMPLIANCE.md) - Privacy and data handling
- [SAFE_DEFAULTS.md](../development/SAFE_DEFAULTS.md) - Default timeout and retry values
- [STANDARDS.md](../development/STANDARDS.md) - Error handling and logging
- [RECIPES.md](../development/RECIPES.md) - Implementation patterns
- [WEBHOOKS.md](./WEBHOOKS.md) - Webhook-specific patterns
