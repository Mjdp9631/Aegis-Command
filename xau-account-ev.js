// Scenario analysis only. Uses an empirical distribution of journal returns.
export function runXauModel(cfg, returns, n = 5000) {
  let pass = 0, evalFail = 0, evalOpen = 0, paid = 0, fundFail = 0, fundOpen = 0;
  let payoutTotal = 0;
  function stage(target, loss, dailyLimit, days, minDays, risk, mode) {
    let balance = 0, peak = 0;
    for (let day = 1; day <= days; day++) {
      const sample = returns[Math.floor(Math.random() * returns.length)];
      const pnl = sample / cfg.historicalRisk * risk - cfg.tradeCost;
      balance += pnl;
      if (balance <= (mode === "eod" ? peak : 0) - loss || (dailyLimit > 0 && pnl <= -dailyLimit)) return "failed";
      if (balance >= target && day >= minDays) return "success";
      if (mode === "eod") peak = Math.max(peak, balance);
    }
    return "open";
  }
  for (let i = 0; i < n; i++) {
    const ev = cfg.stage === "funded" ? "success" : stage(cfg.evalTarget, cfg.evalLoss, cfg.evalDaily, cfg.evalDays, cfg.evalMinDays, cfg.evalRisk, cfg.evalTrail);
    if (ev === "failed") { evalFail++; continue; }
    if (ev === "open") { evalOpen++; continue; }
    pass++;
    const funded = stage(cfg.payoutTarget, cfg.fundLoss, cfg.fundDaily, cfg.fundDays, cfg.fundMinDays, cfg.fundRisk, cfg.fundTrail);
    if (funded === "failed") fundFail++;
    else if (funded === "open") fundOpen++;
    else { paid++; payoutTotal += Math.min(cfg.payoutGross, cfg.payoutCap || Infinity) * cfg.split / 100; }
  }
  const evalFees = cfg.stage === "funded" ? 0 : cfg.evalFee * n + cfg.activationFee * pass;
  return { n, pass, evalFail, evalOpen, paid, fundFail, fundOpen, net: (payoutTotal - evalFees) / n };
}

