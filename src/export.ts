import { zipSync, strToU8 } from "fflate";
import { approved, summaryText, type Case } from "./domain";
import { getFile } from "./storage";
export function download(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export async function exportPack(c: Case) {
  if (!approved(c)) throw new Error("Approve this revision before exporting.");
  const files: Record<string, Uint8Array> = {
    "summary.txt": strToU8(summaryText(c)),
    "case.json": strToU8(JSON.stringify(c, null, 2)),
  };
  const links: string[] = [];
  const missing: string[] = [],
    manifest: { id: string; path: string | null; status: string }[] = [];
  for (const t of c.turns) {
    if (t.audio) {
      const b = await getFile(t.audio);
      if (b) {
        const ext = b.type.includes("wav")
          ? "wav"
          : b.type.includes("mp4")
            ? "m4a"
            : b.type.includes("mpeg")
              ? "mp3"
              : b.type.includes("ogg")
                ? "ogg"
                : b.type.includes("flac")
                  ? "flac"
                  : "webm";
        const p = `audio/${t.id}.${ext}`;
        files[p] = new Uint8Array(await b.arrayBuffer());
        links.push(`<li><a href="${p}">${t.id} · original recording</a></li>`);
        manifest.push({ id: t.id, path: p, status: "included" });
      } else {
        missing.push(`Audio turn ${t.id}`);
        manifest.push({
          id: t.id,
          path: null,
          status: "missing from this browser",
        });
      }
    }
  }
  for (const a of c.attachments) {
    const b = await getFile(a.id);
    if (b) {
      const p = `documents/${a.id}-${a.name.replace(/[^\w. -]/g, "_")}`;
      files[p] = new Uint8Array(await b.arrayBuffer());
      links.push(
        `<li><a href="${p}">${escape(a.name)}</a> — supplied, not verified</li>`,
      );
      manifest.push({ id: a.id, path: p, status: "included" });
    } else {
      missing.push(`Attachment ${a.name}`);
      manifest.push({
        id: a.id,
        path: null,
        status: "missing from this browser",
      });
    }
  }
  files["media-manifest.json"] = strToU8(JSON.stringify(manifest, null, 2));
  const warning = missing.length
    ? `INCOMPLETE MEDIA PACK. Missing files:\n${missing.join("\n")}\nThe account may be reviewed, but original sources listed here are unavailable.\n\n`
    : "";
  files["summary.txt"] = strToU8(warning + summaryText(c));
  files["index.html"] = strToU8(
    `<!doctype html><meta charset="utf-8"><title>HaqBol case pack</title><style>body{font:17px/1.6 system-ui;max-width:900px;margin:40px auto;padding:20px}pre{white-space:pre-wrap}a{color:#145b4d}</style><h1>HaqBol · worker account</h1><pre>${escape(warning + summaryText(c))}</pre><h2>Included source files</h2><ul>${links.join("") || "<li>No media files available.</li>"}</ul><p>Unzip the whole folder before opening these relative links. The account chronology records when statements were captured; work dates are only those supplied by the worker.</p>`,
  );
  download(
    new Blob([new Uint8Array(zipSync(files)).buffer], {
      type: "application/zip",
    }),
    `haqbol-${c.id.slice(0, 8)}.zip`,
  );
  return { missing };
}
function escape(t: string) {
  return t.replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
}
