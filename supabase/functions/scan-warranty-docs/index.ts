// Reads photo(s) of a receipt and/or warranty certificate — each can be
// multiple pages — and extracts the purchase date and every distinct
// warranty coverage stated (e.g. "Parts" vs. "Labor" vs. "Compressor" on an
// HVAC warranty card) using the OpenAI platform API's vision support. If no
// warranty info is found on either document at all, falls back to a
// best-effort web search for the manufacturer's typical warranty period —
// returned as a single warranty entry flagged `estimated: true`, since it's
// a guess from the internet rather than something the user's own documents
// actually say. Deploy via the Supabase dashboard (Edge Functions -> Deploy
// a new function) or `supabase functions deploy scan-warranty-docs`.
// Requires the OPENAI_API_KEY secret to be set on the project (same one
// ask-assistant and scan-system-label use).
//
// "Enforce JWT Verification" must be turned OFF for this function, for the
// same CORS-preflight reason documented in scan-system-label/index.ts.

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { ownPhotoPath } from "../_shared/own-photo.ts";

// The model ask-assistant's llm.ts uses for every request. Duplicated here
// (rather than imported across function folders) the same way this app
// already duplicates tool/category lists between independently deployed
// functions - keep it in sync with MODEL there.
const MODEL = "gpt-6.1-terra";

// Receipt and warranty pages read together in one scan. A request with more is
// refused rather than cut short, so no page is silently ignored.
const MAX_PHOTOS = 10;

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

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
// every message item (same extraction ask-assistant/llm.ts does; a
// web_search_call item, if any, is a different item type and is skipped).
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

function parseJsonObject(text: string): Record<string, unknown> {
  try {
    return JSON.parse(text);
  } catch {
    const match = text.match(/\{[\s\S]*\}/);
    if (!match) throw new Error("Could not parse AI response");
    return JSON.parse(match[0]);
  }
}

