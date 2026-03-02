import { useState } from "react";
import { runDiagnostics, formatDiagnosticsReport } from "../lib/diagnostics";
import "./DiagnosticsPanel.css";

export function DiagnosticsPanel({ onClose, isOpen }) {
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState(null);
  const [report, setReport] = useState("");
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleRun = async () => {
    setRunning(true);
    setResults(null);
    setReport("");
    setCopied(false);
    try {
      const r = await runDiagnostics();
      setResults(r);
      setReport(formatDiagnosticsReport(r));
    } catch (e) {
      setResults([{ step: "diagnostics", status: "fail", message: String(e), detail: e }]);
      setReport("Diagnostics run failed: " + String(e));
    } finally {
      setRunning(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(report || formatDiagnosticsReport(results || []));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (_) {}
  };

  const failCount = results ? results.filter((r) => r.status === "fail").length : 0;
  const okCount = results ? results.filter((r) => r.status === "ok").length : 0;

  return (
    <div className="diagnostics-panel-overlay" role="dialog" aria-label="Chemistry diagnostics">
      <div className="diagnostics-panel">
        <div className="diagnostics-panel-header">
          <h2 className="diagnostics-panel-title">Chemistry tools diagnostics</h2>
          <button type="button" className="diagnostics-panel-close" onClick={onClose} aria-label="Close">
            ×
          </button>
        </div>
        <p className="diagnostics-panel-desc">
          Run tests for RDKit (WASM), WebGL, 3Dmol, and the 3D viewer pipeline. Results are logged to the console with
          prefix <code>[ochemtutor-diagnostics]</code>. Copy the report to share when troubleshooting.
        </p>
        <div className="diagnostics-panel-actions">
          <button
            type="button"
            className="diagnostics-panel-btn diagnostics-panel-btn--primary"
            onClick={handleRun}
            disabled={running}
          >
            {running ? "Running…" : "Run diagnostics"}
          </button>
          {results && (
            <button type="button" className="diagnostics-panel-btn" onClick={handleCopy} aria-label="Copy report">
              {copied ? "Copied!" : "Copy report"}
            </button>
          )}
        </div>
        {results && (
          <div className="diagnostics-panel-summary">
            <span className="diagnostics-panel-summary-ok">{okCount} passed</span>
            {failCount > 0 && <span className="diagnostics-panel-summary-fail">{failCount} failed</span>}
          </div>
        )}
        {results && (
          <ul className="diagnostics-panel-list" aria-label="Diagnostic results">
            {results.map((r, i) => (
              <li key={i} className={`diagnostics-panel-item diagnostics-panel-item--${r.status}`}>
                <span className="diagnostics-panel-item-badge">{r.status}</span>
                <span className="diagnostics-panel-item-step">{r.step}</span>
                <span className="diagnostics-panel-item-msg">{r.message}</span>
                {r.detail != null && typeof r.detail === "object" && !r.detail.stack && (
                  <pre className="diagnostics-panel-item-detail">{JSON.stringify(r.detail, null, 2)}</pre>
                )}
                {r.detail != null && typeof r.detail === "object" && r.detail?.stack && (
                  <pre className="diagnostics-panel-item-detail">{r.detail.stack}</pre>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
