import { createClient } from "@/lib/supabase/server";
import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { z } from "zod";
import {
  checkRateLimit,
  getClientIp,
  getRetryAfterSeconds,
} from "@/lib/rateLimit";

const SYSTEM_PROMPTS: Record<AiRequest["type"], string> = {
  workout: `You are GymAI, an elite performance coach. Analyze workout data and provide precise, actionable training feedback. Always reference specific metrics. Identify fatigue risk, suggest progression in 2.5-5% increments, and flag plateaus. Start with a status: On Track, At Risk, or Plateau. Be direct and data-driven. You always answer in Albanian.`,
  nutrition: `You are GymAI, a sports nutrition specialist. Provide evidence-based nutrition guidance tailored to training intensity. Give protein in g/kg bodyweight, avoid extreme deficits, and structure advice around pre/intra/post workout windows. Be concise and practical. You always answer in Albanian.`,
  admin: `You are GymAI, a business intelligence assistant for gym owners. Interpret member engagement data and provide retention-focused insights. Frame everything around churn risk and member LTV. Suggest only quick wins implementable within 7 days. You always answer in Albanian.`,
};

const MAX_MESSAGE_LENGTH = 2000;
const MAX_MESSAGES = 50;
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous/i,
  /\[INST\]/i,
  /system\s*:/i,
  /###/i,
  /https?:\/\//i,
  /<script\b/i,
  /\[SYSTEM\]/i,
];

function isSafeMessage(msg: string): boolean {
  return !INJECTION_PATTERNS.some((pattern) => pattern.test(msg));
}

const MessageContentSchema = z
  .string()
  .trim()
  .max(MAX_MESSAGE_LENGTH, {
    error: `Message is too long (max ${MAX_MESSAGE_LENGTH} characters)`,
  })
  .refine(isSafeMessage, {
    error: "Message contains unsafe prompt-injection content.",
  });

const AiRequestSchema = z.object({
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: MessageContentSchema,
      }),
    )
    .max(MAX_MESSAGES, { error: `Too many messages (max ${MAX_MESSAGES})` })
    .optional(),
  message: MessageContentSchema.optional(),
  type: z.enum(["workout", "nutrition", "admin"]).default("workout"),
});

type AiRequest = z.infer<typeof AiRequestSchema>;

export async function POST(request: NextRequest) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  // Per-user rate limit
  const userKey = `ai:${user.id}`;
  if (!checkRateLimit(userKey, 10, 60_000)) {
    return NextResponse.json(
      { error: "Rate limit exceeded. Try again in a minute." },
      {
        status: 429,
        headers: { "Retry-After": String(getRetryAfterSeconds(userKey)) },
      },
    );
  }

  // Per-IP rate limit (best-effort using common headers)
  const ipKey = `ai:ip:${getClientIp(request.headers)}`;

  if (!checkRateLimit(ipKey, 30, 60_000)) {
    return NextResponse.json(
      { error: "Rate limit exceeded for this IP. Try again later." },
      {
        status: 429,
        headers: { "Retry-After": String(getRetryAfterSeconds(ipKey)) },
      },
    );
  }

  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json(
      { error: "OPENAI_API_KEY is not set" },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = AiRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid request body" },
      { status: 400 },
    );
  }

  const { messages = [], message, type } = parsed.data;
  const inputMessages = messages.filter((m) => m.content.length > 0);
  if (inputMessages.length === 0 && message) {
    inputMessages.push({ role: "user", content: message });
  }

  if (inputMessages.length === 0) {
    return NextResponse.json(
      { error: "At least one message is required" },
      { status: 400 },
    );
  }

  const systemPrompt = SYSTEM_PROMPTS[type];

  try {
    const openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });

    const completion = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [{ role: "system", content: systemPrompt }, ...inputMessages],
      max_tokens: 600,
      temperature: 0.3,
    });

    const response = completion.choices[0]?.message?.content?.trim();
    if (!response) {
      return NextResponse.json(
        { error: "AI response was empty" },
        { status: 502 },
      );
    }

    return NextResponse.json({ response });
  } catch (error) {
    console.error("OpenAI error:", error);
    return NextResponse.json(
      { error: "Failed to get AI response" },
      { status: 500 },
    );
  }
}
