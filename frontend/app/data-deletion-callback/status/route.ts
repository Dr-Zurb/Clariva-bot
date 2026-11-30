/**
 * GET /data-deletion-callback/status?code=...
 *
 * Returns the status the backend recorded for a Meta confirmation code.
 * Unknown codes return `unknown` (no existence leak of other records).
 * Answers 502 when the backend cannot be reached.
 */

import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { lookupDeletionStatus } from "@/lib/meta/data-deletion-callback";

export const runtime = "nodejs";

const codeSchema = z.string().min(1).max(200);

export async function GET(req: NextRequest): Promise<NextResponse> {
  const parsed = codeSchema.safeParse(req.nextUrl.searchParams.get("code") ?? "");
  if (!parsed.success) {
    return NextResponse.json({ error: "Missing code" }, { status: 400 });
  }

  const code = parsed.data;
  try {
    const status = await lookupDeletionStatus(code);
    return NextResponse.json({ code, status });
  } catch {
    return NextResponse.json({ error: "Status unavailable" }, { status: 502 });
  }
}
