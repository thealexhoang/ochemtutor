function safeFilename(name, maxLen = 60) {
  const s = String(name || "")
    .replace(/[^\w\-_.]/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "") || "image";
  return s.slice(0, maxLen);
}

function svgStringToDataUrl(svgString) {
  const svg = String(svgString || "");
  // Encode to base64 safely for unicode.
  const utf8 = new TextEncoder().encode(svg);
  let binary = "";
  for (let i = 0; i < utf8.length; i++) binary += String.fromCharCode(utf8[i]);
  const b64 = btoa(binary);
  return "data:image/svg+xml;base64," + b64;
}

export async function svgStringToPngBlob(svgString, width, height, { scale = 2, background = null } = {}) {
  if (!svgString || typeof svgString !== "string") return null;
  const w = Number.isFinite(width) ? width : 320;
  const h = Number.isFinite(height) ? height : 256;
  const s = Number.isFinite(scale) && scale > 0 ? scale : 2;

  const img = new Image();
  const url = svgStringToDataUrl(svgString);

  const loaded = new Promise((resolve, reject) => {
    img.onload = () => resolve();
    img.onerror = () => reject(new Error("Failed to load SVG for PNG export"));
  });

  // Avoid tainting by ensuring the SVG comes from a data URL we control.
  img.decoding = "async";
  img.src = url;
  await loaded;

  const canvas = document.createElement("canvas");
  canvas.width = Math.round(w * s);
  canvas.height = Math.round(h * s);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  if (background) {
    ctx.fillStyle = background;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }

  ctx.setTransform(s, 0, 0, s, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, 0, 0, w, h);

  return await new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob || null), "image/png", 1.0);
  });
}

export async function downloadSvgStringAsPng(svgString, filenameBase, width, height) {
  const blob = await svgStringToPngBlob(svgString, width, height, { scale: 2, background: null });
  if (!blob) return;
  const name = safeFilename(filenameBase || "textbook_lewis") + ".png";
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  URL.revokeObjectURL(a.href);
}

