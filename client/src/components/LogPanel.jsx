import { useState } from "react";
import "./LogPanel.css";

const MAX_ENTRIES = 50;
const TYPE_LABELS = { request: "Request", response: "Response", error: "Error" };
const TYPE_CLASS = { request: "log-panel--request", response: "log-panel--response", error: "log-panel--error" };

function formatTime(ts) {
  return new Date(ts).toLocaleTimeString("en-US", {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    fractionalSecondDigits: 3,
  });
}

export function LogPanel({ entries, onClear }) {
  const [open, setOpen] = useState(false);
  const [expandedId, setExpandedId] = useState(null);

  if (!entries || entries.length === 0) {
    return (
      <div className="log-panel">
        <button
          type="button"
          className="log-panel-toggle"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Toggle troubleshooting log"
        >
          {open ? "▼" : "▶"} Log
        </button>
        {open && (
          <div className="log-panel-body">
            <p className="log-panel-empty">No entries yet. Send a message to see request/response and errors here.</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="log-panel">
      <div className="log-panel-header">
        <button
          type="button"
          className="log-panel-toggle"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-label="Toggle troubleshooting log"
        >
          {open ? "▼" : "▶"} Log ({entries.length})
        </button>
        <button type="button" className="log-panel-clear" onClick={onClear} aria-label="Clear log">
          Clear
        </button>
      </div>
      {open && (
        <div className="log-panel-body">
          <ul className="log-panel-list" aria-label="Troubleshooting log entries">
            {[...entries].reverse().map((entry) => (
              <li key={entry.id} className={`log-panel-entry ${TYPE_CLASS[entry.type] || ""}`}>
                <button
                  type="button"
                  className="log-panel-entry-head"
                  onClick={() => setExpandedId(expandedId === entry.id ? null : entry.id)}
                  aria-expanded={expandedId === entry.id}
                >
                  <span className="log-panel-entry-time">{formatTime(entry.ts)}</span>
                  <span className="log-panel-entry-type">{TYPE_LABELS[entry.type]}</span>
                  <span className="log-panel-entry-label">{entry.label}</span>
                </button>
                {expandedId === entry.id && entry.detail != null && (
                  <pre className="log-panel-entry-detail">{typeof entry.detail === "string" ? entry.detail : JSON.stringify(entry.detail, null, 2)}</pre>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** Create a stable addLog that respects max entries. */
export function useLog() {
  const [entries, setEntries] = useState([]);
  const addLog = (entry) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
    setEntries((prev) => [...prev.slice(-(MAX_ENTRIES - 1)), { ...entry, id, ts: Date.now() }]);
  };
  const clearLog = () => setEntries([]);
  return { logEntries: entries, addLog, clearLog };
}
