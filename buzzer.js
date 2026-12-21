import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,set,runTransaction} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
const ids={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
const role=new URLSearchParams(location.search).get('role')||'team1';
const db=getDatabase(getApp()),auth=getAuth(getApp());
const box=document.createElement('section');box.id='buzzerPanel';box.hidden=true;
box.innerHTML='<h2>Christmas Buzzer</h2><p id="buzzStatus" aria-live="polite">Waiting for quizmaster</p><button type="button" id="enableBuzzSound" hidden>Enable Sound</button><button type="button" id="buzzButton" disabled>BUZZ!</button><div id="buzzAdmin" hidden><button type="button" id="openBuzz">Open Buzzers</button><button type="button" id="otherBuzz">Give Other Team a Chance</button><button type="button" id="resetBuzz">Reset Buzzers</button><button type="button" id="closeBuzz">Close Buzzers</button></div>';
const teamSection = document.getElementById('team');

if (role === 'admin') {
  (document.querySelector('main') || document.body).appendChild(box);
} else if (teamSection) {
  teamSection.appendChild(box);
}

const el=id=>document.getElementById(id);
const audioContext = new (window.AudioContext || window.webkitAudioContext)();

const audioBuffers = {};

async function loadBuzzerSounds() {
  for (const [team, filename] of Object.entries({
    team1: 'Team1.mp3',
    team2: 'Team2.mp3'
  })) {
    try {
      const response = await fetch(filename);

      if (!response.ok) {
        throw new Error(`Could not load ${filename}`);
      }

      const arrayBuffer = await response.arrayBuffer();

      audioBuffers[team] =
        await audioContext.decodeAudioData(arrayBuffer);

    } catch (error) {
      console.error(`Error loading ${team} sound:`, error);
    }
  }
}

loadBuzzerSounds();

async function playBuzzerSound(team) {
  if (!audioBuffers[team]) return;

  try {
    await audioContext.resume();

    const source = audioContext.createBufferSource();
    source.buffer = audioBuffers[team];
    source.connect(audioContext.destination);
    source.start(0);

  } catch (error) {
    console.error('Buzzer sound failed:', error);
  }
}
let soundEnabled=true,lastBuzzKey=null,buzzer=null,unsubscribe=null;
el('enableBuzzSound').onclick=async()=>{try{const C=window.AudioContext||window.webkitAudioContext;const c=new C();await c.resume();const osc=c.createOscillator(),gain=c.createGain();gain.gain.value=0;osc.connect(gain);gain.connect(c.destination);osc.start();osc.stop(c.currentTime+.01);soundEnabled=true;el('enableBuzzSound').textContent='Sound enabled';el('enableBuzzSound').disabled=true;}catch(e){el('buzzStatus').textContent='Sound permission failed: '+e.message}};
function show(s){buzzer=s;const winner=s?.winner||null;const open=!!s?.open;el('buzzStatus').textContent=winner?(winner==='team1'?'Team 1':'Team 2')+' buzzed first!':open?'Buzzers are OPEN':'Waiting for quizmaster';el('buzzButton').disabled =
  !open ||
  !!winner ||
  s?.excluded === role ||
  !['team1', 'team2'].includes(role);el('buzzAdmin').hidden=role!=='admin';const key=winner?(s.round+':'+winner):null;if (key && key !== lastBuzzKey) {
  playBuzzerSound(winner);
}
  lastBuzzKey=key;}
onAuthStateChanged(auth,user=>{if(unsubscribe){unsubscribe();unsubscribe=null}box.hidden=!(user&&ids[role]===user.uid);if(box.hidden)return;unsubscribe=onValue(ref(db,'quiz/buzzer'),snap=>show(snap.val()),err=>{el('buzzStatus').textContent='Buzzer error: '+err.message});});
el('buzzButton').onclick=async()=>{el('buzzButton').disabled=true;try{await runTransaction(ref(db,'quiz/buzzer'),s=>{if(!s||!s.open||s.winner)return;if (s.excluded === role) return;
return {...s, winner: role, open: false};},{applyLocally:false});}catch(e){el('buzzStatus').textContent='Buzz failed: '+e.message}};
async function update(fn){try{await runTransaction(ref(db,'quiz/buzzer'),s=>fn(s||{round:0,open:false,winner:null}),{applyLocally:false})}catch(e){el('buzzStatus').textContent='Control failed: '+e.message}}
el('openBuzz').onclick=()=>update(s=>({round:(s.round||0)+1,open:true,winner:null}));
el('resetBuzz').onclick=()=>update(s=>({round:(s.round||0)+1,open:true,winner:null}));
el('closeBuzz').onclick=()=>update(s=>({...s,open:false}));
el('otherBuzz').onclick = () => update(s => {
  if (!s.winner) return;

  return {
    round: (s.round || 0) + 1,
    open: true,
    winner: null,
    excluded: s.winner
  };
});
