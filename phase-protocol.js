import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const config = window.AEGIS_CONFIG || {};
const db = config.supabaseUrl && config.supabaseAnonKey ? createClient(config.supabaseUrl, config.supabaseAnonKey) : null;
const $ = (selector) => document.querySelector(selector);

const phases = [
  {
    id: 0, code: "PHASE 0", title: "Recovery", label: "ACTIVE PROTOCOL",
    mandate: "Rebuild the foundation. Protect capital. Improve one deliberate action at a time.",
    focus: "ACL recovery evidence, clinician guidance, calm trading process, and daily consistency.",
    unlock: "Sports and Performance remain locked. Recovery stays visible.",
    evidence: ["Orthopedic assessment or clinician-directed return plan is in place.", "Recovery mission has a clear evidence-based finish line—not an arbitrary percentage.", "You can follow the prescribed plan without unresolved warning signs."],
    gate: null,
    missions: [
      ["Define orthopedic recovery plan", "Recovery", "Do now", "Clinician guidance and your recovery criteria are recorded."],
      ["Restore ACL capacity", "Recovery", "Do now", "Recovery completion is defined by evidence, not a percentage."],
      ["Execute trading process", "Trading", "Schedule", "A written pre-market, risk, and review process is followed."],
    ],
    operations: [["Complete prescribed ACL rehab", "Recovery"], ["Schedule or attend orthopedic appointment", "Recovery"], ["Log pain, swelling, and rehab response", "Recovery"], ["Pre-market analysis", "Trading"], ["Review charts and document one lesson", "Trading"]],
    systems: ["Recovery reports", "Rehab-safe Gym", "Trading process log"]
  },
  {
    id: 1, code: "PHASE I", title: "Recruit", label: "NEXT PROTOCOL",
    mandate: "Build the habits and baseline capability that make discipline dependable.",
    focus: "Recovery-safe training, disciplined trading execution, useful study, and durable daily systems.",
    unlock: "Sports and Performance can be considered after Recovery is complete and you approve archiving it.",
    evidence: ["Recovery completion has been confirmed with the appropriate clinician guidance.", "A consistent training and recovery rhythm is sustainable.", "Trading and operations are being logged honestly and reviewed weekly."],
    gate: { discipline: 7, trading: 4, mind: 9, body: 5 },
    missions: [
      ["Build a 12-week consistency standard", "Self Mastery", "Do now", "Daily operations and weekly reviews are completed with evidence."],
      ["Establish trading playbook", "Trading", "Do now", "Your setups, risk limits, and review rules are documented."],
      ["Build strength foundation", "Recovery", "Schedule", "Training progresses only within cleared capacity."],
    ],
    operations: [["Complete weekly trading review", "Trading"], ["Backtest one setup and record the result", "Trading"], ["Read one chapter", "Self Mastery"], ["Log a recovery-safe gym session", "Recovery"], ["Plan the week and reset the system", "Self Mastery"]],
    systems: ["Weekly planning", "Strength foundations", "Consistency ledger"]
  },
  {
    id: 2, code: "PHASE II", title: "Apprentice", label: "FUTURE PROTOCOL",
    mandate: "Train the systems until reliable execution becomes your default.",
    focus: "Verified trading process, stronger physical capacity, Special Projects execution, and deliberate skill-building.",
    unlock: "Higher-intensity performance goals and structured business growth become available.",
    evidence: ["Your core routines remain stable under normal life pressure.", "Trading decisions are supported by enough logged evidence to review objectively.", "You have a clear project system and ship consistently."],
    gate: { discipline: 15, trading: 11, mind: 18, body: 12 },
    missions: [
      ["Validate high-quality trade setups", "Trading", "Do now", "A sufficient sample size identifies your strongest execution conditions."],
      ["Build funded-account readiness", "Trading", "Schedule", "Risk limits and a challenge plan are defined before scale."],
      ["Ship the CCFX content system", "Business", "Schedule", "A repeatable idea-to-published-content process exists."],
    ],
    operations: [["Filter trade journal by setup and session", "Trading"], ["Complete a backtest block", "Trading"], ["Log a cleared sports or performance session", "Recovery"], ["Script or publish one piece of content", "Business"], ["Complete Special Projects deep work", "Business"]],
    systems: ["Detective filters", "Account intelligence", "Sports / Performance access"]
  },
  {
    id: 3, code: "PHASE III", title: "Vigilante", label: "FUTURE PROTOCOL",
    mandate: "Turn stable capability into a wider, calmer operating range under pressure.",
    focus: "Trading maturity, durable athletic capacity, Special Projects systems, and leadership under pressure.",
    unlock: "The system emphasizes scale through proof: more responsibility, never more chaos.",
    evidence: ["Your core routines stay intact through high-demand periods.", "Your trading review identifies repeatable strengths and mistakes with enough sample size.", "Projects, health, and capital are progressing without one area consuming the others."],
    gate: { discipline: 24, trading: 18, mind: 29, body: 23 },
    missions: [
      ["Scale only validated trading risk", "Trading", "Do now", "Scale decisions are supported by documented performance evidence."],
      ["Build high-performance capacity", "Recovery", "Schedule", "Training and recovery remain sustainable under real pressure."],
      ["Systemize Special Projects", "Business", "Schedule", "Recurring work has clear process, ownership, and review."],
    ],
    operations: [["Review monthly trading performance", "Trading"], ["Run a performance training block", "Recovery"], ["Practice a pressure-tested skill", "Self Mastery"], ["Document one Special Projects system", "Business"], ["Complete leadership or communication practice", "Self Mastery"]],
    systems: ["Performance dashboard", "Advanced risk review", "Leadership missions"]
  },
  {
    id: 4, code: "PHASE IV", title: "Legend", label: "LONG-TERM PROTOCOL",
    mandate: "Maintain capability. Compound judgment. Build a life that holds its standard.",
    focus: "Long-term health, financial resilience, leadership, contribution, and continuous refinement.",
    unlock: "The system shifts from unlocking basics to protecting and improving high standards.",
    evidence: ["This phase is ongoing: review annually, refine deliberately, and avoid needless escalation."],
    gate: { discipline: 34, trading: 26, mind: 40, body: 34 },
    missions: [
      ["Complete annual strategy review", "Self Mastery", "Schedule", "Health, capital, relationships, and long-term projects are reviewed together."],
      ["Protect long-term capital", "Trading", "Do now", "Capital allocation follows a written risk and wealth plan."],
      ["Build a contribution project", "Business", "Schedule", "Teach, mentor, or build something that outlasts the current goal."],
    ],
    operations: [["Run annual strategic review", "Self Mastery"], ["Review capital allocation and risk", "Trading"], ["Mentor or teach one useful lesson", "Business"], ["Perform maintenance health review", "Recovery"], ["Define the next Mastery Cycle", "Self Mastery"]],
    systems: ["Annual strategy", "Capital protection", "Mastery Cycles"]
  }
];

