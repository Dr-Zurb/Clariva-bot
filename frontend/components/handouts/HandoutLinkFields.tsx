"use client";

import type { HandoutLinkDraft } from "@/components/handouts/useHandoutLink";
import { YoutubePicture } from "@/components/handouts/YoutubePicture";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { HANDOUT_NAME_MAX } from "@/lib/handouts";

const PROBLEM = {
  not_found: "YouTube cannot find this video. Please check the link.",
  private: "YouTube does not share this video. If it is private, change it to Unlisted on YouTube.",
} as const;

interface HandoutLinkFieldsProps {
  draft: HandoutLinkDraft;
  /** Not asked for when it takes the place of a guide that has a name. */
  withName: boolean;
  disabled: boolean;
}

export function HandoutLinkFields({ draft, withName, disabled }: HandoutLinkFieldsProps) {
  const { info } = draft;
  const note = info?.problem ? PROBLEM[info.problem] : draft.looking ? "Asking YouTube…" : null;
  return (
    <>
      <div className="grid gap-1.5">
        <Label htmlFor="handout-url">Link</Label>
        <Input
          id="handout-url"
          type="url"
          inputMode="url"
          autoComplete="off"
          placeholder="Paste a YouTube, Instagram or web link"
          value={draft.url}
          disabled={disabled}
          aria-describedby="handout-url-note"
          onChange={(event) => draft.setUrl(event.target.value)}
        />
        <p id="handout-url-note" role="status" className="text-xs text-muted-foreground empty:hidden">
          {note}
        </p>
      </div>

      {withName ? (
        <div className="flex items-start gap-3">
          {info?.youtubeId && !info.problem ? (
            <YoutubePicture youtubeId={info.youtubeId} className="w-28 shrink-0" />
          ) : null}
          <div className="grid min-w-0 flex-1 gap-1.5">
            <Label htmlFor="handout-title">Name</Label>
            <Input
              id="handout-title"
              value={draft.title}
              maxLength={HANDOUT_NAME_MAX}
              placeholder="Inhaler video"
              disabled={disabled}
              onChange={(event) => draft.setTitle(event.target.value)}
            />
            <p className="text-xs text-muted-foreground">Printed on the prescription.</p>
          </div>
        </div>
      ) : null}
    </>
  );
}