// Simple UTC month-add — the dates involved are calendar dates (no time
// component), so UTC avoids any local-timezone day-shift surprises.
function addMonths(dateStr: string, months: number): string | null {
  const d = new Date(`${dateStr}T00:00:00Z`);
  if (isNaN(d.getTime())) return null;
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

// Best-effort: web-searches for the manufacturer's typical warranty length
// for this brand/model. Returns null (never throws) on any failure, since
// this is a fallback on top of the core document scan, not a hard
// requirement.
async function estimateWarrantyMonths(openaiKey: string, brand: string, model: string, category: string | null) {
  try {
    const prompt = `Search the web for the manufacturer's standard/typical warranty period for this exact product:
Brand: ${brand}
Model: ${model}
Category: ${category || "unknown"}

Reply with ONLY a JSON object, no other text: {"warrantyDurationMonths": number or null}
If multiple warranty tiers exist (e.g. parts vs. labor), use the longest one commonly advertised. Use null if you cannot find a specific, confident answer for this exact brand and model — do not guess.`;

    const searchData = await callResponses(openaiKey, {
      model: MODEL,
      max_output_tokens: 300,
      tools: [{ type: "web_search" }],
      max_tool_calls: 3,
      input: prompt,
    });

    const parsed = parseJsonObject(outputText(searchData));
    const months = Number(parsed.warrantyDurationMonths);
    return Number.isFinite(months) && months > 0 ? Math.round(months) : null;
  } catch {
    return null;
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: CORS_HEADERS });
  }

  // The Free plan gets 10 AI auto-fills in total, shared with
  // scan-system-label. The count lives in the database (claim_ai_use,
  // migration 0031) so it can't be bypassed from the app; paid plans come back
  // as unlimited. A use is claimed up front and handed back below if the scan
  // then fails, so errors don't cost the user one of their auto-fills.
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

    const { receiptPhotoUrls, warrantyPhotoUrls, brand, model, category, purchaseDate: givenPurchaseDate } = await req.json();
    const receiptUrls: string[] = Array.isArray(receiptPhotoUrls) ? receiptPhotoUrls : [];
    const warrantyUrls: string[] = Array.isArray(warrantyPhotoUrls) ? warrantyPhotoUrls : [];
    if (receiptUrls.length === 0 && warrantyUrls.length === 0) {
      return new Response(JSON.stringify({ error: "receiptPhotoUrls or warrantyPhotoUrls is required" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    if (receiptUrls.length + warrantyUrls.length > MAX_PHOTOS) {
      return new Response(JSON.stringify({ error: `At most ${MAX_PHOTOS} photos can be read at once.` }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }
    // Only photos this user uploaded themselves are handed to OpenAI - this
    // only checks that each URL points into the caller's own folder of the
    // photos bucket (same check ask-assistant does for attached photos);
    // OpenAI fetches the URLs itself, this function never does.
    const allUrls = [...receiptUrls, ...warrantyUrls];
    if (allUrls.some((u) => ownPhotoPath(u, user.id) === null)) {
      return new Response(JSON.stringify({ error: "Invalid photo" }), {
        status: 400,
        headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
      });
    }

    const openaiKey = Deno.env.get("OPENAI_API_KEY");
    if (!openaiKey) throw new Error("OPENAI_API_KEY is not configured");

    admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);
    const { data: claim, error: claimError } = await admin.rpc("claim_ai_use", { p_user_id: user.id, p_kind: "fill" });
    if (claimError) throw new Error(`Could not check your plan: ${claimError.message}`);
    if (!claim.allowed) {
      return new Response(
        JSON.stringify({
          error: `You've used all ${claim.limit} free AI auto-fills.`,
          code: "limit_reached",
          kind: "fill",
          limit: claim.limit,
          resetsAt: claim.resetsAt,
        }),
        { status: 429, headers: { ...CORS_HEADERS, "Content-Type": "application/json" } }
      );
    }
    claimId = claim.claimId ?? null;

    const pageWord = (n: number) => (n === 1 ? "page" : "pages");
    const docsDescription =
      receiptUrls.length && warrantyUrls.length
        ? `a purchase receipt (first ${receiptUrls.length} ${pageWord(receiptUrls.length)}) and a warranty certificate (remaining ${warrantyUrls.length} ${pageWord(warrantyUrls.length)})`
        : receiptUrls.length
          ? `a purchase receipt (${receiptUrls.length} ${pageWord(receiptUrls.length)})`
          : `a warranty certificate (${warrantyUrls.length} ${pageWord(warrantyUrls.length)})`;

    const prompt = `You are reading photo(s) of ${docsDescription} for a home system or appliance. Extract only what is actually legible. Respond with ONLY a JSON object, no other text, in this exact shape:
{"purchaseDate": string or null, "purchasePrice": number or null, "warranties": [{"type": string, "expirationDate": string or null, "durationMonths": number or null, "startDate": string or null}]}

Rules:
- "purchaseDate": the date of purchase/sale shown on the receipt, as YYYY-MM-DD. Null if not visible.
- "purchasePrice": the final total amount paid shown on the receipt (including tax, if itemized separately from the subtotal) — a plain number, no currency symbol or commas (e.g. 429.99). Use the overall receipt total, not an individual line item, unless the receipt is only for this single item. Null if not visible.
- "warranties": one array entry per DISTINCT warranty coverage mentioned anywhere in the document(s) — e.g. a card listing "5 Year Parts / 1 Year Labor" is TWO entries, not one. If only one undifferentiated warranty is stated, that's a single entry. If no warranty is mentioned at all, use an empty array.
- Each entry's "type" is a short label for that specific coverage (e.g. "Parts", "Labor", "Compressor", "Manufacturer", "Extended", or "Standard" if the document doesn't name it).
- Each entry's "expirationDate": an absolute date that coverage expires, as YYYY-MM-DD, ONLY if explicitly printed. Null otherwise.
- Each entry's "durationMonths": if a LENGTH is stated for that coverage (e.g. "5 years", "90 days", "12 months") but no absolute expiration date is printed for it, convert it to a whole number of months. Null otherwise.
- Each entry's "startDate": the date that coverage begins, as YYYY-MM-DD, only if stated and different from the purchase date. Null otherwise.
- Do not guess or invent values — omit a field (use null) rather than estimate anything not clearly legible.`;

    const aiData = await callResponses(openaiKey, {
      model: MODEL,
      max_output_tokens: 600,
      input: [
        {
          role: "user",
          content: [
            { type: "input_text", text: prompt },
            ...allUrls.map((url) => ({ type: "input_image", image_url: url })),
          ],
        },
      ],
    });

    const text = outputText(aiData);
    if (!text) throw new Error("No response from AI");
    const parsed = parseJsonObject(text);

    const purchaseDate = typeof parsed.purchaseDate === "string" ? parsed.purchaseDate : null;
    const purchasePriceNum = Number(parsed.purchasePrice);
    const purchasePrice = Number.isFinite(purchasePriceNum) && purchasePriceNum > 0 ? purchasePriceNum : null;
    const rawWarranties = Array.isArray(parsed.warranties) ? parsed.warranties : [];

    type WarrantyEntry = { type: string; expirationDate: string; estimated: boolean; durationMonths?: number };
    const warranties: WarrantyEntry[] = [];
    for (const w of rawWarranties as Record<string, unknown>[]) {
      const type = typeof w.type === "string" && w.type.trim() ? w.type.trim() : "Standard";
      const durationMonths = Number.isFinite(Number(w.durationMonths)) ? Math.round(Number(w.durationMonths)) : null;
      const startDate = typeof w.startDate === "string" ? w.startDate : null;
      let expirationDate = typeof w.expirationDate === "string" ? w.expirationDate : null;
      if (!expirationDate && durationMonths) {
        const base = startDate || purchaseDate || givenPurchaseDate || null;
        if (base) expirationDate = addMonths(base, durationMonths);
      }
      if (expirationDate) warranties.push({ type, expirationDate, estimated: false });
    }

    // No warranty info found on either document at all — fall back to a
    // web-search estimate of this product's typical warranty length, if we
    // know what it is. Always flagged `estimated: true` so callers never
    // mistake a guess for something the documents actually said.
    if (warranties.length === 0 && brand && model) {
      const months = await estimateWarrantyMonths(openaiKey, brand, model, category || null);
      const base = purchaseDate || givenPurchaseDate || null;
      const estimatedExpiration = months && base ? addMonths(base, months) : null;
      if (estimatedExpiration) {
        warranties.push({ type: "Estimated", expirationDate: estimatedExpiration, durationMonths: months ?? undefined, estimated: true });
      }
    }

    return new Response(JSON.stringify({ purchaseDate, purchasePrice, warranties }), {
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  } catch (err) {
    if (admin && claimId) await admin.from("ai_usage").delete().eq("id", claimId);
    console.error("scan-warranty-docs failed:", err instanceof Error ? err.stack || err.message : err);
    return new Response(JSON.stringify({ error: err instanceof Error ? err.message : "Unknown error" }), {
      status: 500,
      headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
    });
  }
});
