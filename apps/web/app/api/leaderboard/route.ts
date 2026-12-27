import { createClient } from "@/lib/supabase/server";
import { NextResponse } from "next/server";
import { unstable_cache } from "next/cache";
import { getGym } from "@/lib/gym/getGym";
import { createAdminClient } from "@/lib/supabase/admin";
import { CACHE_TTL_SECONDS, leaderboardTag } from "@/lib/cache/tags";

function pickOne<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

type LeaderboardEmbeddedWorkout = {
  user_id: string | null;
  logged_at: string | null;
  gym_id: string | null;
};

type LeaderboardEmbeddedExercise = {
  workout_id: string | null;
  workouts: LeaderboardEmbeddedWorkout | LeaderboardEmbeddedWorkout[] | null;
};

type LeaderboardSetRow = {
  weight_kg: number | null;
  reps: number | null;
  completed: boolean | null;
  exercises: LeaderboardEmbeddedExercise | LeaderboardEmbeddedExercise[] | null;
};

type LeaderboardWorkoutRow = {
  user_id: string;
  logged_at: string;
};

type RankedEntry = {
  userId: string;
  name: string;
  value: number;
  rank: number;
};

type LeaderboardEntry = RankedEntry & { isCurrentUser: boolean };

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const gym = await getGym();
  if (!gym)
    return NextResponse.json({ error: "No gym found" }, { status: 400 });

  // The month is part of the cache key so the consistency board resets on the 1st.
  const month = new Date().toISOString().slice(0, 7);
  const getCachedRankings = unstable_cache(computeRankings, ["leaderboard"], {
    tags: [leaderboardTag(gym.id)],
    revalidate: CACHE_TTL_SECONDS,
  });
  const { volumeAll, consistencyAll } = await getCachedRankings(gym.id, month);

  // Rankings are shared per gym; mark the current user per request.
  const mark = (entry: RankedEntry): LeaderboardEntry => ({
    ...entry,
    isCurrentUser: entry.userId === user.id,
  });
  const volumeCurrentUser = volumeAll.find((e) => e.userId === user.id);
  const consistencyCurrentUser = consistencyAll.find(
    (e) => e.userId === user.id,
  );

  return NextResponse.json({
    volume: volumeAll.slice(0, 10).map(mark),
    consistency: consistencyAll.slice(0, 10).map(mark),
    volumeCurrentUser: volumeCurrentUser ? mark(volumeCurrentUser) : null,
    consistencyCurrentUser: consistencyCurrentUser
      ? mark(consistencyCurrentUser)
      : null,
    gymName: gym.name,
  });
}

async function computeRankings(
  gymId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- only feeds the cache key
  _month: string,
): Promise<{ volumeAll: RankedEntry[]; consistencyAll: RankedEntry[] }> {
  const adminSupabase = createAdminClient();

  // Get all members in this gym
  const { data: members } = await adminSupabase
    .from("users")
    .select("id, full_name")
    .eq("gym_id", gymId)
    .eq("role", "member");

  if (!members?.length) {
    return { volumeAll: [], consistencyAll: [] };
  }

  const memberIds = members.map((m) => m.id);

  // Completed sets for this gym's workouts
  const { data: setsData } = await adminSupabase
    .from("sets")
    .select(
      `
      weight_kg,
      reps,
      completed,
      exercises!inner (
        workout_id,
        workouts!inner ( user_id, logged_at, gym_id )
      )
    `,
    )
    .eq("completed", true)
    .eq("exercises.workouts.gym_id", gymId);

  // Filter to this gym's members only
  const typedSets = (setsData ?? []) as LeaderboardSetRow[];
  const gymSets = typedSets.filter((s) => {
    const exercise = pickOne<LeaderboardEmbeddedExercise>(s.exercises);
    const workout = pickOne<LeaderboardEmbeddedWorkout>(exercise?.workouts);
    const uid = workout?.user_id ?? null;
    const gid = workout?.gym_id ?? null;
    if (typeof uid !== "string") return false;
    return memberIds.includes(uid) && gid === gymId;
  });

  // Get all workouts for this gym
  const { data: workoutsData } = await adminSupabase
    .from("workouts")
    .select("user_id, logged_at")
    .eq("gym_id", gymId)
    .in("user_id", memberIds);
  const typedWorkouts = (workoutsData ?? []) as LeaderboardWorkoutRow[];

  // Volume leaderboard
  const volumeMap: Record<string, number> = {};
  gymSets.forEach((s) => {
    const exercise = pickOne<LeaderboardEmbeddedExercise>(s.exercises);
    const uid =
      pickOne<LeaderboardEmbeddedWorkout>(exercise?.workouts)?.user_id ?? null;
    if (!uid) return;
    volumeMap[uid] = (volumeMap[uid] || 0) + (s.weight_kg ?? 0) * (s.reps ?? 0);
  });

  // Consistency leaderboard (workouts this month)
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);

  const consistencyMap: Record<string, number> = {};
  typedWorkouts.forEach((w) => {
    if (new Date(w.logged_at) >= monthStart) {
      consistencyMap[w.user_id] = (consistencyMap[w.user_id] || 0) + 1;
    }
  });

  // Build leaderboard arrays
  const getMemberName = (id: string) =>
    members.find((m) => m.id === id)?.full_name || "Unknown";

  const rank = (map: Record<string, number>): RankedEntry[] =>
    Object.entries(map)
      .map(([userId, value]) => ({
        userId,
        name: getMemberName(userId),
        value: Math.round(value),
      }))
      .sort((a, b) => b.value - a.value)
      .map((entry, i) => ({ ...entry, rank: i + 1 }));

  return { volumeAll: rank(volumeMap), consistencyAll: rank(consistencyMap) };
}
