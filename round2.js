// Round 2: 12 Days of Christmas. Independent of existing quiz/buzzer scripts.
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,set} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';

const role=new URLSearchParams(location.search).get('role');
const users={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
const days=[
  {clue:'Venom’s enemy had a menthol flavoured drink',answer:'Carnage drinks a peppermint tea'},
  {clue:'The living tree leaps over some woolly hand coverings',answer:'Groot hurdles gloves'},
  {clue:'Ronan’s family member firmly grasps some stationery',answer:'Kree clench pens'},
  {clue:'Loki’s brother enjoys word puzzles',answer:'Thor does crosswords'},
  {clue:'It’s the Director of S.H.I.E.L.D.',answer:'Nick Fury'},
  {clue:'Carol Danvers is on a sledge',answer:'Captain Marvel’s sleighing'},
  {clue:'Natasha is in the lead',answer:'Black Widow’s winning'},
  {clue:'Deadpool cooks a cake with Thor’s dad',answer:'Wade bakes with Odin'},
  {clue:'Peter Parker’s on a date',answer:'Spiderman’s romancing'},
  {clue:'Shhh, Peter Quill’s having a nap',answer:'Starlord is sleeping'},
  {clue:'Tony Stark’s walking in the Peak District',answer:'Iron Man’s gone hiking'},
  {clue:'Bruce Banner’s begun fixing his leaky taps',answer:'Hulk’s started plumbing'}
];
const mediaPath=day=>`images/day${day}.${day===11?'gif':'png'}`;
const ordinal=['first','second','third','fourth','fifth','sixth','seventh','eighth','ninth','tenth','eleventh','twelfth'];
if(users[role]){
  const auth=getAuth(getApp()),db=getDatabase(getApp());
  const admin=document.getElementById('admin'),team=document.getElementById('team');
  const root=role==='admin'?admin:team;
  if(root){
    const style=document.createElement('style');
    style.textContent=`
      #round2Display{margin:12px 0 24px;padding:18px;background:#fff;color:#101820;border:2px solid #a4bdc9;border-radius:8px;}
      #round2Display h2{font-size:clamp(22px,3vw,34px);margin:0 0 14px;}
      #round2Clue{font-size:clamp(21px,2.7vw,32px);line-height:1.3;}
      #round2Answer{font-size:clamp(22px,3vw,34px);font-weight:700;color:#17623a;}
      #round2Media img,#round2Media video{display:block;max-width:100%;max-height:48vh;width:auto;margin:16px auto;object-fit:contain;border-radius:8px;}
      #round2Admin button{margin:6px 6px 6px 0;}
      #round2Admin button:disabled{opacity:.4;}
      .round2-active #teamHeading,.round2-active #questionText{display:none!important;}
      .round2-active #round2Display{display:block!important;}
    `;
    document.head.appendChild(style);
    const panel=document.createElement('div');panel.id='round2Panel';panel.hidden=true;
    panel.innerHTML=role==='admin'?`<section id="round2Admin"><h2>Round 2: The 12 Days of Christmas</h2><p id="round2Status" aria-live="polite"></p><button type="button" id="r2Start">Start Round 2</button><button type="button" id="r2Question">Show Question</button><button type="button" id="r2Hint">Show Hint</button><button type="button" id="r2Answer">Reveal Answer</button><button type="button" id="r2Next">Next Day</button><button type="button" id="r2Finale">Start Finale</button><button type="button" id="r2Lyric">Next Lyric</button><button type="button" id="r2End">End Round 2</button></section><div id="round2Display" hidden></div>`:`<div id="round2Display" hidden></div>`;
    // Team display goes before buzzer, leaving buzzer and its audio logic untouched.
    if(role==='admin')root.appendChild(panel);else root.insertBefore(panel,root.querySelector('#buzzerPanel'));
    const $=id=>panel.querySelector('#'+id);
    let state=null,unsub=null;
    function renderMedia(container, day) {
  container.replaceChildren();

  const img = document.createElement('img');

  img.src = mediaPath(day);
  img.alt = `Illustrated hint for day ${day}`;

  container.appendChild(img);
}
    function display(s){
      const active=!!s&&s.mode!=='off';
      panel.hidden=!active&&role!=='admin';
      if(role!=='admin')team.classList.toggle('round2-active',active);
      const d=$('round2Display');d.hidden=!active;
      if(!active){if(d)d.replaceChildren();if(role==='admin')$('round2Status').textContent='Round 2 is not active.';return;}
      const day=s.day,info=days[day-1];
      if(!info)return;
      d.replaceChildren();
      if(s.mode==='days' && day===1 && s.stage==='question' && !s.clueShown && !s.introPlaying){
        const title=document.createElement('img');
        title.src='round2-title.png';title.alt='MARVEL 12 Days of Christmas';
        title.id='round2Title';title.style.cssText='display:block;max-width:100%;max-height:65vh;object-fit:contain;margin:auto';
        title.onerror=()=>{title.replaceWith(Object.assign(document.createElement('h2'),{textContent:'MARVEL 12 DAYS OF CHRISTMAS'}));};
        d.appendChild(title);
      }else{
        const h=document.createElement('h2');h.textContent=s.mode==='finale'?`Finale: Day ${day}`:`On the ${ordinal[day-1]} day of Christmas...`;d.appendChild(h);
      }
      if(s.mode==='finale'){
        const media=document.createElement('div');media.id='round2Media';d.appendChild(media);renderMedia(media,day);
        
      }else{
        if(s.clueShown || s.stage==='hint' || s.stage==='answer'){
          const clue=document.createElement('p');clue.id='round2Clue';clue.textContent='…'+info.clue;d.appendChild(clue);
        }
       if(s.stage==='answer'){
  const a=document.createElement('p');
  a.id='round2Answer';
  a.textContent=info.answer;
  d.appendChild(a);
}

if(s.stage==='hint'||s.stage==='answer'){
  const media=document.createElement('div');
  media.id='round2Media';
  d.appendChild(media);
  renderMedia(media,day);
}
      }
      if(role==='admin'){
        $('round2Status').textContent=s.mode==='finale'?`Finale: Day ${day} of 12`:`Day ${day} of 12: ${s.stage}`;
        $('r2Question').disabled=s.mode!=='days';$('r2Hint').disabled=s.mode!=='days'||!s.clueShown;$('r2Answer').disabled=s.mode!=='days'||!s.clueShown;
        $('r2Next').disabled=s.mode!=='days'||day>=12;
        $('r2Lyric').disabled=s.mode!=='finale'||day<=1;
        $('r2Finale').disabled=s.mode==='finale';
      }
    }
    async function update(s){try{await set(ref(db,'quiz/round2'),s)}catch(e){if(role==='admin')$('round2Status').textContent='Unable to update: '+e.message;}}
    if(role==='admin'){
      const bind=(id,fn)=>$(id).addEventListener('click',()=>fn());
      bind('r2Start',()=>update({mode:'days',day:1,stage:'question',clueShown:false,introPlaying:false}));
      bind('r2Question',()=>state?.mode==='days'&&update({...state,stage:'question',clueShown:false,introPlaying:false}));
      bind('r2Hint',()=>state?.mode==='days'&&update({...state,stage:'hint'}));
      bind('r2Answer',()=>state?.mode==='days'&&update({...state,stage:'answer'}));
      bind('r2Next',()=>state?.mode==='days'&&state.day<12&&update({mode:'days',day:state.day+1,stage:'question',clueShown:false,introPlaying:false}));
      bind('r2Finale',()=>update({mode:'finale',day:12,stage:'answer'}));
      bind('r2Lyric',()=>state?.mode==='finale'&&state.day>1&&update({mode:'finale',day:state.day-1,stage:'answer'}));
      bind('r2End',()=>update({mode:'off',day:1,stage:'question'}));
    }
    onAuthStateChanged(auth,user=>{
      if(unsub){unsub();unsub=null;}
      const valid=!!user&&user.uid===users[role];
      if(!valid){panel.hidden=true;if(role!=='admin')team.classList.remove('round2-active');return;}
      if(role==='admin')panel.hidden=false;
      unsub=onValue(ref(db,'quiz/round2'),snap=>{state=snap.val();display(state)},err=>{if(role==='admin')$('round2Status').textContent='Firebase error: '+err.message;});
    });
  }
}
