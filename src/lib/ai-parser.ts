import { workloadInputSchema } from "@/lib/schemas";
import type { WorkloadInput } from "@/lib/types";

export interface ParseWorkloadResult {
  workload: WorkloadInput;
  source: "huggingface" | "gemini" | "rule-based-fallback";
  model: string;
  explanation: string;
}

const SYSTEM_INSTRUCTIONS = `You are a cloud workload extractor for ABES CloudWise.
Convert the user's plain-English workload description into STRICT JSON with ONLY these keys:
{
  "name": string (2-60 chars),
  "description": string,
  "users": integer (1-1000000),
  "hourlyRps": array of EXACTLY 24 non-negative numbers (00:00 to 23:00),
  "storageGb": number (>= 0),
  "dataOutGb": number (>= 0),
  "needsOsControl": boolean,
  "dataMustStayOnCampus": boolean,
  "sharedWithPartnerInstitutions": boolean,
  "preferredVmSize": "auto"
}
Return ONLY valid JSON with no markdown fences or commentary.`;

function extractJsonObject(text: string): unknown | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : text.trim();
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1));
  } catch {
    return null;
  }
}

async function tryHuggingFace(prompt: string): Promise<ParseWorkloadResult | null> {
  const token = process.env.HF_API_TOKEN?.trim();
  if (!token) return null;
  const model =
    process.env.HF_MODEL_ID?.trim() || "mistralai/Mistral-7B-Instruct-v0.3";

  try {
    const res = await fetch(
      `https://router.huggingface.co/hf-inference/models/${encodeURIComponent(model).replace(/%2F/g, "/")}/v1/chat/completions`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: "system", content: SYSTEM_INSTRUCTIONS },
            { role: "user", content: prompt },
          ],
          temperature: 0.2,
          max_tokens: 512,
        }),
        signal: AbortSignal.timeout(12_000),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content !== "string") return null;

    const json = extractJsonObject(content);
    const validated = workloadInputSchema.safeParse(json);
    if (!validated.success) return null;

    return {
      workload: validated.data,
      source: "huggingface",
      model,
      explanation: `Parsed using free Hugging Face model (${model}). Please review the curve and values before saving.`,
    };
  } catch {
    return null;
  }
}

async function tryGemini(prompt: string): Promise<ParseWorkloadResult | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  const model = "gemini-2.0-flash";

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [
            {
              role: "user",
              parts: [{ text: `${SYSTEM_INSTRUCTIONS}\n\nWorkload:\n${prompt}` }],
            },
          ],
          generationConfig: {
            temperature: 0.2,
            responseMimeType: "application/json",
          },
        }),
        signal: AbortSignal.timeout(12_000),
      }
    );

    if (!res.ok) return null;
    const data = await res.json();
    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (typeof text !== "string") return null;

    const json = extractJsonObject(text);
    const validated = workloadInputSchema.safeParse(json);
    if (!validated.success) return null;

    return {
      workload: validated.data,
      source: "gemini",
      model,
      explanation: `Parsed using Google AI Studio free tier (${model}). Review and adjust any estimate before saving.`,
    };
  } catch {
    return null;
  }
}

/**
 * Deterministic natural-language parser used when no free AI key is configured
 * (or when an external API times out). Transparently labeled in the UI.
 */
