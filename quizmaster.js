// Quizmaster dashboard: relocates existing controls without replacing their event handlers.
// Scores are saved locally in this browser; Firebase rules and buzzer logic are unchanged.
if (new URLSearchParams(location.search).get('role') === 'admin') {
  const byId = id => document.getElementById(id);
  const admin = byId('admin');
  const app = byId('app');
  if (admin && app) {
    document.documentElement.classList.add('quizmaster-mode');
    const dashboard = document.createElement('div');
    dashboard.id = 'qmDashboard';
    dashboard.innerHTML = `
      <div class="qm-top">
        <div class="qm-winner" id="qmWinner" aria-live="polite">Waiting for buzzers</div>
        <div class="qm-buzz-actions" id="qmBuzzActions"></div>
      </div>
      <div class="qm-columns">
        <div class="qm-left">
          <div class="qm-score" aria-label="Scores">
            <strong>SCORE</strong>
            <div class="qm-score-rows" id="qmScores"></div>
          </div>
          <div class="qm-round"><h2>Round 1</h2><div class="qm-actions" id="qmRound1"></div><p id="qmRound1Info" class="qm-info"></p></div>
          <div class="qm-round"><h2>Round 2</h2><div class="qm-actions" id="qmRound2"></div><p id="qmRound2Info" class="qm-info"></p></div>
          <div class="qm-round"><h2>Round 3</h2><div class="qm-actions" id="qmRound3"></div><p id="qmRound3Info" class="qm-info"></p></div>
        </div>
        <div class="qm-right"><h2>Contestant preview</h2><div id="qmPreview" class="qm-preview" aria-live="polite">Waiting for a question...</div></div>
      </div>`;
    admin.prepend(dashboard);
    const move = (id, target, label) => {
      const node = byId(id);
      if (!node) return;
      if (label) node.textContent = label;
      byId(target).appendChild(node);
    };
    // Move original elements, not copies: their existing click handlers keep working.
    move('openBuzz', 'qmBuzzActions');
    move('closeBuzz', 'qmBuzzActions');
    move('otherBuzz', 'qmBuzzActions', 'Pass it Across');
    move('resetBuzz', 'qmBuzzActions');
    move('launch', 'qmRound1', 'Start');
    move('next', 'qmRound1');
    // The original Round 1 reset deletes answers, so keep it untouched and hidden.
    // End Round uses the existing quiz/state permissions and preserves history.
    const endRound=document.createElement('button');
    endRound.type='button';endRound.textContent='End Round';
    endRound.onclick=async()=>{
      try {
        const {getApp}=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js');
        const {getDatabase,ref,get,set}=await import('https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js');
        const db=getDatabase(getApp());
        const stateRef=ref(db,'quiz/state');
        const snap=await get(stateRef);
        const state=snap.val()||{};
        await set(stateRef,{active:false,question:Math.max(0,Math.min(5,state.question||0)),ended:true});
        byId('closeBuzz')?.click();
      } catch(error) {byId('qmRound1Info').textContent='Could not end Round 1: '+error.message;}
    };
    byId('qmRound1').appendChild(endRound);
    byId('next').addEventListener('click',()=>{byId('openBuzz')?.click();});
    // Round 1 redraws the Next button's label; keep the dashboard wording fixed.
    const nextButton=byId('next');
    const fixNextLabel=()=>{if(nextButton.textContent!=='Next Question')nextButton.textContent='Next Question';};
    new MutationObserver(fixNextLabel).observe(nextButton,{childList:true,characterData:true,subtree:true});
    fixNextLabel();
    const startButton=byId('launch');
    const fixStartLabel=()=>{if(startButton.textContent!=='Start')startButton.textContent='Start';};
    new MutationObserver(fixStartLabel).observe(startButton,{childList:true,characterData:true,subtree:true});
    fixStartLabel();
    // Round 2 uses panel.querySelector internally, so keep its original buttons
    // inside that panel and use linked dashboard buttons instead.
    [['r2Start','Start'],['r2Hint','Show Image'],['r2Answer','Reveal Answer'],['r2Next','Next Day'],['r2Finale','Start Finale'],['r2Lyric','Next Lyric'],['r2End','End Round']]
      .forEach(([id,label])=>{
        const original=byId(id);
        if(!original)return;
        const proxy=document.createElement('button');
        proxy.type='button';proxy.textContent=label;
        proxy.onclick=()=>original.click();
        const sync=()=>{proxy.disabled=original.disabled;};
        new MutationObserver(sync).observe(original,{attributes:true,attributeFilter:['disabled']});
        sync();byId('qmRound2').appendChild(proxy);
      });
    // Linked controls keep Round 3's own event handlers inside its panel.
    [['r3Start','Start'],['r3Clip','Play Clip'],['r3Transcript','Show Transcript'],['r3Answer','Reveal Answer'],['r3Original','Play Original'],['r3Next','Next Question'],['r3End','End Round'],['r3EnableAudio','Enable Audio']]
      .forEach(([id,label])=>{
        const original=byId(id);if(!original)return;
        const proxy=document.createElement('button');proxy.type='button';proxy.textContent=label;
        proxy.onclick=()=>original.click();
        const sync=()=>{proxy.disabled=original.disabled;};
        new MutationObserver(sync).observe(original,{attributes:true,attributeFilter:['disabled']});
        sync();byId('qmRound3').appendChild(proxy);
      });
    const r3Status=byId('round3Status');
    const r3AudioStatus=byId('r3AudioStatus');
    const syncR3=()=>{byId('qmRound3Info').textContent=[r3Status?.textContent,r3AudioStatus?.textContent].filter(Boolean).join(' | ');};
    for(const node of [r3Status,r3AudioStatus])if(node)new MutationObserver(syncR3).observe(node,{childList:true,characterData:true,subtree:true});
    syncR3();
    // Put finale controls on their own line.
    const finaleButton=[...byId('qmRound2').children].find(b=>b.textContent==='Start Finale');
    if(finaleButton){const breaker=document.createElement('span');breaker.className='qm-row-break';byId('qmRound2').insertBefore(breaker,finaleButton);}
    // Hide the old history panel; leave round1.js and its Firebase listeners unchanged.
    const history = byId('historyContent')?.parentElement;
    if (history) history.hidden = true;
    // Keep all original scripts and status elements in the DOM, but hide their old containers.
    const winner = byId('qmWinner');
    const status = byId('buzzStatus');
    function updateWinner() {
      const text = status?.textContent || 'Waiting for buzzers';
      winner.textContent = text;
      winner.classList.toggle('team-one', /Team 1 buzzed first/i.test(text));
      winner.classList.toggle('team-two', /Team 2 buzzed first/i.test(text));
    }
    if (status) new MutationObserver(updateWinner).observe(status,{childList:true,characterData:true,subtree:true});
    updateWinner();
    const scoreKey='team-quiz-quizmaster-scores-v1';
    let scores=[0,0];
    try { const saved=JSON.parse(localStorage.getItem(scoreKey)); if(Array.isArray(saved)&&saved.length===2&&saved.every(Number.isFinite)) scores=saved; } catch {}
    function showScores(){
      byId('qmScores').replaceChildren();
      scores.forEach((value,i)=>{
        const row=document.createElement('div'); row.className='qm-score-row';
        const name=document.createElement('span'); name.textContent='Team '+(i+1);
        const count=document.createElement('output'); count.textContent=String(value);
        const plus=document.createElement('button'); plus.type='button'; plus.textContent='+'; plus.setAttribute('aria-label','Add one point to Team '+(i+1));
        const minus=document.createElement('button'); minus.type='button'; minus.textContent='−'; minus.setAttribute('aria-label','Deduct one point from Team '+(i+1));
        plus.onclick=()=>changeScore(i,1); minus.onclick=()=>changeScore(i,-1);
        row.append(name,count,plus,minus);byId('qmScores').appendChild(row);
      });
    }
    function changeScore(i,delta){scores[i]+=delta;localStorage.setItem(scoreKey,JSON.stringify(scores));showScores();}
    showScores();
    const preview=byId('qmPreview');
    function renderPreview(){
      const r3=byId('round3Display');
      if(r3 && !r3.hidden && r3.children.length){
        const copy=r3.cloneNode(true);copy.removeAttribute('id');
        copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
        preview.replaceChildren(copy);return;
      }
      const r2=byId('round2Display');
      const r2Visible=r2 && !r2.hidden && r2.children.length;
      preview.replaceChildren();
      if(r2Visible){
        const copy=r2.cloneNode(true);
        copy.removeAttribute('id');
        copy.querySelectorAll('[id]').forEach(el=>el.removeAttribute('id'));
        copy.querySelectorAll('img').forEach(img=>{img.loading='eager';});
        preview.appendChild(copy);
        return;
      }
      const text=byId('adminQuestion')?.textContent || '';
      const label=document.createElement('h3');label.textContent=byId('status')?.textContent || 'Round 1';
      const q=document.createElement('p');q.textContent=text.startsWith('Current: ')?text.slice(9):text;
      preview.append(label,q);
    }
    const observe=(id)=>{const el=byId(id);if(el)new MutationObserver(renderPreview).observe(el,{childList:true,characterData:true,subtree:true,attributes:true,attributeFilter:['hidden']});};
    ['round2Display','round3Display','adminQuestion','status'].forEach(observe);
    // Round 2 creates its display synchronously as a module; observe when available.
    const r2Display=byId('round2Display');
    if(!r2Display){const watch=new MutationObserver(()=>{if(byId('round2Display')){watch.disconnect();observe('round2Display');renderPreview();}});watch.observe(admin,{childList:true,subtree:true});}
    const r2Status=byId('round2Status');
    if(r2Status){const sync=()=>byId('qmRound2Info').textContent=r2Status.textContent;new MutationObserver(sync).observe(r2Status,{childList:true,characterData:true,subtree:true});sync();}
    const r1Status=byId('adminQuestion');
    if(r1Status){const sync=()=>byId('qmRound1Info').textContent=r1Status.textContent;new MutationObserver(sync).observe(r1Status,{childList:true,characterData:true,subtree:true});sync();}
    renderPreview();
  }
}
