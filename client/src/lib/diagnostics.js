/**
 * Chemistry tools diagnostics: run a series of tests with detailed logging
 * to troubleshoot RDKit, 3Dmol, WebGL, and 3D viewer issues.
 */

const LOG_PREFIX = "[ochemtutor-diagnostics]";

function log(step, status, message, detail = null) {
  const entry = { step, status, message, detail: detail ?? undefined };
  console.log(LOG_PREFIX, JSON.stringify(entry));
  if (detail != null && typeof detail === "object" && detail?.stack) {
    console.error(LOG_PREFIX, detail);
  }
  return entry;
}

/** Resolve WASM URL (mirrors rdkit.js logic). */
function getWasmUrl() {
  try {
    const base = typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL;
    if (base != null && typeof base === "string") {
      const normalized = base.endsWith("/") ? base : base + "/";
      return normalized + "RDKit_minimal.wasm";
    }
  } catch (_) {}
  return "RDKit_minimal.wasm";
}

/**
 * Run all diagnostics. Returns array of { step, status, message, detail }.
 * status: 'ok' | 'fail' | 'warn'
 */
export async function runDiagnostics() {
  const results = [];
  const push = (entry) => {
    results.push(entry);
    return entry;
  };

  console.log(LOG_PREFIX, "=== Diagnostics start ===");

  // 1. Environment
  try {
    const env = {
      userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "none",
      platform: typeof navigator !== "undefined" ? navigator.platform : "none",
      viewport: typeof window !== "undefined" ? `${window.innerWidth}x${window.innerHeight}` : "none",
      origin: typeof location !== "undefined" ? location.origin : "none",
      pathname: typeof location !== "undefined" ? location.pathname : "none",
      baseUrl: typeof import.meta !== "undefined" && import.meta.env?.BASE_URL,
    };
    push(log("environment", "ok", "Environment captured", env));
  } catch (e) {
    push(log("environment", "fail", String(e), e));
  }

  // 2. WASM URL and fetch
  try {
    const wasmUrl = getWasmUrl();
    const resolved = typeof location !== "undefined" && location.href ? new URL(wasmUrl, location.href).href : wasmUrl;
    push(log("wasm_url", "ok", `WASM URL: ${resolved}`, { wasmUrl, resolved }));

    const fetchRes = await fetch(wasmUrl, { method: "HEAD" });
    if (fetchRes.ok) {
      push(log("wasm_fetch", "ok", `WASM file reachable (${fetchRes.status})`));
    } else {
      push(log("wasm_fetch", "fail", `WASM returned ${fetchRes.status}`, { status: fetchRes.status, url: resolved }));
    }
  } catch (e) {
    push(log("wasm_fetch", "fail", "WASM fetch failed", e));
  }

  // 3. WebGL
  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2") || canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    if (gl) {
      const debugInfo = gl.getExtension("WEBGL_debug_renderer_info");
      const vendor = debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : "unknown";
      const renderer = debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : "unknown";
      push(log("webgl", "ok", "WebGL available", { vendor, renderer }));
    } else {
      push(log("webgl", "fail", "WebGL not available"));
    }
  } catch (e) {
    push(log("webgl", "fail", "WebGL check threw", e));
  }

  // 4. RDKit init + getMolblock
  let molBlockFor3D = null;
  try {
    const { initRDKit, getMolblock } = await import("./rdkit.js");
    await initRDKit();
    push(log("rdkit_init", "ok", "RDKit initialized"));

    molBlockFor3D = await getMolblock("CCO");
    if (molBlockFor3D && molBlockFor3D.length > 0) {
      const lines = molBlockFor3D.split("\n");
      push(log("rdkit_molblock", "ok", `MOL block for CCO: ${lines.length} lines`, {
        lineCount: lines.length,
        firstLine: lines[0],
        fourthLine: lines[3] || "(none)",
      }));
    } else {
      push(log("rdkit_molblock", "fail", "getMolblock(CCO) returned empty"));
    }
  } catch (e) {
    push(log("rdkit", "fail", "RDKit init or getMolblock failed", e));
  }

  // 5. 3Dmol library load
  let ThreeDmolLib = null;
  try {
    ThreeDmolLib = await import("3dmol");
    const lib = ThreeDmolLib.default ?? ThreeDmolLib;
    const hasCreateViewer = typeof lib?.createViewer === "function";
    if (hasCreateViewer) {
      push(log("3dmol_import", "ok", "3Dmol loaded, createViewer exists"));
    } else {
      push(log("3dmol_import", "fail", "3Dmol loaded but createViewer missing", { keys: lib ? Object.keys(lib).slice(0, 20) : [] }));
    }
  } catch (e) {
    push(log("3dmol_import", "fail", "3Dmol import failed", e));
  }

  // 6. 3Dmol createViewer (with a real container)
  if (ThreeDmolLib && molBlockFor3D) {
    const lib = ThreeDmolLib.default ?? ThreeDmolLib;
    const container = document.createElement("div");
    container.id = "diagnostics-3dmol-container";
    container.style.width = "400px";
    container.style.height = "300px";
    container.style.position = "fixed";
    container.style.left = "-9999px";
    container.style.top = "0";
    document.body.appendChild(container);

    try {
      const viewer = lib.createViewer(container, { backgroundColor: "0x0f172a" });
      if (!viewer) {
        push(log("3dmol_createViewer", "fail", "createViewer returned null/undefined"));
      } else {
        push(log("3dmol_createViewer", "ok", "createViewer succeeded"));

        try {
          viewer.addModel(molBlockFor3D, "sdf");
          push(log("3dmol_addModel", "ok", "addModel(sdf) succeeded"));
        } catch (e) {
          push(log("3dmol_addModel", "fail", "addModel threw", e));
        }

        try {
          viewer.setStyle({}, { stick: { colorscheme: "Jmol" } });
          push(log("3dmol_setStyle", "ok", "setStyle succeeded"));
        } catch (e) {
          push(log("3dmol_setStyle", "fail", "setStyle threw", e));
        }

        try {
          viewer.zoomTo();
          push(log("3dmol_zoomTo", "ok", "zoomTo succeeded"));
        } catch (e) {
          push(log("3dmol_zoomTo", "fail", "zoomTo threw", e));
        }

        try {
          viewer.render();
          push(log("3dmol_render", "ok", "render succeeded"));
        } catch (e) {
          push(log("3dmol_render", "fail", "render threw", e));
        }
      }
    } catch (e) {
      push(log("3dmol_createViewer", "fail", "createViewer threw", e));
    } finally {
      try {
        container.remove();
      } catch (_) {}
    }
  }

  console.log(LOG_PREFIX, "=== Diagnostics end ===");
  return results;
}

/** Return a single string with all results for copying. */
export function formatDiagnosticsReport(results) {
  const lines = [
    "ochemtutor diagnostics report",
    new Date().toISOString(),
    "",
    ...results.map((r) => {
      const detail = r.detail != null ? " " + (typeof r.detail === "object" && r.detail?.stack ? r.detail.stack : JSON.stringify(r.detail)) : "";
      return `[${r.status.toUpperCase()}] ${r.step}: ${r.message}${detail}`;
    }),
  ];
  return lines.join("\n");
}
