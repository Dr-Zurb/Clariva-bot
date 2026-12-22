/**
 * Prescriptions that could not be sent after the doctor had left the visit.
 *
 * Send & finish moves to the next patient while the email is still going out,
 * so the visit that would show the error is no longer on screen. Kept in
 * memory only: patient names must not go into browser storage.
 */

export interface RxNotSent {
  appointmentId: string;
  prescriptionId: string;
  patientName: string | null;
}

let items: readonly RxNotSent[] = [];
const listeners = new Set<() => void>();

function set(next: readonly RxNotSent[]): void {
  items = next;
  listeners.forEach((listener) => listener());
}

export function readRxNotSent(): readonly RxNotSent[] {
  return items;
}

export function subscribeRxNotSent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** One alert per visit. A newer one takes the place of the older. */
export function addRxNotSent(item: RxNotSent): void {
  set([
    ...items.filter((other) => other.appointmentId !== item.appointmentId),
    item,
  ]);
}

export function clearRxNotSent(appointmentId: string): void {
  if (!items.some((item) => item.appointmentId === appointmentId)) return;
  set(items.filter((item) => item.appointmentId !== appointmentId));
}

/** The slip was revised, so trying again must send the new one, not the old. */
export function replaceRxNotSentSlip(
  appointmentId: string,
  prescriptionId: string,
): void {
  if (!items.some((item) => item.appointmentId === appointmentId)) return;
  set(
    items.map((item) =>
      item.appointmentId === appointmentId ? { ...item, prescriptionId } : item,
    ),
  );
}