let currentPhase = 0;
let existingMissionTitles = new Set();
let phaseSyncChannel = null;
let phaseLoadInFlight = null;

// A private, browser-local planning aid alongside the existing phase roadmap.
// It never creates missions or sends messages on the user's behalf.
function mountCampaignCheckIn() {
  const phase = $("#phase-protocol");
  if (!phase || document.querySelector("#campaign-check-in")) return;
  const panel = document.createElement("section");
  panel.id = "campaign-check-in";
  panel.className = "panel";
  panel.style.cssText = "margin-top:16px;padding:20px;display:grid;gap:12px";
  panel.innerHTML = `<div><p class="eyebrow amber">FIVE-YEAR PLAN / WEEKLY CHECK-IN</p><h3>Make the next 90 days count.</h3><p class="body-copy">Trading can remain your primary skill. Protect the foundations that give you time to learn: essentials, recovery, honest records, and people you trust.</p></div>
    <label>One outcome for the next 90 days<textarea data-campaign-field="outcome" rows="2" placeholder="Choose an outcome within your influence, such as a documented and reviewed process."></textarea></label>
    <label>Small weekly actions<textarea data-campaign-field="actions" rows="2" placeholder="What can you repeat each week? Include the four pillars and your trading process."></textarea></label>
    <label>Protect the base<textarea data-campaign-field="base" rows="2" placeholder="How will you cover essentials and keep that money separate from trading? What signals mean you pause?"></textarea></label>
    <label>Accountability check-in<textarea data-campaign-field="person" rows="2" placeholder="Who will you check in with and when? Make the invitation yourself when ready."></textarea></label>
    <label>This week's honest review<textarea data-campaign-field="review" rows="4" placeholder="What did I promise? What happened? What got in the way? What is one adjustment for next week?"></textarea></label>
    <p class="body-copy">A missed day needs no catch-up. Return to the next small action. Your answers are saved only in this browser on this device and are not synced or sent to anyone.</p><p data-campaign-save role="status"></p>`;
  phase.after(panel);
  const key = "aegis-campaign-check-in-v1";
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem(key) || "{}"); } catch { saved = {}; }
  panel.querySelectorAll("[data-campaign-field]").forEach((field) => {
    field.style.cssText = "display:block;width:100%;box-sizing:border-box;margin-top:6px;padding:10px;background:#06101d;color:#eff7ff;border:1px solid #36536f;border-radius:5px;font:inherit";
    field.value = typeof saved[field.dataset.campaignField] === "string" ? saved[field.dataset.campaignField] : "";
    field.addEventListener("input", () => {
      saved[field.dataset.campaignField] = field.value;
      try { localStorage.setItem(key, JSON.stringify(saved)); panel.querySelector("[data-campaign-save]").textContent = "Saved on this device."; }
      catch { panel.querySelector("[data-campaign-save]").textContent = "Could not save in this browser. Copy your notes before leaving."; }
    });
  });
}

