import { env, getDb, sendEmail } from "./lib/shared.mjs";

// Runs at 16:00 UTC daily (08:00 Pacific Standard Time; 09:00 during daylight time).
export const config = { schedule: "0 16 * * *" };
export default async () => {
  const db = await getDb();
  const [runs, approvals, payments, recentEvents] = await Promise.all([
    db.sql`SELECT COUNT(*)::int AS count FROM agent_runs WHERE created_at >= NOW() - INTERVAL '24 hours'`,
    db.sql`SELECT COUNT(*)::int AS count FROM approvals WHERE status = 'pending'`,
    db.sql`SELECT COUNT(*)::int AS count, COALESCE(SUM(amount_total),0)::bigint AS amount FROM stripe_events WHERE received_at >= NOW() - INTERVAL '24 hours' AND event_type = 'checkout.session.completed'`,
    db.sql`SELECT event_type, received_at FROM stripe_events ORDER BY received_at DESC LIMIT 5`
  ]);
  const metrics = { agent_runs_24h: runs[0]?.count || 0, pending_approvals: approvals[0]?.count || 0, completed_checkout_sessions_24h: payments[0]?.count || 0, payment_event_amount_minor_units: String(payments[0]?.amount || 0), recent_event_types: recentEvents.map(x => x.event_type) };
  const day = new Date().toISOString().slice(0,10);
  const summary = `Vault Foundry daily operations snapshot for ${day}. Agent runs in last 24 hours: ${metrics.agent_runs_24h}. Pending approvals: ${metrics.pending_approvals}. Completed Checkout Sessions in last 24 hours: ${metrics.payment_events_24h}. Checkout totals are Stripe event amounts, not confirmed bank deposits.`;
  await db.sql`INSERT INTO daily_reports (report_date, metrics, summary) VALUES (${day}::date, ${JSON.stringify(metrics)}::jsonb, ${summary}) ON CONFLICT (report_date) DO UPDATE SET metrics = EXCLUDED.metrics, summary = EXCLUDED.summary`;
  const sent = await sendEmail({ to: env("OPS_NOTIFICATION_EMAIL"), subject: `Vault Foundry daily report · ${day}`, text: `${summary}\n\nLatest event types: ${metrics.recent_event_types.join(", ") || "None"}` });
  if (sent.sent) await db.sql`UPDATE daily_reports SET emailed_at = NOW() WHERE report_date = ${day}::date`;
  return new Response(JSON.stringify({ ok: true, metrics, email_sent: sent.sent }), { headers: { "content-type": "application/json" } });
};
