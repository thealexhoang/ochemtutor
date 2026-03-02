import { useState, useEffect } from "react";
import { MoleculeDrawer } from "./MoleculeDrawer";
import { MessageContent } from "./MessageContent";
import { MoleculeViewer3D } from "./MoleculeViewer3D";
import { LogPanel, useLog } from "./LogPanel";
import { downloadStructureAsPng, downloadStructureAsMol } from "../lib/rdkit";
import "./Chat.css";

const PROVIDER_LABELS = {
  openai: "OpenAI (GPT)",
  openrouter: "OpenRouter",
  gemini: "Google Gemini",
};

/** Build a text block describing the current molecule for AI context. Safe to call; returns "" on any error. */
function buildMoleculeContextBlock(ctx) {
  try {
    if (!ctx || typeof ctx.smiles !== "string" || !ctx.smiles.trim()) return "";
    const lines = [
      "[Current molecule from Chemistry tools — use this to ground your answer]",
      "SMILES: " + String(ctx.smiles).trim(),
    ];
    if (ctx.formula != null && ctx.formula !== "") lines.push("Formula: " + String(ctx.formula));
    if (ctx.inchi != null && ctx.inchi !== "") lines.push("InChI: " + String(ctx.inchi));
    if (ctx.commonName != null && ctx.commonName !== "") lines.push("Common name: " + String(ctx.commonName));
    if (ctx.iupacName != null && ctx.iupacName !== "") lines.push("IUPAC name: " + String(ctx.iupacName));
    if (ctx.descriptors && typeof ctx.descriptors === "object" && !Array.isArray(ctx.descriptors)) {
      try {
        const descStr = JSON.stringify(ctx.descriptors);
        if (descStr) lines.push("Descriptors: " + descStr);
      } catch (_) {}
    }
    return lines.join("\n");
  } catch (_) {
    return "";
  }
}

