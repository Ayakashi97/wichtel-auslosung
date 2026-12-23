import crypto from 'node:crypto';
import { escapeHtml } from './notify/template';

export const GIFT_ICON = `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>`;

const PRINT_SCRIPT = "document.getElementById('print').onclick=()=>window.print()";
const PRINT_HASH = crypto.createHash('sha256').update(PRINT_SCRIPT).digest('base64');

/** Zettel zum Aufkleben. Nennt nur die beschenkte Person, nie die schenkende. Beim Drucken bleibt nur er sichtbar (72 × 40 mm, oben mittig auf A4). */
export function giftTag(name: string, event: string) {
  // Lange Namen kleiner setzen: Platz für das längste Wort bzw. zwei Zeilen (Maß in % der Zettelbreite)
  const size = Math.max(4, Math.min(14, 130 / Math.max(...name.split(/\s+/).map((w) => w.length), name.length / 2)));
  return `<section class="tag" aria-label="Geschenk-Zettel"><div>
      <p class="tag-top"><span>${escapeHtml(event)}</span>${GIFT_ICON}</p>
      <p class="tag-for">Für<strong style="font-size:${size.toFixed(1)}cqw">${escapeHtml(name)}</strong></p>
      <p class="tag-from">Von deinem Wichtel</p>
    </div></section>
    <button type="button" id="print" aria-label="Zettel drucken" title="Zettel drucken">
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 9V3h12v6M6 14h12v8H6z"/></svg>
    </button>
    <p class="hint">Zettel drucken, ausschneiden und aufs Geschenk kleben. Öffnet sich kein Druckfenster, öffne den Link in Safari oder Chrome.</p>
    <script>${PRINT_SCRIPT}</script>`;
}

/** Eigenständige HTML-Seite für Teilnehmende: Inline-CSS, JS nur für den Drucken-Knopf (per Hash erlaubt), keine /_next-Assets (nur /r/ muss öffentlich sein). */
export function page(status: number, body: string) {
  const html = `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer">
<title>Wichtel-Auslosung</title>
<style>
:root{color-scheme:light dark;--bg:#f2f2f7;--card:#fff;--label:#000;--label2:rgba(60,60,67,.6);--sep:rgba(60,60,67,.18);--accent:#c62f2f}
@media (prefers-color-scheme:dark){:root{--bg:#000;--card:#1c1c1e;--label:#fff;--label2:rgba(235,235,245,.6);--sep:rgba(84,84,88,.6);--accent:#ff6961}}
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:flex;align-items:center;justify-content:center;padding:24px;background:var(--bg);color:var(--label);font:17px/1.45 -apple-system,BlinkMacSystemFont,"SF Pro Text",system-ui,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{width:100%;max-width:420px;text-align:center}
.eyebrow{margin:0 0 4px;font-size:13px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--accent)}
h1{margin:0;font-size:28px;letter-spacing:-.02em}
.lead{margin:8px 0 0;color:var(--label2)}
.name{margin:4px 0 24px;font-size:40px;font-weight:700;letter-spacing:-.03em;line-height:1.1}
.card{background:var(--card);border-radius:16px;text-align:left;overflow:hidden}
.row{display:flex;justify-content:space-between;gap:16px;padding:12px 16px}.row+.row{border-top:.5px solid var(--sep)}
.row span{color:var(--label2)}.row.col{flex-direction:column;gap:4px}.row p{margin:0}
.hint{margin:20px 8px 0;font-size:13px;color:var(--label2)}
textarea{width:100%;min-height:180px;margin:0;padding:12px 16px;border:0;border-radius:16px;background:var(--card);color:var(--label);font:inherit;resize:vertical}
textarea:focus{outline:3px solid color-mix(in srgb,#007aff 45%,transparent)}
button{margin-top:16px;width:52px;height:52px;border:0;border-radius:50%;background:#007aff;color:#fff;cursor:pointer;display:inline-flex;align-items:center;justify-content:center}
button:focus-visible{outline:3px solid color-mix(in srgb,#007aff 45%,transparent);outline-offset:2px}
.ok{margin:16px 0 0;padding:10px 14px;border-radius:12px;background:color-mix(in srgb,#34c759 18%,transparent);font-size:15px}
.sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)}
.tag{container-type:inline-size;aspect-ratio:9/5;margin-top:32px;background:#fff;color:#1a1a1a;border:1px dashed #b3b3b3;text-align:left}
.tag>div{height:100%;padding:5cqw 6cqw;display:flex;flex-direction:column;justify-content:space-between}.tag p{margin:0}
.tag-top{display:flex;justify-content:space-between;align-items:center;gap:3cqw;color:#c62f2f;font-size:4.2cqw;font-weight:600}
.tag-top span{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.tag-top svg{flex:none;width:8cqw;height:8cqw}
.tag-for,.tag-from{font-size:4.2cqw;line-height:1.3;color:#5e5e5e}
.tag strong{display:block;color:#1a1a1a;line-height:1.1;letter-spacing:-.02em;overflow-wrap:anywhere}
/* Rand 0: sonst druckt der Browser die Seitenadresse mit – und die ist der geheime Link */
@page{size:A4 portrait;margin:0}
@media print{body{display:block;min-height:0;padding:20mm 0 0;background:#fff}main{max-width:none}main>:not(.tag){display:none}.tag{width:72mm;height:40mm;margin:0 auto;print-color-adjust:exact;-webkit-print-color-adjust:exact}}
</style></head><body><main>${body}</main></body></html>`;
  return new Response(html, {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store, private',
      'Referrer-Policy': 'no-referrer',
      'X-Robots-Tag': 'noindex, nofollow',
      'X-Frame-Options': 'DENY',
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': `default-src 'none'; style-src 'unsafe-inline'; script-src 'sha256-${PRINT_HASH}'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'`,
    },
  });
}
