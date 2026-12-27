import { revalidateTag } from "next/cache";

// Safety net for anything a write doesn't invalidate (e.g. membership/role changes).
export const CACHE_TTL_SECONDS = 3600;

export const analyticsTag = (userId: string) => `analytics:user:${userId}`;
export const leaderboardTag = (gymId: string) => `leaderboard:gym:${gymId}`;

// `expire: 0` drops the entry immediately so the next read sees the write,
// instead of the default stale-while-revalidate behaviour.
function expireNow(tag: string) {
  revalidateTag(tag, { expire: 0 });
}

export function invalidateWorkoutCaches(userId: string, gymId: string) {
  expireNow(analyticsTag(userId));
  expireNow(leaderboardTag(gymId));
}

export function invalidateLeaderboard(gymId: string) {
  expireNow(leaderboardTag(gymId));
}
