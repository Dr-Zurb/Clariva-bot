import { EditorShell } from "@/components/editor/EditorShell";
import { ReviewReplyAlert } from "@/components/dashboard/social/ReviewReplyAlert";
import { QueryProvider } from "@/components/providers/QueryProvider";
import { requireEditorAuth } from "@/lib/auth/server-user";

export default async function EditorLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { user, token } = await requireEditorAuth();
  const meta = user.user_metadata ?? {};
  const named = [meta.display_name, meta.full_name, meta.name].find(
    (value): value is string => typeof value === "string" && value.trim().length > 0
  );

  return (
    <QueryProvider>
      <EditorShell
        profileName={named?.trim() || "Editor"}
        profileEmail={user.email ?? null}
      >
        {children}
        <ReviewReplyAlert token={token} viewer="editor" />
      </EditorShell>
    </QueryProvider>
  );
}
