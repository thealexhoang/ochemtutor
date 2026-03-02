/**
 * RDKit.js helper: init once, then validate SMILES and get MOL/SVG.
 * WASM must be in public/RDKit_minimal.wasm (copy from node_modules/@rdkit/rdkit/dist/).
 */

let rdkitModule = null;

/** URL for RDKit WASM so it loads in dev, production, and with base path. */
function getWasmUrl() {
  try {
    const base = typeof import.meta !== "undefined" && import.meta.env && import.meta.env.BASE_URL;
    if (base != null && typeof base === "string") {
      const normalized = base.endsWith("/") ? base : base + "/";
      return normalized + "RDKit_minimal.wasm";
    }
  } catch (_) {}
  // Relative to current page (works for file:// and any deployment path)
  return "RDKit_minimal.wasm";
}

/**
 * Load RDKit WASM module. Call once before using validateSmiles, getMolblock, getSvg.
 * @returns {Promise<object>} The RDKit module
 */
export function initRDKit() {
  if (rdkitModule) return Promise.resolve(rdkitModule);
  const wasmUrl = getWasmUrl();
  return import("@rdkit/rdkit").then((pkg) => {
    const init = pkg.default || pkg.initRDKitModule;
    return init({
      locateFile: (path) => (path.endsWith(".wasm") ? wasmUrl : path),
    });
  }).then((module) => {
    rdkitModule = module;
    return module;
  });
}

/**
 * Check if a SMILES string is valid.
 * @param {string} smiles
 * @returns {Promise<boolean>}
 */
export async function validateSmiles(smiles) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return false;
  const mod = await initRDKit();
  const mol = mod.get_mol(smiles.trim());
  const valid = mol !== null && mol.is_valid?.();
  if (mol && mol.delete) mol.delete();
  return !!valid;
}

/**
 * Get V2000 MOL block from SMILES (for 3Dmol). Returns null if invalid.
 * @param {string} smiles
 * @returns {Promise<string|null>}
 */
export async function getMolblock(smiles) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return null;
  const mod = await initRDKit();
  const mol = mod.get_mol(smiles.trim());
  if (!mol || !mol.is_valid?.()) {
    if (mol && mol.delete) mol.delete();
    return null;
  }
  const block = mol.get_molblock?.() ?? null;
  if (mol && mol.delete) mol.delete();
  return block;
}

/**
 * Get InChI string from SMILES (for lookup, databases). Returns null if invalid.
 * @param {string} smiles
 * @returns {Promise<string|null>}
 */
export async function getInchi(smiles) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return null;
  const mod = await initRDKit();
  const mol = mod.get_mol(smiles.trim());
  if (!mol || !mol.is_valid?.()) {
    if (mol && mol.delete) mol.delete();
    return null;
  }
  const inchi = mol.get_inchi?.() ?? null;
  if (mol && mol.delete) mol.delete();
  return inchi;
}

/**
 * Get molecular descriptors (JSON object). Returns null if invalid.
 * @param {string} smiles
 * @returns {Promise<object|null>}
 */
export async function getDescriptors(smiles) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return null;
  const mod = await initRDKit();
  const mol = mod.get_mol(smiles.trim());
  if (!mol || !mol.is_valid?.()) {
    if (mol && mol.delete) mol.delete();
    return null;
  }
  try {
    const raw = mol.get_descriptors?.();
    const out = raw ? JSON.parse(raw) : null;
    if (mol && mol.delete) mol.delete();
    return out;
  } catch {
    if (mol && mol.delete) mol.delete();
    return null;
  }
}

/**
 * Get SVG string for a SMILES (optional alternative to Smiles Drawer).
 * @param {string} smiles
 * @param {number} [width=250]
 * @param {number} [height=200]
 * @returns {Promise<string|null>}
 */
export async function getSvg(smiles, width = 250, height = 200) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return null;
  const mod = await initRDKit();
  const mol = mod.get_mol(smiles.trim());
  if (!mol || !mol.is_valid?.()) {
    if (mol && mol.delete) mol.delete();
    return null;
  }
  const svg = mol.get_svg?.(width, height) ?? null;
  if (mol && mol.delete) mol.delete();
  return svg;
}

/**
 * Render SMILES to an offscreen canvas and return a PNG Blob (for download).
 * @param {string} smiles
 * @param {number} [width=400]
 * @param {number} [height=320]
 * @returns {Promise<Blob|null>}
 */
