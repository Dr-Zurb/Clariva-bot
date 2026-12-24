import { cn } from "@/lib/utils";
import type { SupportMessage } from "@/types/support";
import { whenText } from "./help-words";

/** What was written after the request. `team` and `clinic` name the two sides. */
export function HelpThread({
  messages,
  team,
  clinic,
}: {
  messages: SupportMessage[];
  team: string;
  clinic: string;
}) {
  if (messages.length === 0) return null;
  return (
    <ol className="space-y-2">
      {messages.map((message) => (
        <li
          key={message.id}
          className={cn(
            "rounded-md px-3 py-2 text-sm",
            message.fromTeam ? "bg-primary/5" : "bg-muted/60",
          )}
        >
          <p className="text-xs text-muted-foreground">
            {message.fromTeam ? team : clinic} · {whenText(message.createdAt)}
          </p>
          <p className="mt-0.5 whitespace-pre-wrap break-words">{message.text}</p>
        </li>
      ))}
    </ol>
  );
}
