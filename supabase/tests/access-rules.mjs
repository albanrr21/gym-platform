// Attacks the database as a member of one gym, to check the access rules.
// Needs Docker and Node.js. Run: pnpm test:rules
//
// It starts an empty Postgres in Docker, loads every file in supabase/migrations
// and the two sample gyms, adds three members, and removes it all afterwards.
// Ana and Arben are in Elite Gym, Bora is in Premium Gym.
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";

const folder = new URL("..", import.meta.url);
const read = (path) => readFileSync(new URL(path, folder), "utf8");
const name = `gym-access-rules-${process.pid}`;
const docker = (args, input) =>
  execFileSync("docker", args, {
    input,
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
  });
const sql = (text) =>
  docker(
    ["exec", "-i", name, "psql", "-qAtU", "postgres", "-v", "ON_ERROR_STOP=1"],
    text,
  );

const ELITE = "8d87eaa7-a611-4eb5-a2d7-6c0573e11bef";
const PREMIUM = "8d87eaa7-a611-4eb5-a2d7-6c0573e11bff";
const ana = {
  id: "a1000000-0000-4000-8000-000000000001",
  workout: "a1000000-0000-4000-8000-0000000000aa",
  exercise: "a1000000-0000-4000-8000-0000000000ee",
};
const arben = {
  id: "a2000000-0000-4000-8000-000000000002",
  workout: "a2000000-0000-4000-8000-0000000000aa",
  exercise: "a2000000-0000-4000-8000-0000000000ee",
};
const bora = {
  id: "b1000000-0000-4000-8000-000000000001",
  workout: "b1000000-0000-4000-8000-0000000000aa",
  exercise: "b1000000-0000-4000-8000-0000000000ee",
};

// The parts of Supabase that the migrations and rules need
const supabase = `
  create role anon; create role authenticated; create role service_role bypassrls;
  create schema auth;
  create table auth.users (id uuid primary key, raw_user_meta_data jsonb);
  create function auth.uid() returns uuid language sql stable as
    $$ select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid $$;
  grant usage on schema public, auth to anon, authenticated, service_role;
  alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
  alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
`;

const member = (person, fullName, gym, weight) => `
  insert into auth.users values ('${person.id}', '{"full_name": "${fullName}", "gym_id": "${gym}"}');
  insert into workouts (id, gym_id, user_id) values ('${person.workout}', '${gym}', '${person.id}');
  insert into exercises (id, gym_id, workout_id, name) values ('${person.exercise}', '${gym}', '${person.workout}', 'Squat');
  insert into sets (gym_id, exercise_id, set_number, weight_kg, reps, completed) values ('${gym}', '${person.exercise}', 1, ${weight}, 5, true);
  insert into ai_reports (gym_id, user_id, report_type, payload) values ('${gym}', '${person.id}', 'fatigue', '{}');
`;

// Runs one command as a member (or logged out), undoes it, and says how many rows it reached.
const attempt = `
  create schema test;
  create function test.attempt(who text, command text) returns text language plpgsql as $$
  declare
    reached int;
  begin
    perform set_config('request.jwt.claims', case when who = '' then '' else json_build_object('sub', who)::text end, true);
    perform set_config('role', case when who = '' then 'anon' else 'authenticated' end, true);
    execute command;
    get diagnostics reached = row_count;
    raise exception 'reached %', reached;
  exception
    when insufficient_privilege then return 'refused';
    when others then return sqlerrm;
  end $$;
`;

const ME = `id = '${ana.id}'`;
const newWorkout = (gym, person) =>
  `insert into workouts (gym_id, user_id) values ('${gym}', '${person.id}')`;
const newExercise = (gym, person) =>
  `insert into exercises (gym_id, workout_id, name) values ('${gym}', '${person.workout}', 'Row')`;
const newSet = (gym, person) =>
  `insert into sets (gym_id, exercise_id, set_number) values ('${gym}', '${person.exercise}', 2)`;
const newReport = (gym, person) =>
  `insert into ai_reports (gym_id, user_id, report_type, payload) values ('${gym}', '${person.id}', 'fatigue', '{}')`;