export async function getPngBlob(smiles, width = 400, height = 320) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return null;
  const mod = await initRDKit();
  const mol = mod.get_mol(smiles.trim());
  if (!mol || !mol.is_valid?.()) {
    if (mol && mol.delete) mol.delete();
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    mol.draw_to_canvas(canvas, width, height);
  } finally {
    if (mol && mol.delete) mol.delete();
  }
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob || null),
      "image/png",
      1.0
    );
  });
}

/**
 * Render Lewis structure (explicit H, all atoms visible) to PNG. Uses add_hs() then draws.
 * Optionally passes drawing options to try to show lone pairs if supported by the build.
 * @param {string} smiles
 * @param {number} [width=400]
 * @param {number} [height=320]
 * @returns {Promise<Blob|null>}
 */
export async function getLewisPngBlob(smiles, width = 400, height = 320) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return null;
  const mod = await initRDKit();
  const mol = mod.get_mol(smiles.trim());
  if (!mol || !mol.is_valid?.()) {
    if (mol && mol.delete) mol.delete();
    return null;
  }
  let molblockWithH;
  try {
    molblockWithH = mol.add_hs?.();
  } finally {
    if (mol && mol.delete) mol.delete();
  }
  if (!molblockWithH || typeof molblockWithH !== "string") return null;
  const molWithH = mod.get_mol(molblockWithH);
  if (!molWithH || !molWithH.is_valid?.()) {
    if (molWithH && molWithH.delete) molWithH.delete();
    return null;
  }
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  try {
    const details = { width, height, explicitMethyl: true };
    if (molWithH.draw_to_canvas_with_highlights) {
      molWithH.draw_to_canvas_with_highlights(canvas, JSON.stringify(details));
    } else {
      molWithH.draw_to_canvas(canvas, width, height);
    }
  } finally {
    if (molWithH && molWithH.delete) molWithH.delete();
  }
  return new Promise((resolve) => {
    canvas.toBlob(
      (blob) => resolve(blob || null),
      "image/png",
      1.0
    );
  });
}

function decodeV2000ChargeCode(code) {
  // Molfile V2000 atom charge field mapping
  // 0 = 0, 1=+3, 2=+2, 3=+1, 5=-1, 6=-2, 7=-3
  switch (code) {
    case 1: return 3;
    case 2: return 2;
    case 3: return 1;
    case 5: return -1;
    case 6: return -2;
    case 7: return -3;
    default: return 0;
  }
}

function parseV2000Molblock(molblock) {
  const lines = String(molblock || "").replace(/\r\n/g, "\n").split("\n");
  if (lines.length < 4) return null;
  const counts = lines[3] || "";
  const atomCount = parseInt(counts.slice(0, 3), 10);
  const bondCount = parseInt(counts.slice(3, 6), 10);
  if (!Number.isFinite(atomCount) || !Number.isFinite(bondCount) || atomCount <= 0) return null;

  const atoms = [];
  const bonds = [];
  const charges = new Map(); // 0-based atom index -> formal charge

  const atomStart = 4;
  const bondStart = atomStart + atomCount;
  for (let i = 0; i < atomCount; i++) {
    const line = lines[atomStart + i] || "";
    // fixed-width parse (more reliable than splitting for coords)
    const x = parseFloat(line.slice(0, 10));
    const y = parseFloat(line.slice(10, 20));
    const z = parseFloat(line.slice(20, 30));
    const symbol = (line.slice(31, 34) || "").trim() || "C";
    // also attempt split for charge code if present
    const parts = line.trim().split(/\s+/);
    const chargeCode = parts.length >= 6 ? parseInt(parts[5], 10) : 0;
    const fc = decodeV2000ChargeCode(Number.isFinite(chargeCode) ? chargeCode : 0);
    if (fc) charges.set(i, fc);
    atoms.push({ i, x, y, z, symbol });
  }

  for (let i = 0; i < bondCount; i++) {
    const line = lines[bondStart + i] || "";
    const a1 = parseInt(line.slice(0, 3), 10) - 1;
    const a2 = parseInt(line.slice(3, 6), 10) - 1;
    const order = parseInt(line.slice(6, 9), 10);
    if (!Number.isFinite(a1) || !Number.isFinite(a2) || a1 < 0 || a2 < 0) continue;
    bonds.push({ a1, a2, order: Number.isFinite(order) ? order : 1 });
  }

  // Parse M  CHG lines (override atom charge code if present)
  for (let li = bondStart + bondCount; li < lines.length; li++) {
    const line = lines[li] || "";
    if (!line.startsWith("M  CHG")) continue;
    const parts = line.trim().split(/\s+/);
    // M CHG n idx1 chg1 idx2 chg2 ...
    const n = parseInt(parts[2], 10);
    if (!Number.isFinite(n) || n <= 0) continue;
    for (let k = 0; k < n; k++) {
      const idx = parseInt(parts[3 + k * 2], 10) - 1;
      const chg = parseInt(parts[4 + k * 2], 10);
      if (Number.isFinite(idx) && idx >= 0 && idx < atomCount && Number.isFinite(chg)) {
        charges.set(idx, chg);
      }
    }
  }

  return { atoms, bonds, charges };
}

