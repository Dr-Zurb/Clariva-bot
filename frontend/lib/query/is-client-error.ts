/** A 4xx answer: asking again would get the same result. */
export function isClientError(error: unknown): boolean {
  const status = (error as Error & { status?: number })?.status;
  return typeof status === "number" && status >= 400 && status < 500;
}
