import { Router } from "express";
import { sendMessage, getConfiguredProviders } from "../services/chat.js";
import { getOpenRouterModels } from "../services/openrouter-models.js";

export const chatRouter = Router();

chatRouter.get("/providers", (req, res) => {
  try {
    const { providers, default: defaultProvider } = getConfiguredProviders();
    res.json({ providers, default: defaultProvider });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

chatRouter.get("/openrouter/models", async (req, res) => {
  try {
    const { free, paid } = await getOpenRouterModels();
    res.json({ free, paid });
  } catch (err) {
    console.error("OpenRouter models error:", err);
    res.status(err.status || 500).json({ error: err.message || "Failed to load OpenRouter models." });
  }
});

chatRouter.post("/chat", async (req, res) => {
  try {
    const { message, provider, openrouter_model, image } = req.body;
    if (!message || typeof message !== "string") {
      return res.status(400).json({ error: "Message is required and must be a string." });
    }

    const reply = await sendMessage(message.trim(), provider, {
      openrouter_model,
      image: image || null,
    });
    res.json({ reply });
  } catch (err) {
    console.error("Chat error:", err);
    const status =
      err.status === 401 ? 401
      : err.status === 429 ? 429
      : err.status === 503 ? 503
      : err.status === 400 ? 400
      : 500;
    res.status(status).json({
      error: err.message || "Something went wrong. Please try again.",
    });
  }
});
