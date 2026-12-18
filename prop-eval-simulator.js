// Evaluation-only model. No broker, account, or journal writes are made.
export function simulateEvaluation(rules, risk, rr, winRate, paths = 3000, random = Math.random, capture = 0) {
  let passed = 0, failed = 0, unfinished = 0;
  const samples = [];
  for (let p = 0; p < paths; p++) {
    let balance = 0, peak = 0, state = "unfinished";
    const line = [0];
    for (let day = 1; day <= rules.days && state === "unfinished"; day++) {
      let daily = 0;
      for (let t = 0; t < rules.tradesPerDay; t++) {
        const result = (random() < winRate ? risk * rr : -risk) - rules.cost;
        balance += result; daily += result;
        if (p < capture) line.push(balance);
        const floor = (rules.trailing === "static" ? 0 : peak) - rules.drawdown;
        if (balance <= floor) { state = "failed"; break; }
        if (balance >= rules.target && day >= rules.minDays) { state = "passed"; break; }
        // Daily loss is modeled as a hard breach at the close of a trade.
        if (rules.dailyLoss > 0 && daily <= -rules.dailyLoss) { state = "failed"; break; }
      }
      if (rules.trailing === "eod") peak = Math.max(peak, balance);
    }
    if (p < capture) samples.push({ line, state });
    if (state === "passed") passed++; else if (state === "failed") failed++; else unfinished++;
  }
  return { passed, failed, unfinished, paths, samples };
}

