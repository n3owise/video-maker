// Uploads one file to Object Storage. Also runs alone:
//   node scripts/3-upload.mjs out/<job>/<job>.mp4
import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { basename } from "node:path";
import { pathToFileURL } from "node:url";

if (existsSync(".env")) process.loadEnvFile(".env");
export const canUpload = () => Boolean(process.env.OCI_UPLOAD_URL);

export async function upload(file) {
  const body = readFileSync(file), md5 = createHash("md5").update(body).digest("base64");
  // Oracle checks Content-MD5 and rejects the upload if the bytes differ.
  const res = await fetch(process.env.OCI_UPLOAD_URL.replace(/\/?$/, "/") + encodeURIComponent(basename(file)), {
    method: "PUT", body, headers: { "content-type": file.endsWith(".mp4") ? "video/mp4" : "text/plain; charset=utf-8", "content-md5": md5 },
  });
  // The link is a secret, so errors report the status only.
  if (!res.ok) throw new Error(`Upload failed: HTTP ${res.status}. The link may have expired.`);
  const stored = res.headers.get("opc-content-md5");
  if (stored && stored !== md5) throw new Error("Upload arrived damaged (checksum differs)");
  console.log(`  uploaded ${basename(file)}, ${body.length} bytes, checksum ${stored === md5 ? "confirmed by Oracle" : "sent"}`);
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (!canUpload()) { console.error("Set OCI_UPLOAD_URL in .env"); process.exit(1); }
  await upload(process.argv[2]);
}