function getValenceElectrons(symbol) {
  const s = String(symbol || "").trim();
  switch (s) {
    case "H": return 1;
    case "B": return 3;
    case "C": return 4;
    case "N": return 5;
    case "O": return 6;
    case "F": return 7;
    case "Si": return 4;
    case "P": return 5;
    case "S": return 6;
    case "Cl": return 7;
    case "Br": return 7;
    case "I": return 7;
    default: return null;
  }
}

function inferLonePairs({ atoms, bonds, charges }) {
  const bondOrderSum = new Array(atoms.length).fill(0);
  const neighbors = new Array(atoms.length).fill(null).map(() => []);
  for (const b of bonds) {
    const o = b.order === 2 || b.order === 3 ? b.order : 1;
    bondOrderSum[b.a1] += o;
    bondOrderSum[b.a2] += o;
    neighbors[b.a1].push(b.a2);
    neighbors[b.a2].push(b.a1);
  }

  const out = new Array(atoms.length).fill(null).map(() => ({ lpPairs: 0, radical: 0 }));
  for (const a of atoms) {
    const ve = getValenceElectrons(a.symbol);
    if (ve == null) continue;
    const fc = charges.get(a.i) || 0;
    const nonBondingElectrons = ve - fc - bondOrderSum[a.i];
    if (!Number.isFinite(nonBondingElectrons)) continue;
    const nb = Math.max(0, nonBondingElectrons);
    const radical = nb % 2;
    const pairs = Math.floor(nb / 2);
    out[a.i] = { lpPairs: pairs, radical };
  }
  return { lonePairs: out, neighbors };
}

