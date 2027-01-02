// Reads one or more photos of the same room (different angles, up to
// MAX_PHOTOS) as a single scan and identifies which of a small,
// room-specific set of systems/appliances are visible across them - used by
// onboarding's room-by-room walkthrough so the user can confirm detected
// items instead of adding everything by hand. Uses the OpenAI platform API
// (Responses API), like ask-assistant does - the photo URLs are handed to
// OpenAI directly (it fetches them itself), the same way ask-assistant
// passes along photos attached to a chat message. Deploy via the Supabase
// dashboard (Edge Functions -> Deploy a new function) or
// `supabase functions deploy scan-room-photo`.
// Requires the OPENAI_API_KEY secret to be set on the project (same one
// ask-assistant uses).
//
// "Enforce JWT Verification" must be turned OFF for this function, since
// Supabase's gateway checks the JWT on the CORS preflight (OPTIONS) request
// too, and browsers never send auth headers on preflight - that check would
// reject the preflight before this code ever runs. Instead, the caller's
// identity is verified manually below using the SUPABASE_URL /
// SUPABASE_ANON_KEY that Supabase automatically injects into every function.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ownPhotoPath } from "../_shared/own-photo.ts";

// The model ask-assistant's llm.ts uses for every request. Duplicated here
// (rather than imported across function folders) the same way this app
// already duplicates tool/category lists between independently deployed
// functions - keep it in sync with MODEL there.
const MODEL = "gpt-6.1-terra";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

// Which categories are worth asking about per room - fixed server-side so a
// modified client can't widen the ask (e.g. to a single-instance category
// like water_heater that's already handled by its own onboarding step, or to
// a category this function was never meant to detect). "appliance" is a
// shared catch-all across every room (brand holds the appliance's own name,
// e.g. "TV", "Refrigerator" - see APPLIANCE_NAMES in the app), not a
// kitchen-only thing.
const ROOM_CATEGORIES: Record<string, string[]> = {
  living_room: ["appliance", "windows", "smoke_detector"],
  kitchen: ["appliance", "sink_faucet", "windows", "smoke_detector"],
  bedroom: ["appliance", "windows", "smoke_detector"],
  bathroom: ["appliance", "toilet", "sink_faucet", "shower_bathtub", "windows"],
  backyard: ["pool", "hot_tub", "deck", "fence", "fire_pit"],
};

const ROOM_LABELS: Record<string, string> = {
  living_room: "living room",
  kitchen: "kitchen",
  bedroom: "bedroom",
  bathroom: "bathroom",
  backyard: "backyard or garden",
};

const CONFIDENCE_LEVELS = ["high", "medium", "low"];
const CONFIDENCE_RANK: Record<string, number> = { high: 3, medium: 2, low: 1 };

type Candidate = { category: string; name: string | null; confidence: string };

// Collapses duplicate "appliance" entries that name the same thing (e.g. the
// same fridge recognized once per angle photo) into one, keeping the highest
// confidence seen. The prompt already tells the model not to double-list an
// item that appears in more than one of this room's photos, but that's not
// guaranteed across images, so this is a deterministic backstop. Every other
// in-scope category has no name to key off, and a repeat there is assumed to
// be a genuinely distinct physical item (e.g. two separate windows) rather
// than a re-listing, since nothing else here distinguishes "the same one
// twice" from "two different ones" - only appliances carry a name to do
// that safely.
function dedupeAppliances(candidates: Candidate[]): Candidate[] {
  const seen = new Map<string, Candidate>();
  const result: Candidate[] = [];
  for (const c of candidates) {
    if (c.category !== "appliance") {
      result.push(c);
      continue;
    }
    const key = (c.name || "").trim().toLowerCase();
    const existing = seen.get(key);
    if (!existing) {
      seen.set(key, c);
      result.push(c);
    } else if (CONFIDENCE_RANK[c.confidence] > CONFIDENCE_RANK[existing.confidence]) {
      existing.confidence = c.confidence;
    }
  }
  return result;
}

// Photos read together in one scan (and one room_scan claim) - a few angles
// of the same room, not a photo per candidate item.
const MAX_PHOTOS = 4;

async function callResponses(openaiKey: string, body: Record<string, unknown>) {
  const resp = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: { "content-type": "application/json", authorization: `Bearer ${openaiKey}` },
    body: JSON.stringify(body),
  });
  if (!resp.ok) throw new Error(`OpenAI API error: ${await resp.text()}`);
  return resp.json();
}

