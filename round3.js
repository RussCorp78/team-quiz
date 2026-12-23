// Round 3, stage 1: prepared audio and transcripts. Voice recording comes later.
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,set} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
const role=new URLSearchParams(location.search).get('role');
const users={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
const quotes=[
 {film:'Home Alone',forward:'Merry Christmas you filthy animal',backward:'omina hearquod ree sumsilk irem'},
 {film:'Elf',forward:'You sit on a throne of lies',backward:'sayarl vot nurl a lo sness greet'},
 {film:'Die Hard',forward:'Welcome to the party, pal',backward:'pla here-star Hern vooth mork clow'},
 {film:'A Christmas Carol',forward:'What day is it? It’s Christmas day of course',backward:'sorc vop,  e-et sumsilk tsiis it adz sal'},
 {film:'The Polar Express',forward:'That’s a lucky lad, there’s no greater gift than friendship',backward:'Resh Nerf nod  hakersfield bien set, Hal ick un herzstan'},
 {film:'It’s a Wonderful Life',forward:'Every time a bell rings an angel gets it wings',backward:'Nunce its step Wzuznian nite sneer via have nasty prick'}
];
if(users[role]){
 const db=getDatabase(getApp()),auth=getAuth(getApp());
 const host=document.getElementById(role==='admin'?'admin':'team');
 const panel=document.createElement('section');panel.id='round3Panel';panel.hidden=true;
 panel.innerHTML=`<div id="round3Controls" ${role==='admin'?'':'hidden'}><h2>Round 3: Backwards at the Movies</h2><p id="round3Status" aria-live="polite"></p><button id="r3Start" type="button">Start</button><button id="r3Clip" type="button">Play Clip</button><button id="r3Transcript" type="button">Show Transcript</button><button id="r3Answer" type="button">Reveal Answer</button><button id="r3Original" type="button">Play Original</button><button id="r3Next" type="button">Next Question</button><button id="r3End" type="button">End Round</button></div><div id="round3Display" hidden></div><button id="r3EnableAudio" type="button">Enable Round 3 Audio</button><p id="r3AudioStatus" aria-live="polite"></p>`;
 host.appendChild(panel);
 const $=id=>panel.querySelector('#'+id);
 const style=document.createElement('style');style.textContent=`
 #round3Panel{background:#fff;color:#14202d;margin:14px 0;padding:18px}
 #round3Display{padding:14px;border:2px solid #a4bdc9;background:#fff;color:#111;border-radius:8px}
 #round3Display h2{font-size:clamp(22px,3vw,34px)}
 #round3Display p{font-size:clamp(20px,2.6vw,30px);line-height:1.4}
 #round3Display .r3-turn{color:#185f96;font-weight:bold}
 #round3Display .r3-answer{color:#17623a;font-weight:bold}
 .round3-active #teamHeading,.round3-active #questionText,.round3-active #round2Panel{display:none!important}
 .round3-active #buzzerPanel{display:none!important}
 html.quizmaster-mode #round3Panel{display:none!important}
 `;document.head.appendChild(style);
 let state=null,unsubscribe=null,lastAudioEvent=null,firstSnapshot=true;
 // Audio element is used for reliable user-initiated playback and preloading.
 const audio=new Audio();audio.preload='auto';
 function mediaFile(day,direction){return `round3-audio/quote${day}-${direction}.mp3`;}
 async function playFile(day,direction){
  try{audio.pause();audio.currentTime=0;audio.src=mediaFile(day,direction);await audio.play();$('r3AudioStatus').textContent=`Playing ${direction} clip.`;}
  catch(e){$('r3AudioStatus').textContent='Audio blocked or unavailable. Click Enable Round 3 Audio, then try again: '+e.message;}
 }
 $('r3EnableAudio').onclick=async()=>{
  try{
   // A real user gesture is needed on each laptop before remote playback can work.
   audio.src=mediaFile(1,'backward');audio.muted=true;await audio.play();audio.pause();audio.currentTime=0;audio.muted=false;
   $('r3AudioStatus').textContent='Audio enabled on this laptop.';
  }catch(e){audio.muted=false;$('r3AudioStatus').textContent='Audio activation unsuccessful: '+e.message;}
 };
 function render(s){
  const active=!!s&&s.mode==='active';
  panel.hidden=!active&&role!=='admin';
  if(role!=='admin')document.getElementById('team').classList.toggle('round3-active',active);
  const d=$('round3Display');d.hidden=!active;d.replaceChildren();
  if(!active){if(role==='admin')$('round3Status').textContent='Round 3 is not active.';return;}
  const q=quotes[s.question-1];if(!q)return;
  const h=document.createElement('h2');h.textContent=`Question ${s.question} of 6`;
  const turn=document.createElement('p');turn.className='r3-turn';turn.textContent=`Team ${s.question%2?1:2}'s turn`;
  d.append(h,turn);
  if(s.stage==='transcript'||s.stage==='answer'){
   const t=document.createElement('p');t.textContent=q.backward;d.appendChild(t);
  }
  if(s.stage==='answer'){
   const a=document.createElement('p');a.className='r3-answer';a.textContent=`${q.film}: “${q.forward}”`;d.appendChild(a);
  }
  if(role==='admin'){
   $('round3Status').textContent=`Question ${s.question} of 6: ${s.stage}`;
   $('r3Next').disabled=s.question>=6;
   $('r3Original').disabled=s.stage!=='answer';
  }
 }
 async function update(next){try{await set(ref(db,'quiz/round3'),next);}catch(e){$('r3AudioStatus').textContent='Unable to update Round 3: '+e.message;}}
 if(role==='admin'){
  $('r3Start').onclick=()=>{document.getElementById('closeBuzz')?.click();update({mode:'active',question:1,stage:'clip',playId:0,direction:'backward'});};
  $('r3Transcript').onclick=()=>state?.mode==='active'&&update({...state,stage:'transcript'});
  $('r3Answer').onclick=()=>state?.mode==='active'&&update({...state,stage:'answer'});
  $('r3Next').onclick=()=>{if(state?.mode==='active'&&state.question<6)update({mode:'active',question:state.question+1,stage:'clip',playId:state.playId||0,direction:'backward'});};
  $('r3End').onclick=()=>{audio.pause();update({mode:'off',question:1,stage:'clip',playId:state?.playId||0,direction:'backward'});};
  const play=direction=>{if(state?.mode==='active')update({...state,playId:Date.now(),direction});};
  $('r3Clip').onclick=()=>play('backward');$('r3Original').onclick=()=>play('forward');
 }
 onAuthStateChanged(auth,user=>{
  if(unsubscribe){unsubscribe();unsubscribe=null;}
  firstSnapshot=true;
  if(!user||user.uid!==users[role]){panel.hidden=true;return;}
  if(role==='admin')panel.hidden=false;
  unsubscribe=onValue(ref(db,'quiz/round3'),snap=>{
   const incoming=snap.val();
   if(!firstSnapshot&&incoming?.mode==='active'&&incoming.playId&&incoming.playId!==lastAudioEvent){
    lastAudioEvent=incoming.playId;
    void playFile(incoming.question,incoming.direction==='forward'?'forward':'backward');
   } else if(incoming?.mode!=='active'){audio.pause();}
   firstSnapshot=false;
   state=incoming;render(state);
  },e=>{$('r3AudioStatus').textContent='Round 3 database error: '+e.message;});
 });
}
