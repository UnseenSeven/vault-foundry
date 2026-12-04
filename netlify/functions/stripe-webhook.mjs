import Stripe from "stripe";
import { env, getDb, json, sendEmail } from "./lib/shared.mjs";

export default async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  const secret = env("STRIPE_SECRET_KEY"); const signingSecret = env("STRIPE_WEBHOOK_SECRET");
  if (!secret || !signingSecret) return json({ error: "Stripe webhook is not configured." }, 503);
  const stripe = new Stripe(secret);
  const raw = await request.text(); const signature = request.headers.get("stripe-signature");
  let event;
  try { event = stripe.webhooks.constructEvent(raw, signature, signingSecret); }
  catch (error) { return json({ error: `Invalid Stripe signature: ${error.message}` }, 400); }
  const object = event.data?.object || {};
  const relevant = new Set(["checkout.session.completed", "payment_intent.succeeded", "charge.refunded", "invoice.payment_failed"]);
  try {
    const db = await getDb();
    const inserted = await db.sql`INSERT INTO stripe_events (event_id, event_type, livemode, amount_total, currency, customer_email, payload) VALUES (${event.id}, ${event.type}, ${Boolean(event.livemode)}, ${Number(object.amount_total ?? object.amount ?? 0)}, ${String(object.currency || "").toLowerCase()}, ${object.customer_details?.email || object.receipt_email || object.customer_email || null}, ${JSON.stringify({id: object.id, payment_status: object.payment_status || null, status: object.status || null, metadata: object.metadata || {}})}::jsonb) ON CONFLICT (event_id) DO NOTHING RETURNING event_id`;
    if (inserted.length && relevant.has(event.type)) {
      const amount = Number(object.amount_total ?? object.amount ?? 0) / 100;
      const currency = String(object.currency || "usd").toUpperCase();
      const email = env("OPS_NOTIFICATION_EMAIL");
      await sendEmail({ to: email, subject: `Ark Angel Treasures · ${event.type}`, text: `Stripe event: ${event.type}\nAmount: ${amount.toFixed(2)} ${currency}\nLive mode: ${event.livemode}\nEvent ID: ${event.id}\n\nThis is an event notification, not a settlement or bank-deposit confirmation.` });
    }
    return json({ received: true, duplicate: inserted.length === 0 });
  } catch (error) { console.error("stripe_webhook_storage_failed", error?.message); return json({ error: "Event verified but could not be recorded. Stripe may retry this event." }, 500); }
};