// The visible text of a Responses API result - every output_text part of
// every message item (same extraction ask-assistant/llm.ts does).
// deno-lint-ignore no-explicit-any
function outputText(data: any): string {
  // deno-lint-ignore no-explicit-any
  return (data.output || [])
    // deno-lint-ignore no-explicit-any
    .filter((item: any) => item.type === "message")
    // deno-lint-ignore no-explicit-any
    .flatMap((item: any) => item.content || [])
    // deno-lint-ignore no-explicit-any
    .filter((part: any) => part.type === "output_text")
    // deno-lint-ignore no-explicit-any
    .map((part: any) => part.text)
    .join("");
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS_HEADERS });
  }

  // Room scans have their own AI-use pool (claim_ai_use, migration 0044),
  // separate from "fill" (scan-system-label/scan-warranty-docs) - onboarding
  // alone can call this once per room, which would otherwise burn through the
  // 10-total fill allowance before the user ever scans a real label. A use is
  // claimed up front and handed back below if the scan then fails, so errors
  // don't cost the user one of their scans.
  // deno-lint-ignore no-explicit-any
  let admin: any = null;
  let claimId: string | null = null;

  try {
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i, "");
    const supabaseAuthed = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_ANON_KEY")!,
      { global: { headers: { Authorization: `Bearer ${token}` } } }
    );
    const { data: { user }, error: authError } = await supabaseAuthed.auth.getUser(token);
    if (authError || !user) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const body = await req.json();
    const roomType: unknown = body.roomType;
    const categories = typeof roomType === "string" ? ROOM_CATEGORIES[roomType] : undefined;
    if (!categories) {
      return new Response(JSON.stringify({ error: "roomType is required and must be one of " + Object.keys(ROOM_CATEGORIES).join(", ") }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // `photoUrls` is a few angles of the same room; `photoUrl` (singular) is
    // also accepted for a single photo.
    const photoUrls: string[] = (Array.isArray(body.photoUrls) && body.photoUrls.length > 0 ? body.photoUrls : [body.photoUrl])
      .filter((u: unknown): u is string => typeof u === "string" && u.length > 0)
      .slice(0, MAX_PHOTOS);
    if (photoUrls.length === 0) {
      return new Response(JSON.stringify({ error: "photoUrl is required" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    // Only photos this user uploaded themselves are handed to OpenAI - this
    // only checks that each URL points into the caller's own folder of the
    // photos bucket (same check ask-assistant does for attached photos);
    // OpenAI fetches the URLs itself, this function never does.
    if (photoUrls.some((u) => ownPhotoPath(u, user.id) === null)) {
      return new Response(JSON.stringify({ error: "Invalid photo" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) throw new Error("OPENAI_API_KEY is not configured");

    admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: claim, error: claimError } = await admin.rpc("claim_ai_use", { p_user_id: user.id, p_kind: "room_scan" });
    if (claimError) throw new Error(`Could not check your plan: ${claimError.message}`);
    if (!claim.allowed) {
      return new Response(
        JSON.stringify({
          error: `You've used all ${claim.limit} free room scans.`,
          code: "limit_reached",
          kind: "room_scan",
          limit: claim.limit,
          resetsAt: claim.resetsAt,
        }),
        { status: 429, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }
    claimId = claim.claimId ?? null;

    const roomLabel = ROOM_LABELS[roomType as string];
    const subject = photoUrls.length > 1
      ? `${photoUrls.length} photos of the same home's ${roomLabel}, taken from different angles - they likely overlap, showing some of the same things more than once`
      : `a photo of a home's ${roomLabel}`;
    const prompt = `You are looking at ${subject}. Identify visible items that belong to ONLY these categories: ${JSON.stringify(categories)}.

For "appliance", "name" is what the appliance actually is (e.g. "TV", "Refrigerator", "Dishwasher", "Microwave", "Washer", "Dryer"). For every other category, "name" should be null - they don't need one.

Respond with ONLY a JSON array, no other text, in this exact shape:
[{"category": one of ${JSON.stringify(categories)}, "name": string or null, "confidence": one of ${JSON.stringify(CONFIDENCE_LEVELS)}}]

Rules:
- Only include items you can actually see. Do not invent or assume items that aren't visible.
- If there are multiple of the same kind of item (e.g. two windows), include one entry per item - but if multiple photos show the same physical item from different angles, list it only once, not once per photo.
- "confidence" is your own best honest assessment of how sure you are this item is really there and correctly categorized.
- If nothing in scope is visible, respond with exactly: []`;

    const aiData = await callResponses(openaiKey, {
      model: MODEL,
      max_output_tokens: 1024,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: prompt },
            ...photoUrls.map((url) => ({ type: "input_image", image_url: url })),
          ],
        },
      ],
    });

    const text = outputText(aiData);
    if (!text) throw new Error("No response from AI");

    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      const match = text.match(/\[[\s\S]*\]/);
      if (!match) throw new Error("Could not parse AI response");
      parsed = JSON.parse(match[0]);
    }

    const candidates = dedupeAppliances(
      (Array.isArray(parsed) ? parsed : [])
        .filter((c): c is { category: unknown; name: unknown; confidence: unknown } => c && typeof c === "object")
        .filter((c) => typeof c.category === "string" && categories.includes(c.category))
        .map((c) => ({
          category: c.category as string,
          name: typeof c.name === "string" && c.name.trim() ? c.name.trim() : null,
          confidence: CONFIDENCE_LEVELS.includes(c.confidence as string) ? (c.confidence as string) : "low",
        }))
    );

    return new Response(JSON.stringify({ candidates }), {
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (err) {
    if (admin && claimId) await admin.from("ai_usage").delete().eq("id", claimId);
    console.error("scan-room-photo failed:", err instanceof Error ? err.stack || err.message : err);
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
});
