/**
 * The email a patient gets when a prescription is sent.
 *
 * Everything is attached; there is no link to open. The medicines, the
 * diagnosis and the advice stay in the PDF, so they are not readable in an
 * inbox or in a phone notification. No images, so nothing is blocked or loaded
 * from outside.
 */

export interface PrescriptionEmailInput {
  /** The doctor's or clinic's name as the patient knows it. */
  senderName: string;
  /** How many guides and files from the visit are attached beside the PDF. */
  attachedFiles: number;
  /** How many could not be attached, such as a video. */
  notAttached: number;
}

export interface PrescriptionEmail {
  text: string;
  html: string;
}

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const HELP = 'Questions about your treatment? Please contact your clinic. Replies to this email are not read.';

export function buildPrescriptionEmail(input: PrescriptionEmailInput): PrescriptionEmail {
  const { senderName, attachedFiles, notAttached } = input;
  const name = senderName.charAt(0).toUpperCase() + senderName.slice(1);
  const files = attachedFiles === 1 ? '1 file' : `${attachedFiles} files`;
  const attached =
    attachedFiles > 0
      ? `Your prescription is attached as a PDF, with ${files} from your doctor.`
      : 'Your prescription is attached as a PDF.';
  const keep =
    attachedFiles > 0
      ? 'Open the attachments in this email to read them. You can save them and keep them.'
      : 'Open the attachment in this email to read it. You can save it and keep it.';
  const missing =
    notAttached > 0
      ? `${notAttached} more ${notAttached === 1 ? 'item' : 'items'} from your doctor, such as a video, could not be attached. Please ask your clinic.`
      : null;

  const text = [
    `${name} has sent your prescription.`,
    attached,
    keep,
    ...(missing ? [missing] : []),
    HELP,
    'Sent by Axolem',
  ].join('\n\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>Your prescription</title>
</head>
<body style="margin:0;padding:0;background:#EEF2FB">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">Your prescription is attached.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="#EEF2FB">
<tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:20px;overflow:hidden">
<tr><td bgcolor="#1E56E0" style="background:linear-gradient(135deg,#0B2E6E,#1E56E0);padding:36px 32px 32px">
<h1 style="margin:0 0 6px;font:700 26px/32px ${FONT};color:#ffffff">${escapeHtml(name)}</h1>
<p style="margin:0;font:400 17px/24px ${FONT};color:#DCE7FF">has sent your prescription</p>
</td></tr>
<tr><td style="padding:32px 32px 28px">
<p style="margin:0 0 12px;font:600 18px/27px ${FONT};color:#0F2E6E">${attached}</p>
<p style="margin:0;font:400 15px/23px ${FONT};color:#334155">${keep}</p>
${missing ? `<p style="margin:12px 0 0;font:400 15px/23px ${FONT};color:#334155">${missing}</p>` : ''}
</td></tr>
<tr><td style="padding:0 32px 32px">
<p style="margin:0;padding-top:20px;border-top:1px solid #E2E8F0;font:400 14px/21px ${FONT};color:#64748B">${HELP}</p>
</td></tr>
</table>
<p style="margin:20px 0 0;font:400 13px/20px ${FONT};color:#64748B">Sent by <strong style="color:#0F2E6E">Axolem</strong></p>
</td></tr></table>
</body>
</html>`;

  return { text, html };
}
