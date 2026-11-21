import { EditorHome } from "@/components/editor/EditorHome";
import { requireEditorAuth, getServerSupabase } from "@/lib/auth/server-user";
import { listEditorCards } from "@/lib/api";
import { redirect } from "next/navigation";

export const metadata = { title: "Content cards" };

export default async function EditorHomePage() {
  const { token } = await requireEditorAuth();
  let blocked = false;
  let failed = false;
  let cards: { id: string; title: string; unread?: number }[] = [];
  try {
    const res = await listEditorCards(token);
    cards = res.data.cards;
  } catch (err) {
    const status =
      err instanceof Error && "status" in err
        ? (err as Error & { status?: number }).status
        : undefined;
    if (status === 401 || status === 403) blocked = true;
    else failed = true;
  }
  if (blocked) {
    const supabase = await getServerSupabase();
    await supabase.auth.signOut();
    redirect("/login");
  }
  return (
    <EditorHome
      notice={failed ? "Could not open this page." : undefined}
      cards={cards}
      token={token}
    />
  );
}
