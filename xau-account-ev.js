// Scenario analysis only. Uses an empirical distribution of journal returns.
export function runXauModel(cfg, returns, n = 5000, random = Math.random) {
  let pass = 0, evalFail = 0, evalOpen = 0, paid = 0, fundFail = 0, fundOpen = 0;
  let payoutTotal = 0;
  function stage(target, loss, dailyLimit, dailyAction, days, minDays, risk, mode, trailCap, consistency, consistencyAction, priorProfit, priorBest) {
    let balance = 0, peak = 0, bestDay = priorBest;
    for (let day = 1; day <= days; day++) {
      const sample = returns[Math.floor(random() * returns.length)];
      const pnl = sample / cfg.historicalRisk * risk - cfg.tradeCost;
      balance += pnl;
      const movingFloor = peak - loss;
      const floor = mode === 'eod' ? Math.max(-loss, trailCap == null ? movingFloor : Math.min(movingFloor, trailCap)) : -loss;
      if (balance <= floor || (dailyLimit > 0 && pnl <= -dailyLimit && dailyAction === 'breach')) return "failed";
      bestDay = Math.max(bestDay, pnl);
      const totalProfit = priorProfit + balance;
      const compliant = !consistency || (totalProfit > 0 && bestDay <= totalProfit * consistency / 100 + 1e-9);
      if (balance >= target && day >= minDays) {
        if (compliant) return "success";
        if (consistencyAction === 'breach') return 'failed';
      }
      if (mode === "eod") peak = Math.max(peak, balance);
    }
    return "open";
  }
  for (let i = 0; i < n; i++) {
    const ev = cfg.stage === "funded" ? "success" : stage(cfg.evalTarget, cfg.evalLoss, cfg.evalDaily, cfg.evalDailyAction, cfg.evalDays, cfg.evalMinDays, cfg.evalRisk, cfg.evalTrail, cfg.evalTrailCap, cfg.evalConsistency, cfg.evalConsistencyAction, cfg.evalPriorProfit, cfg.evalPriorBest);
    if (ev === "failed") { evalFail++; continue; }
    if (ev === "open") { evalOpen++; continue; }
    pass++;
    const funded = stage(cfg.payoutTarget, cfg.fundLoss, cfg.fundDaily, cfg.fundDailyAction, cfg.fundDays, cfg.fundMinDays, cfg.fundRisk, cfg.fundTrail, cfg.fundTrailCap, cfg.fundConsistency, cfg.fundConsistencyAction, cfg.stage === 'funded' ? cfg.fundPriorProfit : 0, cfg.stage === 'funded' ? cfg.fundPriorBest : 0);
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
  <label>Eval daily loss limit ($; 0 = none) <input name="evalDaily" type="number" min="0" value="0" required></label><label>Eval daily-limit consequence <select name="evalDailyAction" required><option value="breach">Breach account</option><option value="stop">Stop for the day</option></select></label><label>Eval drawdown <select name="evalTrail"><option value="static">Static</option><option value="eod">End-of-day trailing</option><option value="intraday">Intraday trailing (not supported)</option></select></label><label>Eval trailing floor cap relative to current balance ($; blank = no cap) <input name="evalTrailCap" type="number" step="any"></label>
  <label>Eval max best-day share of total profit (%; 0 = none) <input name="evalConsistency" type="number" min="0" max="100" value="0" required></label><label>Eval consistency consequence <select name="evalConsistencyAction" required><option value="">Select consequence</option><option value="delay">Delay eligibility until compliant</option><option value="breach">Breach when target is reached</option></select></label><label>Eval profit before this simulation ($; enter 0 for a new account) <input name="evalPriorProfit" type="number" step="any"></label><label>Eval best previous day ($; enter 0 if none) <input name="evalPriorBest" type="number" min="0" step="any"></label>
  <label>Additional eval trading days needed <input name="evalMinDays" type="number" min="1" max="250" value="1" required></label><label>Eval max simulated days <input name="evalDays" type="number" min="1" max="250" value="60" required></label><label>Fixed evaluation risk ($) <input name="evalRisk" type="number" min="0.01" step="any" required></label>
  <label>Evaluation fee ($) <input name="evalFee" type="number" min="0" step="any" value="0" required></label><label>Activation fee ($) <input name="activationFee" type="number" min="0" step="any" value="0" required></label>
  <label>Additional profit needed for payout ($) <input name="payoutTarget" type="number" min="0.01" step="any" required></label><label>Gross first payout if reached ($) <input name="payoutGross" type="number" min="0" step="any" required></label><label>Funded loss remaining ($) <input name="fundLoss" type="number" min="0.01" step="any" required></label><label>Funded daily loss ($; 0 = none) <input name="fundDaily" type="number" min="0" value="0" required></label>
  <label>Funded daily-limit consequence <select name="fundDailyAction" required><option value="breach">Breach account</option><option value="stop">Stop for the day</option></select></label><label>Funded drawdown <select name="fundTrail"><option value="static">Static</option><option value="eod">End-of-day trailing</option><option value="intraday">Intraday trailing (not supported)</option></select></label><label>Funded trailing floor cap relative to current balance ($; blank = no cap) <input name="fundTrailCap" type="number" step="any"></label><label>Funded max best-day share of total profit (%; 0 = none) <input name="fundConsistency" type="number" min="0" max="100" value="0" required></label><label>Funded consistency consequence <select name="fundConsistencyAction" required><option value="">Select consequence</option><option value="delay">Delay eligibility until compliant</option><option value="breach">Breach when target is reached</option></select></label><label>Funded profit before this simulation ($; enter 0 for a new account) <input name="fundPriorProfit" type="number" step="any"></label><label>Funded best previous day ($; enter 0 if none) <input name="fundPriorBest" type="number" min="0" step="any"></label><label>Funded min trading days <input name="fundMinDays" type="number" min="1" max="250" value="1" required></label><label>Funded max simulated days <input name="fundDays" type="number" min="1" max="250" value="60" required></label><label>Fixed funded risk ($) <input name="fundRisk" type="number" min="0.01" step="any" required></label>
  <label>Trader payout split (%) <input name="split" type="number" min="0" max="100" step="any" required></label><label>Gross payout cap ($; 0 = no cap) <input name="payoutCap" type="number" min="0" step="any" value="0" required></label><label>Extra cost per trade ($) <input name="tradeCost" type="number" min="0" step="any" value="0" required></label>
  <label>XAU ounces per lot <input name="ounces" type="number" min="0.001" step="any" placeholder="Check firm symbol spec" required></label><label>Stop distance in gold price ($/oz) <input name="stopDistance" type="number" min="0.001" step="any" required></label><label>Lot increment <input name="lotStep" type="number" min="0.0001" step="any" required></label>
  </div><button type="button" class="primary compact" data-xau-run>Simulate account journey</button><div data-xau-results role="status"></div>
  <details><summary>Compare fixed-risk amounts</summary><p>Starting risks are the evaluation and funded risk inputs above. Enter upper bounds and increments for the grid. Reward outcomes remain the historical journal distribution, not hypothetical target changes.</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(185px,1fr));gap:12px"><label>Evaluation risk up to ($)<input name="evalRiskMax" type="number" min="0.01" step="any"></label><label>Evaluation risk step ($)<input name="evalRiskStep" type="number" min="0.01" step="any"></label><label>Funded risk up to ($)<input name="fundRiskMax" type="number" min="0.01" step="any"></label><label>Funded risk step ($)<input name="fundRiskStep" type="number" min="0.01" step="any"></label></div><button type="button" class="secondary compact" data-xau-compare>Compare risk grid</button><div data-xau-comparison role="status"></div></details>
  <p>One sampled closed trade per day. Daily stop preserves the recorded closed-trade P&amp;L and continues next day; it cannot reproduce an intratrade liquidation or slippage. Consistency is best single day divided by total profit, checked at eligibility, with prior profit and best day entered separately. EOD trailing starts from the entered current balance and loss distance; cap is a floor relative to that balance. Intraday trailing is unsupported. Model excludes other consistency formulas, qualifying winning-day thresholds, payout denials, recurring fees, resets, and additional payouts. Percent returns are scaled using the constant historical-risk assumption; varying historical risk makes this approximate. A fixed gross payout is assumed when eligible. Unresolved paths are not failures and their future cashflows are unknown; interim EV assigns them zero. Inputs are saved in this browser only.</p>`;
  // Present one focused calculator; the older evaluation-only prototype is
  // replaced in the UI, without deleting its stored inputs or user data.
  section.removeAttribute('style');
  const fieldLabel = name => (section.querySelector(`[name="${name}"]`) || layout.querySelector(`[name="${name}"]`)).closest('label');
  const pick = selector => section.querySelector(selector);
  const accountDetail = pick('[data-account-detail]'), summary = pick('[data-xau-summary]');
  const run = pick('[data-xau-run]'), results = pick('[data-xau-results]');
  const compare = pick('[data-xau-compare]'), comparison = pick('[data-xau-comparison]');
  const disclaimer = section.lastElementChild;
  const layout = document.createElement('div');
  layout.innerHTML = `<header class="xev-header"><div><p class="xev-kicker">XAUUSD / ACCOUNT INTELLIGENCE</p><h3>Prop firm EV</h3><p>Compare fixed risk against your account rules and journal results.</p></div><span class="xev-badge">5 COPIED ACCOUNTS</span></header><div class="xev-summary" data-summary></div><div class="xev-grid" data-basic></div><div class="xev-stage-head" data-eval-heading><strong>Evaluation</strong><small>Enter this firm's remaining target and loss limit.</small></div><div class="xev-grid" data-eval></div><div class="xev-stage-head"><strong>Funded &amp; payout</strong><small>Enter the payout and loss limits for the funded stage.</small></div><div class="xev-grid" data-funded></div><details class="xev-details" data-advanced><summary>Advanced rules &amp; backtesting</summary><p>Review these assumptions before calculating. Settings save in this browser only.</p><div class="xev-grid" data-extra></div></details><div class="xev-actions" data-actions></div><div class="xev-output" data-output></div>`;
  const basic = layout.querySelector('[data-basic]'), evaluation = layout.querySelector('[data-eval]'), funded = layout.querySelector('[data-funded]'), extra = layout.querySelector('[data-extra]');
  ['account','stage','historicalRisk'].forEach(name => basic.append(fieldLabel(name)));
  ['evalTarget','evalLoss','evalTrail','evalDaily','evalDailyAction','evalConsistency','evalConsistencyAction'].forEach(name => evaluation.append(fieldLabel(name)));
  ['payoutTarget','payoutGross','fundLoss','fundTrail','fundDaily','fundDailyAction','fundConsistency','fundConsistencyAction','split'].forEach(name => funded.append(fieldLabel(name)));
  ['sampleSource','backtest','evalRisk','evalRiskMax','evalRiskStep','fundRisk','fundRiskMax','fundRiskStep','evalTrailCap','evalPriorProfit','evalPriorBest','evalMinDays','evalDays','evalFee','activationFee','fundTrailCap','fundPriorProfit','fundPriorBest','fundMinDays','fundDays','payoutCap','tradeCost','ounces','stopDistance','lotStep'].forEach(name => extra.append(fieldLabel(name)));
  ['ounces','stopDistance','lotStep'].forEach(name => { fieldLabel(name).querySelector('input').required = false; });
  fieldLabel('evalRisk').firstChild.textContent = 'Evaluation risk from ($) ';
  fieldLabel('evalRiskMax').firstChild.textContent = 'Evaluation risk to ($) ';
  fieldLabel('evalRiskStep').firstChild.textContent = 'Evaluation risk step ($) ';
  fieldLabel('fundRisk').firstChild.textContent = 'Funded risk from ($) ';
  fieldLabel('fundRiskMax').firstChild.textContent = 'Funded risk to ($) ';
  fieldLabel('fundRiskStep').firstChild.textContent = 'Funded risk step ($) ';
  fieldLabel('fundMinDays').firstChild.textContent = 'Additional funded trading days needed ';
  const warning = document.createElement('p'); warning.textContent = 'Verify each stage’s rules and fees. Defaults assume static drawdown, one trading day minimum, no consistency rule and no fees. Intraday paths and some payout rules cannot be inferred from closed journal results.'; layout.querySelector('[data-advanced]').before(warning);
  layout.querySelector('[data-summary]').append(accountDetail, summary);
  run.textContent = 'Calculate one risk'; compare.textContent = 'Calculate EV & compare risk';
  layout.querySelector('[data-actions]').append(compare);
  layout.querySelector('[data-advanced]').append(run);
  layout.querySelector('[data-output]').append(comparison,results);
  disclaimer.className = 'xev-disclaimer'; layout.querySelector('[data-advanced]').append(disclaimer);
  section.replaceChildren(layout);
  host.replaceChildren(section);
  host.classList.add('xev-shell'); section.classList.add('xev');
  const style = document.createElement('style');
  style.textContent = `.xev-shell{margin:24px 0!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important}.xev{padding:24px;border:1px solid rgba(103,191,255,.25);border-radius:8px;background:linear-gradient(120deg,rgba(6,17,29,.96),rgba(8,28,46,.92));color:#dbe9f7}.xev-header{display:flex;justify-content:space-between;gap:20px;align-items:flex-start}.xev h3{margin:3px 0 6px;font:700 25px/1.1 Rajdhani,system-ui,sans-serif;color:#edf6ff}.xev p{color:#adc3d9;font:400 14px/1.5 system-ui,sans-serif}.xev .xev-kicker{margin:0;color:#efb54f;font:700 11px/1.3 'Space Mono',monospace;letter-spacing:.08em}.xev-badge{flex:none;color:#9fc8ef;font:700 10px/1.4 'Space Mono',monospace;border:1px solid rgba(103,191,255,.25);padding:7px 10px;border-radius:4px}.xev-summary{margin:16px 0;color:#a7c8e5}.xev-summary p{margin:4px 0}.xev-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:14px}.xev label{display:grid;gap:7px;min-width:0;color:#c4d6e7;font:600 12px/1.35 system-ui,sans-serif}.xev input,.xev select,.xev textarea{box-sizing:border-box;width:100%;min-width:0;min-height:42px;padding:10px 12px;border:1px solid rgba(125,174,215,.34);border-radius:5px;background:#081422;color:#edf6ff;font:400 14px/1.3 system-ui,sans-serif}.xev textarea{min-height:90px;resize:vertical}.xev input:focus,.xev select:focus,.xev textarea:focus{outline:2px solid #67bfff;outline-offset:1px}.xev input::placeholder,.xev textarea::placeholder{color:#8da4b8}.xev-stage-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:9px;margin:22px 0 12px;padding-top:16px;border-top:1px solid rgba(125,174,215,.18)}.xev-stage-head strong{color:#eef5fc;font:700 18px Rajdhani,system-ui,sans-serif}.xev-stage-head small{color:#9cb4ca;font:400 12px system-ui,sans-serif}.xev-details{margin-top:22px;padding:14px;border:1px solid rgba(125,174,215,.22);border-radius:5px;background:rgba(3,13,24,.45)}.xev-details summary{cursor:pointer;color:#aad6ff;font:600 14px system-ui,sans-serif}.xev-actions{display:flex;flex-wrap:wrap;gap:10px;margin-top:20px}.xev-actions button{min-height:42px;padding:10px 16px;font-size:13px}.xev-actions [data-xau-compare]{background:#d99a42;color:#10151c;border:0}.xev-output:not(:empty){margin-top:16px}.xev-output ol{color:#e8f3ff;font:400 14px/1.7 system-ui,sans-serif}.xev-disclaimer{font-size:12px!important}.xev [hidden]{display:none!important}@media(max-width:600px){.xev{padding:16px}.xev-header{display:block}.xev-badge{display:inline-block;margin-top:10px}.xev-grid{grid-template-columns:1fr}}`;
  style.textContent += '.xev [data-xau-run]{margin-top:16px;padding:10px 16px;border:1px solid rgba(103,191,255,.45);border-radius:5px;background:#102b42;color:#e5f2ff;cursor:pointer;font:600 13px system-ui,sans-serif}.xev [data-xau-run]:hover{background:#193d59}';
  section.append(style);
  const key = 'aegis-xau-account-ev-v1'; let saved = {}; try { saved = JSON.parse(localStorage.getItem(key) || '{}'); } catch {}
  const previousSharedSettings = { ...saved };
  const fields = [...section.querySelectorAll('[name]')];
  const defaults = Object.fromEntries(fields.map(field => [field.name, field.value]));
  let selectedAccount = '';
  fields.forEach(field => {
    if (saved[field.name] != null && field.name !== 'account') field.value = saved[field.name];
    field.addEventListener('input', () => {
      if (field.name === 'account') return;
      saved[field.name] = field.value;
      if (section.querySelector('[data-xau-comparison]').textContent || section.querySelector('[data-xau-results]').textContent) {
        section.querySelector('[data-xau-comparison]').textContent = 'Inputs changed. Recalculate to see updated estimates.';
        section.querySelector('[data-xau-results]').replaceChildren();
      }
      try { localStorage.setItem(selectedAccount ? `${key}:${selectedAccount}` : key, JSON.stringify(saved)); } catch { section.querySelector('[data-account-detail]').textContent = 'Could not save settings in this browser.'; }
    });
  });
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
  const syncVisibility = () => {
    const isFunded = section.querySelector('[name="stage"]').value === 'funded';
    evaluation.hidden = isFunded; layout.querySelector('[data-eval-heading]').hidden = isFunded;
    ['evalTrailCap','evalPriorProfit','evalPriorBest','evalMinDays','evalDays','evalFee','activationFee'].forEach(name => { fieldLabel(name).hidden = isFunded; });
    ['eval','fund'].forEach(prefix => {
      const inactive = prefix === 'eval' && isFunded;
      const daily = Number(section.querySelector(`[name="${prefix}Daily"]`).value);
      const cons = Number(section.querySelector(`[name="${prefix}Consistency"]`).value);
      const dailyAction = section.querySelector(`[name="${prefix}DailyAction"]`), consAction = section.querySelector(`[name="${prefix}ConsistencyAction"]`);
      dailyAction.required = !inactive && daily > 0; consAction.required = !inactive && cons > 0;
      fieldLabel(`${prefix}DailyAction`).hidden = inactive || !(daily > 0);
      fieldLabel(`${prefix}ConsistencyAction`).hidden = inactive || !(cons > 0);
      fieldLabel(`${prefix}TrailCap`).hidden = inactive || section.querySelector(`[name="${prefix}Trail"]`).value !== 'eod';
      const needPrior = !inactive && cons > 0 && (prefix === 'eval' || isFunded);
      for (const suffix of ['PriorProfit','PriorBest']) { const prior = section.querySelector(`[name="${prefix}${suffix}"]`); prior.required = needPrior; fieldLabel(`${prefix}${suffix}`).hidden = !needPrior; }
    });
    fieldLabel('backtest').hidden = section.querySelector('[name="sampleSource"]').value === 'journal';
  };
  section.querySelector('[name="stage"]').addEventListener('change', syncVisibility);
  section.querySelector('[name="sampleSource"]').addEventListener('change', syncVisibility);
  ['evalDaily','fundDaily','evalConsistency','fundConsistency','evalTrail','fundTrail'].forEach(name => section.querySelector(`[name="${name}"]`).addEventListener('input', syncVisibility));
  syncVisibility();
  function seedRiskGrid() {
    for (const [prefix, lossName] of [['eval','evalLoss'],['fund','fundLoss']]) {
      if (prefix === 'eval' && section.querySelector('[name="stage"]').value === 'funded') continue;
      const loss = Number(section.querySelector(`[name="${lossName}"]`).value);
      if (!(loss > 0)) continue;
      for (const [suffix, fraction] of [['Risk',.05],['RiskMax',.25],['RiskStep',.05]]) {
        const field = section.querySelector(`[name="${prefix}${suffix}"]`);
        if (!field.value || field.dataset.autoGrid === 'true') { field.value = String(Math.round(loss * fraction * 100) / 100); field.dataset.autoGrid = 'true'; }
      }
    }
  }
  ['evalRisk','evalRiskMax','evalRiskStep','fundRisk','fundRiskMax','fundRiskStep'].forEach(name => section.querySelector(`[name="${name}"]`).addEventListener('input', event => { delete event.target.dataset.autoGrid; }));
  function validateFields(items) {
    for (const field of items) {
      if (!field.checkValidity()) {
        const details = field.closest('details'); if (details) details.open = true;
        field.reportValidity(); return false;
      }
    }
    return true;
  }
  select.addEventListener('focus', refresh);
  select.addEventListener('change', () => {
    selectedAccount = select.value;
    let accountSaved = {}; try { accountSaved = JSON.parse(localStorage.getItem(`${key}:${selectedAccount}`) || '{}'); } catch {}
    saved = accountSaved;
    fields.filter(field => field.name !== 'account').forEach(field => { field.value = accountSaved[field.name] ?? defaults[field.name]; delete field.dataset.autoGrid; });
    const a = getData().accounts.find(v => String(v.id) === selectedAccount);
    if (!accountSaved.stage && a?.prop_phase === 'funded') section.querySelector('[name="stage"]').value = 'funded';
    syncVisibility();
    section.querySelector('[data-xau-comparison]').replaceChildren(); section.querySelector('[data-xau-results]').replaceChildren();
    section.querySelector('[data-account-detail]').textContent = a ? `Selected: ${a.account_name}; recorded stage: ${a.prop_phase || 'not specified'}. Settings are saved for this account in this browser. Verify rules before use.` : '';
  });
  if (Object.keys(previousSharedSettings).length) {
    const restore = document.createElement('button'); restore.type = 'button'; restore.className = 'account-action'; restore.textContent = 'Restore previous shared settings to this account';
    layout.querySelector('[data-summary]').append(restore);
    restore.addEventListener('click', () => {
      if (!selectedAccount) { section.querySelector('[data-account-detail]').textContent = 'Choose the account that should receive the previous shared settings.'; return; }
      fields.filter(field => field.name !== 'account').forEach(field => { field.value = previousSharedSettings[field.name] ?? defaults[field.name]; delete field.dataset.autoGrid; });
      saved = { ...previousSharedSettings }; try { localStorage.setItem(`${key}:${selectedAccount}`, JSON.stringify(saved)); } catch { section.querySelector('[data-account-detail]').textContent = 'Could not save settings in this browser.'; }
      syncVisibility();
    });
  }
  section.querySelector('[data-xau-run]').addEventListener('click', () => {
    const out = section.querySelector('[data-xau-results]'); const rows = refresh(), sample = getSample(rows);
    if (!select.value) { out.textContent = 'Choose an existing prop account first.'; return; }
    const stage = section.querySelector('[name="stage"]').value;
    const applicable = fields.filter(f => !['evalRiskMax','evalRiskStep','fundRiskMax','fundRiskStep'].includes(f.name) && (stage !== 'funded' || !f.name.startsWith('eval')));
    if (!validateFields(applicable)) return;
    if (!sample || !sample.length) { out.textContent = 'Add valid return percentages for the selected sample, one number per line.'; return; }
    const value = name => Number(section.querySelector(`[name="${name}"]`).value);
    const cfg = Object.fromEntries(fields.filter(f => f.name !== 'account').map(f => [f.name, f.tagName === 'SELECT' ? f.value : (f.name.endsWith('TrailCap') && f.value === '' ? null : Number(f.value))]));
    if ((stage !== 'funded' && cfg.evalTrail === 'intraday') || cfg.fundTrail === 'intraday') { out.textContent = 'Cannot calculate: closed-trade P&L has no intratrade high/low path, so intraday trailing drawdown cannot be modeled reliably.'; return; }
    if ((stage !== 'funded' && cfg.evalTrail === 'eod' && cfg.evalTrailCap != null && cfg.evalTrailCap < -cfg.evalLoss) || (cfg.fundTrail === 'eod' && cfg.fundTrailCap != null && cfg.fundTrailCap < -cfg.fundLoss)) { out.textContent = 'A trailing floor cap cannot be below the starting loss floor.'; return; }
    if ((stage !== 'funded' && cfg.evalMinDays > cfg.evalDays) || cfg.fundMinDays > cfg.fundDays) { out.textContent = 'Minimum days cannot exceed the simulated horizon.'; return; }
    const result = runXauModel(cfg, sample);
    const lots = cfg.stopDistance > 0 && cfg.ounces > 0 && cfg.lotStep > 0 ? Math.floor((cfg.stage === 'funded' ? cfg.fundRisk : cfg.evalRisk) / (cfg.stopDistance * cfg.ounces) / cfg.lotStep + 1e-10) * cfg.lotStep : null;
    const percent = n => `${(n / result.n * 100).toFixed(1)}%`;
    const p1 = document.createElement('p'); p1.textContent = `${result.n.toLocaleString()} paths from ${sample.length} selected returns. ${stage === 'funded' ? 'Already funded: ' : `Evaluation passed ${percent(result.pass)}, failed ${percent(result.evalFail)}, unresolved ${percent(result.evalOpen)}. `}Reached modeled payout ${percent(result.paid)}; funded failure ${percent(result.fundFail)}; funded unresolved ${percent(result.fundOpen)} (all percentages per starting attempt).`;
    const p2 = document.createElement('p'); p2.textContent = `Illustrative net per starting attempt: $${result.net.toFixed(2)} per account, $${(result.net * 5).toFixed(2)} for five identical copied accounts. This excludes unmodeled costs and treats unresolved paths as $0; it is not a final EV.`;
    const p3 = document.createElement('p'); p3.textContent = lots == null ? 'For an illustrative XAUUSD lot size, enter your firm’s contract size, stop distance and lot increment in Advanced rules.' : `At the entered stop distance, the risk budget corresponds to at most ${Number(lots.toFixed(6))} lots before spread, commission and slippage. Confirm minimum size, step and symbol specification with your firm.`;
    out.replaceChildren(p1,p2,p3);
  });
  section.querySelector('[data-xau-compare]').addEventListener('click', () => {
    const out = section.querySelector('[data-xau-comparison]'), rows = refresh(), sample = getSample(rows), stage = section.querySelector('[name="stage"]').value;
    seedRiskGrid();
    const required = fields.filter(f => !['evalRiskMax','evalRiskStep','fundRiskMax','fundRiskStep'].includes(f.name) && (stage !== 'funded' || !f.name.startsWith('eval')));
    if (!select.value || !sample || !sample.length) { out.textContent = 'Choose an account and supply valid returns for the selected sample.'; return; }
    if (!validateFields(required)) return;
    const cfg = Object.fromEntries(fields.filter(f => f.name !== 'account').map(f => [f.name, f.tagName === 'SELECT' ? f.value : (f.name.endsWith('TrailCap') && f.value === '' ? null : Number(f.value))]));
    if ((stage !== 'funded' && cfg.evalTrail === 'intraday') || cfg.fundTrail === 'intraday') { out.textContent = 'Cannot compare: closed-trade P&L has no intratrade high/low path, so intraday trailing drawdown cannot be modeled reliably.'; return; }
    if ((stage !== 'funded' && cfg.evalTrail === 'eod' && cfg.evalTrailCap != null && cfg.evalTrailCap < -cfg.evalLoss) || (cfg.fundTrail === 'eod' && cfg.fundTrailCap != null && cfg.fundTrailCap < -cfg.fundLoss)) { out.textContent = 'A trailing floor cap cannot be below the starting loss floor.'; return; }
    if (cfg.fundMinDays > cfg.fundDays || (stage !== 'funded' && cfg.evalMinDays > cfg.evalDays)) { out.textContent = 'Minimum days cannot exceed the simulation horizon.'; return; }
    function grid(start, end, step) { if (!(start > 0 && end >= start && step > 0)) return []; const size = Math.floor((end - start) / step + 1e-9) + 1; if (size > 16) return []; return Array.from({length:size}, (_,i) => start+i*step); }
    const evals = stage === 'funded' ? [0] : grid(cfg.evalRisk, cfg.evalRiskMax, cfg.evalRiskStep), funds = grid(cfg.fundRisk, cfg.fundRiskMax, cfg.fundRiskStep);
    if (!evals.length || !funds.length || evals.length * funds.length > 36 || evals.length * funds.length * 1000 * (cfg.fundDays + (stage === 'funded' ? 0 : cfg.evalDays)) > 12000000) { out.textContent = 'Enter valid upper bounds and positive steps; use at most 36 combinations and shorten the horizons if needed.'; return; }
    const results = [];
    evals.forEach(e => funds.forEach(f => { const r = runXauModel({...cfg, evalRisk:e, fundRisk:f}, sample, 1000); results.push({e,f,...r}); }));
    results.sort((a,b) => b.net-a.net);
    const intro = document.createElement('p'); intro.textContent = `Top modeled results among ${results.length} combinations, 1,000 paths each. ${stage === 'funded' ? '' : `Evaluation risk tested: $${evals[0].toFixed(2)}–$${evals[evals.length-1].toFixed(2)}. `}Funded risk tested: $${funds[0].toFixed(2)}–$${funds[funds.length-1].toFixed(2)}. Adjust ranges in Advanced. Assumptions and sampling can change the order; unresolved paths count as zero. This is not a recommendation.`;
    const list = document.createElement('ol'); results.slice(0,5).forEach(r => { const item = document.createElement('li'); item.textContent = `${stage === 'funded' ? '' : `Evaluation $${r.e.toFixed(2)} · `}Funded $${r.f.toFixed(2)} · modeled net $${r.net.toFixed(2)} per attempt · payout ${(100*r.paid/r.n).toFixed(1)}% · breach ${(100*(r.evalFail+r.fundFail)/r.n).toFixed(1)}% · unresolved ${(100*(r.evalOpen+r.fundOpen)/r.n).toFixed(1)}%`; list.append(item); });
    out.replaceChildren(intro,list);
  });
  refresh();
}
