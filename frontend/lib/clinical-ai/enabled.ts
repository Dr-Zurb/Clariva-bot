/**
 * Browser switch for clinical AI in the record. Off unless this is exactly "true".
 * The server has its own switch. Chart parsing does not read this flag.
 */
export function isClinicalAiEnabled(): boolean {
  return process.env.NEXT_PUBLIC_CLINICAL_AI_ENABLED === "true";
}
