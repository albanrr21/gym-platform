"use client";

import { useEffect, useReducer } from "react";
import Button from "@/components/ui/Button";
import { safeStorage } from "@/lib/storage/safeStorage";
import { STACK_SECTORS } from "./stackTopics";

const STORAGE_KEY = "stack-checklist:known";

function loadKnown(): Set<string> {
  const raw = safeStorage.get(STORAGE_KEY);
  if (!raw) return new Set();
  try {
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed : []);
  } catch {
    return new Set();
  }
}

type State = { known: Set<string>; hydrated: boolean };
type Action =
  | { type: "hydrate"; known: Set<string> }
  | { type: "toggle"; id: string }
  | { type: "reset" };

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "hydrate":
      return { known: action.known, hydrated: true };
    case "toggle": {
      const known = new Set(state.known);
      if (known.has(action.id)) known.delete(action.id);
      else known.add(action.id);
      return { ...state, known };
    }
    case "reset":
      return { ...state, known: new Set() };
  }
}

export default function StackChecklist() {
  const [{ known, hydrated }, dispatch] = useReducer(reducer, {
    known: new Set<string>(),
    hydrated: false,
  });

  // Load after mount so server and client render the same initial markup.
  useEffect(() => {
    dispatch({ type: "hydrate", known: loadKnown() });
  }, []);

  useEffect(() => {
    if (!hydrated) return; // don't overwrite saved ticks with the empty initial state
    safeStorage.set(STORAGE_KEY, JSON.stringify([...known]));
  }, [known, hydrated]);

  const totalTopics = STACK_SECTORS.reduce((n, s) => n + s.topics.length, 0);
  const toLearn = STACK_SECTORS.map((sector) => ({
    ...sector,
    topics: sector.topics.filter((t) => !known.has(t.id)),
  })).filter((sector) => sector.topics.length > 0);

  return (
    <div className="space-y-8">
      <section>
        <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-gray-500">
            {known.size} of {totalTopics} known
          </p>
          {known.size > 0 && (
            <Button variant="ghost" onClick={() => dispatch({ type: "reset" })}>
              Reset
            </Button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {STACK_SECTORS.map((sector) => {
            const done = sector.topics.filter((t) => known.has(t.id)).length;
            return (
              <fieldset
                key={sector.id}
                className="rounded-xl border border-gray-200 bg-white p-4"
              >
                <legend className="sr-only">{sector.title}</legend>
                <div className="mb-3 flex items-center justify-between gap-2">
                  <h2 className="text-base font-semibold text-gray-900">
                    {sector.title}
                  </h2>
                  <span className="text-xs text-gray-500">
                    {done}/{sector.topics.length}
                  </span>
                </div>
                <ul className="space-y-1">
                  {sector.topics.map((topic) => (
                    <li key={topic.id}>
                      <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-lg px-2 py-2 hover:bg-gray-50">
                        <input
                          type="checkbox"
                          checked={known.has(topic.id)}
                          onChange={() => dispatch({ type: "toggle", id: topic.id })}
                          className="h-5 w-5 shrink-0 accent-[var(--theme-brand)]"
                        />
                        <span
                          className={`text-sm ${
                            known.has(topic.id)
                              ? "text-gray-400 line-through"
                              : "text-gray-800"
                          }`}
                        >
                          {topic.name}
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
              </fieldset>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-gray-900">
          Topics explained
        </h2>
        {toLearn.length === 0 ? (
          <p className="rounded-xl border border-gray-200 bg-white p-4 text-sm text-gray-500">
            You&apos;ve ticked everything — nothing left to explain.
          </p>
        ) : (
          <div className="space-y-6">
            {toLearn.map((sector) => (
              <div key={sector.id}>
                <h3 className="mb-2 text-sm font-medium text-gray-500">
                  {sector.title}
                </h3>
                <div className="grid gap-3 md:grid-cols-2">
                  {sector.topics.map((topic) => (
                    <article
                      key={topic.id}
                      className="rounded-xl border border-gray-200 bg-white p-4"
                    >
                      <h4 className="font-semibold text-gray-900">
                        {topic.name}
                      </h4>
                      <p className="mt-2 text-sm text-gray-700">
                        {topic.summary}
                      </p>
                      <p className="mt-3 text-xs text-gray-500">
                        <span className="font-medium text-gray-600">
                          In this repo:{" "}
                        </span>
                        {topic.inThisRepo}
                      </p>
                    </article>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
