import { sendAppCrash } from "@/lib/api/support";
import type { AppCrash } from "@/types/support";
import { APP_VERSION, screenName } from "./where";

/** Where in the app's own files. The first line of a stack is the message, so only a file fits. */
function placeOf(error: Error & { digest?: string }): string | null {
  if (error.digest) {
    const digest = error.digest.match(/^[\w@]{1,40}$/);
    return digest ? `digest:${digest[0]}` : null;
  }
  const frame = (error.stack ?? "").match(
    /(_next\/[\w./()[\]%@-]+)(?:\?[^\s:)]*)?:(\d{1,7}):(\d{1,7})/,
  );
  return frame ? `${frame[1]}:${frame[2]}:${frame[3]}`.slice(0, 300) : null;
}

/**
 * What is sent when a screen stops working. The error's message is left out on
 * purpose: it can hold a patient's details.
 */
export function crashOf(
  error: Error & { digest?: string },
  pathname: string | null | undefined,
): AppCrash {
  const kind = error.digest ? "ServerError" : error.name;
  return {
    screen: screenName(pathname),
    kind: /^[A-Za-z]{1,60}$/.test(kind) ? kind : "Error",
    place: placeOf(error),
    version: APP_VERSION,
  };
}

const reported = new WeakSet<Error>();

/** Tells the team once for each crash. True when it got there. */
export async function reportCrash(
  token: string,
  error: Error & { digest?: string },
  pathname: string | null | undefined,
): Promise<boolean> {
  if (reported.has(error)) return true;
  reported.add(error);
  try {
    await sendAppCrash(token, crashOf(error, pathname));
    return true;
  } catch {
    reported.delete(error);
    return false;
  }
}
