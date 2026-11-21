"use client";

import { useRouter } from "next/navigation";
import type { EditorCardDetail } from "@/lib/api";
import { SocialCardPanel } from "@/components/dashboard/social/SocialCardPanel";
import type { SocialCard } from "@/components/dashboard/social/social-cards";
import { editorPowersFromStored } from "@/lib/editor/powers";

function sheetCard(card: EditorCardDetail): SocialCard {
  return {
    id: card.id,
    stage: card.stage ?? "making",
    title: card.title,
    format: card.format ?? null,
    topic: card.topic ?? null,
    words: card.words ?? {},
    hasFile: Boolean(card.hasFile),
    fileId: card.fileId ?? null,
    fileKind: card.fileKind ?? null,
    postable: card.postable,
    scraps: card.scraps ?? [],
    frames: card.frames ?? [],
    links: card.links ?? [],
    sourceUrl: card.sourceUrl ?? null,
    scheduledAt: card.scheduledAt ?? null,
    makeAt: card.makeAt ?? null,
    editorName: card.editorName ?? null,
    handoff: card.handoff ?? "with_editor",
    publishError: card.publishError ?? null,
    instagramUrl: card.instagramUrl ?? null,
    visitCount: card.visitCount ?? 0,
    columnId: card.columnId ?? null,
    pagePath: card.linkCode ?? null,
    deletedAt: card.deletedAt ?? null,
    createdAt: card.createdAt ?? "",
    updatedAt: card.updatedAt ?? "",
  };
}

export function EditorCard({
  token,
  card,
  capabilities,
}: {
  token: string;
  card: EditorCardDetail;
  /** Omitted means Cut, the login that already exists. */
  capabilities?: readonly string[];
}): JSX.Element {
  const router = useRouter();
  const powers = editorPowersFromStored(capabilities);
  return (
    <SocialCardPanel
      token={token}
      card={sheetCard(card)}
      columns={[{ id: "making", kind: "making", label: "Making" }]}
      readyDrop="stay"
      viewer="editor"
      powers={{
        write: powers.includes("write"),
        cut: powers.includes("cut"),
        schedule: powers.includes("schedule"),
      }}
      onMove={() => undefined}
      onDelete={() => undefined}
      onClose={() => router.push("/editor")}
      onSaved={async () => undefined}
    />
  );
}
