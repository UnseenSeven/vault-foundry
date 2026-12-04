import { env, getDb, json, safeEqual } from "./lib/shared.mjs";
function authorized(request) {
  const expected = env("VAULT_ADMIN_KEY");
  return expected.length >= 32 && safeEqual(request.headers.get("x-vault-admin-key") || "", expected);
}
export default async (request) => {
  if (!authorized(request)) return json({ error: "Access denied." }, 401);
  try {
    const db = await getDb();
    if (request.method === "GET") {
      const [runs, approvals, payments, reports, contacts] = await Promise.all([
        db.sql`SELECT id, agent_key, agent_name, mission, created_at FROM agent_runs ORDER BY created_at DESC LIMIT 20`,
        db.sql`SELECT id, item_type, title, payload, status, created_at, reviewed_at, reviewer FROM approvals ORDER BY created_at DESC LIMIT 50`,
        db.sql`SELECT event_type, livemode, amount_total, currency, received_at FROM stripe_events ORDER BY received_at DESC LIMIT 20`,
        db.sql`SELECT report_date, metrics, summary, emailed_at FROM daily_reports ORDER BY report_date DESC LIMIT 7`,
        db.sql`SELECT id, name, email, inquiry_type, message, created_at FROM contacts ORDER BY created_at DESC LIMIT 20`
      ]);
      return json({ runs, approvals, payments, reports, contacts });
    }
    if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
    const body = await request.json();
    if (body.action === "create_approval") {
      const allowed = ["social_post", "email", "buyer_reply", "campaign_change", "other"];
      if (!allowed.includes(body.item_type) || !String(body.title || "").trim()) return json({ error: "A valid item_type and title are required." }, 400);
      const [item] = await db.sql`INSERT INTO approvals (item_type, title, payload) VALUES (${body.item_type}, ${String(body.title).slice(0,180)}, ${JSON.stringify(body.payload || {})}::jsonb) RETURNING id, item_type, title, payload, status, created_at`;
      return json({ item }, 201);
    }
    if (body.action === "review_approval") {
      const status = body.decision === "approve" ? "approved" : body.decision === "reject" ? "rejected" : "";
      if (!status || !Number.isInteger(Number(body.id))) return json({ error: "Provide an approval id and approve/reject decision." }, 400);
      const [item] = await db.sql`UPDATE approvals SET status = ${status}, reviewed_at = NOW(), reviewer = 'site-admin' WHERE id = ${Number(body.id)} AND status = 'pending' RETURNING id, status, reviewed_at`;
      if (!item) return json({ error: "Pending approval not found." }, 404);
      return json({ item, note: "This records your decision only. It does not publish, email, spend, or alter Stripe." });
    }
    return json({ error: "Unknown action." }, 400);
  } catch (error) { console.error("ops_api_failed", error?.message); return json({ error: "Operations data is unavailable. Check database setup and function logs." }, 503); }
};