function escapeXml(s) {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderTextbookLewisSvg(parsed, width, height) {
  const { atoms, bonds, charges } = parsed;
  if (!atoms.length) return null;

  // compute bounds in mol coords
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const a of atoms) {
    if (!Number.isFinite(a.x) || !Number.isFinite(a.y)) continue;
    minX = Math.min(minX, a.x);
    minY = Math.min(minY, a.y);
    maxX = Math.max(maxX, a.x);
    maxY = Math.max(maxY, a.y);
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) return null;

  const pad = 18;
  const dx = Math.max(1e-6, maxX - minX);
  const dy = Math.max(1e-6, maxY - minY);
  const scale = Math.min((width - pad * 2) / dx, (height - pad * 2) / dy);
  const mapX = (x) => (x - minX) * scale + pad;
  const mapY = (y) => (maxY - y) * scale + pad;

  // estimate typical bond length (screen units)
  const bondLens = [];
  for (const b of bonds) {
    const a1 = atoms[b.a1], a2 = atoms[b.a2];
    if (!a1 || !a2) continue;
    const x1 = mapX(a1.x), y1 = mapY(a1.y);
    const x2 = mapX(a2.x), y2 = mapY(a2.y);
    const L = Math.hypot(x2 - x1, y2 - y1);
    if (Number.isFinite(L) && L > 1) bondLens.push(L);
  }
  const bondLen = bondLens.length ? (bondLens.sort((a, b) => a - b)[Math.floor(bondLens.length / 2)]) : 40;

  const atomR = Math.max(8, Math.min(12, bondLen * 0.22));
  const stroke = 2.4;
  const bondOffset = Math.max(3.0, bondLen * 0.08);

  const { lonePairs, neighbors } = inferLonePairs(parsed);

  const atomPos = atoms.map((a) => ({ x: mapX(a.x), y: mapY(a.y), symbol: a.symbol, i: a.i }));

  const svgParts = [];
  svgParts.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`
  );
  svgParts.push(`<rect x="0" y="0" width="${width}" height="${height}" fill="transparent" />`);

  // bonds first
  for (const b of bonds) {
    const p1 = atomPos[b.a1], p2 = atomPos[b.a2];
    if (!p1 || !p2) continue;
    const dxs = p2.x - p1.x;
    const dys = p2.y - p1.y;
    const L = Math.hypot(dxs, dys) || 1;
    const ux = dxs / L, uy = dys / L;
    const px = -uy, py = ux;

    const x1 = p1.x + ux * atomR;
    const y1 = p1.y + uy * atomR;
    const x2 = p2.x - ux * atomR;
    const y2 = p2.y - uy * atomR;

    const order = b.order === 2 || b.order === 3 ? b.order : 1;
    const line = (xa, ya, xb, yb) =>
      `<line x1="${xa.toFixed(2)}" y1="${ya.toFixed(2)}" x2="${xb.toFixed(2)}" y2="${yb.toFixed(2)}" stroke="#e2e8f0" stroke-width="${stroke}" stroke-linecap="round" />`;

    if (order === 1) {
      svgParts.push(line(x1, y1, x2, y2));
    } else if (order === 2) {
      svgParts.push(line(x1 + px * bondOffset, y1 + py * bondOffset, x2 + px * bondOffset, y2 + py * bondOffset));
      svgParts.push(line(x1 - px * bondOffset, y1 - py * bondOffset, x2 - px * bondOffset, y2 - py * bondOffset));
    } else {
      svgParts.push(line(x1, y1, x2, y2));
      svgParts.push(line(x1 + px * bondOffset * 1.6, y1 + py * bondOffset * 1.6, x2 + px * bondOffset * 1.6, y2 + py * bondOffset * 1.6));
      svgParts.push(line(x1 - px * bondOffset * 1.6, y1 - py * bondOffset * 1.6, x2 - px * bondOffset * 1.6, y2 - py * bondOffset * 1.6));
    }
  }

  // lone pairs (dots) then atoms on top
  const dotR = Math.max(1.4, Math.min(2.2, bondLen * 0.045));
  const pairRadius = Math.max(atomR + 6, bondLen * 0.28);
  const dotSep = Math.max(3.5, bondLen * 0.10);

  const putDot = (x, y) => `<circle cx="${x.toFixed(2)}" cy="${y.toFixed(2)}" r="${dotR}" fill="#e2e8f0" />`;

  for (const a of atomPos) {
    const lp = lonePairs[a.i]?.lpPairs || 0;
    const rad = lonePairs[a.i]?.radical || 0;
    if (!lp && !rad) continue;
    if (String(a.symbol) === "H") continue;

    const neigh = neighbors[a.i] || [];
    const vectors = neigh
      .map((ni) => atomPos[ni])
      .filter(Boolean)
      .map((p) => {
        const vx = p.x - a.x;
        const vy = p.y - a.y;
        const L = Math.hypot(vx, vy) || 1;
        return { x: vx / L, y: vy / L };
      });

    let baseAngle = 0;
    if (vectors.length) {
      // direction away from bonds: negative of sum of bond unit vectors
      let sx = 0, sy = 0;
      for (const v of vectors) { sx -= v.x; sy -= v.y; }
      if (Math.hypot(sx, sy) < 1e-6) {
        // fallback: opposite first bond
        sx = -vectors[0].x;
        sy = -vectors[0].y;
      }
      baseAngle = Math.atan2(sy, sx);
    } else {
      baseAngle = -Math.PI / 2;
    }

    const makeAngles = (n) => {
      if (n === 1) return [baseAngle];
      if (n === 2) return [baseAngle - 0.45, baseAngle + 0.45];
      if (n === 3) return [baseAngle - 0.65, baseAngle, baseAngle + 0.65];
      if (n === 4) return [baseAngle - 0.9, baseAngle - 0.3, baseAngle + 0.3, baseAngle + 0.9];
      // clamp
      const out = [];
      for (let k = 0; k < Math.min(n, 4); k++) out.push(baseAngle + (k - 1.5) * 0.6);
      return out;
    };

    const angles = makeAngles(lp);
    for (const ang of angles) {
      const cx = a.x + Math.cos(ang) * pairRadius;
      const cy = a.y + Math.sin(ang) * pairRadius;
      // two dots perpendicular to angle direction
      const px = -Math.sin(ang);
      const py = Math.cos(ang);
      svgParts.push(putDot(cx + px * (dotSep / 2), cy + py * (dotSep / 2)));
      svgParts.push(putDot(cx - px * (dotSep / 2), cy - py * (dotSep / 2)));
    }
    if (rad) {
      // single electron as a single dot along baseAngle
      const cx = a.x + Math.cos(baseAngle) * pairRadius;
      const cy = a.y + Math.sin(baseAngle) * pairRadius;
      svgParts.push(putDot(cx, cy));
    }
  }

  // atom labels + charges
  svgParts.push(`<g font-family="ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, Helvetica, Arial" fill="#e2e8f0">`);
  for (const a of atomPos) {
    const sym = escapeXml(a.symbol);
    svgParts.push(
      `<text x="${a.x.toFixed(2)}" y="${(a.y + 4.5).toFixed(2)}" font-size="${Math.max(12, bondLen * 0.32).toFixed(1)}" text-anchor="middle">${sym}</text>`
    );
    const fc = charges.get(a.i) || 0;
    if (fc) {
      const sign = fc > 0 ? "+" : "−";
      const mag = Math.abs(fc);
      const txt = mag === 1 ? sign : String(mag) + sign;
      svgParts.push(
        `<text x="${(a.x + atomR * 0.9).toFixed(2)}" y="${(a.y - atomR * 0.9).toFixed(2)}" font-size="${Math.max(10, bondLen * 0.22).toFixed(1)}" text-anchor="start">${escapeXml(txt)}</text>`
      );
    }
  }
  svgParts.push(`</g>`);

  svgParts.push(`</svg>`);
  return svgParts.join("");
}

/**
 * Generate a "textbook-style" Lewis SVG for a validated SMILES:
 * - explicit hydrogens and carbons
 * - inferred lone pairs for common main-group atoms
 * @param {string} smiles
 * @param {number} [width=320]
 * @param {number} [height=256]
 * @returns {Promise<string|null>} SVG string
 */
export async function getTextbookLewisSvg(smiles, width = 320, height = 256) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return null;
  const mod = await initRDKit();
  const mol = mod.get_mol(smiles.trim());
  if (!mol || !mol.is_valid?.()) {
    if (mol && mol.delete) mol.delete();
    return null;
  }
  let molblockWithH;
  try {
    molblockWithH = mol.add_hs?.();
  } finally {
    if (mol && mol.delete) mol.delete();
  }
  if (!molblockWithH || typeof molblockWithH !== "string") return null;
  const molH = mod.get_mol(molblockWithH);
  if (!molH || !molH.is_valid?.()) {
    if (molH && molH.delete) molH.delete();
    return null;
  }
  let coordsBlock = null;
  try {
    coordsBlock = molH.get_new_coords ? molH.get_new_coords(true) : molH.get_molblock?.();
  } finally {
    if (molH && molH.delete) molH.delete();
  }
  if (!coordsBlock) return null;
  const parsed = parseV2000Molblock(coordsBlock);
  if (!parsed) return null;
  return renderTextbookLewisSvg(parsed, width, height);
}

/** Sanitize a string for use as a filename (no path, no unsafe chars). */
function safeFilename(name, maxLen = 40) {
  const s = String(name)
    .replace(/[^\w\-_.]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "") || "structure";
  return s.slice(0, maxLen);
}

/**
 * Trigger download of structure as PNG. Filename defaults to "structure.png" or derived from smiles.
 * @param {string} smiles
 * @param {string} [filename] e.g. "water.png"
 */
export async function downloadStructureAsPng(smiles, filename) {
  const blob = await getPngBlob(smiles);
  if (!blob) return;
  const name = filename && filename.endsWith(".png") ? filename : (filename ? safeFilename(filename) + ".png" : "structure.png");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

/**
 * Trigger download of structure as MOL (V2000). Use in computational chemistry tools.
 * @param {string} smiles
 * @param {string} [filename] e.g. "water.mol"
 */
export async function downloadStructureAsMol(smiles, filename) {
  const molBlock = await getMolblock(smiles);
  if (!molBlock) return;
  const name = filename && filename.endsWith(".mol") ? filename : (filename ? safeFilename(filename) + ".mol" : "structure.mol");
  const blob = new Blob([molBlock], { type: "chemical/x-mdl-molfile" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}
