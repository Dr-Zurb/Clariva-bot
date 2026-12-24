export function SocialWait(): JSX.Element {
  return (
    <div role="status" aria-label="Opening Social" className="space-y-3">
      <div className="h-20 rounded-lg bg-muted motion-safe:animate-pulse" />
      <div className="h-64 rounded-lg bg-muted/60 motion-safe:animate-pulse" />
    </div>
  );
}