function currentLevels() {
  try { return JSON.parse(localStorage.getItem("aegis-character-levels") || "{}"); }
  catch { return {}; }
}

function gateRows(phase) {
  if (!phase.gate) return "<span class=\"phase-gate-clear\">No level gate — evidence review remains required.</span>";
  const levels = currentLevels();
  return Object.entries(phase.gate).map(([key, requirement]) => {
    const actual = Number(levels[key] || 0);
    return `<span class="${actual >= requirement ? "met" : ""}">${key.replace("ccfx", "CCFX").replace(/^./, character => character.toUpperCase())} LV ${actual} / ${requirement}</span>`;
  }).join("");
}

function gateMet(phase) {
  return !phase.gate || Object.entries(phase.gate).every(([key, requirement]) => Number(currentLevels()[key] || 0) >= requirement);
}

function dispatchPhase() {
  localStorage.setItem("aegis-active-phase", String(currentPhase));
  window.dispatchEvent(new CustomEvent("aegis:phase-changed", { detail: { phase: currentPhase } }));
}

function render() {
  const target = $("#phase-protocol");
  if (!target) return;
  mountCampaignCheckIn();
  const active = phases[currentPhase];
  const next = phases[currentPhase + 1];
  const mandate = $("#phase-mandate");
  if (mandate) mandate.textContent = `${active.code} — ${active.mandate}`;
  const suggestion = $("#operation-suggestion");
  if (suggestion) {
    suggestion.innerHTML = `<option value="">${active.code} recommendations — or create your own</option>${active.operations.map(([title, category]) => `<option value="${title}|${category}">${title}</option>`).join("")}`;
  }
  target.innerHTML = `
    <div class="phase-protocol-head">
      <div><p class="eyebrow amber">PHASE PROTOCOL</p><h3>${active.code} — ${active.title}</h3></div>
      <span class="phase-state">${active.label}</span>
    </div>
    <div class="phase-protocol-body">
      <div class="phase-main"><p>${active.mandate}</p><small>${active.focus}</small></div>
      <div class="phase-unlock"><span>STATUS</span><p>${active.unlock}</p></div>
    </div>
    <div class="phase-track" aria-label="Campaign phases">${phases.map((phase) => `<button type="button" class="phase-node ${phase.id === currentPhase ? "active" : ""} ${phase.id < currentPhase ? "complete" : ""}" data-phase-info="${phase.id}"><small>${phase.code}</small><strong>${phase.title}</strong></button>`).join("")}</div>
    ${next ? `<div class="phase-level-gate"><span>LEVEL GATE FOR ${next.code}</span><div>${gateRows(next)}</div></div>` : ""}
    <div class="phase-unlocks"><article><span>MISSION TEMPLATES</span>${(() => { const remaining = active.missions.filter(([title]) => !existingMissionTitles.has(String(title).trim().toLowerCase())); return remaining.length ? remaining.map(([title, category, priority, definition]) => `<button type="button" data-phase-mission="${active.id}" data-phase-mission-title="${title}" data-phase-mission-category="${category}" data-phase-mission-priority="${priority}" data-phase-mission-definition="${definition}">+ ${title}</button>`).join("") : "<p>All current phase templates are already active.</p>"; })()}</article><article><span>ACTIVE SYSTEMS</span>${active.systems.map((system) => `<p>◇ ${system}</p>`).join("")}</article></div>
    <div class="phase-actions"><button class="text-button" type="button" data-phase-info="${currentPhase}">View current evidence</button>${next ? `<button class="primary compact" type="button" data-phase-review>Review for ${next.code}</button>` : `<span class="phase-complete">Long-term protocol active</span>`}</div>`;
}