function parseWithRuleFallback(prompt: string): ParseWorkloadResult {
  const lower = prompt.toLowerCase();

  // Extract users (allows 0-2 descriptor words like "1200 hostel students")
  let users = 500;
  const userMatch = lower.match(
    /(\d[\d,]*)\s*(k)?\s+(?:[a-z]+\s+){0,2}(?:users?|students?|employees?|staff|seats?|members?|customers?|people)\b/i
  );
  if (userMatch) {
    const rawNum = Number(userMatch[1].replace(/,/g, ""));
    users = userMatch[2] ? rawNum * 1000 : rawNum;
  }
  users = Math.max(1, Math.min(500_000, Math.round(users)));

  // Extract storage TB/GB
  let storageGb = 250;
  const storageMatch = lower.match(
    /(\d[\d.,]*)\s*(tb|gb)\s*(?:of\s+)?(?:storage|data|disk|files|pdfs?|videos?|images?|backups?|database|db)?/i
  );
  if (storageMatch) {
    const val = Number(storageMatch[1].replace(/,/g, ""));
    storageGb =
      storageMatch[2].toLowerCase() === "tb" ? Math.round(val * 1000) : val;
  }

  // Extract egress/transfer out
  let dataOutGb = Math.round(storageGb * 0.6);
  const egressMatch = lower.match(
    /(\d[\d.,]*)\s*(tb|gb)\s*(?:egress|transfer|bandwidth|outbound|data[- ]?out|traffic)/i
  );
  if (egressMatch) {
    const val = Number(egressMatch[1].replace(/,/g, ""));
    dataOutGb =
      egressMatch[2].toLowerCase() === "tb" ? Math.round(val * 1000) : val;
  }

  // Extract explicit peak RPS if mentioned
  let peakRps = Math.max(40, Math.round(users * 0.16));
  const rpsMatch = lower.match(/(\d[\d,]*)\s*(?:req(?:uests?)?\/s|rps)/i);
  if (rpsMatch) {
    peakRps = Math.max(10, Number(rpsMatch[1].replace(/,/g, "")));
  }

  // Flags
  const needsOsControl =
    /\b(root|ssh|kernel|docker|linux|custom os|os[- ]level|os control|gpu|daemon|ffmpeg|self[- ]host)\b/i.test(
      prompt
    );
  const dataMustStayOnCampus =
    /\b(on[- ]?campus|on[- ]?prem(?:ise)?|local server|residency|grades|compliance|sensitive|stay inside|private)\b/i.test(
      prompt
    );
  const sharedWithPartnerInstitutions =
    /\b(partner|consortium|aktu|multiple colleges|inter[- ]?college|shared campus|other institutes|university network)\b/i.test(
      prompt
    );

  // Pick a realistic 24-hour shape
  let shape: number[];
  let shapeName = "Balanced Daytime";
  if (/\b(food|delivery|lunch|dinner|meal|restaurant|hostel)\b/i.test(prompt)) {
    shapeName = "Mealtime Twin-Peak";
    shape = [
      0.18, 0.08, 0.04, 0.02, 0.02, 0.03, 0.06, 0.12, 0.16, 0.15, 0.18, 0.36,
      0.78, 0.9, 0.42, 0.24, 0.28, 0.38, 0.68, 1.0, 0.94, 0.72, 0.5, 0.3,
    ];
  } else if (
    /\b(exam|result|hackathon|ticket|registration|deadline|spike|flash|surge)\b/i.test(
      prompt
    )
  ) {
    shapeName = "Sharp Event Spike";
    shape = [
      0.04, 0.03, 0.02, 0.02, 0.02, 0.03, 0.05, 0.09, 0.16, 0.48, 0.34, 0.22,
      0.2, 0.32, 0.62, 0.52, 0.72, 1.0, 0.84, 0.36, 0.16, 0.1, 0.07, 0.05,
    ];
  } else if (/\b(24x7|steady|constant|iot|telemetry|sensor|flat)\b/i.test(prompt)) {
    shapeName = "Steady 24x7";
    shape = [
      0.78, 0.76, 0.75, 0.74, 0.76, 0.8, 0.86, 0.92, 0.96, 1.0, 0.98, 0.97,
      0.95, 0.96, 0.98, 0.97, 0.94, 0.9, 0.88, 0.86, 0.84, 0.82, 0.8, 0.79,
    ];
  } else if (/\b(erp|college|campus|attendance|school|portal|office|crm)\b/i.test(prompt)) {
    shapeName = "Campus Working Hours";
    shape = [
      0.04, 0.02, 0.02, 0.01, 0.02, 0.06, 0.14, 0.3, 0.74, 0.92, 0.7, 0.6,
      0.48, 0.66, 0.86, 1.0, 0.76, 0.48, 0.34, 0.26, 0.2, 0.14, 0.09, 0.05,
    ];
  } else {
    shape = [
      0.12, 0.08, 0.05, 0.04, 0.04, 0.08, 0.18, 0.34, 0.55, 0.72, 0.82, 0.86,
      0.76, 0.8, 0.88, 0.92, 0.96, 1.0, 0.88, 0.72, 0.56, 0.4, 0.26, 0.18,
    ];
  }

  const hourlyRps = shape.map((f) => Math.max(1, Math.round(f * peakRps)));

  // Generate clean short title
  const words = prompt
    .replace(/[^\w\s-]/g, " ")
    .trim()
    .split(/\s+/)
    .slice(0, 5)
    .join(" ");
  const name = (words.length >= 3 ? words : "Parsed Startup Workload")
    .slice(0, 60)
    .replace(/\b\w/g, (c) => c.toUpperCase());

  return {
    workload: {
      name,
      description: prompt.slice(0, 380),
      users,
      hourlyRps,
      storageGb: Math.max(0, storageGb),
      dataOutGb: Math.max(0, dataOutGb),
      needsOsControl,
      dataMustStayOnCampus,
      sharedWithPartnerInstitutions,
      preferredVmSize: "auto",
    },
    source: "rule-based-fallback",
    model: "cloudwise-local-extractor-v1",
    explanation: `Parsed locally (${shapeName} curve, peak ${peakRps} req/s). Add HF_API_TOKEN or GEMINI_API_KEY in env to enable live LLM parsing.`,
  };
}

export async function parseWorkloadDescription(
  prompt: string
): Promise<ParseWorkloadResult> {
  const hf = await tryHuggingFace(prompt);
  if (hf) return hf;

  const gemini = await tryGemini(prompt);
  if (gemini) return gemini;

  return parseWithRuleFallback(prompt);
}
