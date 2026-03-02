/**
 * Fetch Common Name and IUPAC name for a SMILES via NCI CACTUS Chemical Identifier Resolver.
 * https://cactus.nci.nih.gov/chemical/structure_documentation
 */

const CACTUS_BASE = "https://cactus.nci.nih.gov/chemical/structure";

/** Encode SMILES for URL (# must be %23). */
function encodeSmiles(smiles) {
  return encodeURIComponent(smiles.trim());
}

/**
 * Fetch text from a CACTUS representation URL. Returns null on 404 or error.
 * @param {string} smiles
 * @param {string} representation e.g. "iupac_name", "names"
 * @returns {Promise<string|null>}
 */
async function fetchCactus(smiles, representation) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) return null;
  const encoded = encodeSmiles(smiles);
  const url = `${CACTUS_BASE}/${encoded}/${representation}`;
  try {
    const res = await fetch(url, { method: "GET" });
    if (!res.ok) return null;
    const text = await res.text();
    return text?.trim() || null;
  } catch {
    return null;
  }
}

/**
 * Get Common Name (first name from /names), IUPAC name, and molecular formula for a SMILES.
 * @param {string} smiles
 * @returns {Promise<{ commonName: string | null, iupacName: string | null, formula: string | null }>}
 */
export async function getChemicalNames(smiles) {
  if (!smiles || typeof smiles !== "string" || !smiles.trim()) {
    return { commonName: null, iupacName: null, formula: null };
  }
  try {
    const [namesText, iupacName, formula] = await Promise.all([
      fetchCactus(smiles, "names"),
      fetchCactus(smiles, "iupac_name"),
      fetchCactus(smiles, "formula"),
    ]);
    const commonName = namesText
      ? namesText.split(/\r?\n/)[0]?.trim() || null
      : null;
    return {
      commonName: commonName || null,
      iupacName: iupacName || null,
      formula: formula || null,
    };
  } catch {
    return { commonName: null, iupacName: null, formula: null };
  }
}
