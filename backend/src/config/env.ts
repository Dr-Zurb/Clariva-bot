import { z } from 'zod';

/**
 * Environment Variable Schema
 *
 * Validates all environment variables at startup using Zod
 * Server will fail fast if required variables are missing or invalid
 *
 * MUST: No raw process.env.X anywhere except this file
 */

const envSchema = z.object({
  // Node Environment
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),

  // Server Configuration
  PORT: z.string().default('3000').transform(Number),
  LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace']).default('info'),

  // Supabase Configuration
  SUPABASE_URL: z.string().url('Invalid Supabase URL'),
  SUPABASE_ANON_KEY: z.string().min(1, 'Supabase anonymous key is required'),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1, 'Supabase service role key is required'),
  /**
   * Supabase project JWT secret (from Project Settings → API → JWT Secret).
   * This is the project's **HS256 shared secret** (legacy signing scheme).
   * Two consumers:
   *   1. `services/supabase-jwt-mint.ts` (Plan 04 · Task 18) — signs scoped
   *      patient + doctor JWTs for the text-consult Realtime channel.
   *   2. `utils/supabase-token-verifier.ts` (np-02) — verifies the doctor's
   *      Supabase access token **locally** in the auth middleware, removing
   *      the per-request `getUser` round-trip. When this is unset the
   *      middleware safely falls back to the remote `getUser` check, so
   *      auth still works — it just doesn't get the latency win.
   * Optional at startup so non-text / pre-rollout deployments keep booting,
   * but once auth-perf (np-02) and text-consult (Plan 04) ship in production
   * treat this as effectively required.
   */
  SUPABASE_JWT_SECRET: z
    .string()
    .min(16, 'SUPABASE_JWT_SECRET must be at least 16 chars when set')
    .optional(),

  // OpenAI Configuration (optional at startup; required when AI features are invoked)
  // AI routes or worker MUST fail fast if key is missing when calling OpenAI (see config/openai.ts)
  OPENAI_API_KEY: z.string().optional(),
  // Model identifier for audit metadata and cost tracking (COMPLIANCE.md G, EXTERNAL_SERVICES.md)
  OPENAI_MODEL: z.string().optional(),
  // Max tokens for output; enforces token limits and cost control (Task 2)
  OPENAI_MAX_TOKENS: z
    .string()
    .optional()
    .transform((v) => (v !== undefined && v !== '' ? parseInt(v, 10) : undefined)),
  /**
   * lat-02: DM intent / booking-turn classification model (bounded JSON).
   * Defaults to gpt-4o-mini in `getOpenAIIntentClassifyConfig()` — never the
   * flagship `OPENAI_MODEL` default.
   */
  OPENAI_INTENT_CLASSIFY_MODEL: z.string().optional(),
  /** lat-02: Max completion tokens for intent-classify JSON; default 160. */
  OPENAI_INTENT_CLASSIFY_MAX_TOKENS: z
    .string()
    .optional()
    .transform((v) => (v !== undefined && v !== '' ? parseInt(v, 10) : undefined)),
  /**
   * subj-14: Tier-1 model for complaint free-text parse (bounded JSON slot-fill).
   * Defaults to a mini model in `getOpenAIComplaintParseConfig()` — do not route
   * this through the flagship `OPENAI_MODEL` default.
   */
  OPENAI_COMPLAINT_PARSE_MODEL: z.string().optional(),
  /**
   * subj-14: Tier-2 escalation model (explicit "✨ refine", Tier-1 empty/truncated).
   * Falls back to `OPENAI_MODEL` when unset.
   */
  OPENAI_COMPLAINT_PARSE_ESCALATION_MODEL: z.string().optional(),
  /** subj-14: Max completion tokens for complaint parse (multi-complaint JSON). */
  OPENAI_COMPLAINT_PARSE_MAX_TOKENS: z
    .string()
    .optional()
    .transform((v) => (v !== undefined && v !== '' ? parseInt(v, 10) : undefined)),
  /**
   * Chart medicine free-text parse (medical-history med redesign). Tier-1 default
   * model for bounded JSON sig extraction; defaults to a mini model in
   * `getOpenAIMedicineParseConfig()` — never the flagship `OPENAI_MODEL` default.
   */
  OPENAI_MEDICINE_PARSE_MODEL: z.string().optional(),
  /** Tier-2 escalation model (explicit "✨" refine / Tier-1 empty). Falls back to `OPENAI_MODEL`. */
  OPENAI_MEDICINE_PARSE_ESCALATION_MODEL: z.string().optional(),
  /** Max completion tokens for medicine parse (multi-drug JSON). */
  OPENAI_MEDICINE_PARSE_MAX_TOKENS: z
    .string()
    .optional()
    .transform((v) => (v !== undefined && v !== '' ? parseInt(v, 10) : undefined)),
  /**
   * Diagnosis AI resolver (assessment-tab · asmt-07). Tier-1 default model for
   * catalog-constrained ICD-11 term normalization; defaults to a mini model in
   * `getOpenAIDiagnosisResolveConfig()` — never the flagship `OPENAI_MODEL` default.
   */
  OPENAI_DIAGNOSIS_RESOLVE_MODEL: z.string().optional(),
  /** Tier-2 escalation model (explicit "✨" refine / Tier-1 empty). Falls back to `OPENAI_MODEL`. */
  OPENAI_DIAGNOSIS_RESOLVE_ESCALATION_MODEL: z.string().optional(),
  /** Max completion tokens for diagnosis resolve (short candidate JSON). */
  OPENAI_DIAGNOSIS_RESOLVE_MAX_TOKENS: z
    .string()
    .optional()
    .transform((v) => (v !== undefined && v !== '' ? parseInt(v, 10) : undefined)),
  /**
   * Investigation AI resolver (plan-investigations-library · inv-lib-04). Tier-1
   * default model that normalizes messy/vernacular order text into clean lab /
   * imaging order TERMS (the frontend static catalog owns identity). Defaults to a
   * mini model in `getOpenAIInvestigationResolveConfig()` — never the flagship.
   */
  OPENAI_INVESTIGATION_RESOLVE_MODEL: z.string().optional(),
  /** Tier-2 escalation model (explicit "✨" refine / Tier-1 empty). Falls back to `OPENAI_MODEL`. */
  OPENAI_INVESTIGATION_RESOLVE_ESCALATION_MODEL: z.string().optional(),
  /** Max completion tokens for investigation resolve (short candidate JSON). */
  OPENAI_INVESTIGATION_RESOLVE_MAX_TOKENS: z
    .string()
    .optional()
    .transform((v) => (v !== undefined && v !== '' ? parseInt(v, 10) : undefined)),
  /**
   * rpt-05.6: lab-report PHOTO extraction via a multimodal model.
   *
   * **Default OFF, and deliberately so.** Unlike every other AI feature here,
   * this one cannot redact its input: a lab-report photo carries the patient's
   * name, age, and UHID printed in the header, so enabling it sends
   * identifiable PHI to OpenAI. Do not switch this on until the data-processor
   * decision (zero-retention terms + patient consent language) is recorded.
   * With this unset, photo extraction returns "unavailable" and the doctor
   * falls back to manual entry — no image ever leaves the server.
   */
  OPENAI_LAB_VISION_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  /**
   * rpt-05.6: vision model for lab-photo extraction. Defaults to a
   * vision-capable flagship in `getOpenAILabVisionConfig()` — NOT a mini
   * model. Dense multi-column lab tables are exactly where mini degrades,
   * and a misread number is the one unacceptable outcome here.
   */
  OPENAI_LAB_VISION_MODEL: z.string().optional(),
  /** rpt-05.6: max completion tokens; a full panel photo can run ~60 rows of JSON. */
  OPENAI_LAB_VISION_MAX_TOKENS: z
    .string()
    .optional()
    .transform((v) => (v !== undefined && v !== '' ? parseInt(v, 10) : undefined)),
  // e-task-5: Max message pairs (user+assistant) for AI context; trade-off: more context vs token cost
  AI_MAX_HISTORY_PAIRS: z
    .string()
    .default('8')
    .transform((v): number => {
      const n = parseInt(v, 10);
      return Math.min(15, Math.max(3, Number.isNaN(n) ? 8 : n));
    }),
  // RBH-19 Phase 2: optional short LLM line after deterministic fee block (mid-collection). Default off (latency/cost).
  AI_DM_REPLY_BRIDGE_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  // Twilio Configuration (optional - only if using Twilio)
  TWILIO_ACCOUNT_SID: z.string().optional(),
  TWILIO_AUTH_TOKEN: z.string().optional(),
  TWILIO_PHONE_NUMBER: z.string().optional(),
  // Twilio Video (teleconsultation): API Key for access tokens. Create in Twilio Console (US1 region).
  TWILIO_API_KEY_SID: z.string().optional(),
  TWILIO_API_KEY_SECRET: z.string().optional(),
  // Media server region for Video Group Rooms. Twilio's ACCOUNT default is
  // us1 (Virginia) — unpinned, an India↔India consult relays every packet
  // through the US East Coast (~+250 ms each way). 'in1' = Mumbai.
  // 'gll' = let Twilio pick per-room from the first participant's location.
  TWILIO_VIDEO_MEDIA_REGION: z
    .enum(['gll', 'au1', 'br1', 'de1', 'ie1', 'in1', 'jp1', 'sg1', 'us1', 'us2'])
    .default('in1'),

  // Instagram Configuration (optional - only required when Instagram webhook integration is active)
  // Made optional to allow server startup during setup phase
  INSTAGRAM_APP_ID: z.string().optional(),
  INSTAGRAM_APP_SECRET: z.string().optional(),
  // Meta App Secret (fallback - same as App Secret in Meta Dashboard; some setups use META_APP_SECRET)
  META_APP_SECRET: z.string().optional(),
  INSTAGRAM_ACCESS_TOKEN: z.string().optional(),
  INSTAGRAM_WEBHOOK_VERIFY_TOKEN: z.string().optional(), // Should be at least 32 characters when provided
  // OAuth connect flow (e-task-3): redirect URI for Meta callback; required when using connect endpoint
  INSTAGRAM_REDIRECT_URI: z.string().url().optional(),
  // After successful connect, redirect browser here (e.g. https://app.example.com/dashboard/settings/instagram); if unset, callback returns JSON
  INSTAGRAM_FRONTEND_REDIRECT_URI: z.string().url().optional(),
  /**
   * Incident kill switch. When true, every outbound Meta send/reply is skipped.
   * Inbound webhooks and lead storage continue. Set on Render and redeploy.
   */
  OUTBOUND_MESSAGING_DISABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  /**
   * When true (default), a per-doctor outbound failure spike auto-pauses
   * that clinic's Instagram receptionist. Set 'false' for alert-only.
   */
  OUTBOUND_SPIKE_AUTO_PAUSE: z
    .string()
    .optional()
    .transform((v) => v !== 'false' && v !== '0'),
  /**
   * Instagram and Facebook DM and comment replies. Default off: those webhooks
   * are acknowledged and dropped. The handler code stays in the repo.
   * Publishing, the first comment, comments off, and insights do not use this.
   */
  META_INBOUND_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  // Facebook Page / Messenger connect (fbm-01 / fbm-03) — Halo Aid FB app, NOT Halo Aid-IG
  FACEBOOK_APP_ID: z.string().optional(),
  FACEBOOK_APP_SECRET: z.string().optional(),
  FACEBOOK_REDIRECT_URI: z.string().url().optional(),
  // Public bridge after Page OAuth (mirror INSTAGRAM_FRONTEND_REDIRECT_URI pattern)
  FACEBOOK_FRONTEND_REDIRECT_URI: z.string().url().optional(),
  // Optional; if unset, Page webhook verify may share INSTAGRAM_WEBHOOK_VERIFY_TOKEN (document in fbm-05)
  FACEBOOK_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  // ilr-02: Public frontend base URL for the Meta data-deletion status page
  // (e.g. https://axolem.com). Falls back to INSTAGRAM_FRONTEND_REDIRECT_URI's origin when unset.
  FRONTEND_URL: z.string().url().optional(),

  /**
   * rcp-13: Register WhatsApp channel adapter in the webhook registry.
   * Default off — production dispatch unchanged until real creds + worker route exist.
   */
  WHATSAPP_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  /**
   * Patient WhatsApp template sends (wam-04). Default off.
   * Off: every caller is "not configured" and falls back to today's path
   * (email, and SMS when Twilio is configured). Independent of
   * WHATSAPP_ENABLED, which only registers the inbound receptionist adapter
   * and stays off.
   */
  WHATSAPP_SENDING_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  /**
   * Meta Graph version for WhatsApp Cloud API sends. Defaults to the version
   * the login-code sender already used.
   */
  WHATSAPP_GRAPH_API_VERSION: z
    .string()
    .default('v21.0')
    .refine((value) => /^v\d+\.\d+$/.test(value), {
      message: 'WHATSAPP_GRAPH_API_VERSION must look like v21.0',
    }),

  /**
   * Video-replay OTP via Meta Cloud API authentication template.
   * Independent of WHATSAPP_ENABLED (inbound receptionist adapter).
   * Sending also requires WHATSAPP_SENDING_ENABLED. Phone id, token, and
   * template name must be set or the replay code falls back to Twilio SMS.
   * Do not route this through Twilio's WhatsApp sender.
   */
  WHATSAPP_CLOUD_PHONE_NUMBER_ID: z.string().optional(),
  WHATSAPP_CLOUD_ACCESS_TOKEN: z.string().optional(),
  WHATSAPP_OTP_TEMPLATE_NAME: z.string().optional(),
  WHATSAPP_OTP_TEMPLATE_LANGUAGE: z.string().default('en'),
  /** Webhook handshake for /webhooks/whatsapp. Not a send token. */
  WHATSAPP_WEBHOOK_VERIFY_TOKEN: z.string().optional(),
  /** HMAC pepper for the 24-hour auto-reply window. Never a phone number. */
  WHATSAPP_PHONE_HASH_PEPPER: z.string().optional(),
  /** Prescription WhatsApp mode. pdf is ignored unless counsel clearance is set. */
  WHATSAPP_RX_MODE: z.enum(['link', 'pdf']).default('link'),
  WHATSAPP_RX_PDF_COUNSEL_CLEARED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),
  /** Days to keep patient message records. About 13 months. Owner can change it. */
  PATIENT_MESSAGE_RECORD_RETENTION_DAYS: z.string().default('395').transform(Number),

  /**
   * rcp-20: Load returning-patient profile on DM turns (doctor-scoped visit memory).
   * Default off in production until staged rollout (see EXECUTION-ORDER-p5-receptionist-returning-memory.md).
   * Dev flips to true after rcp-24 privacy gates pass.
   */
  RETURNING_PATIENT_MEMORY_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  // Encryption Configuration (required for dead letter queue payload encryption)
  ENCRYPTION_KEY: z.string().min(32, 'Encryption key must be at least 32 characters').optional(), // Base64-encoded 32-byte key (256 bits for AES-256)

  // Redis / Queue Configuration (optional - queue disabled when not set)
  REDIS_URL: z.string().optional(),
  WEBHOOK_WORKER_CONCURRENCY: z.string().default('5').transform(Number),

  // Availability / Slot Configuration (Phase 0 - optional with defaults)
  SLOT_INTERVAL_MINUTES: z.string().default('30').transform(Number),
  AVAILABLE_SLOTS_MAX_FUTURE_DAYS: z.string().default('90').transform(Number),
  /** Queue-mode OPD: default consult length (minutes) when no rolling telemetry yet (e-task-opd-03). */
  OPD_QUEUE_DEFAULT_CONSULT_MINUTES: z.string().default('10').transform(Number),

  // Payment Gateways (e-task-4 - Razorpay India, PayPal International)
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
  /**
   * DEPRECATED billing P2b — prepaid is now per-doctor
   * `payment_collection_mode`. Kept so existing env files still parse.
   * Do not read this flag for money movement.
   */
  PREPAID_BOOKINGS_ENABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),
  /** Optional GSTIN printed on Halo Aid invoices (P2a). */
  HALO_AID_GSTIN: z.string().optional(),
  HALO_AID_LEGAL_NAME: z.string().default('Halo Aid'),
  PAYPAL_CLIENT_ID: z.string().optional(),
  PAYPAL_CLIENT_SECRET: z.string().optional(),
  PAYPAL_WEBHOOK_ID: z.string().optional(),
  PAYPAL_MODE: z.enum(['sandbox', 'live']).default('sandbox'),
  // Default doctor country for MVP (IN = India -> Razorpay; US/UK/EU -> PayPal)
  DEFAULT_DOCTOR_COUNTRY: z.string().default('IN'),
  // Appointment fee fallback when doctor has no settings (optional; doctors should set fee in Booking Rules)
  APPOINTMENT_FEE_MINOR: z
    .string()
    .optional()
    .transform((v) => (v ? parseInt(v, 10) : 0)),
  APPOINTMENT_FEE_CURRENCY: z.string().default('INR'),

  // Notifications (e-task-5 - email via Resend)
  RESEND_API_KEY: z.string().optional(),
  /**
   * The address the app's emails come from, at a domain that is verified in
   * Resend. Set it on the live server only. Without it, emails come from
   * Resend's test address and reach nobody but the owner of the Resend
   * account, so a developer's computer cannot email a patient.
   */
  EMAIL_FROM_ADDRESS: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().email().optional()
  ),
  // Doctor email for notifications when not in auth (MVP fallback)
  DEFAULT_DOCTOR_EMAIL: z.string().email().optional(),
  /** Where help requests from clinics are emailed. Unset: DEFAULT_DOCTOR_EMAIL. */
  SUPPORT_EMAIL: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.string().trim().email().optional()
  ),
  /**
   * The number a clinic may call when it is stuck. Shown only to a signed-in
   * clinic, and only once they say it is urgent. Unset: no number is shown.
   */
  SUPPORT_URGENT_PHONE: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z
      .string()
      .trim()
      .regex(/^\+?[\d ]{8,16}$/)
      .optional()
  ),

  /**
   * Web Push (task-text-D6a): VAPID keypair for browser push when PWA is
   * backgrounded. Optional at startup — push-notification-service no-ops when
   * unset. Generate via `npx web-push generate-vapid-keys`.
   */
  WEB_PUSH_VAPID_PUBLIC_KEY: z.string().optional(),
  WEB_PUSH_VAPID_PRIVATE_KEY: z.string().optional(),
  /** mailto: contact required by Web Push spec for upstream-provider abuse. */
  WEB_PUSH_CONTACT_EMAIL: z.string().optional(),

  // Booking slot picker (e-task-3 - external page URL; token auth)
  BOOKING_TOKEN_SECRET: z.string().min(16, 'At least 16 chars for HMAC').optional(),
  BOOKING_PAGE_URL: z.string().url().optional(),

  // Teleconsultation (e-task-3 - patient join link; signed token auth)
  CONSULTATION_TOKEN_SECRET: z.string().min(16, 'At least 16 chars for HMAC').optional(),
  CONSULTATION_JOIN_BASE_URL: z.string().url().optional(),

  // EHR Sub-batch B2 / T3.16 — Prescription share-link HMAC.
  // Generate via `openssl rand -hex 32`. The token service throws at
  // mint/verify time when missing; the env validation stays optional
  // so `npm run dev` doesn't reject startup before the operator
  // provisions secrets in dev/staging/prod.
  // (The patient-facing base URL reuses the existing `APP_BASE_URL`
  // declared further below — see Plan 04 Task 18 entry.)
  RX_SHARE_TOKEN_SECRET: z
    .string()
    .min(32, 'RX_SHARE_TOKEN_SECRET must be at least 32 chars (use `openssl rand -hex 32`)')
    .optional(),
  // Teleconsultation (e-task-4 - Twilio status callbacks). Backend base URL (e.g. https://api.onrender.com).
  WEBHOOK_BASE_URL: z.string().url().optional(),
  // Min consultation duration (seconds) to mark as verified (Consultation Verification v2)
  MIN_VERIFIED_CONSULTATION_SECONDS: z
    .string()
    .default('60')
    .transform((v) => Math.max(60, parseInt(v, 10) || 60)),

  // DEPRECATED billing P0 — unused. Kept so existing env files still parse.
  // Halo Aid never takes a cut of the patient's payment.
  PLATFORM_FEE_PERCENT: z
    .string()
    .default('5')
    .transform((v) => Math.min(100, Math.max(0, parseInt(v, 10) || 5))),
  PLATFORM_FEE_FLAT_MINOR: z
    .string()
    .default('2500')
    .transform((v) => Math.max(0, parseInt(v, 10) || 2500)), // ₹25 in paise
  PLATFORM_FEE_THRESHOLD_MINOR: z
    .string()
    .default('50000')
    .transform((v) => Math.max(0, parseInt(v, 10) || 50000)), // ₹500 in paise
  PLATFORM_FEE_GST_PERCENT: z
    .string()
    .default('18')
    .transform((v) => Math.min(100, Math.max(0, parseInt(v, 10) || 18))),

  // Cron jobs (e-task-5): secret for securing payout cron endpoint. Render cron hits POST /cron/payouts.
  CRON_SECRET: z.string().min(16, 'CRON_SECRET must be at least 16 chars when set').optional(),

  /**
   * e-task-dm-06: min classify confidence (0–1) to trust `pricing_signal` / `fee_thread_continuation`
   * for DM routing; below this, regex / keyword fallbacks apply.
   */
  DM_CLASSIFIER_PRICING_SIGNAL_MIN_CONFIDENCE: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return 0.62;
      const n = parseFloat(v);
      if (!Number.isFinite(n)) return 0.62;
      return Math.min(1, Math.max(0, n));
    }),

  /**
   * When true (default), post-medical payment-existence ack is localized from canonical EN via OpenAI.
   * Set false for airgapped tests or to force English-only without an API call.
   */
  POST_MEDICAL_ACK_AI_LOCALIZE: z
    .string()
    .optional()
    .transform((v) => !(v === 'false' || v === '0')),

  /**
   * When true (default, unset env): reason-first “noted reasons” / confirm snippets use OpenAI JSON extraction
   * (`resolveVisitReasonSnippetForTriage`). Set false only for tests or cost debugging — not as the primary
   * way to handle new patient phrasings (see AI_BOT_BUILDING_PHILOSOPHY.md).
   */
  VISIT_REASON_SNIPPET_AI_ENABLED: z
    .string()
    .optional()
    .transform((v) => !(v === 'false' || v === '0')),

  /**
   * When true (default), clinical-led fee DMs that would defer to staff for ambiguous catalog match
   * first try `matchServiceCatalogOffering` (LLM allowlist) once before showing the deferral block.
   */
  FEE_DM_CATALOG_LLM_NARROW_ENABLED: z
    .string()
    .optional()
    .transform((v) => !(v === 'false' || v === '0')),

  /**
   * When true (default), book_for_someone_else flows that lack a regex kin match call OpenAI once
   * for a short English relation label (e.g. grandmother, child, friend).
   */
  BOOKING_RELATION_LLM_ENABLED: z
    .string()
    .optional()
    .transform((v) => !(v === 'false' || v === '0')),

  /**
   * learn-02: write service_match_learning_examples on staff confirm/reassign.
   * Set false to disable ingest without deploy rollback.
   */
  SERVICE_MATCH_LEARNING_INGEST_ENABLED: z
    .string()
    .optional()
    .transform((v) => !(v === 'false' || v === '0')),

  /**
   * learn-03: compute and store shadow suggestion when a pending staff review row is created.
   */
  SHADOW_LEARNING_ENABLED: z
    .string()
    .optional()
    .transform((v) => !(v === 'false' || v === '0')),

  /** learn-04: min reassignment count per pattern to suggest policy (RPC + job). */
  LEARNING_POLICY_MIN_RESOLUTIONS: z
    .string()
    .default('5')
    .transform((v) => Math.max(1, parseInt(v, 10) || 5)),

  /** learn-04: rolling window (days) for stability RPC. */
  LEARNING_POLICY_WINDOW_DAYS: z
    .string()
    .default('30')
    .transform((v) => Math.max(1, parseInt(v, 10) || 30)),

  /** learn-04: default snooze duration when doctor snoozes a suggestion. */
  LEARNING_POLICY_SNOOZE_DAYS: z
    .string()
    .default('14')
    .transform((v) => Math.min(365, Math.max(1, parseInt(v, 10) || 14))),

  /** learn-04: send Resend email when a new suggestion is created (optional; in-app is primary). */
  LEARNING_POLICY_SUGGESTION_EMAIL_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  /**
   * learn-05: when true (default), apply enabled `service_match_autobook_policies` to skip staff review
   * when structured pattern matches. Set false for instant kill switch.
   */
  LEARNING_AUTOBOOK_ENABLED: z
    .string()
    .optional()
    .transform((v) => !(v === 'false' || v === '0')),

  /**
   * Plan service-catalog-matcher-routing-v2 · Task 10 (preview widget, Phase 4 hybrid).
   * Gates the dev-facing `POST /api/v1/catalog/preview-match` endpoint that lets
   * a doctor (or us during dev) paste a sample patient message and see which
   * Stage (A — instant rules, or B — assistant) won, without sending a real
   * Instagram DM. Default behavior:
   *   - unset / `'auto'` → enabled when `NODE_ENV !== 'production'`
   *   - `'true'` / `'1'` → force-enable (e.g. enable on a staging build)
   *   - `'false'` / `'0'` → force-disable
   * The route never logs raw input beyond the matcher's existing PHI redaction
   * (`redactPhiForAI`) and is auth-gated by `authenticateToken` regardless.
   */
  CATALOG_PREVIEW_MATCH_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '' || v === 'auto') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * Plan 03 · Task 11 (legacy `appointment_fee_minor` deprecation, Phase 1).
   * When true, `warnDeprecation()` emits a once-per-process structured log line
   * for each classified legacy call site so developers notice migration work.
   * Default false — production stays quiet while Phase 2 migrations are in
   * flight. Flip `true` in dev/staging only.
   * See `docs/Work/Architecture/legacy-appointment-fee-minor-deprecation.md`.
   */
  DEPRECATION_WARNINGS_ENABLED: z
    .string()
    .optional()
    .transform((v) => v === 'true' || v === '1'),

  /**
   * Plan 01 · Task 16 — `sendConsultationReadyToPatient` dedup window.
   *
   * Second call into the helper for the same `consultation_sessions.id` within
   * this many seconds short-circuits with `FanOutResult { anySent: false,
   * channels: [], reason: 'recent_duplicate' }`. Default: 60s — long enough to
   * absorb double-fires from the post-session cron + manual launcher click,
   * short enough that a legitimate retry after a transient failure still ships.
   * Set to 0 to disable dedup entirely (not recommended in production).
   */
  CONSULTATION_READY_NOTIFY_DEDUP_SECONDS: z
    .string()
    .default('60')
    .transform((v) => Math.max(0, parseInt(v, 10) || 60)),

  /**
   * Plan 01 · Task 16 — base URL for the patient-facing prescription view used
   * by `sendPrescriptionReadyToPatient`. When set, the urgent-moment ping
   * includes a deep link `${PRESCRIPTION_VIEW_BASE_URL}/${prescriptionId}`.
   * When unset, the helper sends a URL-less ping ("your prescription is ready
   * — check your messages"); the existing `sendPrescriptionToPatient` already
   * delivered the content body so the patient still has the prescription.
   * No PDF infra is shipped in this task — Plan 02 / 07 own that.
   */
  PRESCRIPTION_VIEW_BASE_URL: z.string().url().optional(),

  /**
   * Plan 04 · Task 18 — patient-facing app base URL for the text-consult
   * join page (`/c/text/{sessionId}?token=...`). When set, the text adapter
   * builds the patient join URL using this base; when unset, the adapter
   * returns a token-only `JoinToken` (no `url`) and the fan-out helper
   * skips the text-modality CTA gracefully (logs + returns empty).
   *
   * Distinct from `CONSULTATION_JOIN_BASE_URL` (which today serves the
   * video flat-URL `?token=` shape) so we can migrate text to a clean
   * route convention without disrupting the live video flow. Once Plan 09
   * mid-consult switching ships, both modalities will likely converge on
   * `APP_BASE_URL` + per-modality path segments.
   */
  APP_BASE_URL: z.string().url().optional(),

  /**
   * Plan 04 · Task 18 — pre-consult cron lead time. Every minute the cron
   * picks up sessions whose `scheduled_start_at` is within this many
   * minutes of `now()` and provisions them via the facade. Default 5 min
   * is a happy medium between "too early — patient ignores the ping" and
   * "too late — patient misses the consult". Tune via env without deploy.
   */
  CONSULTATION_PRE_PING_LEAD_MINUTES: z
    .string()
    .default('5')
    .transform((v) => Math.max(1, Math.min(60, parseInt(v, 10) || 5))),

  /**
   * consult-room-checkin / crc-03 — slot-mode check-in DM lead time.
   * Distinct from CONSULTATION_PRE_PING_LEAD_MINUTES (text session create).
   * Default 30 min. Does not create Twilio rooms.
   */
  CONSULTATION_CHECKIN_LEAD_MINUTES: z
    .string()
    .default('30')
    .transform((v) => Math.max(5, Math.min(180, parseInt(v, 10) || 30))),

  /**
   * In-process previsit notify ladder (T−24h / T−30 / T−15 / T−5).
   * When unset, enabled in production only. Set `true` in local `.env`
   * to exercise emails while building. HTTP `POST /cron/consultation-checkin`
   * remains available for ops / Render Cron.
   */
  PREVISIT_NOTIFY_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * Tick interval for the previsit notify worker (ms). Default 60s.
   * Lower in local `.env` (e.g. 10000) for faster iteration; stamps keep
   * sends at-most-once per stage.
   */
  PREVISIT_NOTIFY_WORKER_INTERVAL_MS: z
    .string()
    .default('60000')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(5_000, Number.isNaN(n) ? 60_000 : n);
    }),

  /**
   * Plan 04 · Task 18 — text-consult JWT lifetime (minutes after the
   * session's scheduled end). Default 30 min — covers slot overrun + a
   * grace window for the patient to read the final transcript before the
   * token expires. Capped at 240 min so a misconfigured production env
   * doesn't mint multi-hour bearer tokens.
   */
  TEXT_CONSULT_JWT_TTL_MINUTES_AFTER_END: z
    .string()
    .default('30')
    .transform((v) => Math.max(5, Math.min(240, parseInt(v, 10) || 30))),

  /**
   * Plan 04 · Task 18 — per-sender per-session sliding-window message rate
   * limit. Defaults: 60 messages per 60-second window. The limiter is
   * **in-memory per backend pod** — with N pods the effective ceiling is
   * `60 × N` per minute. Acceptable for v1 (low pod count); promote to
   * Redis in a follow-up if traffic warrants.
   */
  CONSULTATION_MESSAGE_RATE_LIMIT_MAX: z
    .string()
    .default('60')
    .transform((v) => Math.max(1, parseInt(v, 10) || 60)),
  CONSULTATION_MESSAGE_RATE_LIMIT_WINDOW_SECONDS: z
    .string()
    .default('60')
    .transform((v) => Math.max(1, parseInt(v, 10) || 60)),

  /**
   * Plan 02 · Task 33 — soft-delete grace window for patient account
   * deletion, in days. `requestAccountDeletion` writes
   * `grace_window_until = now() + this many days`; the nightly cron finalizes
   * only after the cutoff passes, giving a patient a chance to log back in
   * and cancel. Default 7 days matches the doctrine locked in the task.
   *
   * `0` is accepted for tests (so the suite can exercise the finalize path
   * without waiting), but a production startup assertion (see
   * `assertProductionEnvSafety` below) fails fast if `NODE_ENV ===
   * 'production'` and this value is 0 — belt-and-suspenders because a
   * zero-day grace on a real deployment would let an accidentally-tapped
   * "delete my account" request finalize before the patient could
   * retract it.
   */
  ACCOUNT_DELETION_GRACE_DAYS: z
    .string()
    .default('7')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(0, Number.isNaN(n) ? 7 : n);
    }),

  /**
   * Plan 02 · Task 34 — archival worker hard-delete kill switch.
   *
   * When `'true'`, the nightly archival cron's hard-delete phase actually
   * removes storage objects and stamps `hard_deleted_at` on
   * `recording_artifact_index`. When any other value (default `'false'`),
   * the hard-delete phase runs in dry-run mode only: it scans for
   * candidates and logs the structured `event: 'archival_dry_run',
   * phase: 'delete'` payload, but does not mutate anything.
   *
   * Shipped as `'false'` in production for the first 30 days post-deploy
   * — the ops runbook (see task-34-regulatory-retention-policy-and-
   * archival-worker.md Note 3) describes the flag-flip ritual once the
   * dry-run output has been stable and the seed policy values have been
   * legal-reviewed. The hide phase (reversible) is never gated by this
   * flag.
   */
  ARCHIVAL_HARD_DELETE_ENABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true'),

  /**
   * Plan 02 · Task 34 — dry-run preview horizon.
   *
   * How many days of upcoming hide-phase and hard-delete-phase candidates
   * `GET /api/v1/admin/archival-preview` returns by default. Callers can
   * override per-request via `?days=N` up to a hard cap enforced in the
   * route. Increasing this is cheap (it widens the WHERE clause) but the
   * response payload grows linearly in candidates — 7 days is enough for
   * an ops weekly review cadence.
   */
  ARCHIVAL_DRY_RUN_REPORT_DAYS: z
    .string()
    .default('7')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(1, Number.isNaN(n) ? 7 : n);
    }),

  /**
   * Alerts v2 · alr2-05 (ALR2-D8 / OQ-3 LOCKED: 90 days).
   *
   * How long acknowledged `doctor_dashboard_events` rows are kept before
   * the nightly retention sweep deletes them. Unread rows are never
   * deleted regardless of age. Floor of 1 day so a mis-set `0` cannot
   * wipe the entire acknowledged feed in one tick.
   *
   * Schedule: `POST /cron/dashboard-events-retention` (daily).
   */
  DASHBOARD_EVENTS_RETENTION_DAYS: z
    .string()
    .default('90')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(1, Number.isNaN(n) ? 90 : n);
    }),

  // ==========================================================================
  // Plan 05 · Task 25 — Voice transcription pipeline
  // ==========================================================================
  /**
   * Deepgram Nova-2 API key. Required when `selectProvider` routes a Hindi /
   * Hinglish consult to Deepgram. If missing, `transcribeWithDeepgram`
   * throws a TranscriptionPermanentError at call time — the worker marks
   * the row `'failed'` (retry cannot recover from a missing credential).
   * Non-Hindi deployments (English-only) can leave this unset.
   */
  DEEPGRAM_API_KEY: z.string().optional(),

  /**
   * Groq API key for English STT (whisper-large-v3-turbo). When unset,
   * enqueue falls back to OpenAI Whisper. Missing key at process time
   * is a permanent failure for groq_whisper rows.
   */
  GROQ_API_KEY: z.string().optional(),

  /**
   * Master switch for the post-consult transcription pipeline. Off unless
   * set to `true` or `1` (browser-recording bvr-05, BO-6: no environment
   * sends consult audio to a provider by accident). When off,
   * `enqueueVoiceTranscription` is a no-op that logs and returns —
   * the voice adapter keeps working, just nothing lands in
   * `consultation_transcripts`. Used for staging environments without
   * provider credentials, and as an ops emergency brake if provider costs
   * spike.
   */
  VOICE_TRANSCRIPTION_ENABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),

  /**
   * browser-recording bvr-04 (BO-1, BR-15). Whether consults are recorded.
   *   - `off` (default): no consult is recorded. Twilio rooms are created
   *     with recording explicitly off, pause / save-video requests are
   *     refused, and the doctor attestation is not asked for.
   *   - `twilio`: the old server-side Twilio recording. Kept for rollback
   *     only.
   *   - `browser` (bvr-09): the doctor's browser records voice and sends
   *     it to the private `consult-voice` bucket in pieces. Twilio still
   *     records nothing. Stays off for real doctors until the Phase 3
   *     close gate (BR-15).
   */
  RECORDING_MODE: z.enum(['off', 'twilio', 'browser']).default('off'),

  /**
   * browser-recording bvr-09 (BC-11). Longest a browser capture may run,
   * in seconds, pauses excluded. Owner set two hours on 6 Dec 2026.
   * Pieces past the cap are refused with VOICE_CAPTURE_MAX_LENGTH.
   */
  VOICE_CAPTURE_MAX_SECONDS: z.coerce.number().int().min(60).max(4 * 60 * 60).default(2 * 60 * 60),

  /**
   * Cost-cut step 7. When true the worker transcribes Twilio's raw `RT…`
   * tracks — mixed and transcoded locally by `audio-transcode-service` —
   * instead of waiting for a Composition. That removes the STT path's
   * dependency on the $0.01/min composition meter, which is the last
   * thing holding the account-level Composition Hook on.
   *
   * Default false: flipping this changes which media every consult is
   * transcribed from, so it wants a deliberate rollout, not a default.
   */
  VOICE_TRANSCRIPTION_USE_RAW_TRACKS: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),

  /**
   * Cost-cut step 7, replay half. When true, a replay request for a
   * session with raw tracks but no Composition creates one on demand
   * instead of 404-ing. Turn this on **before** disabling the account
   * Composition Hook; leaving both on is harmless, because a session
   * the hook already composed never reaches the on-demand path.
   *
   * Default false: this is the switch that can start a billable meter
   * from a read endpoint, so it should never be on by accident.
   */
  RECORDING_COMPOSE_ON_DEMAND: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),

  /**
   * Worker polling interval in seconds. The worker wakes, pulls up to
   * `VOICE_TRANSCRIPTION_WORKER_BATCH_SIZE` queued rows, and processes
   * them. Default 30s balances Composition-readiness latency (Twilio
   * finalises 5-30s after room close) against the feedback loop.
   */
  VOICE_TRANSCRIPTION_POLL_INTERVAL_SEC: z
    .string()
    .default('30')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(5, Number.isNaN(n) ? 30 : n);
    }),

  /**
   * Max rows per worker tick. Small to keep the cron run bounded; the
   * worker runs frequently so throughput is `batch × (60 / poll)` per
   * minute.
   */
  VOICE_TRANSCRIPTION_WORKER_BATCH_SIZE: z
    .string()
    .default('25')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(1, Math.min(100, Number.isNaN(n) ? 25 : n));
    }),

  /**
   * Retry cap before a row flips from `'queued'` to `'failed'`. The worker
   * increments `retry_count` on each transient-failure cycle. Backoff
   * table is hardcoded in `voice-transcription-worker.ts` (1m, 5m, 15m,
   * 1h, 6h) so a retry only fires once enough time has elapsed since the
   * last attempt — the cap is the second, belt-and-braces guard.
   */
  VOICE_TRANSCRIPTION_MAX_RETRIES: z
    .string()
    .default('5')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(0, Number.isNaN(n) ? 5 : n);
    }),

  // ==========================================================================
  // Patient seeing flow · pf-17 — Auto-no-show worker
  // ==========================================================================
  /**
   * Master kill-switch for the in-process auto-no-show worker (pf-17).
   * When `true` (default in production), `startAutoNoShowWorker()` is
   * invoked from `index.ts` after the HTTP server starts. When `false`,
   * the worker logs a single `auto-no-show-worker: disabled by env`
   * line and never schedules a tick.
   *
   * Default behaviour:
   *   - unset / empty in production  → enabled (`true`)
   *   - unset / empty in dev or test → disabled (`false`)
   *   - explicit `'true'`            → force-enable (e.g. dev smoke)
   *   - explicit `'false'` / `'0'`   → force-disable
   *
   * Per pf-17 § Configuration: doctors must opt in via
   * `doctor_settings.auto_no_show_after_min` regardless of this flag —
   * the worker scans only rows where that column is non-NULL — so even
   * with this enabled, default behaviour is "no-op" for doctors who
   * haven't opted in (P-D7).
   */
  AUTO_NO_SHOW_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * OPD per-day mode (pdm-06): drains `doctor_opd_pending_mode_notifications`
   * every 60s. When unset, enabled in production only (mirrors pf-17).
   */
  OPD_MODE_NOTIFICATIONS_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * OPD per-day mode (pdm-09): session overrun flagging (5 min) + 24h fallback (hourly).
   * When unset, enabled in production only.
   */
  OPD_OVERRUN_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * Video consent-timeout and grant-expiry wake. Unset → on in production
   * only. Local `npm run dev` does not scan Supabase every few seconds
   * unless this is `true`. POST /cron/video-* still runs the jobs.
   */
  VIDEO_ESCALATION_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * Scheduled Instagram card send. Unset → on in production only.
   * POST /cron/social-card-publish still runs the job.
   */
  SOCIAL_CARD_PUBLISH_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * Email when a review line has sat unread for 10 minutes.
   * Unset → on in production only. POST /cron/social-card-nudge still runs the job.
   */
  SOCIAL_CARD_NUDGE_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * AxoAid's weekly ideas, looked at once an hour. Unset → on in production only.
   */
  SOCIAL_IDEAS_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * Hourly Instagram insights pull. Unset → on in production only.
   */
  SOCIAL_INSIGHTS_WORKER_ENABLED: z
    .string()
    .optional()
    .transform((v) => {
      if (v === undefined || v === '') return undefined;
      return v === 'true' || v === '1';
    }),

  /**
   * Patient seeing flow · pf-17 § Wrap-up sweep (P-Q2). When `true`, the
   * same worker tick that scans for auto-no-show candidates also sweeps
   * appointments stuck in the "consult ended but doctor never opened the
   * wrap-up dialog" state for >24h, flipping them to `'completed'` with
   * a `appointment.auto_completed_wrap_up_stuck` audit row.
   *
   * Ships **dark** (default `false`) per pf-17 line 114 — the
   * forensic-trust contract on auto-completion is contentious; ops
   * flips this to `true` once the no-show path has been observed in
   * production for one full day without surprises.
   */
  AUTO_WRAP_UP_SWEEP_ENABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),

  // ==========================================================================
  // auth-v2 · ghost-account sweep (Model C)
  // ==========================================================================
  /**
   * Hard-delete kill switch for the ghost-account sweep cron. Auth-v2 is
   * "one door" — Google / Email OTP create a user on first auth (there is no
   * separate sign-up), so abandoned attempts (typos, curiosity, half-finished
   * onboarding) leave harmless-but-untidy `auth.users` rows. This sweep prunes
   * accounts that never completed onboarding, never engaged verification, and
   * hold no data.
   *
   * When any value other than `'true'`/`'1'` (default `'false'`), the cron runs
   * in **dry-run**: it identifies candidates and logs them (userId + created_at
   * only — never email/PII) but deletes nothing. Flip to `'true'` only after
   * the dry-run output has been observed as sane, mirroring the
   * `ARCHIVAL_HARD_DELETE_ENABLED` flag-flip ritual.
   *
   * The deletion is irreversible (`auth.admin.deleteUser`, FK CASCADE removes
   * dependent rows), so the flag ships dark.
   */
  GHOST_ACCOUNT_SWEEP_ENABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),

  /**
   * Minimum account age (days) before an incomplete account is eligible for the
   * ghost sweep. A doctor mid-onboarding must never be swept, so this is the
   * grace window between first auth and cleanup. Floor of 1 day so a mis-set
   * `0` cannot delete accounts created earlier the same day. Default 7.
   */
  GHOST_ACCOUNT_SWEEP_MIN_AGE_DAYS: z
    .string()
    .default('7')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(1, Number.isNaN(n) ? 7 : n);
    }),

  /**
   * AxoAid, the doctor's in-app assistant. Off unless this is exactly
   * "true" or "1". Production stays off until the gate is accepted.
   */
  LIORA_ENABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),

  /**
   * Clinical AI in the record (the agent and the patient notice). Off unless
   * this is exactly "true" or "1". Chart parsers keep running when this is off.
   */
  CLINICAL_AI_ENABLED: z
    .string()
    .default('false')
    .transform((v) => v === 'true' || v === '1'),

  /** AxoAid model on Social. Not the reply-tier OPENAI_MODEL. Default stays until an environment sets it. */
  OPENAI_LIORA_MODEL: z.string().default('gpt-4o-mini'),

  /** AxoAid model for questions about using the app. Tested 23 Dec 2026 on made-up questions. */
  OPENAI_LIORA_HELP_MODEL: z.string().trim().min(1).default('gpt-6-luna'),

  /**
   * Reasoning effort for a GPT-5 or GPT-6 AxoAid model.
   * Ignored for older models. gpt-6.2-sol rejects "none".
   */
  OPENAI_LIORA_REASONING_EFFORT: z
    .enum(['none', 'minimal', 'low', 'medium', 'high', 'xhigh'])
    .default('low'),

  /** Max completion tokens for one AxoAid reply. */
  OPENAI_LIORA_MAX_TOKENS: z
    .string()
    .default('400')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(1, Number.isNaN(n) ? 400 : n);
    }),

  /** AxoAid questions per practice day. One count for every page, visits included. */
  LIORA_DAILY_ASKS: z
    .string()
    .default('100')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(1, Number.isNaN(n) ? 100 : n);
    }),

  /** AxoAid questions in total for a doctor on the free start. They do not refill. */
  LIORA_FREE_QUESTIONS: z
    .string()
    .default('300')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(0, Number.isNaN(n) ? 300 : n);
    }),

  /**
   * Visit agent model. Tested 24 Dec 2026 (cai-69).
   * Changing this, the effort, or the token cap reruns cai-69 before merge.
   */
  CLINICAL_AI_MODEL: z.string().trim().min(1).default('gpt-6.1-terra'),

  /** Visit agent reasoning effort. Unset uses OPENAI_LIORA_REASONING_EFFORT. */
  CLINICAL_AI_REASONING_EFFORT: z
    .enum(['none', 'minimal', 'low', 'medium', 'high', 'xhigh'])
    .optional(),

  /**
   * Visit agent completion cap. A whole visit said in one go needs about 600.
   * At the shared 400 it was cut off, and none of it was written.
   */
  CLINICAL_AI_MAX_TOKENS: z
    .string()
    .default('1200')
    .transform((v) => {
      const n = parseInt(v, 10);
      return Math.max(1, Number.isNaN(n) ? 1200 : n);
    }),

  /** Earlier messages sent with one ask. */
  LIORA_EARLIER_MESSAGES: z
    .string()
    .default('6')
    .transform((v) => {
      const n = parseInt(v, 10);
      const value = Number.isNaN(n) ? 6 : n;
      return Math.min(20, Math.max(0, value));
    }),

  /**
   * prescribe-pad PP-7: when a new doctor began to start in Prescribe.
   * An account created at or after this moment starts in Prescribe until the
   * doctor switches; an account created before it keeps SOAP. Unset (the
   * default) means every account starts in SOAP. Unset it to switch back.
   * ISO 8601 with a zone, e.g. 2026-12-10T00:00:00Z.
   */
  PRESCRIBE_DEFAULT_FOR_ACCOUNTS_FROM: z.preprocess(
    (v) => (typeof v === 'string' && v.trim() === '' ? undefined : v),
    z.iso.datetime({ offset: true }).optional()
  ),
});

