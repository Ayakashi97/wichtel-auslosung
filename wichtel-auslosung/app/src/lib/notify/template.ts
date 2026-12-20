export interface TemplateVars {
  name: string;
  event: string;
  budget: string;
  link: string;
}

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** {{name}} {{event}} {{budget}} {{link}} – die gezogene Person ist absichtlich keine Variable (Blind Draw). */
export const renderText = (tpl: string, vars: TemplateVars) =>
  tpl.replace(/\{\{\s*(name|event|budget|link)\s*\}\}/g, (_, k: keyof TemplateVars) => vars[k]);

export function renderHtml(tpl: string, vars: TemplateVars) {
  const safe = Object.fromEntries(Object.entries(vars).map(([k, v]) => [k, escapeHtml(v)])) as unknown as TemplateVars;
  const body = renderText(escapeHtml(tpl), safe)
    .split(safe.link)
    .join(`<a href="${safe.link}" style="color:#007aff">${safe.link}</a>`)
    .replace(/\n/g, '<br>');
  return `<!doctype html><html lang="de"><body style="margin:0;padding:24px;background:#f2f2f7;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-size:16px;line-height:1.5;color:#000"><div style="max-width:520px;margin:0 auto;background:#fff;border-radius:16px;padding:24px">${body}</div></body></html>`;
}

export const subjectFor = (event: string, kind: 'draw' | 'wish' = 'draw') =>
  kind === 'wish' ? `Deine Wünsche fürs Wichteln – ${event}` : `Deine Wichtel-Auslosung – ${event}`;
