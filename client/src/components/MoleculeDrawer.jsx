import { useState, useCallback } from "react";
import { Jsme } from "@loschmidt/jsme-react";
import { validateSmiles } from "../lib/rdkit";
import "./MoleculeDrawer.css";

export function MoleculeDrawer({ onUse, onClose }) {
  const [smiles, setSmiles] = useState("");
  const [validationError, setValidationError] = useState(null);
  const [validating, setValidating] = useState(false);

  const handleChange = useCallback((newSmiles) => {
    setSmiles(newSmiles || "");
    setValidationError(null);
  }, []);

  const handleUse = async () => {
    const s = smiles.trim();
    if (!s) return;
    setValidationError(null);
    setValidating(true);
    try {
      const valid = await validateSmiles(s);
      if (!valid) {
        setValidationError("This structure could not be validated. Check for incomplete bonds or invalid atoms.");
        return;
      }
      onUse(s);
      onClose?.();
    } catch (e) {
      setValidationError("Validation failed. Please try again.");
    } finally {
      setValidating(false);
    }
  };

  return (
    <div className="molecule-drawer" role="dialog" aria-label="Draw molecule">
      <div className="molecule-drawer-header">
        <h3 className="molecule-drawer-title">Draw molecule</h3>
        <button
          type="button"
          className="molecule-drawer-close"
          onClick={onClose}
          aria-label="Close drawer"
        >
          Close
        </button>
      </div>
      <p className="molecule-drawer-hint">
        Draw a structure below. Click &quot;Use in question&quot; to add its SMILES to your
        message so the tutor can interpret it.
      </p>
      <div className="molecule-drawer-editor">
        <Jsme
          height={320}
          width={420}
          options="oldlook"
          onChange={handleChange}
          smiles={smiles}
        />
      </div>
      {validationError && (
        <p className="molecule-drawer-error" role="alert">
          {validationError}
        </p>
      )}
      <div className="molecule-drawer-actions">
        <button
          type="button"
          className="button molecule-drawer-use"
          onClick={handleUse}
          disabled={!smiles.trim() || validating}
        >
          {validating ? "Validating…" : "Use in question"}
        </button>
      </div>
    </div>
  );
}
