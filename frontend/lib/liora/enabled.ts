/**
 * Browser switch for Halo Sense (LI-15). Off unless this is exactly "true".
 * The server has its own switch, added with the ask route.
 */
export function isHaloSenseEnabled(): boolean {
  return process.env.NEXT_PUBLIC_HALO_SENSE_ENABLED === "true";
}
