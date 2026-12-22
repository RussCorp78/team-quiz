import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,runTransaction} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';

const ids={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
const role=new URLSearchParams(location.search).get('role')||'team1';
const db=getDatabase(getApp()),auth=getAuth(getApp());
const box=document.createElement('section');
box.id='buzzerPanel';
box.hidden=true;
box.innerHTML='<h2>Christmas Buzzer</h2><p id="buzzStatus" aria-live="polite">Waiting for quizmaster</p><button type="button" id="buzzButton" disabled>BUZZ!</button><div id="buzzAdmin" hidden><button type="button" id="openBuzz">Open Buzzers</button><button type="button" id="otherBuzz">Give Other Team a Chance</button><button type="button" id="resetBuzz">Reset Buzzers</button><button type="button" id="closeBuzz">Close Buzzers</button></div>';
const teamSection=document.getElementById('team');
if(role==='admin') (document.querySelector('main')||document.body).appendChild(box);
else if(teamSection) teamSection.appendChild(box);
const el=id=>document.getElementById(id);

// Testing with an activate button for sounds
const soundButton = document.createElement('button');

soundButton.type = 'button';
soundButton.textContent = '🔊 Activate Sound';

box.insertBefore(soundButton, el('buzzButton'));

soundButton.addEventListener('click', async () => {

  try {
    // Resume audio immediately during the user's tap
    if (!audioContext) {
      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      audioContext = new AudioContextClass();
    }

    await audioContext.resume();

    if (audioContext.state !== 'running') {
      throw new Error('Audio could not be activated');
    }

    soundButton.textContent = '✅ Sound Activated';
    soundButton.disabled = true;

  } catch (error) {
    alert('Sound activation failed: ' + error.message);
  }

});

// Audio must never prevent the Firebase buzzer controls from loading.
let audioContext=null;
const audioBuffers={};
let audioReady=false;
let audioLoadPromise=null;
async function loadBuzzerSounds(){
  if(audioLoadPromise) return audioLoadPromise;
  audioLoadPromise=(async()=>{
    try{
      const AudioContextClass=window.AudioContext||window.webkitAudioContext;
      if(!AudioContextClass) throw new Error('Web Audio is not supported on this device');
      audioContext=new AudioContextClass();
      const entries=[['team1','Team1.mp3'],['team2','Team2.mp3']];
      await Promise.all(entries.map(async ([team,filename])=>{
        try{
          const response=await fetch(filename);
          if(!response.ok) throw new Error(`${filename}: HTTP ${response.status}`);
          audioBuffers[team]=await audioContext.decodeAudioData(await response.arrayBuffer());
        }catch(error){console.warn('Unable to load '+filename,error);}
      }));
      audioReady=true;
    }catch(error){console.warn('Audio unavailable; buzzers will still work',error);}
  })();
  return audioLoadPromise;
}
// Prepare files in the background, without blocking the buzzer.
loadBuzzerSounds();

// Browsers, especially iPhones, may require an interaction before sound can play.
// Use existing taps/clicks rather than adding another visible button.
function unlockAudio(){
  if(!audioContext) return;
  audioContext.resume().catch(error=>console.warn('Audio unlock blocked',error));
}
document.addEventListener('pointerdown',unlockAudio,{passive:true});
document.addEventListener('touchend',unlockAudio,{passive:true});
document.addEventListener('keydown',unlockAudio);

async function playBuzzerSound(team){
  try{
    await loadBuzzerSounds();
    if(!audioContext||!audioBuffers[team]) return;
    await audioContext.resume();
    if(audioContext.state!=='running') return;
    const source=audioContext.createBufferSource();
    source.buffer=audioBuffers[team];
    source.connect(audioContext.destination);
    source.start();
  }catch(error){console.warn('Sound could not play',error);}
}

let lastBuzzKey=null,unsubscribe=null;
function show(s){
  const winner=s?.winner||null;
  const open=!!s?.open;
  el('buzzStatus').textContent=winner?(winner==='team1'?'Team 1':'Team 2')+' buzzed first!':open?'Buzzers are OPEN':'Waiting for quizmaster';

el('buzzStatus').textContent +=
  ` | Role: ${role} | Excluded: ${s?.excluded || 'none'}`;
  el('buzzButton').disabled=!open||!!winner||s?.excluded===role||!['team1','team2'].includes(role);
  el('buzzAdmin').hidden=role!=='admin';
  const key=winner?`${s.round}:${winner}`:null;
  if(key&&key!==lastBuzzKey) void playBuzzerSound(winner);
  lastBuzzKey=key;
}
onAuthStateChanged(auth,user=>{
  if(unsubscribe){unsubscribe();unsubscribe=null;}
   box.hidden=!(user&&ids[role]===user.uid);
  if(box.hidden) return;
  unsubscribe=onValue(ref(db,'quiz/buzzer'),snapshot=>show(snapshot.val()),error=>{
    el('buzzStatus').textContent='Buzzer error: '+error.message;
  });
});

el('buzzButton').onclick=async()=>{
  unlockAudio();
  el('buzzButton').disabled=true;
  try{
    await runTransaction(ref(db,'quiz/buzzer'),s=>{
      if(!s||!s.open||s.winner||s.excluded===role) return;
      return {...s,winner:role,open:false};
    },{applyLocally:false});
  }catch(error){el('buzzStatus').textContent='Buzz failed: '+error.message;}
};
async function update(fn){
  try{
    await runTransaction(ref(db,'quiz/buzzer'),s=>fn(s||{round:0,open:false,winner:null}),{applyLocally:false});
  }catch(error){el('buzzStatus').textContent='Control failed: '+error.message;}
}
el('openBuzz').onclick=()=>update(s=>({round:(s.round||0)+1,open:true,winner:null}));
el('resetBuzz').onclick=()=>update(s=>({round:(s.round||0)+1,open:true,winner:null}));
el('closeBuzz').onclick=()=>update(s=>({...s,open:false}));
el('otherBuzz').onclick=()=>update(s=>{
  if(!s.winner) return;
  return {round:(s.round||0)+1,open:true,winner:null,excluded:s.winner};
});
