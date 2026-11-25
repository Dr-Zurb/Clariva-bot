import { useState, type SetStateAction } from "react";

import { HaloSensePanel } from "@/components/liora/HaloSensePanel";
import { emptyHaloSenseChat, type HaloSenseChat } from "@/components/liora/useHaloSensePanel";

type PanelProps = Parameters<typeof HaloSensePanel>[0];

/** Holds the chat the way the dashboard shell does, so a panel test can send. */
export function HeldHaloSensePanel(props: Omit<PanelProps, "chat" | "onChatChange">) {
  const [chat, setChat] = useState<HaloSenseChat>(emptyHaloSenseChat);
  const onChatChange = (next: SetStateAction<HaloSenseChat>) => setChat(next);
  return <HaloSensePanel {...props} chat={chat} onChatChange={onChatChange} />;
}
