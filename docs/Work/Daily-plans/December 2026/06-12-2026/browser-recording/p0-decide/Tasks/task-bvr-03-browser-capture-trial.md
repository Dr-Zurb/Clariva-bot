# Task bvr-03: Trial — recording in real browsers

## 📋 Task Overview

Prove on real devices that the doctor's browser can record both voices of a call and send the recording to a server in small pieces while the call goes on. Say which devices pass. Phase 2 is built only for those.

**Program / Phase:** browser-recording · Phase 0 (decide)
**Product plan:** [`v1.md`](../../../../../../Product%20plans/browser-recording/v1.md) — BR-1, BR-11, BR-13, BR-14
**Batch:** [`plan-p0-browser-recording-decide-batch.md`](../plan-p0-browser-recording-decide-batch.md) — BD-1, BD-2
**Execution order:** [`EXECUTION-ORDER-p0-browser-recording-decide.md`](./EXECUTION-ORDER-p0-browser-recording-decide.md)
**Estimated Time:** 6 hours
**Status:** 🔄 **TRIAL KIT READY — device runs pending (owner)**

**Change Type:**
- [x] **Trial** — a throwaway test page on a local branch. Nothing is merged.

**Current State:**
- ✅ **What exists:**
  - Calls run on `twilio-video` `^2.34.0`. The doctor's microphone is a Twilio local audio track. The patient's voice is a Twilio remote audio track played through one hidden audio element (`VideoRoom.tsx` ~L3106, `VoiceConsultRoom.tsx` ~L802).
  - `lib/audio/gain-node.ts` already routes the remote audio element through a volume boost. Its header warns that an audio element can be wrapped only once.
  - `lib/audio/mic-meter.ts` already reads a microphone stream for a level meter.
  - The backend has `ffmpeg-static` (`audio-transcode-service.ts`), if a file ever needs converting.
- ❌ **What's missing:** Any recorder, any upload in pieces, any local buffer. A search of `frontend/` for the browser recorder API finds nothing.
- ⚠️ **Notes:**
  - Owner, 6 Dec 2026: computers first (BR-14). Chrome and Edge on a computer must pass before Phase 2 starts. Phones are tested here and offered only if they pass every step.
  - The cockpit is a wide-screen layout. Below the `lg` width it shows `CockpitMobileFallback`. Check what a doctor on a phone can actually do before testing phones.
  - Mute on video turns the microphone track off and unpublishes it (`lib/call/mute-local-audio.ts`). A recorder on that track records silence while muted. That is the wanted result.
  - A guest can join a call (`app/c/video-invite/[token]/page.tsx`). The doctor's room plays all remote voices through one element, and may play only the latest. Note what the trial hears.

**Scope Guard:**
- A test page and a local test receiver only. No change to `VideoRoom.tsx` or `VoiceConsultRoom.tsx`.
- Team voices only. Delete every file at the end.

---

## 🌍 Global Safety Gate

- [ ] **Data touched?** N — team voices on a local machine
- [ ] **Any PHI in logs?** No
- [ ] **External API or AI call?** Twilio, for the test call only
- [ ] **Retention / deletion impact?** N — files deleted at the end of the trial

---

## ✅ Task Breakdown

### 1. Devices
- [ ] 1.1 Chrome on a computer
- [ ] 1.2 Edge on a computer
- [ ] 1.3 Safari on a Mac
- [ ] 1.4 Chrome on an Android phone
- [ ] 1.5 Safari on an iPhone, and on an iPad if one is at hand

### 2. On each device, in a real Twilio call between two team devices
- [ ] 2.1 Both voices are in one file, clear, and in step with each other
- [ ] 2.2 The call sounds the same with the recorder on: no echo, no drop in volume, the volume boost still works
- [ ] 2.3 Pieces reach the test receiver during the call, not only at the end
- [ ] 2.4 The tab in the background for five minutes: is anything lost?
- [ ] 2.5 Phones: the screen locked for one minute, and a switch to another app
- [ ] 2.6 A computer: the lid closed for thirty seconds
- [ ] 2.7 The network off for thirty seconds: do the missed pieces arrive afterwards?
- [ ] 2.8 The page reloaded mid-call: is what was recorded before the reload still saved?
- [ ] 2.9 The tab closed with no warning: how many seconds are lost?
- [ ] 2.10 Mute for twenty seconds: the doctor's side is silent in the file
- [ ] 2.11 Pause and resume: nothing from the paused stretch is in the file
- [ ] 2.12 A 45-minute call: memory stays flat and the file is whole
- [ ] 2.13 A third person joins: are all voices in the file?

