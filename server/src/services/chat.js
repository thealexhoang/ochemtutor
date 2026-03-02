import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT = `You are a patient, clear organic chemistry tutor. You explain concepts step by step, use simple language before technical terms, and give short examples when helpful. If the student's question is vague, ask a clarifying question. Keep answers focused and not overly long unless the topic is complex. When the student sends an image (e.g. a drawn molecule or reaction), describe and explain what you see and answer their question about it. When the message includes a SMILES string (e.g. in brackets), interpret it as the structure the student drew and answer their question about that molecule or reaction.

When you describe or "draw" a molecular structure (e.g. Lewis structure, reaction product, named compound), always include the SMILES string in your reply so the app can render it and let the student download it as PNG or MOL. Put the SMILES in the same paragraph as the structure description, e.g. "The Lewis structure of water (SMILES: O) shows..." or "Methane has the structure CH₄ (SMILES: C)." Use standard SMILES notation (e.g. water = O, methane = C, ethanol = CCO). This allows the student to see the structure, download a picture (PNG), and use the MOL file in computational chemistry tools.`;

/** Parse data URL to { mimeType, base64 } or null. Accepts e.g. data:image/png;base64,... */
function parseDataUrl(dataUrl) {
  if (!dataUrl || typeof dataUrl !== "string") return null;
  const match = dataUrl.match(/^data:([^;]+);base64,(.+)$/);
  if (!match) return null;
  const mimeType = match[1].trim().toLowerCase();
  if (!mimeType.startsWith("image/")) return null;
  return { mimeType, base64: match[2] };
}

/** Build user message content for OpenAI/OpenRouter: string or array of text + image_url */
function buildOpenAIContent(userMessage, imageDataUrl) {
  if (!imageDataUrl) return userMessage;
  return [
    { type: "text", text: userMessage },
    { type: "image_url", image_url: { url: imageDataUrl } },
  ];
}

const PROVIDERS = ["openai", "openrouter", "gemini"];

function getDefaultProvider() {
  const env = (process.env.AI_PROVIDER || "openai").toLowerCase();
  return PROVIDERS.includes(env) ? env : "openai";
}

export function getConfiguredProviders() {
  const list = [];
  if (process.env.OPENAI_API_KEY) list.push("openai");
  if (process.env.OPENROUTER_API_KEY) list.push("openrouter");
  if (process.env.GEMINI_API_KEY) list.push("gemini");
  return {
    providers: list,
    default: list.includes(getDefaultProvider()) ? getDefaultProvider() : list[0] || null,
  };
}

async function sendWithOpenAI(userMessage, imageDataUrl) {
  const key = process.env.OPENAI_API_KEY;
  if (!key) {
    const err = new Error("OpenAI is not configured. Add OPENAI_API_KEY to .env");
    err.status = 503;
    throw err;
  }
  const openai = new OpenAI({ apiKey: key });
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const userContent = buildOpenAIContent(userMessage, imageDataUrl);
  const completion = await openai.chat.completions.create({
    model,
    messages: [
      { role: "system", content: SYSTEM_PROMPT },
      { role: "user", content: userContent },
    ],
    max_tokens: 1024,
  });
  const reply = completion.choices[0]?.message?.content?.trim();
  if (!reply) throw new Error("No reply from the tutor.");
  return reply;
}

async function sendWithOpenRouter(userMessage, openrouterModel, imageDataUrl) {
  const key = process.env.OPENROUTER_API_KEY;
  if (!key) {
    const err = new Error("OpenRouter is not configured. Add OPENROUTER_API_KEY to .env");
    err.status = 503;
    throw err;
  }
  const openai = new OpenAI({
    apiKey: key,
    baseURL: "https://openrouter.ai/api/v1",
  });
  const model =
    openrouterModel && openrouterModel.trim()
      ? openrouterModel.trim()
      : process.env.OPENROUTER_MODEL || "openai/gpt-4o-mini";
  const userContent = buildOpenAIContent(userMessage, imageDataUrl);
  try {
    const completion = await openai.chat.completions.create({
      model,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: userContent },
      ],
      max_tokens: 1024,
    });
    const reply = completion.choices[0]?.message?.content?.trim();
    if (!reply) throw new Error("No reply from the tutor.");
    return reply;
  } catch (err) {
    const status = err.status ?? err.response?.status;
    if (status === 429) {
      const rateLimitErr = new Error(
        "Rate limit reached (429). Free models are limited (e.g. 20/min). Wait a minute or try a paid model."
      );
      rateLimitErr.status = 429;
      throw rateLimitErr;
    }
    throw err;
  }
}

async function sendWithGemini(userMessage, imageDataUrl) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) {
    const err = new Error("Gemini is not configured. Add GEMINI_API_KEY to .env");
    err.status = 503;
    throw err;
  }
  const ai = new GoogleGenAI({ apiKey: key });
  const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
  let contents;
  if (imageDataUrl) {
    const parsed = parseDataUrl(imageDataUrl);
    if (!parsed) throw new Error("Invalid image data.");
    contents = [
      { inlineData: { mimeType: parsed.mimeType, data: parsed.base64 } },
      { text: userMessage },
    ];
  } else {
    contents = userMessage;
  }
  const response = await ai.models.generateContent({
    model,
    contents,
    config: { systemInstruction: SYSTEM_PROMPT },
  });
  const text = response.text;
  if (!text || !text.trim()) throw new Error("No reply from the tutor.");
  return text.trim();
}

export async function sendMessage(userMessage, provider, options = {}) {
  const resolved = provider && PROVIDERS.includes(provider) ? provider : getDefaultProvider();
  const configured = getConfiguredProviders().providers;
  if (!configured.includes(resolved)) {
    const err = new Error(
      `Provider "${resolved}" is not configured. Available: ${configured.join(", ") || "none"}.`
    );
    err.status = 400;
    throw err;
  }

  const imageDataUrl =
    options.image && typeof options.image === "string" && options.image.startsWith("data:image/")
      ? options.image
      : null;

  switch (resolved) {
    case "openai":
      return sendWithOpenAI(userMessage, imageDataUrl);
    case "openrouter":
      return sendWithOpenRouter(userMessage, options.openrouter_model, imageDataUrl);
    case "gemini":
      return sendWithGemini(userMessage, imageDataUrl);
    default:
      return sendWithOpenAI(userMessage, imageDataUrl);
  }
}
