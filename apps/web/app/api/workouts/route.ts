import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { invalidateWorkoutCaches } from "@/lib/cache/tags";

const MAX_EXERCISES = 30;
const MAX_SETS_PER_EXERCISE = 20;
const MAX_NOTES_LENGTH = 2000;
const RPC_VALIDATION_ERROR_CODES = new Set([
  "22023",
  "22P02",
  "23514",
  "P0001",
]);

const WorkoutSetSchema = z.object({
  weight_kg: z
    .number({ error: "has invalid weight_kg" })
    .min(0, { error: "has invalid weight_kg" })
    .max(2000, { error: "has invalid weight_kg" }),
  reps: z
    .number({ error: "has invalid reps" })
    .int({ error: "has invalid reps" })
    .min(0, { error: "has invalid reps" })
    .max(1000, { error: "has invalid reps" }),
  rpe: z
    .number({ error: "has invalid rpe" })
    .min(1, { error: "has invalid rpe" })
    .max(10, { error: "has invalid rpe" })
    .nullish()
    .transform((value) => value ?? null),
  completed: z.boolean({ error: "must include completed as true/false" }),
});

const WorkoutExerciseSchema = z.object({
  name: z
    .string({ error: "must have a name" })
    .trim()
    .min(1, { error: "must have a name" })
    .max(120, { error: "name is too long" }),
  sets: z
    .array(WorkoutSetSchema, { error: "must contain at least one set" })
    .min(1, { error: "must contain at least one set" })
    .max(MAX_SETS_PER_EXERCISE, {
      error: `has too many sets (max ${MAX_SETS_PER_EXERCISE})`,
    }),
});

const WorkoutPayloadSchema = z.object(
  {
    gym_id: z.uuid({ error: "A valid gym_id is required" }),
    notes: z
      .string({ error: "Notes must be a string or null" })
      .trim()
      .max(MAX_NOTES_LENGTH, {
        error: `Notes are too long (max ${MAX_NOTES_LENGTH} characters)`,
      })
      .nullish()
      .transform((value) => value ?? null),
    exercises: z
      .array(WorkoutExerciseSchema, {
        error: "At least one exercise is required",
      })
      .min(1, { error: "At least one exercise is required" })
      .max(MAX_EXERCISES, { error: `Too many exercises (max ${MAX_EXERCISES})` }),
  },
  { error: "Invalid payload" },
);

// Prefixes nested issues with their position, e.g. "Exercise 2, set 3 has invalid reps".
function formatIssue(issue: z.core.$ZodIssue) {
  const [root, exerciseIndex, child, setIndex] = issue.path;
  if (root !== "exercises" || typeof exerciseIndex !== "number") {
    return issue.message;
  }
  const exerciseLabel = `Exercise ${exerciseIndex + 1}`;
  if (child === "sets" && typeof setIndex === "number") {
    const setLabel = `${exerciseLabel}, set ${setIndex + 1}`;
    return issue.path.length > 4
      ? `${setLabel} ${issue.message}`
      : `${setLabel} is invalid`;
  }
  return issue.path.length > 2
    ? `${exerciseLabel} ${issue.message}`
    : `${exerciseLabel} is invalid`;
}

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload" },
      { status: 400 },
    );
  }

  const parsedPayload = WorkoutPayloadSchema.safeParse(payload);
  if (!parsedPayload.success) {
    const issue = parsedPayload.error.issues[0];
    return NextResponse.json(
      { error: issue ? formatIssue(issue) : "Invalid payload" },
      { status: 400 },
    );
  }
  const parsedData = parsedPayload.data;

  const { data: profile, error: profileError } = await supabase
    .from("users")
    .select("gym_id")
    .eq("id", user.id)
    .single();

  if (profileError || !profile?.gym_id) {
    return NextResponse.json(
      { error: "Authenticated user is not assigned to a gym" },
      { status: 400 },
    );
  }

  if (parsedData.gym_id !== profile.gym_id) {
    return NextResponse.json(
      { error: "Gym mismatch for authenticated user" },
      { status: 403 },
    );
  }

  const { data: workoutId, error: workoutError } = await supabase.rpc(
    "log_workout_with_sets",
    {
      p_gym_id: profile.gym_id,
      p_notes: parsedData.notes,
      p_exercises: parsedData.exercises,
    },
  );

  if (workoutError) {
    if (workoutError.code === "42883") {
      return NextResponse.json(
        {
          error:
            "Database is missing log_workout_with_sets. Apply the latest Supabase migrations.",
        },
        { status: 500 },
      );
    }

    const status = RPC_VALIDATION_ERROR_CODES.has(workoutError.code ?? "")
      ? 400
      : 500;
    return NextResponse.json({ error: workoutError.message }, { status });
  }

  invalidateWorkoutCaches(user.id, profile.gym_id);

  return NextResponse.json({ workout: { id: workoutId } });
}

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { data: workouts, error } = await supabase
    .from("workouts")
    .select(
      `
      id, notes, logged_at,
      exercises (
        id, name,
        sets ( id, set_number, weight_kg, reps, rpe, completed )
      )
    `,
    )
    .eq("user_id", user.id)
    .order("logged_at", { ascending: false })
    .limit(10);

  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ workouts });
}