// Ana does all of these. None of them may reach a single row.
const attacks = [
  ["change own gym", `update users set gym_id = '${PREMIUM}' where ${ME}`],
  ["make herself admin", `update users set role = 'admin' where ${ME}`],
  [
    "add a profile",
    `insert into users (id, gym_id) values (gen_random_uuid(), '${PREMIUM}')`,
  ],
  ["delete own profile", `delete from users where ${ME}`],
  ["read other profiles", `select * from users where id <> '${ana.id}'`],
  ["edit a gym", "update gyms set name = 'x'"],
  ["add a workout in another gym", newWorkout(PREMIUM, ana)],
  [
    "move own workout to another gym",
    `update workouts set gym_id = '${PREMIUM}' where id = '${ana.workout}'`,
  ],
  [
    "give own workout to someone else",
    `update workouts set user_id = '${arben.id}' where id = '${ana.workout}'`,
  ],
  [
    "move own exercise to another workout",
    `update exercises set workout_id = '${arben.workout}' where id = '${ana.exercise}'`,
  ],
  [
    "read another gym's saved leaderboard",
    `select * from leaderboard_snapshots where gym_id = '${PREMIUM}'`,
  ],
  [
    "see another gym on the leaderboard",
    "select * from gym_leaderboard() where full_name = 'Bora'",
  ],
  ...[
    ["same gym", arben, ELITE],
    ["other gym", bora, PREMIUM],
  ].flatMap(([where, person, gym]) => [
    [
      `rename a member, ${where}`,
      `update users set full_name = 'x' where id = '${person.id}'`,
    ],
    [
      `read a workout, ${where}`,
      `select * from workouts where id = '${person.workout}'`,
    ],
    [
      `edit a workout, ${where}`,
      `update workouts set notes = 'x' where id = '${person.workout}'`,
    ],
    [
      `delete a workout, ${where}`,
      `delete from workouts where id = '${person.workout}'`,
    ],
    [`add a workout for a member, ${where}`, newWorkout(gym, person)],
    [
      `read an exercise, ${where}`,
      `select * from exercises where id = '${person.exercise}'`,
    ],
    [
      `edit an exercise, ${where}`,
      `update exercises set name = 'x' where id = '${person.exercise}'`,
    ],
    [
      `delete an exercise, ${where}`,
      `delete from exercises where id = '${person.exercise}'`,
    ],
    [`add an exercise, ${where}`, newExercise(gym, person)],
    [
      `read sets, ${where}`,
      `select * from sets where exercise_id = '${person.exercise}'`,
    ],
    [
      `edit sets, ${where}`,
      `update sets set reps = 1 where exercise_id = '${person.exercise}'`,
    ],
    [
      `delete sets, ${where}`,
      `delete from sets where exercise_id = '${person.exercise}'`,
    ],
    [`add a set, ${where}`, newSet(gym, person)],
    [
      `read an AI report, ${where}`,
      `select * from ai_reports where user_id = '${person.id}'`,
    ],
    [
      `edit an AI report, ${where}`,
      `update ai_reports set payload = '{}' where user_id = '${person.id}'`,
    ],
    [`add an AI report, ${where}`, newReport(gym, person)],
  ]),
].map(([what, command]) => [what, ana.id, command]);

// Without logging in, only the list of gyms can be read.
for (const table of [
  "users",
  "workouts",
  "exercises",
  "sets",
  "ai_reports",
  "leaderboard_snapshots",
  "gym_leaderboard()",
])
  attacks.push([`read ${table}, not logged in`, "", `select * from ${table}`]);

// Normal use. Each of these must reach at least one row.
const normal = [
  ["read own profile", `select * from users where ${ME}`],
  ["change own name", `update users set full_name = 'Ana K' where ${ME}`],
  [
    "read own workout",
    `select * from workouts w join exercises e on e.workout_id = w.id join sets s on s.exercise_id = e.id`,
  ],
  ["add a workout", newWorkout(ELITE, ana)],
  ["add an exercise", newExercise(ELITE, ana)],
  ["add a set", newSet(ELITE, ana)],
  [
    "edit own set",
    `update sets set reps = 6 where exercise_id = '${ana.exercise}'`,
  ],
  ["delete own workout", `delete from workouts where id = '${ana.workout}'`],
  ["add own AI report", newReport(ELITE, ana)],
  ["read own AI report", "select * from ai_reports"],
  ["read own gym's saved leaderboard", "select * from leaderboard_snapshots"],
  [
    "see own gym on the leaderboard",
    "select * from gym_leaderboard() where full_name = 'Arben'",
  ],
].map(([what, command]) => [what, ana.id, command]);
normal.push(["read gyms, not logged in", "", "select * from gyms"]);

const quote = (text) => `'${text.replaceAll("'", "''")}'`;
const run = (list) =>
  sql(
    list
      .map(
        ([, who, command]) =>
          `select test.attempt('${who}', ${quote(command)});`,
      )
      .join("\n"),
  )
    .trim()
    .split("\n");

try {
  docker([
    "run",
    "-d",
    "--rm",
    "--name",
    name,
    "-e",
    "POSTGRES_HOST_AUTH_METHOD=trust",
    "--network",
    "none",
    "postgres:17-alpine",
  ]);
  // Postgres restarts once while it sets itself up, so wait for the network port of the final start.
  for (let i = 0; ; i++) {
    try {
      docker([
        "exec",
        name,
        "pg_isready",
        "-q",
        "-h",
        "127.0.0.1",
        "-U",
        "postgres",
      ]);
      break;
    } catch (error) {
      if (i === 60) throw error;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 500);
    }
  }

  const files = readdirSync(new URL("migrations", folder))
    .filter((file) => file.endsWith(".sql"))
    .sort();
  sql(
    [
      "set client_min_messages = warning;",
      supabase,
      ...files.map((file) => read(`migrations/${file}`)),
      read("seed.sql"),
      member(ana, "Ana", ELITE, 100),
      member(arben, "Arben", ELITE, 60),
      member(bora, "Bora", PREMIUM, 200),
      `insert into leaderboard_snapshots (gym_id, snapshot_date, type, data) values ('${ELITE}', now(), 'volume', '{}'), ('${PREMIUM}', now(), 'volume', '{}');`,
      attempt,
    ].join("\n"),
  );

  const blocked = run(attacks).map(
    (result) => result === "refused" || result === "reached 0",
  );
  const worked = run(normal).map((result) => /^reached [1-9]/.test(result));
  attacks.forEach(
    ([what], i) => blocked[i] || console.log(`NOT BLOCKED: ${what}`),
  );
  normal.forEach(
    ([what], i) => worked[i] || console.log(`DOESN'T WORK: ${what}`),
  );
  console.log(
    `${blocked.filter(Boolean).length} of ${attacks.length} attacks blocked`,
  );
  console.log(
    `${worked.filter(Boolean).length} of ${normal.length} normal actions work`,
  );
  if (blocked.includes(false) || worked.includes(false)) process.exitCode = 1;
} catch (error) {
  console.error(error.stderr || error.message);
  process.exitCode = 1;
} finally {
  try {
    docker(["rm", "-f", "-v", name]);
  } catch {}
}
