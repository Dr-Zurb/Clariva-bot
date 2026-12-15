import { cn } from "@/lib/utils";

/** The picture of a video. For the doctor only: it is loaded from YouTube. */
export function YoutubePicture({ youtubeId, className }: { youtubeId: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`https://i.ytimg.com/vi/${youtubeId}/mqdefault.jpg`}
      alt=""
      loading="lazy"
      draggable={false}
      referrerPolicy="no-referrer"
      className={cn("aspect-video rounded bg-muted object-cover", className)}
    />
  );
}
