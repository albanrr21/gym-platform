import Link from "next/link";
import { getGym } from "@/lib/gym/getGym";
import RegisterForm from "./RegisterForm";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ gym?: string | string[] }>;
}) {
  const { gym: requested } = await searchParams;
  const gym = await getGym(
    typeof requested === "string" ? requested : undefined,
  );

  if (!gym) {
    return (
      <div className="bg-white p-8 rounded-xl shadow-sm border border-gray-200 w-full">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">
          Register with your gym&apos;s link
        </h1>
        <p className="text-gray-600 mb-4">
          Every gym has its own sign-up link.
        </p>
        <p className="text-gray-600 mb-4">
          Example:{" "}
          <Link
            className="text-black font-medium hover:underline"
            href="/register?gym=elite"
          >
            join Elite Gym
          </Link>
        </p>
      </div>
    );
  }

  return <RegisterForm gymId={gym.id} gymName={gym.name} />;
}
