import { useState, useEffect, useRef } from "react";
import { Jsme } from "@loschmidt/jsme-react";
import {
  validateSmiles,
  getPngBlob,
  getLewisPngBlob,
  getTextbookLewisSvg,
  downloadStructureAsPng,
  downloadStructureAsMol,
  getInchi,
  getDescriptors,
} from "../lib/rdkit";
import { getChemicalNames } from "../lib/cactusNames";
import { downloadSvgStringAsPng } from "../lib/svgPng";
import { SmilesBlock } from "./SmilesBlock";
import { MoleculeViewer3D } from "./MoleculeViewer3D";
import { KekuleMechanismEditor } from "./KekuleMechanismEditor";
import "./ChemistrySidebar.css";

/** Format chemical formula with Unicode subscript digits (e.g. C2H6O → C₂H₆O). */
function formulaWithSubscripts(formula) {
  if (formula == null || typeof formula !== "string") return formula;
  return formula.replace(/\d/g, (d) => String.fromCodePoint(0x2080 + parseInt(d, 10)));
}

export function ChemistrySidebar({
  onClose,
  isOpen,
  onMoleculeValidated,
  includeMoleculeInChat,
  onIncludeMoleculeInChatChange,
}) {
  const [smiles, setSmiles] = useState("");
  const [valid, setValid] = useState(null);
  const [validating, setValidating] = useState(false);
  const [inchi, setInchi] = useState(null);
  const [descriptors, setDescriptors] = useState(null);
  const [show3D, setShow3D] = useState(false);
  const [showDraw, setShowDraw] = useState(false);
  const [drawerSmiles, setDrawerSmiles] = useState("");
  const [downloading, setDownloading] = useState(null);
  const [showExtra, setShowExtra] = useState(false);
  const [pngPreviewUrl, setPngPreviewUrlState] = useState(null);
  const [lewisPngPreviewUrl, setLewisPngPreviewUrlState] = useState(null);
  const [textbookLewisSvg, setTextbookLewisSvg] = useState(null);
  const [names, setNames] = useState(null);
  const [namesLoading, setNamesLoading] = useState(false);
  const [mechanismSmiles, setMechanismSmiles] = useState(null);

  const currentSmiles = smiles.trim();
  const pngUrlRef = useRef(null);
  const lewisPngUrlRef = useRef(null);

  const setPngPreviewUrl = (url) => {
    if (pngUrlRef.current) {
      URL.revokeObjectURL(pngUrlRef.current);
      pngUrlRef.current = null;
    }
    if (url) pngUrlRef.current = url;
    setPngPreviewUrlState(url);
  };

  const setLewisPngPreviewUrl = (url) => {
    if (lewisPngUrlRef.current) {
      URL.revokeObjectURL(lewisPngUrlRef.current);
      lewisPngUrlRef.current = null;
    }
    if (url) lewisPngUrlRef.current = url;
    setLewisPngPreviewUrlState(url);
  };

  useEffect(() => {
    return () => {
      if (pngUrlRef.current) {
        URL.revokeObjectURL(pngUrlRef.current);
        pngUrlRef.current = null;
      }
      if (lewisPngUrlRef.current) {
        URL.revokeObjectURL(lewisPngUrlRef.current);
        lewisPngUrlRef.current = null;
      }
    };
  }, []);

  const handleValidate = async () => {
    if (!currentSmiles) {
      setValid(null);
      setNames(null);
      if (onMoleculeValidated) onMoleculeValidated(null);
      return;
    }
    setValidating(true);
    setValid(null);
    setInchi(null);
    setDescriptors(null);
    setNames(null);
    setPngPreviewUrl(null);
    setLewisPngPreviewUrl(null);
    setTextbookLewisSvg(null);
    if (onMoleculeValidated) onMoleculeValidated(null);
    try {
      const ok = await validateSmiles(currentSmiles);
      setValid(ok);
      if (ok) {
        setNamesLoading(true);
        try {
          const [i, d, n, pngBlob, lewisPngBlob, lewisSvg] = await Promise.all([
            getInchi(currentSmiles),
            getDescriptors(currentSmiles),
            getChemicalNames(currentSmiles),
            getPngBlob(currentSmiles, 320, 256),
            getLewisPngBlob(currentSmiles, 320, 256),
            getTextbookLewisSvg(currentSmiles, 320, 256),
          ]);
          setInchi(i ?? null);
          setDescriptors(d ?? null);
          setNames(n);
          if (pngBlob) setPngPreviewUrl(URL.createObjectURL(pngBlob));
          if (lewisPngBlob) setLewisPngPreviewUrl(URL.createObjectURL(lewisPngBlob));
          setTextbookLewisSvg(typeof lewisSvg === "string" ? lewisSvg : null);
          if (onMoleculeValidated) {
            try {
              const payload = {
                smiles: String(currentSmiles),
                formula: n?.formula != null ? String(n.formula) : null,
                inchi: i != null ? String(i) : null,
                descriptors: d != null && typeof d === "object" ? JSON.parse(JSON.stringify(d)) : null,
                commonName: n?.commonName != null ? String(n.commonName) : null,
                iupacName: n?.iupacName != null ? String(n.iupacName) : null,
              };
              onMoleculeValidated(payload);
            } catch (_) {
              onMoleculeValidated({ smiles: String(currentSmiles), formula: null, inchi: null, descriptors: null, commonName: null, iupacName: null });
            }
          }
        } catch {
          setInchi(null);
          setDescriptors(null);
          setNames(null);
          if (onMoleculeValidated) onMoleculeValidated(null);
        } finally {
          setNamesLoading(false);
        }
      } else if (onMoleculeValidated) onMoleculeValidated(null);
    } finally {
      setValidating(false);
    }
  };

  const handleDownloadPng = async () => {
    if (!currentSmiles) return;
    setDownloading("png");
    try {
      await downloadStructureAsPng(currentSmiles);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadMol = async () => {
    if (!currentSmiles) return;
    setDownloading("mol");
    try {
      await downloadStructureAsMol(currentSmiles);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadTextbookLewisPng = async () => {
    if (!currentSmiles || !textbookLewisSvg) return;
    setDownloading("textbook-lewis");
    try {
      await downloadSvgStringAsPng(textbookLewisSvg, `textbook_lewis_${currentSmiles}`, 320, 256);
    } finally {
      setDownloading(null);
    }
  };

  const loadDrawerIntoSmiles = () => {
    if (drawerSmiles.trim()) {
      setSmiles(drawerSmiles.trim());
      setValid(null);
      setInchi(null);
      setDescriptors(null);
    }
  };

  if (!isOpen) return null;

  return (
    <>
      <aside className="chemistry-sidebar" aria-label="Chemistry tools">
        <div className="chemistry-sidebar-header">
          <h2 className="chemistry-sidebar-title">Chemistry tools</h2>
          <button
            type="button"
            className="chemistry-sidebar-close"
            onClick={onClose}
            aria-label="Close sidebar"
          >
            ×
          </button>
        </div>

        <div className="chemistry-sidebar-body">
          {/* SMILES input & validate */}
          <section className="chemistry-tool-section">
            <h3 className="chemistry-tool-section-title">SMILES</h3>
            <textarea
              className="chemistry-sidebar-input"
              placeholder="e.g. O, CCO, c1ccccc1"
              value={smiles}
              onChange={(e) => {
                setSmiles(e.target.value);
                setValid(null);
              }}
              rows={2}
              aria-label="SMILES input"
            />
            <button
              type="button"
              className="chemistry-sidebar-btn chemistry-sidebar-btn--primary"
              onClick={handleValidate}
              disabled={!currentSmiles || validating}
            >
              {validating ? "…" : "Validate"}
            </button>
            {valid === true && <span className="chemistry-sidebar-status chemistry-sidebar-status--ok">Valid</span>}
            {valid === false && <span className="chemistry-sidebar-status chemistry-sidebar-status--err">Invalid</span>}
            {valid === true && (namesLoading ? (
              <p className="chemistry-sidebar-hint">Loading names…</p>
            ) : names && (
              <div className="chemistry-sidebar-validate-table-wrap">
                <table className="chemistry-sidebar-validate-table chemistry-validate-table">
                  <thead>
                    <tr>
                      <th>SMILES</th>
                      <th>Formula</th>
                      <th>Common Name</th>
                      <th>IUPAC</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td>{String(currentSmiles)}</td>
                      <td>{names.formula != null ? formulaWithSubscripts(names.formula) : "—"}</td>
                      <td>{names.commonName != null ? String(names.commonName) : "—"}</td>
                      <td>{names.iupacName != null ? String(names.iupacName) : "—"}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            ))}
            {valid === true && names && onIncludeMoleculeInChatChange && (
              <label className="chemistry-sidebar-include-chat">
                <input
                  type="checkbox"
                  checked={includeMoleculeInChat === true}
                  onChange={(e) => onIncludeMoleculeInChatChange(e.target.checked)}
                  aria-label="Include this molecule in chat"
                />
                <span>Include molecule in chat</span>
              </label>
            )}
          </section>

          {/* PNG preview */}
          {currentSmiles && (
            <section className="chemistry-tool-section">
              <h3 className="chemistry-tool-section-title">PNG preview</h3>
              <p className="chemistry-sidebar-hint chemistry-sidebar-png-hint">
                Updates when you click Validate.
              </p>
              <div className="chemistry-sidebar-png-wrap">
                {pngPreviewUrl ? (
                  <img
                    src={pngPreviewUrl}
                    alt={`2D structure for ${currentSmiles}`}
                    className="chemistry-sidebar-png-img"
                  />
                ) : (
                  <div className="chemistry-sidebar-png-placeholder">
                    Waiting…
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Lewis structure preview (explicit H, all atoms) */}
          {currentSmiles && (
            <section className="chemistry-tool-section">
              <h3 className="chemistry-tool-section-title">Lewis structure</h3>
              <p className="chemistry-sidebar-hint chemistry-sidebar-png-hint">
                All hydrogens and carbons shown; lone pairs when supported.
              </p>
              <div className="chemistry-sidebar-png-wrap">
                {lewisPngPreviewUrl ? (
                  <img
                    src={lewisPngPreviewUrl}
                    alt={`Lewis structure for ${currentSmiles}`}
                    className="chemistry-sidebar-png-img"
                  />
                ) : (
                  <div className="chemistry-sidebar-png-placeholder">
                    Waiting…
                  </div>
                )}
              </div>
            </section>
          )}

          {/* Textbook Lewis (SVG with inferred lone pairs) */}
          {currentSmiles && (
            <section className="chemistry-tool-section">
              <h3 className="chemistry-tool-section-title">Textbook Lewis (with lone pairs)</h3>
              <p className="chemistry-sidebar-hint chemistry-sidebar-png-hint">
                Rendered from the validated SMILES with explicit H and inferred lone pairs (main‑group rules).
              </p>
              <div className="chemistry-sidebar-png-wrap">
                {textbookLewisSvg ? (
                  <div
                    className="chemistry-sidebar-lewis-svg"
                    dangerouslySetInnerHTML={{ __html: textbookLewisSvg }}
                  />
                ) : (
                  <div className="chemistry-sidebar-png-placeholder">Waiting…</div>
                )}
              </div>
              <div className="chemistry-sidebar-actions" style={{ marginTop: "0.5rem" }}>
                <button
                  type="button"
                  className="chemistry-sidebar-btn"
                  onClick={handleDownloadTextbookLewisPng}
                  disabled={valid === false || !textbookLewisSvg || downloading}
                >
                  {downloading === "textbook-lewis" ? "…" : "Export PNG"}
                </button>
              </div>
            </section>
          )}

          {/* 2D view */}
          {currentSmiles && (
            <section className="chemistry-tool-section">
              <h3 className="chemistry-tool-section-title">2D structure</h3>
              <div className="chemistry-sidebar-2d">
                <SmilesBlock smiles={currentSmiles} showDownload={false} onView3D={() => setShow3D(true)} />
              </div>
            </section>
          )}

          {/* Actions: 3D, PNG, MOL */}
          {currentSmiles && (
            <section className="chemistry-tool-section">
              <h3 className="chemistry-tool-section-title">Export & view</h3>
              <div className="chemistry-sidebar-actions">
                <button
                  type="button"
                  className="chemistry-sidebar-btn"
                  onClick={() => setShow3D(true)}
                  disabled={valid === false}
                >
                  3D view
                </button>
                <button
                  type="button"
                  className="chemistry-sidebar-btn"
                  onClick={handleDownloadPng}
                  disabled={valid === false || downloading}
                >
                  {downloading === "png" ? "…" : "PNG"}
                </button>
                <button
                  type="button"
                  className="chemistry-sidebar-btn"
                  onClick={handleDownloadMol}
                  disabled={valid === false || downloading}
                >
                  {downloading === "mol" ? "…" : "MOL"}
                </button>
              </div>
            </section>
          )}

          {/* Mechanism / Kekule editor */}
          <section className="chemistry-tool-section">
            <h3 className="chemistry-tool-section-title">Mechanism editor (beta)</h3>
            <p className="chemistry-sidebar-hint">
              Draw detailed Lewis structures and arrows using Kekule.js. Starts from the validated SMILES when available.
            </p>
            <KekuleMechanismEditor
              initialSmiles={valid === true ? currentSmiles : ""}
              onChange={setMechanismSmiles}
            />
            {mechanismSmiles && (
              <p className="chemistry-sidebar-hint chemistry-sidebar-mechanism-smiles">
                Current mechanism structure SMILES: <code>{mechanismSmiles}</code>
              </p>
            )}
          </section>

          {/* InChI & descriptors */}
          {(inchi || descriptors) && (
            <section className="chemistry-tool-section">
              <button
                type="button"
                className="chemistry-tool-section-title chemistry-tool-section-title--toggle"
                onClick={() => setShowExtra((e) => !e)}
                aria-expanded={showExtra}
              >
                {showExtra ? "▼" : "▶"} InChI & descriptors
              </button>
              {showExtra && (
                <div className="chemistry-sidebar-extra">
                  {inchi && (
                    <div className="chemistry-sidebar-extra-row">
                      <span className="chemistry-sidebar-extra-label">InChI</span>
                      <code className="chemistry-sidebar-extra-value">{inchi}</code>
                    </div>
                  )}
                  {descriptors && typeof descriptors === "object" && (
                    <div className="chemistry-sidebar-extra-row">
                      <span className="chemistry-sidebar-extra-label">Descriptors</span>
                      <pre className="chemistry-sidebar-extra-json">
                        {JSON.stringify(descriptors, null, 2)}
                      </pre>
                    </div>
                  )}
                </div>
              )}
            </section>
          )}

          {/* Draw molecule */}
          <section className="chemistry-tool-section">
            <button
              type="button"
              className="chemistry-tool-section-title chemistry-tool-section-title--toggle"
              onClick={() => setShowDraw((d) => !d)}
              aria-expanded={showDraw}
            >
              {showDraw ? "▼" : "▶"} Draw molecule
            </button>
            {showDraw && (
              <div className="chemistry-sidebar-draw">
                <p className="chemistry-sidebar-hint">
                  Draw below, then click &quot;Load into tools&quot; to use in the SMILES tools above.
                </p>
                <div className="chemistry-sidebar-jsme-wrap">
                  <Jsme
                    height={280}
                    width={280}
                    options="oldlook"
                    onChange={setDrawerSmiles}
                    smiles={drawerSmiles}
                  />
                </div>
                <button
                  type="button"
                  className="chemistry-sidebar-btn chemistry-sidebar-btn--primary"
                  onClick={loadDrawerIntoSmiles}
                  disabled={!drawerSmiles.trim()}
                >
                  Load into tools
                </button>
              </div>
            )}
          </section>
        </div>
      </aside>

      {show3D && currentSmiles && (
        <MoleculeViewer3D
          smiles={currentSmiles}
          onClose={() => setShow3D(false)}
          title="3D structure"
        />
      )}
    </>
  );
}
