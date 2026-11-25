/** Which Halo Sense page an open Social sheet reports. The URL stays on Social. */
export function haloSenseSheetKey(stage: string | null | undefined): string | null {
  if (stage === "thoughts") return "/dashboard/social/idea";
  if (stage === "making" || stage === "ready") return "/dashboard/social/making";
  return null;
}