### 3. The file
- [ ] 3.1 Which format each browser produces
- [ ] 3.2 Does the finished file play in Chrome, Safari on a Mac, and Safari on an iPhone? If not, say what conversion the server must do.
- [ ] 3.3 Size per minute at a voice bitrate of about 32 kbps, and whether speech stays clear at that rate
- [ ] 3.4 Can the pieces be joined into one file that plays from start to end and can be scrubbed?

### 4. Record
- [ ] 4.1 A table in Notes: device, each step, pass or fail
- [ ] 4.2 The devices that pass every step (BD-2). Update BR-14 in the product plan.
- [ ] 4.3 The format, the size per minute, and the seconds lost on a closed tab
- [ ] 4.4 Go or no-go for Phase 2, in one line
- [ ] 4.5 Delete the test files and the local branch

---

## 🧠 Design Constraints (NO IMPLEMENTATION)

- Do not wrap the existing remote audio element a second time. The recorder takes the voice tracks themselves.
- Check current browser documentation for the recorder and for background-tab limits. Do not rely on memory for what iPhone Safari allows.

---

## ✅ Acceptance & Verification Criteria

- [ ] Every device has a result for every step
- [ ] BR-14 lists the passing devices
- [ ] The go or no-go line is written
- [ ] No test file remains

---

## 📝 Notes

### Trial kit (built 6 Dec 2026)

The kit lives in `trials/bvr-03/` and is kept out of git through `.git/info/exclude`. It is never committed.

- **`server.js`** is a local receiver on port 8787.
  - It reads the Twilio keys from `backend/.env` and never prints them.
  - It creates trial rooms named `bvr03-<room>` with `recordParticipantsOnConnect: false`, so Twilio records nothing.
  - It saves pieces to `trials/bvr-03/pieces/<trial>/`.
  - "Join pieces + play" builds two kinds of file:
    - a byte-join of each stretch, which answers §3.4 "do the raw pieces join?";
    - one ffmpeg-joined, seekable `joined-final.m4a`, which is what the server would ship.
  - It saves the results form to `trials/bvr-03/results.json`.
- **`index.html`** is the test page.
  - The doctor role mixes the mic track and every remote voice track in WebAudio. It never re-wraps the audio element.
  - MediaRecorder runs at about 32 kbps with 5-second pieces. The format is picked at runtime with `isTypeSupported`.
  - Pieces wait in IndexedDB until the receiver confirms them, so the reload and network-off steps can be checked.
  - It has Pause, Resume, Stop and Mute buttons.
  - Live stats show pieces, how many are waiting on the device, KB per minute, the longest gap between pieces (background throttling) and Chrome memory.
  - A log shows visibility, network, mixer and gap events.
  - A per-device results form follows the steps in §2 and §3.

**Smoke test, 6 Dec 2026, Chrome on a Mac:**
- The page loads and the Twilio library loads.
- Chrome offers `audio/webm;codecs=opus` and `audio/mp4`.
- Two stretches of test tone (6 s and 4 s) were uploaded and joined into one 10.0-second, seekable m4a. Range requests work, and raw pieces cannot be downloaded through `/file`.
- Not yet tested: a live two-person call. It needs a microphone and a second person, which is the owner's run.

**Browser facts checked against current docs (6 Dec 2026):**
- Check formats at runtime and read `recorder.mimeType` after start.
- The timeslice is not exact.
- Chrome's intensive background-timer throttling does not apply while WebRTC is active.
- The microphone needs a secure context. `localhost` works; a LAN IP over http does not.
- The docs do not answer these, so the trial must: whether timeslice pieces join, background or frozen tab behaviour, and iPhone lock or app-switch behaviour.

**How to run (owner):**
1. From the repo root, run `node trials/bvr-03/server.js`.
2. Computer: open `http://localhost:8787` in two windows, or two browsers. Pick Doctor in one and Patient in the other, use the same room name, and click Join call in both.
3. In the Doctor window, click Start recording and work through §2. Use "Join pieces + play" to check the file. Fill in the form at the bottom and click Save results.
4. Phones need HTTPS. A plain LAN address will block the microphone. Use a tunnel to port 8787 (for example `cloudflared tunnel --url http://localhost:8787`). That is a tool choice for the owner. Team voices only.
5. Between runs, click "End room for all" so the Twilio room closes.
6. At the end (§4.5), copy the results into the table below, then delete `trials/bvr-03/` and remove the `trials/` line from `.git/info/exclude`.

### Results

_Not yet run._

---

## 🔗 Related Tasks

- [`bvr-09`](../../p2-capture/Tasks/task-bvr-09-upload-and-assemble.md) — uses the format and the joining result
- [`bvr-10`](../../p2-capture/Tasks/task-bvr-10-browser-recorder.md) — builds the recorder for the passing devices

---

**Last Updated:** 2026-12-06
