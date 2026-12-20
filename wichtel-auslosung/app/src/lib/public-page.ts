/** Eigenständige HTML-Seite für Teilnehmende: Inline-CSS, kein JS, keine /_next-Assets (nur /r/ muss öffentlich sein). */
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
      'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    },
  });
}
