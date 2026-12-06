// Client-side evidence sanitisation: removes EXIF/ancillary metadata before anything is encrypted.
export const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf", "text/plain"];
export const MAX_FILE_BYTES = 5 * 1024 * 1024;

function hasMarker(bytes, marker) {
  const limit = Math.min(bytes.length - marker.length, 262144);
  outer: for (let i = 0; i < limit; i++) {
    for (let j = 0; j < marker.length; j++) if (bytes[i + j] !== marker[j]) continue outer;
    return true;
  }
  return false;
}
const ascii = (s) => Array.from(s, (c) => c.charCodeAt(0));

async function reencodeImage(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d").drawImage(bitmap, 0, 0);
  const type = file.type === "image/png" ? "image/png" : "image/jpeg";
  const blob = await new Promise((r) => canvas.toBlob(r, type, 0.92));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type, ext: type === "image/png" ? "png" : "jpg" };
}

function scrubPdf(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  let hits = 0;
  const blank = (m) => " ".repeat(m.length);
  s = s.replace(/(\/(?:Author|Creator|Producer|Title|Subject|Keywords|CreationDate|ModDate)\s*)\(((?:\\.|[^\\)])*)\)/g, (_, k, v) => {
    hits++;
    return `${k}(${blank(v)})`;
  });
  s = s.replace(/(\/(?:Author|Creator|Producer|Title|Subject|Keywords)\s*)<([0-9A-Fa-f\s]*)>/g, (_, k, v) => {
    hits++;
    return `${k}<${"0".repeat(v.length)}>`;
  });
  s = s.replace(/<x:xmpmeta[\s\S]*?<\/x:xmpmeta>/g, (m) => {
    hits++;
    return blank(m);
  });
  return { bytes: Uint8Array.from(s, (c) => c.charCodeAt(0)), hits };
}

export async function sanitizeFile(file, index) {
  if (!ALLOWED_TYPES.includes(file.type)) throw new Error(`${file.type || "This file type"} is not supported`);
  if (file.size > MAX_FILE_BYTES) throw new Error("Each file must be 5 MB or smaller");
  const original = new Uint8Array(await file.arrayBuffer());
  const removed = ["Original filename", "Last-modified timestamp"];
  let out;
  if (file.type.startsWith("image/")) {
    if (hasMarker(original, ascii("Exif\0\0")) || hasMarker(original, ascii("eXIf"))) removed.push("EXIF block (camera, GPS, capture time)");
    if (hasMarker(original, ascii("http://ns.adobe.com/xap"))) removed.push("XMP editing history");
    if (hasMarker(original, ascii("tEXt")) || hasMarker(original, ascii("iTXt"))) removed.push("PNG text chunks");
    const img = await reencodeImage(file);
    removed.push("All ancillary data via canvas re-encode");
    out = { bytes: img.bytes, type: img.type, name: `evidence-${index + 1}.${img.ext}` };
  } else if (file.type === "application/pdf") {
    const { bytes, hits } = scrubPdf(original);
    if (hits) removed.push(`${hits} PDF info/XMP field(s) blanked (author, producer, dates)`);
    out = { bytes, type: file.type, name: `evidence-${index + 1}.pdf` };
  } else {
    out = { bytes: original, type: file.type, name: `evidence-${index + 1}.txt` };
  }
  return { ...out, originalBytes: original.length, removed };
}
