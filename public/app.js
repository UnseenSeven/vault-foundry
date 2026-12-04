const agents = {
  orchestrator: ["Royal Orchestrator","Turn the brief into an executable strategy. Return: objective, assumptions, prioritized workstreams, dependencies, risks, first 3 actions, and approval gates."],
  market: ["Market Intelligence","Analyze the target market and customer. Separate evidence from hypotheses. Return customer segments, needs, competitor/research questions, positioning opportunities, and a validation plan. Do not invent market data."],
  content: ["Brand & Content","Create brand-consistent content for Ark Angel Treasures: premium, distinctive, direct, and credible. Return the requested copy plus channel variations and a content calendar where useful. Avoid unsupported claims."],
  discovery: ["Search & AI Discovery","Review the brief for search and AI-answer discoverability. Return page/topic architecture, search-intent map, FAQ ideas, metadata/schema recommendations, and technical checklist. Do not promise rankings."],
  sales: ["Collector Sales Concierge","Prepare a helpful, high-trust buyer conversation. Return buyer questions, a clear product explanation, an honest response draft, follow-up draft, and any evidence or disclosures needed. Never invent inventory or assay facts."],
  partnerships: ["Partnerships & PR","Develop partnership, sponsor, or press strategy. Return partner profiles, value proposition, pitch outline, outreach draft, and a human-reviewed next-step plan. Do not send anything."],
  community: ["Community & Loyalty","Design a customer education and loyalty experience. Return audience segments, useful recurring content, retention ideas, feedback loops, and measurable indicators. Avoid fake reviews or manufactured social proof."],
  revenue: ["Revenue & Analytics","Design a measurable revenue experiment. Return funnel assumptions, metrics, tracking plan, experiment steps, cost/risk considerations, and stop criteria. Do not promise revenue or spend money."],
  trust: ["Trust & Claims Guardian","Audit the brief and any proposed copy for unsupported claims, misleading language, missing disclosures, privacy issues, and operational risks. Return red flags, safer wording, evidence needed, and a release checklist."]
};
let selectedAgent = "orchestrator";
const $ = (id) => document.getElementById(id);
const dialog = $("key-dialog");
const statusEl = $("status");
const outputEl = $("output");
const runBtn = $("run-button");
const copyBtn = $("copy-output");
const queueBtn = $("queue-draft");
let lastOutput = "";
$("year").textContent = new Date().getFullYear();

document.querySelectorAll(".agent").forEach(button => button.addEventListener("click", () => {
  document.querySelectorAll(".agent").forEach(b => b.classList.remove("active"));
  button.classList.add("active");
  selectedAgent = button.dataset.agent;
  statusEl.textContent = `Selected: ${agents[selectedAgent][0]}`;
}));

