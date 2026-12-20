// Scenario grid is illustrative; it cannot establish an achievable win rate.
export async function simulateScenarios({cfg, evals, funds, out, button, model}) {
  const probabilities = [.3,.4,.5,.6,.7], rewards = [.5,1,1.5,2,3], scenarios = [];
  const rng = seed => () => { seed = (Math.imul(1664525, seed) + 1013904223) >>> 0; return seed / 4294967296; };
  const pct = n => `${(100*n).toFixed(1)}%`, money = n => `$${n.toFixed(2)}`;
  const stage = cfg.stage;
  button.disabled = true;
  try {
    for (const p of probabilities) for (const reward of rewards) {
      out.textContent = `Simulating probability scenarios: ${scenarios.length + 1} of 25…`;
      await new Promise(resolve => requestAnimationFrame(resolve));
      if (!out.textContent.startsWith('Simulating probability scenarios:')) return;
      let best = null;
      for (const e of evals) for (const f of funds) {
        const params = {...cfg, probabilityMode:true, winProbability:p, rewardRatio:reward, evalRisk:e, fundRisk:f};
        const r = model(params, [], 300, rng(123456));
        if (!best || r.net > best.scanNet) best = {e,f,scanNet:r.net};
      }
      const params = {...cfg, probabilityMode:true, winProbability:p, rewardRatio:reward, evalRisk:best.e, fundRisk:best.f};
      const result = model(params, [], 3000, rng(987654), 40);
      scenarios.push({p,reward,...best,result});
    }
    const intro = document.createElement('p');
    intro.textContent = `Drag the sliders to test a hypothetical win rate from 0%–100% and a reward target from 0.25R–5R. The chart, payout chance, breach chance and highest-EV risk update for that combination. The table below compares 25 preset combinations. Each scenario tests ${evals.length * funds.length} risk combinations using 300 paths, then reevaluates the selected risk using 3,000 fresh paths. ${stage === 'funded' ? '' : `Evaluation risk range: ${money(evals[0])}–${money(evals[evals.length-1])}. `}Funded risk range: ${money(funds[0])}–${money(funds[funds.length-1])}. Adjust risk ranges and fees in Advanced; fees default to zero. Sampling noise can change which risk wins. Higher targets may have lower win rates; the calculator cannot know those rates without evidence.`;
    const selectors = document.createElement('div'); selectors.className = 'xev-grid';
    const pLabel = document.createElement('label'), rLabel = document.createElement('label');
    const pHeading = document.createElement('span'), rHeading = document.createElement('span');
    const pSelect = document.createElement('input'), rSelect = document.createElement('input');
    Object.assign(pSelect, {type:'range', min:'0', max:'100', step:'1', value:'50'});
    Object.assign(rSelect, {type:'range', min:'0.25', max:'5', step:'0.05', value:'1'});
    pSelect.setAttribute('aria-label','Hypothetical win rate');
    rSelect.setAttribute('aria-label','Reward target');
    pSelect.style.accentColor = rSelect.style.accentColor = '#efb54f';
    pLabel.append(pHeading,pSelect); rLabel.append(rHeading,rSelect); selectors.append(pLabel,rLabel);
    const selected = document.createElement('div'), chart = document.createElement('div'); selected.setAttribute('aria-live','polite');
    const details = document.createElement('details'); details.className = 'xev-details';
    const summary = document.createElement('summary'); summary.textContent = 'View all 25 probability scenarios';
    const tableWrap = document.createElement('div'); tableWrap.style.overflowX = 'auto';
    const table = document.createElement('table'); table.style.cssText = 'width:100%;border-collapse:collapse;color:#dbe9f7;font:12px system-ui;min-width:700px';
    const head = document.createElement('tr'); ['Win rate','Target','Eval risk','Funded risk','Net EV / account','Payout','Breach','Unresolved'].forEach(t => { const th=document.createElement('th'); th.textContent=t; th.style.cssText='text-align:left;padding:9px;border-bottom:1px solid #36536f'; head.append(th); }); table.append(head);
    scenarios.forEach(s => { const tr = document.createElement('tr'); [pct(s.p),`1:${s.reward}`,stage === 'funded' ? '—' : money(s.e),money(s.f),money(s.result.net),pct(s.result.paid/s.result.n),pct((s.result.evalFail+s.result.fundFail)/s.result.n),pct((s.result.evalOpen+s.result.fundOpen)/s.result.n)].forEach(t => {const td=document.createElement('td'); td.textContent=t; td.style.cssText='padding:8px;border-bottom:1px solid #26394c'; tr.append(td);}); table.append(tr); });
    tableWrap.append(table); details.append(summary,tableWrap);
    function drawPaths(paths, key, stateKey, title, target, loss, days, trail) {
      const records = paths.filter(x => x[key].length > 1); if (!records.length) return;
      const heading = document.createElement('p'); heading.textContent = `${title} — sample paths${key === 'funded' && stage !== 'funded' ? ' among paths that passed evaluation' : ''}`; chart.append(heading);
      const width=760,height=240,left=62,right=12,top=15,bottom=30, values=records.flatMap(x=>x[key]);
      const min=Math.min(-loss,...values,0), max=Math.max(target,...values,0), span=Math.max(1,max-min);
      const X = i => left+(width-left-right)*i/days, Y = v => top+(height-top-bottom)*(max-v)/span;
      const ns='http://www.w3.org/2000/svg', svg=document.createElementNS(ns,'svg'); svg.setAttribute('viewBox',`0 0 ${width} ${height}`); svg.setAttribute('role','img'); svg.setAttribute('aria-label',`${title} simulated profit or loss paths by trading day`); svg.style.cssText='width:100%;height:auto;background:#071624;border:1px solid #36536f;border-radius:5px';
      for (const [v,label] of [[target,'Target'],[0,'Start'],[-loss,trail === 'eod' ? 'Initial floor' : 'Loss floor']]) { const line=document.createElementNS(ns,'line'); line.setAttribute('x1',left); line.setAttribute('x2',width-right); line.setAttribute('y1',Y(v)); line.setAttribute('y2',Y(v)); line.setAttribute('stroke','#7692aa'); line.setAttribute('stroke-dasharray','4 4'); line.setAttribute('opacity','.5'); svg.append(line); const text=document.createElementNS(ns,'text'); text.setAttribute('x','4'); text.setAttribute('y',Y(v)+4); text.setAttribute('fill','#b9cfdf'); text.setAttribute('font-size','10'); text.textContent=label; svg.append(text); }
      records.forEach(rec => { const poly=document.createElementNS(ns,'polyline'); poly.setAttribute('points',rec[key].map((v,i)=>`${X(i)},${Y(v)}`).join(' ')); poly.setAttribute('fill','none'); poly.setAttribute('stroke',rec[stateKey] === 'success' ? '#48d597' : rec[stateKey] === 'failed' ? '#f17474' : '#aab9c8'); poly.setAttribute('stroke-opacity','.65'); poly.setAttribute('stroke-width','1.5'); svg.append(poly); });
      const axis=document.createElementNS(ns,'text'); axis.setAttribute('x',String(width/2)); axis.setAttribute('y',String(height-6)); axis.setAttribute('text-anchor','middle'); axis.setAttribute('fill','#b9cfdf'); axis.setAttribute('font-size','11'); axis.textContent=`Trading days (0–${days})`; svg.append(axis); chart.append(svg);
    }
    function show(s) {
      const r=s.result, text=document.createElement('p');
      text.textContent = `For this hypothetical ${pct(s.p)} win rate at 1:${s.reward}, highest-EV risk found: ${stage === 'funded' ? '' : `evaluation ${money(s.e)} per trade; `}funded ${money(s.f)} per trade. Estimated net EV ${money(r.net)} per starting account (${money(r.net*5)} for five copied accounts); payout ${pct(r.paid/r.n)}; breach ${pct((r.evalFail+r.fundFail)/r.n)}; unresolved ${pct((r.evalOpen+r.fundOpen)/r.n)}. Entered fees are included; future value of unresolved paths is $0 in this estimate.`;
      selected.replaceChildren(text); chart.replaceChildren();
      const legend=document.createElement('p'); legend.textContent='Example paths: green reached the stage goal, red breached, gray remained unresolved. Five copied accounts follow the same path.'; chart.append(legend);
      if (stage !== 'funded') drawPaths(r.paths,'evaluation','evaluationState','Evaluation',cfg.evalTarget,cfg.evalLoss,cfg.evalDays,cfg.evalTrail);
      drawPaths(r.paths,'funded','fundedState','Funded',cfg.payoutTarget,cfg.fundLoss,cfg.fundDays,cfg.fundTrail);
    }
    const cache = new Map(scenarios.map(s => [`${Math.round(s.p * 100)}:${s.reward.toFixed(2)}`, s]));
    let revision = 0, timer;
    const refreshHeadings = () => {
      pHeading.textContent = `Hypothetical win rate: ${pSelect.value}%`;
      rHeading.textContent = `Reward target: 1:${Number(rSelect.value).toFixed(2)}`;
      pSelect.setAttribute('aria-valuetext', `${pSelect.value} percent`);
      rSelect.setAttribute('aria-valuetext', `1 to ${Number(rSelect.value).toFixed(2)}`);
    };
    async function recalculate(id) {
      if (id !== revision || !out.contains(selectors)) return;
      const p = Number(pSelect.value) / 100, reward = Number(rSelect.value);
      const key = `${pSelect.value}:${reward.toFixed(2)}`, existing = cache.get(key);
      if (existing) { show(existing); return; }
      let best = null;
      for (const e of evals) {
        for (const f of funds) {
          const params = {...cfg, probabilityMode:true, winProbability:p, rewardRatio:reward, evalRisk:e, fundRisk:f};
          const r = model(params, [], 300, rng(123456));
          if (!best || r.net > best.scanNet) best = {e,f,scanNet:r.net};
        }
        await new Promise(resolve => requestAnimationFrame(resolve));
        if (id !== revision || !out.contains(selectors)) return;
      }
      const params = {...cfg, probabilityMode:true, winProbability:p, rewardRatio:reward, evalRisk:best.e, fundRisk:best.f};
      const result = model(params, [], 3000, rng(987654), 40);
      if (id !== revision || !out.contains(selectors)) return;
      const scenario = {p,reward,...best,result};
      if (cache.size >= 75) cache.delete(cache.keys().next().value);
      cache.set(key,scenario); show(scenario);
    }
    function update() {
      refreshHeadings();
      const id = ++revision;
      clearTimeout(timer);
      selected.textContent = 'Updating modeled outcomes…'; chart.replaceChildren();
      timer = setTimeout(() => { recalculate(id).catch(() => { if (id === revision && out.contains(selectors)) selected.textContent = 'Unable to update this scenario. Try again.'; }); }, 150);
    }
    pSelect.addEventListener('input',update); rSelect.addEventListener('input',update);
    out.replaceChildren(intro,selectors,selected,chart,details);
    refreshHeadings(); show(cache.get('50:1.00'));
  } finally { button.disabled = false; }
}
