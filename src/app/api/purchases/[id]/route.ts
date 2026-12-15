import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServerClient, isSupabaseServerConfigured } from "@/lib/supabase/server";

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!isSupabaseServerConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const supabase = await createSupabaseServerClient();
  if (!supabase) {
    return NextResponse.json({ error: "Supabase unavailable." }, { status: 503 });
  }

  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const { id } = await context.params;

  // Fetch any receipt files to delete from private storage
  const { data: receipts } = await supabase
    .from("receipts")
    .select("storage_path")
    .eq("purchase_id", id)
    .eq("user_id", user.id);

  if (receipts && receipts.length > 0) {
    const paths = receipts.map((r) => r.storage_path).filter(Boolean);
    if (paths.length > 0) {
      await supabase.storage.from("receipts").remove(paths);
    }
  }

  const { error } = await supabase
    .from("purchases")
    .delete()
    .eq("id", id)
    .eq("user_id", user.id);

  if (error) {
    return NextResponse.json(
      { error: "Failed to delete purchase." },
      { status: 500 }
    );
  }

  return NextResponse.json({ deleted: true });
}
