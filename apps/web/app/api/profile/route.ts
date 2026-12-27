import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { invalidateLeaderboard } from "@/lib/cache/tags";

export async function PATCH(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json()) as { full_name?: string };
  const fullName = body.full_name?.trim();

  if (!fullName) {
    return NextResponse.json(
      { error: "Full name is required." },
      { status: 400 },
    );
  }

  const { data: updated, error } = await supabase
    .from("users")
    .update({ full_name: fullName })
    .eq("id", user.id)
    .select("gym_id")
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  // Names are baked into the cached leaderboard.
  if (updated?.gym_id) invalidateLeaderboard(updated.gym_id);

  return NextResponse.json({ ok: true });
}
