export function env(name) {
  try { return globalThis.Netlify?.env?.get?.(name) ?? process.env[name] ?? ""; }
  catch { return process.env[name] ?? ""; }
}
export function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
}
export function safeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let out = 0; for (let i = 0; i < a.length; i++) out |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return out === 0;
}
export async function sendEmail({to, subject, html, text}) {
  const key = env("RESEND_API_KEY");
  const from = env("RESEND_FROM_EMAIL");
  if (!key || !from || !to) return { sent: false, reason: "email_not_configured" };
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, text })
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.message || `Email provider returned ${response.status}`);
  return { sent: true, id: data.id };
}
export async function getDb() {
  const { getDatabase } = await import("@netlify/database");
  return getDatabase();
}
