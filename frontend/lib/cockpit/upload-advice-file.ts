/** Puts one file on a visit, for that patient only. It is never on the QR page. */

import { getPrescriptionUploadUrl, registerPrescriptionAttachment } from "@/lib/api";
import { ADVICE_ATTACHMENT_CATEGORY } from "@/lib/cockpit/advice-media";
import { createClient } from "@/lib/supabase/client";
import type { PrescriptionAttachment } from "@/types/prescription";

const BUCKET = "prescription-attachments";

export async function uploadAdviceFile(
  token: string,
  prescriptionId: string,
  file: File,
): Promise<PrescriptionAttachment> {
  const asked = await getPrescriptionUploadUrl(token, prescriptionId, {
    filename: file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 100) || "file",
    contentType: file.type,
    category: ADVICE_ATTACHMENT_CATEGORY,
  });
  const { path, token: uploadToken } = asked.data;
  const { error } = await createClient()
    .storage.from(BUCKET)
    .uploadToSignedUrl(path, uploadToken, file);
  if (error) throw new Error("The file could not be uploaded.");
  const saved = await registerPrescriptionAttachment(token, prescriptionId, {
    filePath: path,
    fileType: file.type,
  });
  return saved.data.attachment;
}