function getAdminKey(){ return sessionStorage.getItem("vault_admin_key") || ""; }
$("unlock-button").addEventListener("click", () => {
  $("admin-key").value = "";
  dialog.showModal();
});
$("save-key").addEventListener("click", (event) => {
  event.preventDefault();
  const key = $("admin-key").value.trim();
  if(key.length < 32){ statusEl.textContent = "Admin key must be at least 32 characters."; return; }
  sessionStorage.setItem("vault_admin_key", key);
  dialog.close();
  statusEl.textContent = "Runner unlocked for this browser session.";
});
$("run-button").addEventListener("click", async () => {
  const mission = $("mission-input").value.trim();
  if(!mission){ statusEl.textContent = "Add a mission brief first."; return; }
  if(!getAdminKey()){ statusEl.textContent = "Unlock the runner first."; dialog.showModal(); return; }
  runBtn.disabled = true;
  runBtn.textContent = "Working…";
  statusEl.textContent = "Sending your mission to the secure server-side runner…";
  outputEl.textContent = "Working on your mission. Please keep this page open.";
  copyBtn.disabled = true;
  try{
    const response = await fetch("/api/agent-runner", {
      method: "POST",
      headers: {"Content-Type":"application/json","x-vault-admin-key":getAdminKey()},
      body: JSON.stringify({agent:selectedAgent, mission})
    });
    const data = await response.json().catch(() => ({}));
    if(!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    outputEl.textContent = data.output || "No output returned.";
    lastOutput = data.output || "";
    copyBtn.disabled = !data.output;
    queueBtn.disabled = !data.output;
    statusEl.textContent = `Completed: ${agents[selectedAgent][0]}. ${data.saved ? "Saved to operations history." : "Output returned; database history was not saved."} Review all recommendations before acting.`;
  }catch(error){
    outputEl.textContent = "The mission could not be completed.\n\n" + error.message;
    statusEl.textContent = "Runner error. Check deployment and environment-variable setup.";
  }finally{
    runBtn.disabled = false;
    runBtn.textContent = "Run mission ↗";
  }
});
async function loadOps(){
  const key = getAdminKey();
  if(!key){ $("ops-status").textContent = "Unlock the runner first."; return; }
  $("ops-status").textContent = "Loading operations data…";
  try{
    const response = await fetch("/api/ops", {headers:{"x-vault-admin-key":key}});
    const data = await response.json().catch(()=>({}));
    if(!response.ok) throw new Error(data.error || `Request failed (${response.status})`);
    const dashboard = $("ops-dashboard");
    const metric = (label,value) => `<div class="ops-metric"><small>${label}</small><b>${value}</b></div>`;
    dashboard.innerHTML = `<div class="ops-metrics">${metric("Recent agent runs",data.runs.length)}${metric("Pending approvals",data.approvals.filter(x=>x.status==="pending").length)}${metric("Stripe events",data.payments.length)}${metric("Daily reports",data.reports.length)}</div>`;
    const approvals = data.approvals.length ? data.approvals.map(item => `<article class="approval-item"><div><b>${escapeHtml(item.title)}</b><small>${escapeHtml(item.item_type)} · ${escapeHtml(item.status)}</small></div>${item.status === "pending" ? `<div class="approval-actions"><button data-review="approve" data-id="${item.id}">Approve</button><button data-review="reject" data-id="${item.id}">Reject</button></div>` : ""}</article>`).join("") : `<p class="microcopy">No approval items yet.</p>`;
    const runs = data.runs.slice(0,5).map(x=>`<li><b>${escapeHtml(x.agent_name)}</b> · ${escapeHtml(new Date(x.created_at).toLocaleString())}<br><span>${escapeHtml(x.mission.slice(0,140))}</span></li>`).join("") || "<li>No saved agent runs yet.</li>";
    const payments = data.payments.slice(0,5).map(x=>`<li><b>${escapeHtml(x.event_type)}</b> · ${escapeHtml(x.currency || "").toUpperCase()} · ${escapeHtml(x.livemode ? "Live" : "Test")}</li>`).join("") || "<li>No Stripe events recorded yet. Configure the webhook.</li>";
    const contacts = data.contacts.slice(0,8).map(x=>`<li><b>${escapeHtml(x.name)}</b> · ${escapeHtml(x.email)}<br><span>${escapeHtml(x.inquiry_type)} · ${escapeHtml(new Date(x.created_at).toLocaleString())}</span><br>${escapeHtml(x.message.slice(0,180))}</li>`).join("") || "<li>No inquiries recorded yet.</li>";
    dashboard.insertAdjacentHTML("beforeend", `<h4>Approval queue</h4>${approvals}<h4>Recent agent missions</h4><ul>${runs}</ul><h4>Recent Stripe events</h4><ul>${payments}</ul><h4>Customer inquiries</h4><ul>${contacts}</ul>`);
    dashboard.querySelectorAll("[data-review]").forEach(button=>button.addEventListener("click",()=>reviewApproval(button.dataset.id,button.dataset.review)));
    $("ops-status").textContent = "Operations data refreshed. Approval records do not trigger external actions.";
  }catch(error){ $("ops-status").textContent = error.message; }
}
function escapeHtml(value){return String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
async function reviewApproval(id,decision){
  try{
    const response = await fetch("/api/ops",{method:"POST",headers:{"content-type":"application/json","x-vault-admin-key":getAdminKey()},body:JSON.stringify({action:"review_approval",id:Number(id),decision})});
    const data = await response.json().catch(()=>({})); if(!response.ok) throw new Error(data.error || "Could not save review.");
    $("ops-status").textContent = `Item ${decision}d. No external action was taken.`; await loadOps();
  }catch(error){$("ops-status").textContent=error.message;}
}
$("refresh-ops").addEventListener("click",loadOps);
queueBtn.addEventListener("click",async()=>{
  if(!lastOutput || !getAdminKey()) return;
  try{
    const response = await fetch("/api/ops",{method:"POST",headers:{"content-type":"application/json","x-vault-admin-key":getAdminKey()},body:JSON.stringify({action:"create_approval",item_type:$("approval-type").value,title:`${agents[selectedAgent][0]} draft`,payload:{agent:selectedAgent,content:lastOutput}})});
    const data=await response.json().catch(()=>({})); if(!response.ok) throw new Error(data.error || "Could not queue draft.");
    $("ops-status").textContent="Draft added to approval queue. Nothing has been sent or published."; await loadOps();
  }catch(error){$("ops-status").textContent=error.message;}
});
copyBtn.addEventListener("click", async () => {
  try{ await navigator.clipboard.writeText(outputEl.textContent); statusEl.textContent = "Output copied."; }
  catch{ statusEl.textContent = "Copy unavailable in this browser."; }
});

const inquiryForm = $("vault-inquiry");
if(inquiryForm){
  inquiryForm.addEventListener("submit", async event=>{
    event.preventDefault(); const submit=inquiryForm.querySelector('button[type="submit"]'); submit.disabled=true; submit.textContent="Sending…";
    const values=Object.fromEntries(new FormData(inquiryForm).entries());
    try{const response=await fetch("/api/contact",{method:"POST",headers:{"content-type":"application/json"},body:JSON.stringify(values)});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Submission failed.");inquiryForm.reset();submit.textContent="Inquiry received ✓";inquiryForm.insertAdjacentHTML("beforeend",'<p class="status">Thank you. Your inquiry has been securely recorded.</p>');}
    catch(error){submit.disabled=false;submit.textContent="Send inquiry ↗";alert(error.message);}
  });
}


// Royal Content Studio — generates a complete reviewable campaign package.
let studioOutput = "";
const studioStatus = $("studio-status");
$("studio-unlock").addEventListener("click",()=>{ $("admin-key").value=""; dialog.showModal(); });
$("studio-generate").addEventListener("click",async()=>{
  const brief=$("studio-brief").value.trim();
  if(!brief){studioStatus.textContent="Describe what we are promoting first.";return;}
  if(!getAdminKey()){studioStatus.textContent="Unlock the runner first.";dialog.showModal();return;}
  const mission=[
    "Create a complete campaign package for the Royal Content Studio.",
    `Brand: ${$("studio-brand").value}`,
    `Objective: ${$("studio-goal").value}`,
    `Channels: ${$("studio-channels").value}`,
    `Creative direction: ${$("studio-tone").value}`,
    `Campaign brief: ${brief}`,
    `Additional verified facts, links and boundaries: ${$("studio-facts").value.trim()||"None supplied. Flag missing facts instead of guessing."}`,
    "Produce a campaign concept, audience, 10 hooks, 3 short video scripts with shot lists and voiceover, 5 channel-native posts, a product/landing page description, SEO title and meta description, one email, a 7-day content calendar, CTAs, asset checklist, measurement plan and 2 A/B tests. Use clear headings. Label assumptions and missing details. Do not invent facts, results, testimonials, provenance, assay data, or finished media files. Do not publish or send anything."
  ].join("\n\n");
  const button=$("studio-generate");button.disabled=true;button.textContent="Forging campaign…";studioStatus.textContent="The Royal Content Studio is creating your campaign package…";$("studio-empty").hidden=true;$("studio-result").hidden=false;$("studio-result").textContent="Working…";$("studio-copy").disabled=true;$("studio-queue").disabled=true;
  try{const response=await fetch("/api/agent-runner",{method:"POST",headers:{"Content-Type":"application/json","x-vault-admin-key":getAdminKey()},body:JSON.stringify({agent:"studio",mission})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||`Request failed (${response.status})`);studioOutput=data.output||"";$("studio-result").textContent=studioOutput;$("studio-copy").disabled=!studioOutput;$("studio-queue").disabled=!studioOutput;lastOutput=studioOutput;studioStatus.textContent=data.saved?"Campaign package generated and saved to agent history. Review facts and approvals before use.":"Campaign package generated. Database history was unavailable; copy your work before leaving.";}catch(error){$("studio-result").textContent="The campaign could not be generated.\n\n"+error.message;studioStatus.textContent="Runner error. Check deployment and environment variables.";studioStatus.classList.add("studio-status-error");}finally{button.disabled=false;button.textContent="Forge campaign pack ↗";}
});
$("studio-copy").addEventListener("click",async()=>{try{await navigator.clipboard.writeText(studioOutput);studioStatus.textContent="Campaign copied.";}catch{studioStatus.textContent="Copy unavailable in this browser.";}});
$("studio-queue").addEventListener("click",async()=>{if(!studioOutput||!getAdminKey())return;try{const response=await fetch("/api/ops",{method:"POST",headers:{"content-type":"application/json","x-vault-admin-key":getAdminKey()},body:JSON.stringify({action:"create_approval",item_type:"campaign_pack",title:`Royal Content Studio — ${$("studio-brand").value}`,payload:{agent:"studio",brand:$("studio-brand").value,content:studioOutput}})});const data=await response.json().catch(()=>({}));if(!response.ok)throw new Error(data.error||"Could not queue campaign.");studioStatus.textContent="Campaign package queued for owner review. Nothing was published or sent.";loadOps();}catch(error){studioStatus.textContent=error.message;}});