export function mountPropEvaluation(getData) {
  const host = document.querySelector("#detective-accounts");
  if (!host || document.querySelector("#prop-eval-lab")) return;
  const box = document.createElement("section");
  box.id = "prop-eval-lab"; box.className = "panel";
  box.style.cssText = "margin:20px 0;padding:20px;display:grid;gap:12px";
  box.innerHTML = `<div><p class="eyebrow blue-text">PROP FIRM MATH</p><h3>Evaluation risk simulator</h3><p>Compare fixed dollar risk and reward targets against an evaluation's rules. Five copied accounts share the same outcome; they are not independent chances.</p></div>
  <label>Existing prop account (reference) <select name="account"><option value="">Choose or test a new firm</option></select></label>
  <p data-journal-summary></p><p>Enter confirmed rules below. The account name is a reference only; rules are not inferred from the account balance. Inputs remain in this browser.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
  <label>Firm / scenario <input name="name" placeholder="Firm and program" required></label>
  <label>Profit target ($) <input name="target" type="number" min="1" required></label>
  <label>Maximum drawdown ($) <input name="drawdown" type="number" min="1" required></label>
  <label>Drawdown type <select name="trailing"><option value="static">Static</option><option value="eod">End-of-day trailing (uncapped)</option></select></label>
  <label>Daily loss breach ($; 0 = none) <input name="dailyLoss" type="number" min="0" value="0" required></label>
  <label>Minimum trading days <input name="minDays" type="number" min="1" value="1" required></label>
  <label>Maximum simulated days <input name="days" type="number" min="1" max="250" value="30" required></label>
  <label>Trades per day <input name="tradesPerDay" type="number" min="1" max="50" value="1" required></label>
  <label>Round-trip cost per trade ($) <input name="cost" type="number" min="0" value="0" required></label>
  <label>Evaluation fee per account ($) <input name="fee" type="number" min="0" value="0" required></label>
  <label>Risk from ($) <input name="riskMin" type="number" min="1" required></label>
  <label>Risk to ($) <input name="riskMax" type="number" min="1" required></label>
  <label>Risk step ($) <input name="riskStep" type="number" min="1" required></label></div>
  <label>One assumed win rate for an initial comparison (%) <input name="sharedRate" type="number" min="0" max="100" step="0.1" placeholder="Enter your assumed win rate"></label>
  <button type="button" class="secondary compact" data-fill-rates>Apply this rate to standard targets</button>
  <label>Reward target : assumed win rate (%), one per line<textarea name="rates" rows="5" placeholder="1:50&#10;1.5:45&#10;2:40" required></textarea></label>
  <p>For example, 1.5:45 means a 1:1.5 reward-to-risk target and a 45% win rate. 2:3 has the same 1.5R ratio. Applying one win rate to every target is a hypothetical comparison: a higher target may be reached less often. Replace the assumptions with target-specific evidence when available.</p>
  <button type="button" class="primary compact" data-run>Simulate evaluation</button><div data-results role="status"></div>
  <p>Model limits: independent trades, fixed risk and reward, no partial exits, slippage, intratrade drawdown, trailing caps, consistency rules, news restrictions or payout rules. Daily loss is a breach, not a stop-trading rule. Results are estimates for passing an evaluation, not expected payout or a firm recommendation. Unfinished paths are shown separately.</p>`;
  host.append(box);
  const key = "aegis-prop-eval-lab-v1";
  let stored = {}; try { stored = JSON.parse(localStorage.getItem(key) || "{}"); } catch {}
  const fields = [...box.querySelectorAll("[name]")];
  fields.forEach(field => { if (stored[field.name] != null && field.name !== "account") field.value = stored[field.name]; field.addEventListener("input", () => { stored[field.name] = field.value; try { localStorage.setItem(key, JSON.stringify(stored)); } catch {} }); });
  function refresh() {
    const data = getData(); const select = box.querySelector('[name="account"]'); const selected = select.value;
    select.replaceChildren(new Option("Choose or test a new firm", ""));
    data.accounts.filter(a => a.account_type === "Prop Firm").forEach(a => select.add(new Option(a.account_name, a.id)));
    select.value = selected;
    box.querySelector("[data-journal-summary]").textContent = data.decisive ? `Journal reference: ${data.wins}/${data.decisive} decisive closed trades won (${(100 * data.wins / data.decisive).toFixed(1)}%). This pooled rate is not a target-specific estimate.` : "Journal reference: no decisive closed trades available yet.";
  }
  box.querySelector('[name="account"]').addEventListener("focus", refresh);
  box.querySelector("[data-fill-rates]").addEventListener("click", () => {
    const field = box.querySelector('[name="sharedRate"]');
    if (field.value === "" || !field.reportValidity()) { field.focus(); return; }
    const rates = box.querySelector('[name="rates"]');
    rates.value = [0.5, 1, 1.5, 2, 2.5, 3].map(rr => `${rr}:${field.value}`).join("\n");
    rates.dispatchEvent(new Event("input", { bubbles: true }));
  });
  box.querySelector("[data-run]").addEventListener("click", () => {
    const out = box.querySelector("[data-results]");
    const get = name => box.querySelector(`[name="${name}"]`);
    if (!fields.every(f => f.reportValidity())) return;
    const val = name => Number(get(name).value);
    const rules = {target:val("target"),drawdown:val("drawdown"),dailyLoss:val("dailyLoss"),minDays:val("minDays"),days:val("days"),tradesPerDay:val("tradesPerDay"),cost:val("cost"),trailing:get("trailing").value};
    const min = val("riskMin"), max = val("riskMax"), step = val("riskStep");
    const rates = get("rates").value.trim().split(/\n/).map(line => line.trim().split(":").map(Number));
    if (!min || !step || max < min || (max-min)/step > 40 || rules.minDays > rules.days || rates.length > 12 || rates.some(v => v.length !== 2 || !Number.isFinite(v[0]) || v[0] <= 0 || !Number.isFinite(v[1]) || v[1] < 0 || v[1] > 100)) { out.textContent = "Check the risk range, days and target:win-rate entries (up to 41 risks and 12 targets)."; return; }
    if ((Math.floor((max-min)/step)+1) * rates.length * 3000 * rules.days * rules.tradesPerDay > 12000000) { out.textContent = "This grid is too large for the browser. Narrow the risk range, increase the step, or reduce the targets, days or trades per day."; return; }
    const results = [];
    for (const [rr, pct] of rates) for (let risk = min; risk <= max + 1e-8; risk += step) results.push({risk, rr, pct, ...simulateEvaluation(rules, risk, rr, pct / 100)});
    results.sort((a,b) => b.passed - a.passed || a.failed - b.failed);
    out.replaceChildren();
    const note = document.createElement("p"); note.textContent = `Sorted by simulated chance of passing within ${rules.days} days. The top line is the best result only among the inputs tested, not a proven real-world optimum. Five copied accounts have the same modeled pass/fail outcome; total evaluation fees are $${(5 * val("fee")).toFixed(2)}. Run-to-run sampling varies.`; out.append(note);
    const list = document.createElement("ol"); results.slice(0,10).forEach(row => { const li = document.createElement("li"); li.textContent = `$${row.risk.toFixed(2)} risk · ${row.rr}R · ${row.pct}% assumed win rate: pass ${(row.passed/row.paths*100).toFixed(1)}%, fail ${(row.failed/row.paths*100).toFixed(1)}%, unfinished ${(row.unfinished/row.paths*100).toFixed(1)}%`; list.append(li); }); out.append(list);
    const best = results[0], chart = simulateEvaluation(rules, best.risk, best.rr, best.pct / 100, 20, Math.random, 20);
    const heading = document.createElement("p"); heading.textContent = `20 illustrative paths for $${best.risk.toFixed(2)} risk / ${best.rr}R at ${best.pct}% assumed wins. Each line is a possible shared outcome for the five copied accounts; the percentages above use 3,000 separate simulations.`; out.append(heading);
    const values = chart.samples.flatMap(s => s.line).concat([rules.target, -rules.drawdown, 0]);
    const low = Math.min(...values), high = Math.max(...values), range = Math.max(1, high-low), width = 720, height = 220;
    const y = value => 10 + (high-value)/range*(height-20);
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"); svg.setAttribute("viewBox", `0 0 ${width} ${height}`); svg.setAttribute("role", "img"); svg.setAttribute("aria-label", "Illustrative simulated account paths; green reached the target, red breached a limit, gray remained unfinished."); svg.style.cssText = "width:100%;max-width:720px;background:#071522;border:1px solid #36536f";
    for (const [value,color] of [[rules.target,"#74d9a8"],[0,"#8195a9"]]) { const line=document.createElementNS(svg.namespaceURI,"line"); line.setAttribute("x1","0"); line.setAttribute("x2",String(width)); line.setAttribute("y1",String(y(value))); line.setAttribute("y2",String(y(value))); line.setAttribute("stroke",color); line.setAttribute("stroke-dasharray","5 5"); svg.append(line); }
    chart.samples.forEach(sample => { const line=document.createElementNS(svg.namespaceURI,"polyline"); line.setAttribute("points",sample.line.map((v,i)=>`${i/(rules.days*rules.tradesPerDay)*width},${y(v)}`).join(" ")); line.setAttribute("fill","none"); line.setAttribute("stroke",sample.state === "passed" ? "#74d9a8" : sample.state === "failed" ? "#ff8d81" : "#aabbd0"); line.setAttribute("stroke-opacity",".65"); line.setAttribute("stroke-width","1.5"); svg.append(line); }); out.append(svg);
  });
  refresh();
}
