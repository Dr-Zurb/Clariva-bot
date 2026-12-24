/**
 * The number to call when stuck. This device remembers it, because it is needed most
 * when our server cannot be reached. It is our own number, not a clinic's.
 */

const KEY = "axolem.help.urgent-phone";

export function rememberedUrgentPhone(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function rememberUrgentPhone(phone: string | null): void {
  try {
    if (phone) window.localStorage.setItem(KEY, phone);
    else window.localStorage.removeItem(KEY);
  } catch {
    // A private window may keep nothing. The number still shows while we can be reached.
  }
}
