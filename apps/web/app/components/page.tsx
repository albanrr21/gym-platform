import type { Metadata } from "next";
import StackChecklist from "./StackChecklist";

export const metadata: Metadata = {
  title: "Tech Stack | Gym Platform",
  description: "Checklist of the technologies used in this project.",
};

export default function ComponentsPage() {
  return (
    <div className="px-4 py-6">
      <div className="mx-auto max-w-6xl space-y-6">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900">Tech stack</h1>
          <p className="mt-1 text-sm text-gray-500">
            Tick what you already know. Ticked topics are hidden from the
            explanations below.
          </p>
        </div>
        <StackChecklist />
      </div>
    </div>
  );
}
