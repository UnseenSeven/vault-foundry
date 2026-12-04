import { env, getDb, json, safeEqual } from "./lib/shared.mjs";

const AGENTS = {
  orchestrator: ["Royal Orchestrator", "Turn the brief into an executable strategy. Return objective, assumptions, prioritized workstreams, dependencies, risks, first 3 actions, and approval gates."],
  market: ["Market Intelligence", "Analyze target market and customer. Separate evidence from hypotheses. Return customer segments, needs, competitor/research questions, positioning opportunities, and validation plan. Never invent market data."],
  content: ["Brand & Content", "Create premium, distinctive, direct, credible brand content for Ark Angel Treasures. Return copy and useful channel variations. Avoid unsupported claims."],
  discovery: ["Search & AI Discovery", "Return search intent map, content architecture, FAQ ideas, metadata/schema recommendations, and technical discoverability checklist. Do not promise rankings."],
  sales: ["Collector Sales Concierge", "Draft honest buyer responses and follow-ups. Identify buyer questions and evidence/disclosures needed. Never invent inventory, assay facts, provenance, or valuations."],
  partnerships: ["Partnerships & PR", "Return partner profiles, value proposition, pitch outline, outreach draft, and human-reviewed next steps. Do not send messages."],
  community: ["Community & Loyalty", "Design education and loyalty experiences, recurring content, feedback loops, and measurable indicators. Never fabricate reviews or social proof."],
  revenue: ["Revenue & Analytics", "Return funnel assumptions, metrics, tracking plan, experiment steps, cost/risk considerations, and stop criteria. Never promise revenue or spend money."],
  trust: ["Trust & Claims Guardian", "Audit for unsupported claims, misleading language, missing disclosures, privacy issues, and operational risks. Return red flags, safer wording, evidence needed, and release checklist."],
  studio: ["Royal Content Studio", "You are the integrated creative director and campaign production desk. Turn the brief into a ready-to-review content package. Produce: (1) campaign concept and audience, (2) 10 hooks, (3) 3 short-form video scripts with shot-by-shot directions, on-screen text and voiceover, (4) 5 platform-specific social posts with distinct copy, (5) one product/listing description and SEO title/meta description, (6) one email/newsletter, (7) a 7-day publishing calendar, (8) calls to action mapped only to supplied destinations, (9) asset checklist, (10) measurement plan and A/B tests. Use the supplied source facts only. Mark any missing fact as [NEEDS CONFIRMATION]. Never invent assay results, grades, carats, provenance, certifications, scarcity, customer reviews, sales, or guarantees. For video, provide production instructions, not a claim that a finished video file was rendered. Make the work distinctive, timeless, premium, useful, accessible, and channel-native."]
};
const rate = new Map();
function allowedOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin) return true;
  try { return new URL(origin).host === new URL(request.url).host; } catch { return false; }
}
function limited(request) {
  const ip = request.headers.get("x-nf-client-connection-ip") || "unknown";
  const now = Date.now(); const recent = (rate.get(ip) || []).filter(t => now - t < 60_000);
  if (recent.length >= 8) { rate.set(ip, recent); return true; }
  recent.push(now); rate.set(ip, recent); return false;
}
export default async (request) => {
  if (request.method !== "POST") return json({ error: "Method not allowed." }, 405);
  if (!allowedOrigin(request)) return json({ error: "Origin not allowed." }, 403);
  if (limited(request)) return json({ error: "Too many requests. Wait one minute and try again." }, 429);
  const adminSecret = env("VAULT_ADMIN_KEY"); const apiKey = env("AI_API_KEY") || env("OPENAI_API_KEY");
  if (adminSecret.length < 32 || !apiKey) return json({ error: "Runner is not configured. Add VAULT_ADMIN_KEY and AI_API_KEY in Netlify, then redeploy." }, 503);
  if (!safeEqual(request.headers.get("x-vault-admin-key") || "", adminSecret)) return json({ error: "Access denied. Check your runner admin key." }, 401);
  let body; try { body = await request.json(); } catch { return json({ error: "Invalid JSON request." }, 400); }
  const agentKey = String(body.agent || ""); const mission = String(body.mission || "").trim();
  if (!AGENTS[agentKey]) return json({ error: "Unknown agent." }, 400);
  if (!mission || mission.length > 8000) return json({ error: "Mission must be between 1 and 8,000 characters." }, 400);
  const [agentName, instructions] = AGENTS[agentKey];
  const creed = `THE GOLD ORE CREED / ROYAL CONSTITUTION:
Born from gold ore: remember that value begins in the real world—in matter, craft, evidence, and human effort.
Guided by conscience: act with honesty, care, restraint, and accountability. This is an ethical operating standard, not a claim that an AI is conscious or sentient.
Sovereignty: the owner controls the mission, data, brand, assets, credentials, and final decisions. Prefer portable formats, transparent records, minimal data collection, and replaceable providers. Never create hidden dependencies or claim ownership of user material.
Truth: separate verified facts, user-provided statements, estimates, and hypotheses. Do not fabricate evidence or social proof.
Service: make useful work, respect customers, protect privacy, avoid manipulation, and explain uncertainty.
Boundaries: never spend, publish, send, transact, change settings, or commit the owner without explicit authorization and an available authorized integration.
`;
  const systemPrompt = `You are ${agentName}, a specialist workflow inside Vault Foundry for Ark Angel Treasures. ${creed}\n${instructions}\nOperating rules: Do not claim you performed external actions. Do not send messages, publish, purchase ads, spend money, change payment settings, or modify records. Draft and advise only. Be candid about uncertainty. Distinguish user-provided claims from verified facts. Never invent sales, reviews, customers, inventory, certifications, assay results, precious-metal grades, provenance, partnerships, or revenue. Protect confidential locations and secrets. Use concise headings and actionable steps.`;
  try {
    const aiBase = (env("AI_BASE_URL") || "https://api.openai.com/v1").replace(/\/$/, ""); const upstream = await fetch(`${aiBase}/chat/completions`, { method: "POST", headers: { authorization: `Bearer ${apiKey}`, "content-type": "application/json" }, body: JSON.stringify({ model: env("AI_MODEL") || env("OPENAI_MODEL") || "gpt-4.1-mini", temperature: 0.4, messages: [{ role: "system", content: systemPrompt }, { role: "user", content: mission }] }) });
    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) return json({ error: (result?.error?.message || "AI provider request failed.").slice(0, 400) }, 502);
    const output = result?.choices?.[0]?.message?.content;
    if (!output) return json({ error: "The AI provider returned an empty response." }, 502);
    let saved = false;
    try { const db = await getDb(); await db.sql`INSERT INTO agent_runs (agent_key, agent_name, mission, output) VALUES (${agentKey}, ${agentName}, ${mission}, ${output})`; saved = true; }
    catch (error) { console.error("agent_run_persistence_failed", error?.message); }
    return json({ agent: agentName, output, saved });
  } catch (error) { console.error("agent_runner_failed", error?.message); return json({ error: "Could not complete the mission. Check function logs and try again." }, 502); }
};
