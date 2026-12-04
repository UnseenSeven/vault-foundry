import { env, getDb, json, sendEmail } from "./lib/shared.mjs";
const attempts = new Map();
export default async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const origin = request.headers.get("origin");
  if (origin) { try { if (new URL(origin).host !== new URL(request.url).host) return json({ error: "Origin not allowed." }, 403); } catch { return json({ error: "Origin not allowed." }, 403); } }
  const ip = request.headers.get("x-nf-client-connection-ip") || "unknown";
  const now = Date.now(); const recent = (attempts.get(ip) || []).filter(t => now - t < 60_000);
  if (recent.length >= 5) return json({ error: "Too many inquiries from this connection. Please wait and try again." }, 429);
  recent.push(now); attempts.set(ip, recent);
  let body; try { body = await request.json(); } catch { return json({ error: "Invalid request." }, 400); }
  if (String(body.website || "").trim()) return json({ received: true });
  const name = String(body.name || "").trim().slice(0,120);
  const email = String(body.email || "").trim().slice(0,254);
  const type = String(body.inquiry_type || "General question").trim().slice(0,80);
  const message = String(body.message || "").trim().slice(0,5000);
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !message) return json({ error: "Enter your name, a valid email, and a message." }, 400);
  try {
    const db = await getDb();
    await db.sql`INSERT INTO contacts (name, email, inquiry_type, message) VALUES (${name}, ${email}, ${type}, ${message})`;
    const sent = await sendEmail({ to: env("OPS_NOTIFICATION_EMAIL"), subject: `New Ark Angel Treasures inquiry · ${type}`, text: `Name: ${name}\nEmail: ${email}\nType: ${type}\n\n${message}` });
    return json({ received: true, notification_sent: sent.sent });
  } catch (error) { console.error("contact_submission_failed", error?.message); return json({ error: "We could not save your inquiry right now. Please try again later." }, 503); }
};
