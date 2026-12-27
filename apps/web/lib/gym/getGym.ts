import { createClient } from "@/lib/supabase/server";
import { headers } from "next/headers";
import { getSubdomainFromHost, isSharedHost } from "@/lib/tenancy/subdomain";
import util from "util";

// `requested`: the gym named in a sign-up link (/register?gym=elite), used only
// on an address without gym subdomains.
export async function getGym(requested?: string) {
  const headersList = await headers();
  const headerSubdomain = headersList.get("x-gym-subdomain");
  const host =
    headersList.get("x-forwarded-host") ?? headersList.get("host") ?? "";
  const subdomain = headerSubdomain ?? getSubdomainFromHost(host);

  const shared = !subdomain && isSharedHost(host);
  if (!subdomain && !shared) return null;

  const supabase = await createClient();

  try {
    let column = "subdomain";
    let value = subdomain ?? requested ?? null;

    if (!value) {
      // No gym in the address: use the signed-in user's own gym.
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) return null;

      const { data: profile } = await supabase
        .from("users")
        .select("gym_id")
        .eq("id", user.id)
        .single();

      column = "id";
      value = profile?.gym_id ?? null;
    }

    if (!value) return null;

    const { data: gym, error } = await supabase
      .from("gyms")
      .select("*")
      .eq(column, value)
      .single();

    if (error) {
      // Some error objects are non-enumerable when logged directly in the Next dev client.
      // Serialize carefully so we capture helpful fields.
      try {
        const serialized =
          error && typeof error === "object"
            ? JSON.stringify(error, Object.getOwnPropertyNames(error))
            : String(error);
        console.error("getGym: supabase error=", serialized);
      } catch {
        console.error(
          "getGym: supabase error (inspect)=",
          util.inspect(error, { depth: null }),
        );
      }
      return null;
    }

    if (!gym) {
      return null;
    }

    return gym;
  } catch (err) {
    try {
      const serialized =
        err && typeof err === "object"
          ? JSON.stringify(err, Object.getOwnPropertyNames(err))
          : String(err);
      console.error("getGym: exception while querying supabase=", serialized);
    } catch {
      console.error(
        "getGym: exception while querying supabase (inspect)=",
        util.inspect(err, { depth: null }),
      );
    }
    return null;
  }
}
