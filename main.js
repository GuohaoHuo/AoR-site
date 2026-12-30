(() => {
  'use strict';
  const $=selector=>document.querySelector(selector);
  const $$=selector=>[...document.querySelectorAll(selector)];
  const set=(selector,value)=>{$(selector).textContent=value};
  // Keep the selected views linkable when hosted. File previews work offline.
  const state=new URLSearchParams(location.search);
  function save(key,value,initial){
    if(value===initial) state.delete(key);
    else state.set(key,String(value));
    if(location.protocol.startsWith('http')){
      const query=state.toString();
      history.replaceState(null,'',location.pathname+(query?'?'+query:'')+location.hash);
    }
  }
  function value(key,low,high,initial){
    const n=state.get(key);
    return n!=null && /^\d+$/.test(n) && +n>=low && +n<=high ? +n : initial;
  }
  const nav=$('#menu-button');
  function menu(open){
    $('.mast').classList.toggle('open',open);
    nav.setAttribute('aria-expanded',open);
    nav.setAttribute('aria-label',open?'Close navigation':'Open navigation');
    nav.querySelector('use').setAttribute('href',open?'#icon-close':'#icon-menu');
  }
  nav.addEventListener('click',e=>{
    const open=nav.getAttribute('aria-expanded')!=='true';
    menu(open);
    if(open&&e.detail===0) $('#nav a').focus();
  });
  document.addEventListener('click',event=>{if(!nav.contains(event.target))menu(false)});
  document.addEventListener('keydown',event=>{
    if(event.key==='Escape'&&nav.getAttribute('aria-expanded')==='true'){
      menu(false);nav.focus();
    }
  });
  $('nav').addEventListener('focusout',event=>{
    if(!event.currentTarget.contains(event.relatedTarget)&&event.relatedTarget!==nav)menu(false);
  });
  const video=$('#video');
  const chapters=$$('.chapters button');
  $('.chapters').hidden=false;
  function highlightChapter() {
    const index=Math.min(chapters.length-1,Math.floor(video.currentTime/20));
    chapters.forEach((button,i)=>button.setAttribute('aria-current',i===index?'true':'false'));
  }
  chapters.forEach(button=>button.addEventListener('click',()=>{
    video.currentTime=Number(button.dataset.time);
    video.play().catch(()=>{if(video.error) $('#video-error').hidden=false});
  }));
  video.addEventListener('timeupdate',highlightChapter);
  highlightChapter();
  $('#watch').addEventListener('click',event=>{
    if (event.shiftKey||event.metaKey||event.ctrlKey||event.altKey) return;
    const start=video.play();
    if (start) start.catch(error=>{
      if(error.name==='NotSupportedError') $('#video-error').hidden=false;
    });
  });
  video.addEventListener('playing',()=>{$('#video-error').hidden=true});
  video.addEventListener('error',()=>{$('#video-error').hidden=false});
  const steps=$$('[data-step]');
  function revealStep(n) {
    steps.forEach((button,i)=>button.setAttribute('aria-pressed',i===n));
    $$('.stage-figure').forEach((fig,i)=>fig.hidden=i!==n);
    $('#stage-art').dataset.state=String(n);
  }
  steps.forEach((b,i)=>b.addEventListener('click',()=>{revealStep(i);save('stage',i,0)}));
  revealStep(value('stage',0,2,0));

  // Exact beta-binomial predictive distribution via the ratio p(k+1)/p(k).
  // Revisit outcomes are compared to the best untouched competitor.
  function expectedGain(alpha,beta,n,u,other=u){
    let weight=1, total=0, gain=0;
    for(let k=0;k<=n;k++){
      gain+=(Math.max(other,(alpha+k)/(alpha+beta+n))-u)*weight;
      total+=weight;
      if(k<n) weight*=((n-k)/(k+1))*((alpha+k)/(beta+n-k-1));
    }
    return Math.max(0,gain/total);
  }
  function addRow(label,i){
    const tr=$('#score-body').insertRow();
    const th=document.createElement('th');
    th.scope='row';th.textContent=label;tr.append(th);
    const cell=tr.insertCell();
    cell.innerHTML='<span class="score-line"><i></i></span>';
    cell.setAttribute('aria-hidden','true');
    const bar=cell.querySelector('i');
    bar.style.setProperty('--color',i<2?'#078f7c':'#dc6b25');
    const number=tr.insertCell();
    return {tr,bar,number};
  }
  function makeRows(labels){
    $('#score-body').replaceChildren();
    return labels.map((label,i)=>addRow(label,i===labels.length-1?2:0));
  }
  let scoreRows;
  function decide(k){
    const u=(k+1)/34;
    const scores=[expectedGain(1,1,32,u)/40,expectedGain(1,1,64,u)/72,expectedGain(k+1,33-k,32,u)/32];
    const highest=Math.max(...scores);
    const winning=scores[2]===highest?2:scores.indexOf(highest);
    const revisit=winning===2;
    $('#wins').value=String(k);
    $('#wins').setAttribute('aria-valuetext',k+' correct out of 32');
    set('#count',k+' / 32');
    $$('[data-wins]').forEach(btn=>btn.setAttribute('aria-pressed',Number(btn.dataset.wins)===k));
    $('.decision').classList.toggle('revisit',revisit);
    set('#decision-title',revisit?'Revisit the existing edit':'Admit a new prompt');
    const current=(100*u).toFixed(1)+'%';
    const reason=revisit?
      'With both estimates at '+current+', another 32 problems on the existing edit offer the highest expected gain per unit cost.':
      u<.5?'The new prompt starts at 50%, above the current estimate of '+current+'. AoR tests it on '+(winning===0?32:64)+' problems.':
      'The current estimate is '+current+'. Even with no gain from admission alone, measuring a new prompt on '+(winning===0?32:64)+' problems ranks first.';
    set('#decision-copy',reason);
    scores.forEach((x,i)=>{
      const {tr,bar,number}=scoreRows[i];
      tr.classList.toggle('best',i===winning);
      bar.style.setProperty('--frac',x/highest);
      number.textContent=x>0&&x*1000<.0005?'<0.001':(x*1000).toFixed(3);
    });
  }
  $('#wins').addEventListener('input',e=>decide(Number(e.target.value)));
  $('#wins').addEventListener('change',e=>save('wins',Number(e.target.value),6));
  $$('[data-wins]').forEach(b=>b.addEventListener('click',()=>{
    const k=Number(b.dataset.wins);decide(k);save('wins',k,6);
  }));
  // Appendix G. Keep the same 5/32 observations and vary concentration.
  function setPrior(power){
    const c=2**power,a=.16*c,b=.84*c;
    const root=.16, priorScores=[32,64,128].map(n=>expectedGain(a,b,n,root)/(n+8));
    priorScores.push(expectedGain(a+5,b+27,32,root)/32);
    const highest=Math.max(...priorScores);
    const revisit=highest===priorScores[3];
    const best=revisit?3:priorScores.indexOf(highest);
    const ratio=priorScores[0]/priorScores[3];
    $('#concentration').value=String(power);
    $('#concentration').setAttribute('aria-valuetext',String(c));
    set('#strength',String(c));
    $$('[data-power]').forEach(btn=>btn.setAttribute('aria-pressed',+btn.dataset.power===power));
    $('.decision').classList.toggle('revisit',revisit);
    set('#decision-title',revisit?'Revisit the existing edit':'Admit a new prompt');
    set('#decision-copy','For a batch of 32, admission scores '+ratio.toFixed(2)+' times as much as a revisit. '+(revisit?'A tighter prior shifts the decision toward retesting.':'Testing a new prompt has the higher expected return per unit of cost.'));
    priorScores.forEach((x,i)=>{
      const {tr,bar,number}=scoreRows[i];
      tr.classList.toggle('best',i===best);
      bar.style.setProperty('--frac',x/highest);
      number.textContent=(x*1e6).toFixed(3);
    });
  }
  function mode(index){
    $('#factors input[value="'+index+'"]').checked=true;
    $('#prior-mode').hidden=index===0;
    $('#evidence-mode').hidden=index===1;
    scoreRows=makeRows(index===0?['Admit · 32','Admit · 64','Revisit · 32']:['Admit · 32','Admit · 64','Admit · 128','Revisit · 32']);
    if(index===0){
      set('#score-label','Expected gain per unit of cost × 1,000');
      decide(value('wins',0,32,6));
    }else{
      set('#score-label','Expected gain per unit of cost × 1,000,000');
      setPrior(value('power',1,9,1));
    }
  }
  $('#factors').addEventListener('change',e=>{mode(+e.target.value);save('factor',+e.target.value,0)});
  $('#concentration').addEventListener('input',e=>setPrior(+e.target.value));
  $('#concentration').addEventListener('change',e=>save('power',+e.target.value,1));
  $$('[data-power]').forEach(b=>b.addEventListener('click',()=>{setPrior(+b.dataset.power);save('power',+b.dataset.power,1)}));
  mode(value('factor',0,1,0));

  // The HTML data table is the only source of truth for both display and CSV.
  const results=$$('#results-table tbody tr').map(tr=>[...tr.cells].map(c=>c.textContent.trim()));
  const labels=['DeepMath','OlympiadBench','LiveBench-Math','Macro-average'];
  const records=results.filter(row=>row[1]==='AoR').map(aor=>{
    const comparison=results.find(r=>r[0]===aor[0]&&r[1]==='GEPA');
    const row=document.createElement('div');row.className='bench';
    const title=document.createElement('h3');title.textContent=aor[0];row.append(title);
    const bars=document.createElement('div');bars.className='bars';row.append(bars);
    const series=[aor,comparison].map(source=>{
      const lane=document.createElement('div');lane.className='bar-row';
      lane.innerHTML='<span></span><div class="bar" aria-hidden="true"><i></i></div><em></em>';
      lane.firstElementChild.textContent=source[1];bars.append(lane);
      return {source,bar:lane.querySelector('i'),number:lane.querySelector('em')};
    });
    const delta=document.createElement('b');row.append(delta);
    $('#benchmarks').append(row);
    return {series,delta};
  });
  function metric(n){
    set('#metric-label',labels[n]+' accuracy');
    $('#metrics input[value="'+n+'"]').checked=true;
    for(const {series,delta} of records){
      for(const {source,bar,number} of series){
        number.textContent=source[2+n]+'%';
        bar.style.setProperty('--frac',Number(source[2+n])/100);
      }
      const gap=Number(series[0].source[2+n])-Number(series[1].source[2+n]);
      delta.innerHTML=(gap>0?'+':'')+gap.toFixed(2)+'<small>pp</small>';
    }
  }
  $('#metrics').addEventListener('change',e=>{metric(+e.target.value);save('metric',+e.target.value,3)});
  metric(value('metric',0,3,3));
  $('#export').addEventListener('click',()=>{
    const rows=[['Solver','Method',...labels],...results];
    const csv=rows.map(row=>row.join(',')).join('\r\n')+'\r\n';
    const href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));
    const temp=document.createElement('a');temp.href=href;temp.download='AoR-Table-1.csv';
    document.body.append(temp);temp.click();temp.remove();
    setTimeout(()=>URL.revokeObjectURL(href),30000);
  });
  const table=$('#all-results');
  if (state.get('table')==='1'||location.hash==='#all-results')table.open=true;
  table.addEventListener('toggle',()=>save('table',Number(table.open),0));

  // Appendix L, Table 20. Independent blocks of 1,000 streams per setting.
  const effects=[[
    ['Narrow Beta',[-1.693841766,-2.052038680,-1.348282212],[-.770802465,-1.185301883,-.347501117]],
    ['Wide Beta',[-.693340372,-1.007612561,-.385620615],[.349603893,-.034699313,.754349755]],
    ['Matched mixture',[-.192032573,-.440030069,.059560697],[.919065256,.556993312,1.270663084]]
  ],[
    ['Narrow Beta',[-1.433792819,-1.777067766,-1.111256196],[-.505737484,-.911295354,-.108139236]],
    ['Wide Beta',[-.955941902,-1.308854806,-.603713974],[-.238768368,-.645603177,.171081439]],
    ['Matched mixture',[.002329577,-.245454124,.249646292],[.923848387,.582397025,1.268358381]]
  ]];
  const signed=(x,sign=false)=>(x<0?'−':sign&&x>0?'+':'')+Math.abs(x).toFixed(Math.abs(x)<.005?3:2);
  const position=x=>((x+2.4)/4*100).toFixed(4)+'%';
  function forest(n){
    $('#rules input[value="'+n+'"]').checked=true;
    const block=value('repeat',0,1,0);
    $('#blocks input[value="'+block+'"]').checked=true;
    const matched=effects[block][2][n+1][0];
    const rule=n===0?'Compare the starting prompt and three shortlisted edits on fresh questions.':'Directly choose the prompt with the highest allocation posterior mean.';
    const group=block===0?'original set':'independent repeat';
    set('#rule-copy',rule+' In the '+group+', the matched prior yields a revisit effect of '+signed(matched,true)+' pp.');
    const panel=$('#effects');panel.replaceChildren();
    for(const item of effects[block]){
      const [mean,lo,hi]=item[n+1];
      const row=document.createElement('div');row.className='effect-row'+(mean<0?' negative':'');
      row.innerHTML='<span class="effect-label"></span><div class="interval" aria-hidden="true"><i class="whisker"></i><i class="estimate"></i></div><div class="effect-value"></div>';
      row.querySelector('.effect-label').textContent=item[0];
      row.style.setProperty('--start',position(lo));
      row.style.setProperty('--span',(hi-lo)*25+'%');
      row.style.setProperty('--mid',position(mean));
      row.querySelector('.effect-value').innerHTML=signed(mean,true)+'<small>['+signed(lo)+', '+signed(hi)+']</small>';
      panel.append(row);
    }
    const ticks=document.createElement('div');ticks.className='effect-row';
    const axis=document.createElement('div');axis.className='effect-axis';
    for(const x of [-2,-1,0,1]){
      const t=document.createElement('span');t.style.left=position(x);t.textContent=String(x).replace('-','−');axis.append(t);
    }
    ticks.append(axis);panel.append(ticks);
  }
  $('#rules').addEventListener('change',e=>{forest(+e.target.value);save('rule',+e.target.value,0)});
  $('#blocks').addEventListener('change',e=>{save('repeat',+e.target.value,0);forest(value('rule',0,1,0))});
  forest(value('rule',0,1,0));
  let reset;
  $('#copy').addEventListener('click',async()=>{
    const text=$('#bib').textContent;
    let ok=false;
    try{await navigator.clipboard.writeText(text);ok=true;}catch(error){
      const range=document.createRange();range.selectNodeContents($('#bib'));
      const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);
      try{ok=document.execCommand('copy')}catch(e){}
      if(ok)sel.removeAllRanges();
    }
    set('#copy span',ok?'Copied':'Copy BibTeX');
    set('#copy-status',ok?'Citation copied.':'Citation selected. Use your device’s Copy command.');
    clearTimeout(reset);reset=setTimeout(()=>{set('#copy span','Copy BibTeX');set('#copy-status','')},3200);
  });
})();
