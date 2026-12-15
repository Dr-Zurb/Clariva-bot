import { FileText, Image as ImageIcon, Link2, PlayCircle } from "lucide-react";
import type { HandoutKind } from "@/types/handout";

const ICONS = { pdf: FileText, image: ImageIcon, video: PlayCircle, link: Link2 } as const;

export function HandoutIcon({ kind, className }: { kind: HandoutKind; className?: string }) {
  const Icon = ICONS[kind];
  return <Icon className={className} aria-hidden />;
}
