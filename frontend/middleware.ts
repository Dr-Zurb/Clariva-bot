import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { resolveAuthGate } from "@/lib/auth/middleware-gates";
import { publicRequestOrigin } from "@/lib/auth/public-origin";
import { shareFieldText, shareLinkRedirect } from "@/lib/text/share-link-redirect";

/**
 * Next.js middleware: refreshes Supabase session and routes by auth +
 * `profile_completed` (routing-only; auth-v2 · av2-04).
 * Admin / desk / editor role checks are server-side in `requireAdminAuth` /
 * `requireDeskAuth` / `requireEditorAuth` (layouts), not here. Receptionists
 * are bounced off `/dashboard` by `resolveAuthGate`. Editors are bounced off
 * `/dashboard`, `/desk`, and `/admin`.
 * @see e-task-2 optional 4.2; Supabase Next.js SSR
 */
export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const origin = publicRequestOrigin(request);

  // Home-screen "New idea" used to open the dashboard. Skip that shell
  // before the session check. The service worker usually answers first.
  if (request.method === "GET" && pathname === "/dashboard/social/idea") {
    const dest = new URL("/c/idea", origin);
    dest.search = request.nextUrl.search;
    return NextResponse.redirect(dest);
  }

  // Android share sheet POSTs the link here. The service worker usually
  // answers first. When it does not, Next has no POST page and shows 404.
  if (request.method === "POST" && pathname === "/c/share-target") {
    return shareTargetPost(request, origin);
  }

  // Patients tab cutover (2026-05-18): redirect legacy /dashboard/patients[/...] to v2.
  // Removed in pr-14 when v1 routes are deleted (harmless if left longer).
  if (pathname === "/dashboard/patients") {
    return NextResponse.redirect(
      new URL("/dashboard/patients-v2", origin),
      301
    );
  }
  if (pathname.startsWith("/dashboard/patients/")) {
    const rest = pathname.slice("/dashboard/patients".length);
    return NextResponse.redirect(
      new URL(`/dashboard/patients-v2${rest}`, origin),
      301
    );
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Refresh session so Server Components see up-to-date auth
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const gate = resolveAuthGate({ pathname, user });
  if (gate !== "allow") {
    const redirectUrl = new URL(gate.redirect, origin);
    // Preserve return path so Instagram OAuth (and other bounces) can resume
    // after re-auth. Only for login; avoid loops on complete-profile.
    if (gate.redirect === "/login") {
      const next = `${pathname}${request.nextUrl.search}`;
      redirectUrl.searchParams.set("next", next);
    }
    const redirectResponse = NextResponse.redirect(redirectUrl);
    // Keep any session cookies refreshed on `response` (discarded if we
    // returned a bare redirect).
    response.cookies.getAll().forEach((cookie) => {
      redirectResponse.cookies.set(cookie.name, cookie.value);
    });
    return redirectResponse;
  }

  return response;
}

async function shareTargetPost(request: NextRequest, origin: string) {
  let title = "";
  let note = "";
  let link = "";
  let hasFile = false;
  try {
    const form = await request.formData();
    title = shareFieldText(form.get("title"), 200);
    note = shareFieldText(form.get("text"), 2000);
    link = shareFieldText(form.get("url"), 500);
    hasFile = form.getAll("files").some((item) => item instanceof File && item.size > 0);
  } catch {
    return NextResponse.redirect(new URL("/c/share-target", origin), 303);
  }
  return NextResponse.redirect(shareLinkRedirect(origin, { title, note, link, hasFile }), 303);
}

export const config = {
  matcher: [
    "/c/share-target",
    "/dashboard",
    "/dashboard/:path*",
    "/admin",
    "/admin/:path*",
    "/complete-profile",
    "/complete-profile/:path*",
    "/desk",
    "/desk/:path*",
    "/editor",
    "/editor/:path*",
  ],
};