export function Chat({ moleculeContext, includeMoleculeInChat }) {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [providers, setProviders] = useState([]);
  const [defaultProvider, setDefaultProvider] = useState(null);
  const [provider, setProvider] = useState("");
  const [serverReachable, setServerReachable] = useState(true);
  const [openrouterModels, setOpenrouterModels] = useState({ free: [], paid: [] });
  const [openrouterFreeModel, setOpenrouterFreeModel] = useState("");
  const [openrouterPaidModel, setOpenrouterPaidModel] = useState("");
  const [openrouterModel, setOpenrouterModel] = useState("");
  const [image, setImage] = useState(null);
  const [showDrawer, setShowDrawer] = useState(false);
  const [drawnSmiles, setDrawnSmiles] = useState("");
  const [viewer3D, setViewer3D] = useState(null);
  const [downloadingChip, setDownloadingChip] = useState(null);
  /** Per-message display mode: 'plain' | 'markdown' | 'markdown-latex' */
  const [assistantDisplayMode, setAssistantDisplayMode] = useState({});
  const { logEntries, addLog, clearLog } = useLog();

  const setAssistantDisplayModeFor = (index, mode) => {
    setAssistantDisplayMode((prev) => ({ ...prev, [index]: mode }));
  };

  useEffect(() => {
    fetch("/api/providers")
      .then(async (res) => {
        const text = await res.text();
        if (!text.trim()) return { providers: [], default: null };
        try {
          return JSON.parse(text);
        } catch {
          return { providers: [], default: null };
        }
      })
      .then((data) => {
        if (data.providers && data.providers.length > 0) {
          setProviders(data.providers);
          setDefaultProvider(data.default);
          setProvider(data.default || data.providers[0]);
          setServerReachable(true);
        } else {
          setServerReachable(false);
        }
      })
      .catch(() => setServerReachable(false));
  }, []);

  useEffect(() => {
    if (provider !== "openrouter") return;
    fetch("/api/openrouter/models")
      .then(async (res) => {
        const responseText = await res.text();
        if (!responseText.trim()) return { free: [], paid: [] };
        try {
          return JSON.parse(responseText);
        } catch {
          return { free: [], paid: [] };
        }
      })
      .then((data) => {
        const free = data.free || [];
        const paid = data.paid || [];
        setOpenrouterModels({ free, paid });
        const firstFree = free[0]?.id;
        const firstPaid = paid[0]?.id;
        if (firstFree) {
          setOpenrouterFreeModel(firstFree);
          setOpenrouterModel(firstFree);
        }
        if (firstPaid) {
          setOpenrouterPaidModel(firstPaid);
          if (!firstFree) setOpenrouterModel(firstPaid);
        }
      })
      .catch(() => setOpenrouterModels({ free: [], paid: [] }));
  }, [provider]);

  function handleImageChange(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.match(/^image\/(jpeg|png)$/)) {
      setError("Please choose a JPEG or PNG image.");
      return;
    }
    setError(null);
    const reader = new FileReader();
    reader.onload = () => setImage(reader.result);
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const text = input.trim();
    if (!text || loading) return;

    setError(null);
    let fullMessage;
    let displayContent;
    let moleculeBlock = "";
    try {
      fullMessage = drawnSmiles
        ? `[Molecule I drew — SMILES: ${drawnSmiles}]\n\n${text}`
        : text;
      displayContent = fullMessage;
    if (includeMoleculeInChat && moleculeContext && typeof moleculeContext === "object" && typeof moleculeContext.smiles === "string") {
      moleculeBlock = buildMoleculeContextBlock(moleculeContext);
      if (moleculeBlock) fullMessage = moleculeBlock + "\n\n" + fullMessage;
    }
    } catch (err) {
      setError("Failed to build message: " + (err?.message || String(err)));
      return;
    }

    setMessages((prev) => [
      ...prev,
      {
        role: "user",
        content: displayContent,
        image: image ? true : false,
        moleculeIncluded: moleculeBlock.length > 0,
      },
    ]);
    setInput("");
    setDrawnSmiles("");
    const imageToSend = image;
    setImage(null);
    setLoading(true);

    const requestBody = {
      message: fullMessage,
      provider: provider || undefined,
      ...(provider === "openrouter" && openrouterModel
        ? { openrouter_model: openrouterModel }
        : {}),
      ...(imageToSend ? { image: "(base64 image)" } : {}),
    };

    addLog({
      type: "request",
      label: `POST /api/chat • ${(fullMessage || "").slice(0, 60)}${(fullMessage || "").length > 60 ? "…" : ""}`,
      detail: { url: "/api/chat", method: "POST", body: requestBody },
    });

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: fullMessage,
          provider: provider || undefined,
          ...(provider === "openrouter" && openrouterModel
            ? { openrouter_model: openrouterModel }
            : {}),
          ...(imageToSend ? { image: imageToSend } : {}),
        }),
      });

      const responseText = await res.text();
      let data = null;
      if (responseText.trim()) {
        try {
          data = JSON.parse(responseText);
        } catch {
          addLog({
            type: "error",
            label: "Invalid JSON response",
            detail: responseText.slice(0, 500) + (responseText.length > 500 ? "…" : ""),
          });
          setError("Server returned invalid response. Is the backend running?");
          return;
        }
      }

      if (!res.ok) {
        addLog({
          type: "error",
          label: `HTTP ${res.status}`,
          detail: data ?? responseText.slice(0, 500),
        });
        throw new Error(data?.error || "Request failed");
      }
      if (!data?.reply) {
        addLog({ type: "error", label: "Empty reply", detail: data });
        throw new Error("No reply from server.");
      }

      addLog({
        type: "response",
        label: `OK • reply ${(data.reply || "").length} chars`,
        detail: {
          status: res.status,
          replyLength: (data.reply || "").length,
          replyPreview: (data.reply || "").slice(0, 300) + ((data.reply || "").length > 300 ? "…" : ""),
        },
      });

      setMessages((prev) => [...prev, { role: "assistant", content: data.reply }]);
    } catch (err) {
      addLog({
        type: "error",
        label: err.message || "Request failed",
        detail: err.stack || String(err),
      });
      if (err.message === "Failed to fetch" || err.name === "TypeError") {
        setError("Can't reach the server. In another terminal: cd server, then npm run dev");
      } else {
        setError(err.message || "Something went wrong. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="chat">
      {!serverReachable && (
        <div className="banner banner--warn" role="status">
          Backend not reachable. In a separate terminal run: <code>cd server</code> then <code>npm run dev</code>, then refresh.
        </div>
      )}
      {providers.length > 0 && (
        <div className="provider-row">
          <label htmlFor="provider-select" className="provider-label">
            AI provider
          </label>
          <select
            id="provider-select"
            className="provider-select"
            value={provider}
            onChange={(e) => setProvider(e.target.value)}
            disabled={loading}
            aria-label="Choose AI provider"
          >
            {providers.map((p) => (
              <option key={p} value={p}>
                {PROVIDER_LABELS[p] || p}
              </option>
            ))}
          </select>
        </div>
      )}

      {provider === "openrouter" && (openrouterModels.free.length > 0 || openrouterModels.paid.length > 0) && (
        <div className="openrouter-models">
          <div className="provider-row">
            <label htmlFor="openrouter-free" className="provider-label">
              Free model
            </label>
            <select
              id="openrouter-free"
              className="provider-select"
              value={openrouterModels.free.length ? openrouterFreeModel : ""}
              onChange={(e) => {
                const id = e.target.value;
                setOpenrouterFreeModel(id);
                setOpenrouterModel(id);
              }}
              disabled={loading}
              aria-label="OpenRouter free model"
            >
              {openrouterModels.free.length === 0 ? (
                <option value="">No free models</option>
              ) : (
                openrouterModels.free.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))
              )}
            </select>
          </div>
          <div className="provider-row">
            <label htmlFor="openrouter-paid" className="provider-label">
              Paid model (cheapest first)
            </label>
            <select
              id="openrouter-paid"
              className="provider-select"
              value={openrouterModels.paid.length ? openrouterPaidModel : ""}
              onChange={(e) => {
                const id = e.target.value;
                setOpenrouterPaidModel(id);
                setOpenrouterModel(id);
              }}
              disabled={loading}
              aria-label="OpenRouter paid model"
            >
              {openrouterModels.paid.length === 0 ? (
                <option value="">No paid models</option>
              ) : (
                openrouterModels.paid.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))
              )}
            </select>
          </div>
        </div>
      )}

      <div className="messages" role="log" aria-live="polite">
        {messages.length === 0 && (
          <p className="placeholder">Type a question below to get started.</p>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`message message--${msg.role}`}>
            <span className="message-label">{msg.role === "user" ? "You" : "Tutor"}</span>
            {msg.role === "assistant" && (
              <div className="message-format-options" role="group" aria-label="Display format">
                {(["plain", "markdown", "markdown-latex"]).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={`message-format-toggle ${(assistantDisplayMode[i] || "plain") === mode ? "message-format-toggle--active" : ""}`}
                    onClick={() => setAssistantDisplayModeFor(i, mode)}
                    aria-pressed={(assistantDisplayMode[i] || "plain") === mode}
                    aria-label={mode === "plain" ? "Plain text" : mode === "markdown" ? "Markdown" : "Markdown + LaTeX"}
                  >
                    {mode === "plain" ? "Plain text" : mode === "markdown" ? "Markdown" : "Markdown + LaTeX"}
                  </button>
                ))}
              </div>
            )}
            <div className="message-content">
              <MessageContent
                content={typeof msg.content === "string" ? msg.content : String(msg.content ?? "")}
                role={msg.role}
                onView3D={msg.role === "assistant" ? (smiles) => setViewer3D({ smiles }) : undefined}
                displayMode={msg.role === "assistant" ? (assistantDisplayMode[i] || "plain") : undefined}
              />
              {msg.image && (
                <span className="message-image-tag"> (image attached)</span>
              )}
              {msg.moleculeIncluded && (
                <span className="message-molecule-tag"> (molecule context included)</span>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="message message--assistant">
            <span className="message-label">Tutor</span>
            <div className="message-content message-content--loading">Thinking…</div>
          </div>
        )}
      </div>

      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}

      <form className="form" onSubmit={handleSubmit}>
        <div className="form-input-row">
          <input
            type="text"
            className="input"
            placeholder="e.g. Explain this molecule or SN1 vs SN2"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            disabled={loading}
            aria-label="Your question"
          />
          <button type="submit" className="button" disabled={loading}>
            Send
          </button>
        </div>
        <div className="form-actions-row">
          <button
            type="button"
            onClick={() => setShowDrawer((v) => !v)}
            className="button button--secondary"
            disabled={loading}
          >
            {showDrawer ? "Hide drawer" : "Draw molecule"}
          </button>
          <label className="image-label">
            <span className="image-label-text">Attach image (JPEG, PNG)</span>
            <input
              type="file"
              accept="image/jpeg,image/png,.jpg,.jpeg,.png"
              onChange={handleImageChange}
              disabled={loading}
              className="image-input"
              aria-label="Attach image"
            />
          </label>
          {image && (
            <div className="image-preview-wrap">
              <img src={image} alt="Attached" className="image-preview" />
              <button
                type="button"
                onClick={() => setImage(null)}
                className="image-remove"
                aria-label="Remove image"
              >
                Remove
              </button>
            </div>
          )}
        </div>
        {drawnSmiles && (
          <div className="drawn-smiles-chip">
            <span className="drawn-smiles-label">Structure:</span>
            <code className="drawn-smiles-value">{drawnSmiles}</code>
            <button
              type="button"
              onClick={() => setViewer3D({ smiles: drawnSmiles })}
              className="drawn-smiles-view3d"
              aria-label="View in 3D"
            >
              3D
            </button>
            <button
              type="button"
              onClick={async () => {
                setDownloadingChip("png");
                try {
                  await downloadStructureAsPng(drawnSmiles);
                } finally {
                  setDownloadingChip(null);
                }
              }}
              disabled={!!downloadingChip}
              className="drawn-smiles-download"
              aria-label="Download as PNG"
              title="Download as PNG"
            >
              {downloadingChip === "png" ? "…" : "PNG"}
            </button>
            <button
              type="button"
              onClick={async () => {
                setDownloadingChip("mol");
                try {
                  await downloadStructureAsMol(drawnSmiles);
                } finally {
                  setDownloadingChip(null);
                }
              }}
              disabled={!!downloadingChip}
              className="drawn-smiles-download"
              aria-label="Download as MOL"
              title="Download MOL for computational chemistry"
            >
              {downloadingChip === "mol" ? "…" : "MOL"}
            </button>
            <button
              type="button"
              onClick={() => setDrawnSmiles("")}
              className="drawn-smiles-clear"
              aria-label="Clear drawn structure"
            >
              Clear
            </button>
          </div>
        )}
        {showDrawer && (
          <MoleculeDrawer
            onUse={setDrawnSmiles}
            onClose={() => setShowDrawer(false)}
          />
        )}
      </form>

      {viewer3D && (
        <MoleculeViewer3D
          smiles={viewer3D.smiles}
          onClose={() => setViewer3D(null)}
          title="3D structure"
        />
      )}

      <LogPanel entries={logEntries} onClear={clearLog} />
    </div>
  );
}
