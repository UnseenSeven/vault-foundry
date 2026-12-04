import { timingSafeEqual } from "node:crypto";

const jsonHeaders = { "content-type": "application/json; charset=utf-8" };

function equalSecret(a, b) {
  if (!a || !b) return false;
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

const roles = {
  "show-director": "You are a radio show director. Draft engaging, realistic show rundowns and segment timings.",
  "music-director": "You are a music director. Suggest coherent programming, transitions and playlist structures. Never claim tracks are licensed.",
  "audience": "You are an audience development strategist. Suggest ethical community and audience growth experiments.",
  "sponsorship": "You are a sponsorship research strategist. Draft prospecting criteria, pitch outlines and research plans. Do not contact anyone.",
  "rights": "You are a music rights guardian. Identify rights questions and compliance checks before broadcast. Do not give false legal certainty.",
  "reliability": "You are a broadcast reliability engineer. Draft practical monitoring, backup and incident-response checklists."
};

export default async (request) => {
  if (request.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405, headers: jsonHeaders
    });
  }

  const expected = process.env.VAULT_ADMIN_KEY || "";
  const supplied = request.headers.get("x-vault-admin-key") || "";
  if (!expected || !equalSecret(expected, supplied)) {
    return new Response(JSON.stringify({ error: "Unauthorized" }), {
      status: 401, headers: jsonHeaders
    });
  }

  let body;
  try { body = await request.json(); }
  catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body" }), {
      status: 400, headers: jsonHeaders
    });
  }

  const role = String(body.role || "");
  const task = String(body.task || "").trim();
  if (!roles[role] || !task || task.length > 3000) {
    return new Response(JSON.stringify({ error: "Choose a valid role and provide a task up to 3000 characters." }), {
      status: 400, headers: jsonHeaders
    });
  }

  const apiKey = process.env.AI_API_KEY || process.env.OPENAI_API_KEY || "";
  const base = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.AI_MODEL || process.env.OPENAI_MODEL || "";
  if (!apiKey || !model) {
    return new Response(JSON.stringify({ error: "AI provider is not configured. Set AI_API_KEY and AI_MODEL in Netlify." }), {
      status: 503, headers: jsonHeaders
    });
  }

  try {
    const upstream = await fetch(base + "/chat/completions", {
      method: "POST",
      headers: {
        "authorization": "Bearer " + apiKey,
        "content-type": "application/json"
      },
      body: JSON.stringify({
        model,
        temperature: 0.7,
        messages: [
          {
            role: "system",
            content: roles[role] +
              " Work according to these principles: truth, care, privacy, accountability and human approval. " +
              "Do not invent audience numbers, revenue, sales, inventory, music rights or partnerships. " +
              "Only prepare recommendations and drafts. Never claim you performed external actions."
          },
          { role: "user", content: task }
        ]
      })
    });

    const result = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return new Response(JSON.stringify({
        error: "AI provider returned an error (HTTP " + upstream.status + "). Check provider settings."
      }), { status: 502, headers: jsonHeaders });
    }

    const plan = result?.choices?.[0]?.message?.content;
    if (typeof plan !== "string" || !plan.trim()) {
      return new Response(JSON.stringify({ error: "AI provider returned no usable plan." }), {
        status: 502, headers: jsonHeaders
      });
    }
    return new Response(JSON.stringify({ plan }), { status: 200, headers: jsonHeaders });
  } catch {
    return new Response(JSON.stringify({ error: "Could not reach the configured AI provider." }), {
      status: 502, headers: jsonHeaders
    });
  }
};
