import { EditorCard } from "@/components/editor/EditorCard";
import { EditorHome } from "@/components/editor/EditorHome";
import { requireEditorAuth, getServerSupabase } from "@/lib/auth/server-user";
import { getEditorCard, getEditorSession } from "@/lib/api";
import { editorPowersFromStored } from "@/lib/editor/powers";
import { redirect } from "next/navigation";

export const metadata = { title: "Content cards" };

export default async function EditorCardPage({
  params,
}: {
  params: Promise<{ cardId: string }>;
}) {
  const { cardId } = await params;
  const { token } = await requireEditorAuth();
  let blocked = false;
  let missing = false;
  let failed = false;
  let card: Awaited<ReturnType<typeof getEditorCard>>["data"]["card"] | null = null;
  try {
    const res = await getEditorCard(token, cardId);
    card = res.data.card;
  } catch (err) {
    const status =
      err instanceof Error && "status" in err
        ? (err as Error & { status?: number }).status
        : undefined;
    if (status === 401 || status === 403) blocked = true;
    else if (status === 404) missing = true;
    else failed = true;
  }
  if (blocked) {
    const supabase = await getServerSupabase();
    await supabase.auth.signOut();
    redirect("/login");
  }
  if (!card) {
    return (
      <EditorHome
        notice={missing ? "This card is not with you." : failed ? "Could not open this page." : undefined}
      />
    );
  }
  let capabilities = editorPowersFromStored([]);
  try {
    const session = await getEditorSession(token);
    capabilities = editorPowersFromStored(session.data.capabilities);
  } catch (err) {
    const status =
      err instanceof Error && "status" in err
        ? (err as Error & { status?: number }).status
        : undefined;
    if (status === 401 || status === 403) {
      const supabase = await getServerSupabase();
      await supabase.auth.signOut();
      redirect("/login");
    }
  }
  return <EditorCard token={token} card={card} capabilities={capabilities} />;
}
