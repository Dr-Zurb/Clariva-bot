/**
 * POST /data-deletion-callback — Meta User Data Deletion callback.
 *
 * @see https://developers.facebook.com/docs/development/create-an-app/app-dashboard/data-deletion-callback/
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  forwardDeletionToBackend,
  generateInvalidConfirmationCode,
  generateManualConfirmationCode,
  getMetaAppSecret,
  parseSignedRequest,
} from "@/lib/meta/data-deletion-callback";

export const runtime = "nodejs";

const signedRequestSchema = z.string().min(1).max(8000);

const PUBLIC_ORIGIN = "https://axolem.com";

const PUBLIC_HOSTS = new Set([
  "axolem.com",
  "www.axolem.com",
  "haloaid.com",
  "www.haloaid.com",
]);

/** Render's `nextUrl.origin` is the internal listen address (localhost:10000). */
function publicOrigin(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = (forwarded || req.nextUrl.host).split(":")[0].toLowerCase();
  if (PUBLIC_HOSTS.has(host)) {
    return `https://${host}`;
  }
  return PUBLIC_ORIGIN;
}

function statusPageUrl(req: NextRequest, code: string): string {
  return `${publicOrigin(req)}/data-deletion?code=${encodeURIComponent(code)}`;
}

function metaOk(req: NextRequest, code: string): NextResponse {
  return NextResponse.json({
    url: statusPageUrl(req, code),
    confirmation_code: code,
  });
}

async function readSignedRequest(req: NextRequest): Promise<string | null> {
  const contentType = req.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const body: unknown = await req.json();
      if (!body || typeof body !== "object") return null;
      const raw = (body as { signed_request?: unknown }).signed_request;
      const parsed = signedRequestSchema.safeParse(raw);
      return parsed.success ? parsed.data : null;
    }
    const form = await req.formData();
    const raw = form.get("signed_request");
    const parsed = signedRequestSchema.safeParse(
      typeof raw === "string" ? raw : raw == null ? "" : String(raw),
    );
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function POST(req: NextRequest): Promise<NextResponse> {
  const signedRequest = await readSignedRequest(req);
  if (!signedRequest) {
    return NextResponse.json({ error: "Missing signed_request" }, { status: 400 });
  }

  // The backend verifies the signature and removes the Instagram connection.
  const backendCode = await forwardDeletionToBackend(signedRequest);
  if (backendCode) {
    return metaOk(req, backendCode);
  }

  // Backend unreachable: nothing was recorded. A verified request gets a
  // `manual` code, and the status page asks the person to email us with it.
  const data = parseSignedRequest(signedRequest, getMetaAppSecret());
  if (!data?.user_id) {
    return metaOk(req, generateInvalidConfirmationCode());
  }
  return metaOk(req, generateManualConfirmationCode());
}
