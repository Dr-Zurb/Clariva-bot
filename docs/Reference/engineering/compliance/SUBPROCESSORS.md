# Subprocessors

The full vendor register is still `lr-02`. This table is the clinical AI record from `cai-02`. Zero data retention is not confirmed. The confirmed date stays blank until the owner records a grant.

| Provider | Used for | Retention | Training | Region | Zero retention | Confirmed |
|----------|----------|-----------|----------|--------|----------------|-----------|
| OpenAI | Chart parsers and the clinical agent | API default. Abuse logs may be kept. | The API is not used for training by default. | Not confirmed for clinical data. | Not confirmed | |
| Groq | Consult transcripts. Switched off; no consult audio is sent. | Not confirmed for clinical data. | Not confirmed for clinical data. | Not confirmed for clinical data. | Not confirmed | |
| Browser speech | Dictation in the browser | The browser vendor processes the audio. Not confirmed for clinical data. | Not confirmed for clinical data. | Not confirmed for clinical data. | Not confirmed | |

## Consult audio (6 Dec 2026, browser-recording `bvr-19`)

- **No AI provider receives consult audio.** Transcription is off unless `VOICE_TRANSCRIPTION_ENABLED` is set to `true` or `1` (`bvr-05`), so neither Groq nor Deepgram, nor the OpenAI Whisper fallback, receives consult audio. The Groq row above stays because the provider code is still in the repo, switched off. This is true of the code from the Phase 1 deploy; until that deploy, the server runs the older default. `bvr-07` 0.1 checks that no server sets the switch on.
- **Twilio** carries the live call and records nothing while `RECORDING_MODE` is `off` or `browser` (`bvr-04`).
- **Our file storage holds consult voice.** Kept consult voice lives in the private `consult-voice` bucket in our Supabase storage. Built, and off until launch (`RECORDING_MODE` defaults to `off`). See [COMPLIANCE.md → Consult voice recordings](./COMPLIANCE.md#consult-voice-recordings). The Supabase project's region is still to be looked up (`bvr-01` 2.6).