/**
 * Validated environment variables
 *
 * This object contains all validated environment variables
 * Use this instead of process.env directly
 *
 * Example:
 * ```typescript
 * import { env } from '../config/env';
 * const port = env.PORT; // ✅ GOOD
 *
 * // ❌ BAD - Never do this:
 * const port = process.env.PORT;
 * ```
 */
export const env = envSchema.parse(process.env);

/**
 * Plan 02 · Task 33 — production-only env guardrails.
 *
 * Zod gets us type-level + default-value validation, but a few settings
 * have a *runtime* semantic that only matters in production: "this must
 * not be 0 on a real deployment". We collect those checks here, call
 * them once at module load, and let the process fail fast with a clear
 * message rather than boot into a subtly-broken configuration.
 *
 * Add new assertions sparingly — for a setting to belong here it should
 * be something where (a) the schema allows a value that breaks an
 * invariant only in production, and (b) we cannot reasonably express
 * the constraint in the schema itself (because tests rely on the
 * "unsafe" default).
 */
function assertProductionEnvSafety(): void {
  if (env.NODE_ENV !== 'production') return;

  if (env.ACCOUNT_DELETION_GRACE_DAYS === 0) {
    throw new Error(
      'ACCOUNT_DELETION_GRACE_DAYS must be > 0 in production. ' +
        'Zero-day grace means a single accidental tap on "delete my account" ' +
        'finalizes irreversibly before the patient can retract. Set to 7 ' +
        '(the task default) or higher. See task-33-account-deletion-revocation-list.md.'
    );
  }
}

assertProductionEnvSafety();

/**
 * Type for environment variables
 * Useful for TypeScript type checking
 */
export type Env = z.infer<typeof envSchema>;
