import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";

type LeaderboardRow = {
  user_id: string;
  full_name: string | null;
  volume: number | null;
  workouts_this_month: number;
};

type LeaderboardEntry = {
  userId: string;
  name: string;
  value: number;
  isCurrentUser: boolean;
  rank: number;
};

function rank(
  rows: LeaderboardRow[],
  getValue: (row: LeaderboardRow) => number | null,
  currentUserId: string,
): LeaderboardEntry[] {
  return rows
    .flatMap((row) => {
      const value = getValue(row);
      return value === null ? [] : [{ row, value }];
    })
    .sort((a, b) => b.value - a.value)
    .map(({ row, value }, i) => ({
      userId: row.user_id,
      name: row.full_name || "Unknown",
      value: Math.round(value),
      isCurrentUser: row.user_id === currentUserId,
      rank: i + 1,
    }));
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // The gym comes from the member's account, never from the address.
  const { data: profile } = await supabase
    .from("users")
    .select("gym_id")
    .eq("id", user.id)
    .single();
  if (!profile?.gym_id)
    return NextResponse.json({ error: "No gym found" }, { status: 400 });

  // The database returns only the caller's own gym (0010_access_rules.sql).
  const [{ data: gym }, { data: rows, error }] = await Promise.all([
    supabase.from("gyms").select("name").eq("id", profile.gym_id).single(),
    supabase.rpc("gym_leaderboard"),
  ]);
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });

  const members = (rows ?? []) as LeaderboardRow[];
  const volume = rank(members, (row) => row.volume, user.id);
  const consistency = rank(
    members,
    (row) => row.workouts_this_month || null,
    user.id,
  );

  return NextResponse.json({
    volume: volume.slice(0, 10),
    consistency: consistency.slice(0, 10),
    volumeCurrentUser: volume.find((entry) => entry.isCurrentUser) ?? null,
    consistencyCurrentUser:
      consistency.find((entry) => entry.isCurrentUser) ?? null,
    gymName: gym?.name ?? "",
  });
}
