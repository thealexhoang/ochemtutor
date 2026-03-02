import { useEffect, useRef, useState } from "react";
import SmilesDrawer from "smiles-drawer";
import { downloadStructureAsPng, downloadStructureAsMol } from "../lib/rdkit";
import "./SmilesBlock.css";

const DrawerClass = SmilesDrawer.Drawer;
const drawer = new DrawerClass({ width: 220, height: 160 });

/**
 * Renders a single SMILES string as a 2D structure (canvas).
 * On parse/draw error, falls back to showing the SMILES as code.
 * Optional onView3D(smiles). Download PNG and MOL for tutor-rendered structures.
 */
export function SmilesBlock({ smiles, className = "", onView3D, showDownload = true }) {
  const canvasRef = useRef(null);
  const [error, setError] = useState(false);
  const [downloading, setDownloading] = useState(null);

  useEffect(() => {
    if (!smiles?.trim() || !canvasRef.current) return;
    setError(false);
    const canvas = canvasRef.current;
    try {
      SmilesDrawer.parse(
        smiles.trim(),
        (tree) => {
          try {
            drawer.draw(tree, canvas, "dark", false);
          } catch (e) {
            setError(true);
          }
        },
        () => setError(true)
      );
    } catch (e) {
      setError(true);
    }
  }, [smiles]);

  if (error) {
    return (
      <code className={`smiles-block smiles-block--error ${className}`}>
        {smiles}
      </code>
    );
  }

  const handleDownloadPng = async () => {
    if (downloading) return;
    setDownloading("png");
    try {
      await downloadStructureAsPng(smiles);
    } finally {
      setDownloading(null);
    }
  };

  const handleDownloadMol = async () => {
    if (downloading) return;
    setDownloading("mol");
    try {
      await downloadStructureAsMol(smiles);
    } finally {
      setDownloading(null);
    }
  };

  return (
    <span className={`smiles-block ${className}`}>
      <canvas ref={canvasRef} width={220} height={160} aria-label={`Structure: ${smiles}`} />
      <span className="smiles-block-actions">
        {onView3D && (
          <button
            type="button"
            className="smiles-block-btn"
            onClick={() => onView3D(smiles)}
            aria-label="View in 3D"
          >
            3D
          </button>
        )}
        {showDownload && (
          <>
            <button
              type="button"
              className="smiles-block-btn"
              onClick={handleDownloadPng}
              disabled={!!downloading}
              aria-label="Download as PNG"
              title="Download structure as PNG image"
            >
              {downloading === "png" ? "…" : "PNG"}
            </button>
            <button
              type="button"
              className="smiles-block-btn"
              onClick={handleDownloadMol}
              disabled={!!downloading}
              aria-label="Download as MOL"
              title="Download MOL file for computational chemistry tools"
            >
              {downloading === "mol" ? "…" : "MOL"}
            </button>
          </>
        )}
      </span>
    </span>
  );
}