function openReview(phaseId) {
  const phase = phases[phaseId];
  const dialog = $("#phase-review-dialog");
  $("#phase-review-title").textContent = phaseId > currentPhase ? `Advance to ${phase.code} — ${phase.title}?` : `${phase.code} — ${phase.title}`;
  const eligible = phaseId === currentPhase + 1 && gateMet(phase);
  $("#phase-review-copy").textContent = phaseId > currentPhase ? (eligible ? "Level gate met. Advancement is evidence-based and still requires your explicit confirmation. This does not automatically remove Recovery." : "The level gate is not met yet. Keep logging real work; review remains available so you can see exactly what is required.") : phase.mandate;
  $("#phase-evidence-list").innerHTML = phase.evidence.map((item) => `<div><span>◇</span>${item}</div>`).join("");
  const confirm = $("#phase-review-confirmed");
  const action = $("#confirm-phase-advance");
  confirm.checked = false;
  const advance = phaseId === currentPhase + 1 && eligible;
  confirm.closest("label").hidden = !advance;
  action.hidden = !advance;
  action.textContent = `Advance to ${phase.code}`;
  dialog.dataset.targetPhase = String(phaseId);
  dialog.showModal();
}

async function persistPhase(nextPhase) {
  if (!db) { currentPhase = nextPhase; dispatchPhase(); render(); return; }
  const { data: sessionData } = await db.auth.getSession();
  const userId = sessionData.session?.user?.id;
  if (!userId) return alert("Sign in before changing your active phase.");
  const { error } = await db.from("phase_protocols").upsert({ user_id: userId, active_phase: nextPhase, advanced_at: new Date().toISOString() }, { onConflict: "user_id" });
  if (error) return alert(`Phase could not be updated: ${error.message}`);
  currentPhase = nextPhase;
  dispatchPhase(); render();
}

async function load() {
  if (phaseLoadInFlight) return phaseLoadInFlight;
  phaseLoadInFlight = (async () => {
  currentPhase = Number(localStorage.getItem("aegis-active-phase") || 0);
  let userId = null;
  if (db) {
    const { data: sessionData } = await db.auth.getSession();
    userId = sessionData.session?.user?.id;
    if (userId) {
      const loadSnapshot = async () => {
        const [phaseResult, missionsResult] = await Promise.all([
          db.from("phase_protocols").select("active_phase").eq("user_id", userId).maybeSingle(),
          db.from("missions").select("title").eq("user_id", userId),
        ]);
        return { phaseResult, missionsResult };
      };
      const { phaseResult, missionsResult } = window.AEGIS_DATA_GUARD
        ? await window.AEGIS_DATA_GUARD.run("phase-protocol:snapshot", loadSnapshot)
        : await loadSnapshot();
      const { data, error } = phaseResult;
      if (!error && data) currentPhase = Number(data.active_phase) || 0;
      if (!error && !data) {
        await db.from("phase_protocols").insert({ user_id: userId, active_phase: 0 });
        window.AEGIS_DATA_GUARD?.invalidate("phase-protocol:snapshot");
      }
      const missions = missionsResult.data;
      existingMissionTitles = new Set((missions || []).map((mission) => String(mission.title || "").trim().toLowerCase()));
    }
  }
  dispatchPhase(); render();
  // cross-browser-sync.js owns the one shared Realtime channel. Keeping a
  // phase-only channel here delivered the same phase row twice per change.
  })();
  try {
    return await phaseLoadInFlight;
  } finally {
    phaseLoadInFlight = null;
  }
}

document.addEventListener("click", (event) => {
  const close = event.target.closest("#phase-review-dialog .dialog-close");
  if (close) return $("#phase-review-dialog").close();
  const review = event.target.closest("[data-phase-review]");
  if (review) return openReview(currentPhase + 1);
  const info = event.target.closest("[data-phase-info]");
  if (info) return openReview(Number(info.dataset.phaseInfo));
  const template = event.target.closest("[data-phase-mission]");
  if (template) {
    window.dispatchEvent(new CustomEvent("aegis:phase-mission-template", { detail: { title: template.dataset.phaseMissionTitle, category: template.dataset.phaseMissionCategory, priority: template.dataset.phaseMissionPriority, definition: template.dataset.phaseMissionDefinition } }));
    return;
  }
  const confirm = event.target.closest("#confirm-phase-advance");
  if (confirm) {
    const dialog = $("#phase-review-dialog");
    const target = Number(dialog.dataset.targetPhase);
    if (!$("#phase-review-confirmed").checked) return alert("Confirm that the evidence is true before advancing.");
    persistPhase(target).then(() => dialog.close());
  }
});

load();
if (db) db.auth.onAuthStateChange((event) => { if (event !== "SIGNED_IN") return; setTimeout(load, 100); });
window.addEventListener("aegis:character-levels-changed", render);
window.addEventListener("aegis:missions-changed", () => setTimeout(load, 100));
window.addEventListener("aegis:data-changed", (event) => {
  if (event.detail?.source === "remote-phase") void load();
});
window.addEventListener("focus", () => { void load(); });
window.addEventListener("online", () => { void load(); });
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") void load(); });