export function mountXauAccountEV(getData) {
  const host = document.querySelector('#prop-eval-lab');
  if (!host || document.querySelector('#xau-account-ev')) return;
  const section = document.createElement('section'); section.id = 'xau-account-ev';
  section.style.cssText = 'margin:18px 0;padding:18px;border:1px solid #36536f;border-radius:6px;display:grid;gap:12px';
  section.innerHTML = `<h3>XAUUSD: evaluation to payout</h3><p>One trade per day. Replays randomly sampled closed XAUUSD journal returns. All five copied accounts share one simulated path. This is scenario analysis, not a trading instruction.</p>
  <label>Existing prop account <select name="account"><option value="">Choose account</option></select></label><p data-account-detail></p><p data-xau-summary></p><label>Return sample <select name="sampleSource"><option value="journal">Live journal only</option><option value="manual">Manual backtest only</option><option value="combined">Combine journal and manual backtest</option></select></label><label>Manual backtest P&amp;L percentages, one per line <textarea name="backtest" rows="4" placeholder="1.0&#10;-0.5&#10;0.75"></textarea></label><p>Backtest values must be realized returns as percentages of account balance, using the same historical-risk assumption below. These entries remain on this browser; they are not added to your journal.</p>
  <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:12px">
  <label>Start stage <select name="stage"><option value="eval">New evaluation</option><option value="funded">Already funded</option></select></label>
  <label>Historical risk per trade (% of account) <input name="historicalRisk" type="number" min="0.001" step="any" required placeholder="Required assumption"></label>
  <label>Eval profit still required ($) <input name="evalTarget" type="number" min="0.01" step="any" required></label><label>Eval loss remaining ($) <input name="evalLoss" type="number" min="0.01" step="any" required></label>
  <label>Eval daily loss limit ($; 0 = none) <input name="evalDaily" type="number" min="0" value="0" required></label><label>Eval drawdown <select name="evalTrail"><option value="static">Static</option><option value="eod">End-of-day trailing, uncapped</option></select></label>
  <label>Eval min trading days <input name="evalMinDays" type="number" min="1" max="250" value="1" required></label><label>Eval max simulated days <input name="evalDays" type="number" min="1" max="250" value="60" required></label><label>Fixed evaluation risk ($) <input name="evalRisk" type="number" min="0.01" step="any" required></label>
  <label>Evaluation fee ($) <input name="evalFee" type="number" min="0" step="any" value="0" required></label><label>Activation fee ($) <input name="activationFee" type="number" min="0" step="any" value="0" required></label>
  <label>Additional profit needed for payout ($) <input name="payoutTarget" type="number" min="0.01" step="any" required></label><label>Gross first payout if reached ($) <input name="payoutGross" type="number" min="0" step="any" required></label><label>Funded loss remaining ($) <input name="fundLoss" type="number" min="0.01" step="any" required></label><label>Funded daily loss ($; 0 = none) <input name="fundDaily" type="number" min="0" value="0" required></label>
  <label>Funded drawdown <select name="fundTrail"><option value="static">Static</option><option value="eod">End-of-day trailing, uncapped</option></select></label><label>Funded min trading days <input name="fundMinDays" type="number" min="1" max="250" value="1" required></label><label>Funded max simulated days <input name="fundDays" type="number" min="1" max="250" value="60" required></label><label>Fixed funded risk ($) <input name="fundRisk" type="number" min="0.01" step="any" required></label>
  <label>Trader payout split (%) <input name="split" type="number" min="0" max="100" step="any" required></label><label>Gross payout cap ($; 0 = no cap) <input name="payoutCap" type="number" min="0" step="any" value="0" required></label><label>Extra cost per trade ($) <input name="tradeCost" type="number" min="0" step="any" value="0" required></label>
  <label>XAU ounces per lot <input name="ounces" type="number" min="0.001" step="any" placeholder="Check firm symbol spec" required></label><label>Stop distance in gold price ($/oz) <input name="stopDistance" type="number" min="0.001" step="any" required></label><label>Lot increment <input name="lotStep" type="number" min="0.0001" step="any" required></label>
  </div><button type="button" class="primary compact" data-xau-run>Simulate account journey</button><div data-xau-results role="status"></div>
  <details><summary>Compare fixed-risk amounts</summary><p>Starting risks are the evaluation and funded risk inputs above. Enter upper bounds and increments for the grid. Reward outcomes remain the historical journal distribution, not hypothetical target changes.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:12px"><label>Evaluation risk up to ($)<input name="evalRiskMax" type="number" min="0.01" step="any"></label><label>Evaluation risk step ($)<input name="evalRiskStep" type="number" min="0.01" step="any"></label><label>Funded risk up to ($)<input name="fundRiskMax" type="number" min="0.01" step="any"></label><label>Funded risk step ($)<input name="fundRiskStep" type="number" min="0.01" step="any"></label></div><button type="button" class="secondary compact" data-xau-compare>Compare risk grid</button><div data-xau-comparison role="status"></div></details>
  <p>Enter the current remaining distances yourself and verify firm rules. Each stage is modeled from its entered starting point, with its trailing high reset to that point. Percent returns are scaled using the stated constant historical risk; varying historical risk makes this an approximation. Payout is a single assumed first payout. Inputs save on this device only. Model excludes consistency, intratrade drawdown, daily resets other than one close/day, payout denials, trailing caps, resets, and future payouts. It assumes the entered payout can be withdrawn at the entered target. Open paths are not counted as failures; reported EV values unresolved paths at zero. Spread and commissions already included in journal returns must not be entered twice.</p>`;
  host.insertBefore(section, host.querySelector('[data-run]'));
  const key = 'aegis-xau-account-ev-v1'; let saved = {}; try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch {}
  const fields = [...section.querySelectorAll('[name]')];
  fields.forEach(field => { if (saved[field.name] != null && field.name !== 'account') field.value = saved[field.name]; field.addEventListener('input', () => { saved[field.name] = field.value; try { localStorage.setItem(key, JSON.stringify(saved)); } catch {} }); });
  function refresh() {
    const d = getData(), select = section.querySelector('[name="account"]'), previous = select.value;
    select.replaceChildren(new Option('Choose account', '')); d.accounts.filter(a => a.account_type === 'Prop Firm').forEach(a => select.add(new Option(a.account_name, a.id))); select.value = previous;
    const x = d.trades.filter(t => /^(?:XAU\/?USD|GOLD)(?:[.\-_][A-Z0-9]+)?$/i.test(String(t.pair || '').trim()) && String(t.trade_status || '').toLowerCase() !== 'open' && !['theoretical','forwardtest','backtest','backtesting','hindsight'].includes(String(t.account || '').trim().toLowerCase()) && t.pnl_percent != null && t.pnl_percent !== '' && Number.isFinite(Number(t.pnl_percent)));
    section.querySelector('[data-xau-summary]').textContent = `${x.length} closed, non-practice XAUUSD/GOLD journal rows with recorded P&L percentages available; review data quality before relying on this sample.`;
    return x;
  }
  function getSample(rows) {
    const source = section.querySelector('[name="sampleSource"]').value;
    const text = section.querySelector('[name="backtest"]').value.trim();
    const lines = text ? text.split(/\r?\n/).map(v => v.trim()).filter(Boolean) : [];
    if (source !== 'journal' && lines.some(v => !/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(v) || !Number.isFinite(Number(v)))) return null;
    const manual = lines.map(Number), journal = rows.map(t => Number(t.pnl_percent));
    return source === 'manual' ? manual : source === 'combined' ? journal.concat(manual) : journal;
  }
  const select = section.querySelector('[name="account"]');
  select.addEventListener('focus', refresh);
  select.addEventListener('change', () => { const a = getData().accounts.find(v => String(v.id) === select.value); section.querySelector('[data-account-detail]').textContent = a ? `Selected: ${a.account_name}; recorded stage: ${a.prop_phase || 'not specified'}. Rule settings below must be verified for this account.` : ''; });
  section.querySelector('[data-xau-run]').addEventListener('click', () => {
    const out = section.querySelector('[data-xau-results]'); const rows = refresh(), sample = getSample(rows);
    if (!select.value) { out.textContent = 'Choose an existing prop account first.'; return; }
    const stage = section.querySelector('[name="stage"]').value;
    const applicable = fields.filter(f => !['evalRiskMax','evalRiskStep','fundRiskMax','fundRiskStep'].includes(f.name) && (stage !== 'funded' || !['evalTarget','evalLoss','evalDaily','evalMinDays','evalDays','evalRisk','evalFee','activationFee'].includes(f.name)));
    if (!applicable.every(f => f.reportValidity())) return;
    if (!sample || !sample.length) { out.textContent = 'Add valid return percentages for the selected sample, one number per line.'; return; }
    const value = name => Number(section.querySelector(`[name="${name}"]`).value);
    const cfg = Object.fromEntries(fields.filter(f => f.name !== 'account').map(f => [f.name, f.tagName === 'SELECT' ? f.value : Number(f.value)]));
    if ((stage !== 'funded' && cfg.evalMinDays > cfg.evalDays) || cfg.fundMinDays > cfg.fundDays) { out.textContent = 'Minimum days cannot exceed the simulated horizon.'; return; }
    const result = runXauModel(cfg, sample);
    const lots = Math.floor((cfg.stage === 'funded' ? cfg.fundRisk : cfg.evalRisk) / (cfg.stopDistance * cfg.ounces) / cfg.lotStep + 1e-10) * cfg.lotStep;
    const percent = n => `${(n / result.n * 100).toFixed(1)}%`;
    const p1 = document.createElement('p'); p1.textContent = `${result.n.toLocaleString()} paths from ${sample.length} selected returns. ${stage === 'funded' ? 'Already funded: ' : `Evaluation passed ${percent(result.pass)}, failed ${percent(result.evalFail)}, unresolved ${percent(result.evalOpen)}. `}Reached modeled payout ${percent(result.paid)}; funded failure ${percent(result.fundFail)}; funded unresolved ${percent(result.fundOpen)} (all percentages per starting attempt).`;
    const p2 = document.createElement('p'); p2.textContent = `Illustrative net per starting attempt: $${result.net.toFixed(2)} per account, $${(result.net * 5).toFixed(2)} for five identical copied accounts. This excludes unmodeled costs and treats unresolved paths as $0; it is not a final EV.`;
    const p3 = document.createElement('p'); p3.textContent = `At the entered stop distance, the risk budget corresponds to at most ${Number(lots.toFixed(6))} lots before spread, commission and slippage. Confirm minimum size, step and symbol specification with your firm.`;
    out.replaceChildren(p1,p2,p3);
  });
  section.querySelector('[data-xau-compare]').addEventListener('click', () => {
    const out = section.querySelector('[data-xau-comparison]'), rows = refresh(), sample = getSample(rows), stage = section.querySelector('[name="stage"]').value;
    const required = fields.filter(f => !['evalRiskMax','evalRiskStep','fundRiskMax','fundRiskStep'].includes(f.name) && (stage !== 'funded' || !['evalTarget','evalLoss','evalDaily','evalMinDays','evalDays','evalRisk','evalFee','activationFee'].includes(f.name)));
    if (!select.value || !sample || !sample.length) { out.textContent = 'Choose an account and supply valid returns for the selected sample.'; return; }
    if (!required.every(f => f.reportValidity())) return;
    const cfg = Object.fromEntries(fields.filter(f => f.name !== 'account').map(f => [f.name, f.tagName === 'SELECT' ? f.value : Number(f.value)]));
    if (cfg.fundMinDays > cfg.fundDays || (stage !== 'funded' && cfg.evalMinDays > cfg.evalDays)) { out.textContent = 'Minimum days cannot exceed the simulation horizon.'; return; }
    function grid(start, end, step) { if (!(start > 0 && end >= start && step > 0)) return []; const size = Math.floor((end - start) / step + 1e-9) + 1; if (size > 16) return []; return Array.from({length:size}, (_,i) => start+i*step); }
    const evals = stage === 'funded' ? [0] : grid(cfg.evalRisk, cfg.evalRiskMax, cfg.evalRiskStep), funds = grid(cfg.fundRisk, cfg.fundRiskMax, cfg.fundRiskStep);
    if (!evals.length || !funds.length || evals.length * funds.length > 36 || evals.length * funds.length * 1000 * (cfg.fundDays + (stage === 'funded' ? 0 : cfg.evalDays)) > 12000000) { out.textContent = 'Enter valid upper bounds and positive steps; use at most 36 combinations and shorten the horizons if needed.'; return; }
    const results = [];
    evals.forEach(e => funds.forEach(f => { const r = runXauModel({...cfg, evalRisk:e, fundRisk:f}, sample, 1000); results.push({e,f,...r}); }));
    results.sort((a,b) => b.net-a.net);
    const intro = document.createElement('p'); intro.textContent = `Top modeled results among ${results.length} combinations, 1,000 paths each. Assumptions and sampling can change the order; unresolved paths count as zero. This is not a recommendation.`;
    const list = document.createElement('ol'); results.slice(0,5).forEach(r => { const item = document.createElement('li'); item.textContent = `${stage === 'funded' ? '' : `Evaluation $${r.e.toFixed(2)} · `}Funded $${r.f.toFixed(2)} · modeled net $${r.net.toFixed(2)} per attempt · payout ${(100*r.paid/r.n).toFixed(1)}% · unresolved ${(100*(r.evalOpen+r.fundOpen)/r.n).toFixed(1)}%`; list.append(item); });
    out.replaceChildren(intro,list);
  });
  refresh();
}
