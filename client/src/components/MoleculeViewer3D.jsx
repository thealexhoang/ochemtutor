import { useEffect, useRef, useState } from "react";
import { getMolblock } from "../lib/rdkit";
import "./MoleculeViewer3D.css";

const VIEWER_CONTAINER_ID = "molecule-viewer-3d-gl";

/**
 * 3D molecular viewer. Accepts either molBlock (V2000 MOL string) or smiles.
 * If smiles is provided, RDKit is used to get the MOL block (2D coords).
 */
export function MoleculeViewer3D({ molBlock, smiles, onClose, title = "3D view" }) {
  const containerRef = useRef(null);
  const viewerRef = useRef(null);
  const [loading, setLoading] = useState(!!smiles);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    const el = containerRef.current;
    if (!el) return;

    const run = async () => {
      let mol = molBlock;
      if (smiles && !mol) {
        try {
          mol = await getMolblock(smiles);
        } catch (e) {
          if (!cancelled) setError("Could not generate structure.");
          setLoading(false);
          return;
        }
        if (!cancelled) setLoading(false);
        if (!mol) {
          setError("Invalid SMILES for 3D view.");
          return;
        }
      }

      if (!mol || cancelled) return;

      // Load 3dmol the same way diagnostics does (dynamic import for correct module shape)
      let lib = null;
      try {
        const ThreeDmolModule = await import("3dmol");
        lib = ThreeDmolModule.default ?? ThreeDmolModule;
      } catch (e) {
        if (!cancelled) setError("Could not load 3D viewer library.");
        return;
      }
      if (!lib || typeof lib.createViewer !== "function") {
        if (!cancelled) setError("3D viewer library not ready.");
        return;
      }

      // Defer until the container is laid out (3Dmol reads offsetWidth/offsetHeight at createViewer time)
      const runViewer = () => {
        if (cancelled) return;
        const target = document.getElementById(VIEWER_CONTAINER_ID);
        if (!target || !target.isConnected) {
          if (!cancelled) setError("Viewer container not ready.");
          return;
        }
        let w = target.clientWidth || 0;
        let h = target.clientHeight || 0;
        if (w < 10 || h < 10) {
          if (!cancelled) setError("Viewer area too small. Resize the window and try again.");
          return;
        }
        // Force explicit pixel size so 3Dmol's getWidth/getHeight (offsetWidth/offsetHeight) are correct
        target.style.width = w + "px";
        target.style.height = h + "px";
        // Clear any existing canvas (e.g. from React Strict Mode double-mount)
        target.innerHTML = "";
        const diagPrefix = "[MoleculeViewer3D]";
        try {
          console.log(diagPrefix, "createViewer...");
          const viewer = lib.createViewer(target, { backgroundColor: "0x0f172a" });
          if (!viewer) {
            console.error(diagPrefix, "createViewer returned null/undefined");
            if (!cancelled) setError("Could not create 3D viewer.");
            return;
          }
          viewerRef.current = viewer;
          console.log(diagPrefix, "addModel(sdf)...");
          viewer.addModel(mol, "sdf");
          console.log(diagPrefix, "setStyle...");
          viewer.setStyle({}, { stick: { colorscheme: "Jmol" } });
          console.log(diagPrefix, "zoomTo...");
          viewer.zoomTo();
          console.log(diagPrefix, "render...");
          viewer.render();
          // Resize in case container was measured before layout settled
          if (typeof viewer.resize === "function") {
            viewer.resize();
          }
          console.log(diagPrefix, "done.");
        } catch (e) {
          console.error(diagPrefix, "error", e);
          if (!cancelled) setError("Could not render structure. See console for details.");
        }
      };
      // Wait for layout: double rAF then run (same frame as paint)
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          setTimeout(runViewer, 50);
        });
      });
    };

    run();
    return () => {
      cancelled = true;
      if (viewerRef.current) {
        try {
          viewerRef.current.removeAllModels?.();
        } catch (_) {}
        viewerRef.current = null;
      }
    };
  }, [molBlock, smiles]);

  return (
    <div className="molecule-viewer-3d" role="dialog" aria-label={title}>
      <div className="molecule-viewer-3d-header">
        <h3 className="molecule-viewer-3d-title">{title}</h3>
        <button
          type="button"
          className="molecule-viewer-3d-close"
          onClick={onClose}
          aria-label="Close"
        >
          Close
        </button>
      </div>
      <div className="molecule-viewer-3d-body">
        {loading && <div className="molecule-viewer-3d-loading">Loading…</div>}
        {error && <div className="molecule-viewer-3d-error">{error}</div>}
        <div
          ref={containerRef}
          id={VIEWER_CONTAINER_ID}
          className="molecule-viewer-3d-canvas"
        />
      </div>
    </div>
  );
}
