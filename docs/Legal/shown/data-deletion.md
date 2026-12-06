# Data deletion

> **Pending, 6 Dec 2026 (`bvr-19`):** at launch, kept consult voice is erased on request unless the doctor has a complaint or a claim, and account deletion raises an erasure request. The wording is the owner's. Not applied. See [bvr-19 drafts](../../Work/Daily-plans/December%202026/06-12-2026/browser-recording/p3-replay/Tasks/bvr-19-drafts-for-owner.md) §B4.

Matches the page source on 30 Nov 2026. App name and email changed that day; live on the next deploy of `main`.

- Who sees it: anyone at `/data-deletion`
- App source: `frontend/app/data-deletion/page.tsx`
- The form itself is `frontend/app/data-deletion/DataDeletionClient.tsx`

## Your right to deletion

You have the right to request deletion of your personal data that we hold. We will process your request within 30 days.

## How we handle deletion

When you confirm a deletion request, your account enters a 7-day grace window so an accidental tap does not take effect immediately. You can cancel during that window by returning to this page and clicking "Cancel deletion". After the grace window, your access to your consultation recordings and chat history is revoked, your personal identifiers (name, phone, email) are removed from our systems, and we send you one final confirmation message.

The clinical portions of your medical record (appointments, prescriptions, consultation notes and transcripts) are retained because your doctor is required to keep clinical records. Your doctor continues to have access to those records for clinical follow-up; the records themselves are not deleted. If you want those records removed, that is a decision for the practice that holds them, and you should contact them directly.

## Other ways to request deletion

- Via Facebook/Instagram: If you connected our app through Facebook or Instagram, go to Settings & Privacy → Settings → Apps and Websites, find Axolem, and click "Remove" or "Send Request" to trigger a data deletion request. We will receive the request and process it.
- Via email: Write to founder@axolem.com with the subject "Data Deletion Request". Include the identifiers you used — name, phone number, and/or the Instagram handle — so we can find your records.
- Via your practice: Contact the healthcare practice you booked with and ask them to action or forward your deletion request.
