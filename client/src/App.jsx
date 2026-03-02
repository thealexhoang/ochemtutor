import { useState } from "react";
import { Chat } from "./components/Chat";
import { ChemistrySidebar } from "./components/ChemistrySidebar";
import { DiagnosticsPanel } from "./components/DiagnosticsPanel";
import { ErrorBoundary } from "./components/ErrorBoundary";
import "./App.css";

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [diagnosticsOpen, setDiagnosticsOpen] = useState(false);
  const [moleculeContext, setMoleculeContext] = useState(null);
  const [includeMoleculeInChat, setIncludeMoleculeInChat] = useState(false);

  return (
    <div className="app">
      <header className="header">
        <div className="header-inner">
          <div>
            <h1>Organic Chemistry Tutor</h1>
            <p>Ask anything — mechanisms, nomenclature, reactions, or concepts.</p>
          </div>
          <div className="header-buttons">
            <button
              type="button"
              className="header-sidebar-toggle"
              onClick={() => setDiagnosticsOpen(true)}
              aria-label="Open chemistry diagnostics"
              title="Run diagnostics (RDKit, 3Dmol, WebGL)"
              data-testid="diagnostics-open"
            >
              Diagnostics
            </button>
            <button
              type="button"
              className="header-sidebar-toggle"
              onClick={() => setSidebarOpen((o) => !o)}
              aria-expanded={sidebarOpen}
              aria-label={sidebarOpen ? "Close chemistry tools" : "Open chemistry tools"}
              title="Chemistry tools (validate, 2D/3D, PNG/MOL, draw)"
            >
              {sidebarOpen ? "◀ Tools" : "Tools ▶"}
            </button>
          </div>
        </div>
      </header>
      <div className="app-main">
        <ErrorBoundary>
          <div className="app-chat">
            <Chat
              moleculeContext={moleculeContext}
              includeMoleculeInChat={includeMoleculeInChat}
            />
          </div>
        </ErrorBoundary>
        <ErrorBoundary>
        <ChemistrySidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onMoleculeValidated={setMoleculeContext}
          includeMoleculeInChat={includeMoleculeInChat}
          onIncludeMoleculeInChatChange={setIncludeMoleculeInChat}
        />
        </ErrorBoundary>
      </div>

      <DiagnosticsPanel isOpen={diagnosticsOpen} onClose={() => setDiagnosticsOpen(false)} />
    </div>
  );
}

export default App;
