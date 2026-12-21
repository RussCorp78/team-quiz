// Team Quiz three-way WebRTC gallery, v2. Requires existing Firebase videoCalls rules.
// Only signaling is stored in Firebase; video/audio is not recorded.
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,onChildAdded,push,set,get} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';

const role=new URLSearchParams(location.search).get('role');
const uids={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
const pairs=[['admin','team1','adminTeam1'],['admin','team2','adminTeam2'],['team1','team2','team1Team2']];
if(uids[role]){
 const host=document.getElementById(role==='admin'?'admin':'team');
 if(host){
  const panel=document.createElement('section');panel.id='liveVideoGallery';panel.hidden=true;
  const label=r=>r==='admin'?'Quizmaster':r==='team1'?'Team 1':'Team 2';
  panel.innerHTML=`<h2>Live Team Gallery</h2><p id="galleryStatus" aria-live="polite">Not connected</p><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">${Object.keys(uids).map(r=>`<div><strong>${label(r)}${r===role?' (you)':''}</strong><video id="gallery_${r}" autoplay playsinline ${r===role?'muted':''} style="display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#1b293c;border-radius:10px"></video><small id="state_${r}">${r===role?'Local preview':'Waiting for connection'}</small></div>`).join('')}</div><button type="button" id="galleryJoin">Join Video Gallery</button><button type="button" id="galleryMute" disabled>Mute My Microphone</button><button type="button" id="galleryLeave" disabled>Leave Gallery</button><p>For testing, use headphones and join on each device. If a remote tile says Tap to play, tap it.</p>`;
  host.appendChild(panel);
  // Add microphone indicators beneath each video
['admin', 'team1', 'team2'].forEach(team => {
  const video = panel.querySelector('#gallery_' + team);

  const indicator = document.createElement('div');
  indicator.id = 'micIndicator_' + team;

  indicator.style.padding = '8px';
  indicator.style.marginTop = '5px';
  indicator.style.borderRadius = '8px';
  indicator.style.fontWeight = 'bold';
  indicator.style.textAlign = 'center';

  video.insertAdjacentElement('afterend', indicator);
});
  const $=id=>panel.querySelector('#'+id);
  const auth=getAuth(getApp()),db=getDatabase(getApp());
  const myPairs=pairs.filter(p=>p[0]===role||p[1]===role);
  const base=p=>'quiz/videoCalls/'+p[2];
  let local=null,joined=false,peers=new Map(),offerWatchers=[],generation=0;
  let buzzerWinner = null;
let userMuted = false;

let microphoneTimer = null;
let microphoneDelayFinished = false;

function updateMicrophone() {

  if (!local) return;

  const allowedToSpeak =
    role === 'admin' ||
    buzzerWinner === role;

  const microphoneOn =
    allowedToSpeak &&
    !userMuted &&
    (role === 'admin' || microphoneDelayFinished);

  local.getAudioTracks().forEach(track => {
    track.enabled = microphoneOn;
  });

const micTracks = local.getAudioTracks();

$('galleryStatus').textContent =
  'Role: ' + role +
  ' | Winner: ' + (buzzerWinner || 'none') +
  ' | User muted: ' + userMuted +
  ' | Delay finished: ' + microphoneDelayFinished +
  ' | Mic enabled: ' + micTracks.some(track => track.enabled); 
 
  $('galleryMute').textContent = userMuted
    ? 'Unmute My Microphone'
    : 'Mute My Microphone';

  // Update microphone indicators
  ['admin', 'team1', 'team2'].forEach(team => {

    const indicator =
      document.getElementById('micIndicator_' + team);

    if (!indicator) return;

    const teamAllowed =
      team === 'admin' ||
      buzzerWinner === team;

    const locallyMuted =
      team === role && userMuted;

    const waiting =
      team !== 'admin' &&
      buzzerWinner === team &&
      !microphoneDelayFinished;

    if (!teamAllowed || locallyMuted) {

      indicator.textContent = '🔇 Muted';
      indicator.style.background = '#ffe4e4';
      indicator.style.color = '#9b1c1c';

    } else if (waiting) {

      indicator.textContent = '⏳ Microphone opening...';
      indicator.style.background = '#fff3cd';
      indicator.style.color = '#856404';

    } else {

      indicator.textContent = '🎤 Microphone on';
      indicator.style.background = '#d4edda';
      indicator.style.color = '#155724';
    }
  });
}
  onValue(ref(db, 'quiz/buzzer'), snapshot => {

  const buzzerState = snapshot.val();
  const newWinner = buzzerState?.winner || null;

  if (microphoneTimer) {
    clearTimeout(microphoneTimer);
    microphoneTimer = null;
  }

  const winnerChanged = newWinner !== buzzerWinner;

  buzzerWinner = newWinner;

  if (winnerChanged) {
    microphoneDelayFinished = false;
  }

  updateMicrophone();

  if (
    buzzerWinner &&
    !microphoneDelayFinished
  ) {

    microphoneTimer = setTimeout(() => {

      microphoneDelayFinished = true;
      microphoneTimer = null;

      updateMicrophone();

    }, 1500);
  }
});
  const status=t=>{$('galleryStatus').textContent=t;console.info('[gallery]',t)};
  const state=(r,t)=>{$('state_'+r).textContent=t;};
  const safe=async(fn)=>{try{await fn()}catch(e){status('Connection error: '+e.message);console.error(e)}};
  for(const r of Object.keys(uids))if(r!==role){$('gallery_'+r).addEventListener('click',()=>{$('gallery_'+r).play().catch(e=>state(r,'Playback: '+e.name));});}
  function drop(p){const old=peers.get(p[2]);if(!old)return;old.unsubs.forEach(f=>f());old.pc.close();peers.delete(p[2]);}
  function make(p,sid){
   drop(p);
   const remote=p[0]===role?p[1]:p[0];
   const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
   const c={pc,sid,remote,unsubs:[],pending:[],remoteReady:false,answering:false};peers.set(p[2],c);
   for(const track of local.getTracks())pc.addTrack(track,local);
   pc.ontrack=e=>{const video=$('gallery_'+remote);if(e.streams[0]){video.srcObject=e.streams[0];video.play().catch(err=>state(remote,'Tap to play ('+err.name+')'));}};
   const report=()=>{state(remote,`Connection: ${pc.connectionState} | ICE: ${pc.iceConnectionState}`);};
   pc.onconnectionstatechange=report;pc.oniceconnectionstatechange=report;
   const own=role+'Candidates',other=remote+'Candidates';
   pc.onicecandidate=e=>{if(e.candidate&&joined)push(ref(db,base(p)+'/'+own),{sid,candidate:e.candidate.toJSON()}).catch(err=>status('Candidate upload '+p[2]+': '+err.message));};
   c.unsubs.push(onChildAdded(ref(db,base(p)+'/'+other),snap=>{const v=snap.val();if(!v||v.sid!==sid||!v.candidate)return;if(!c.remoteReady)c.pending.push(v.candidate);else pc.addIceCandidate(v.candidate).catch(err=>console.warn('ICE rejected',p[2],err));},err=>status('Candidate read '+p[2]+': '+err.message)));
   return c;
  }
  async function setRemote(c,desc){await c.pc.setRemoteDescription(desc);c.remoteReady=true;for(const item of c.pending.splice(0)){try{await c.pc.addIceCandidate(item)}catch(e){console.warn('Queued ICE rejected',e)}}}
  async function offer(p){
   const sid=crypto.randomUUID?crypto.randomUUID():Date.now()+'-'+Math.random();
   const c=make(p,sid),path=base(p);
   // Clear only our own old candidates; never delete another participant's data.
   await set(ref(db,path+'/'+role+'Candidates'),null);
   c.unsubs.push(onValue(ref(db,path+'/answer'),snap=>{
    const a=snap.val();if(!a||a.sid!==sid||c.remoteReady||c.answering)return;
    c.answering=true;
    safe(async()=>{await setRemote(c,a.description);state(c.remote,'Answer received; connecting...')}).finally(()=>c.answering=false);
   },err=>status('Answer read '+p[2]+': '+err.message)));
   const desc=await c.pc.createOffer();await c.pc.setLocalDescription(desc);
   await set(ref(db,path+'/offer'),{sid,createdAt:Date.now(),description:{type:desc.type,sdp:desc.sdp}});
  }
  function watch(p,gen){
   const unsub=onValue(ref(db,base(p)+'/offer'),snap=>{
    const o=snap.val();if(!joined||gen!==generation||!o?.sid||!o.description)return;
    // Reject offers left from earlier testing sessions (10 minutes old).
    if(!o.createdAt||Date.now()-o.createdAt>600000)return;
    if(peers.get(p[2])?.sid===o.sid)return;
    safe(async()=>{
     const c=make(p,o.sid);
     await set(ref(db,base(p)+'/'+role+'Candidates'),null);
     await setRemote(c,o.description);
     const desc=await c.pc.createAnswer();await c.pc.setLocalDescription(desc);
     await set(ref(db,base(p)+'/answer'),{sid:o.sid,description:{type:desc.type,sdp:desc.sdp}});
     state(c.remote,'Answer sent; connecting...');
    });
   },err=>status('Offer read '+p[2]+': '+err.message));offerWatchers.push(unsub);
  }
  async function leave(){
   joined=false;generation++;
   offerWatchers.forEach(f=>f());offerWatchers=[];
   for(const p of myPairs){if(p[0]===role&&peers.has(p[2])){try{await set(ref(db,base(p)+'/offer'),null)}catch(e){console.warn(e)}}drop(p);}
   if(local){local.getTracks().forEach(t=>t.stop());local=null;}
   for(const r of Object.keys(uids)){$('gallery_'+r).srcObject=null;if(r!==role)state(r,'Disconnected');}
   $('galleryJoin').disabled=false;$('galleryMute').disabled=true;$('galleryLeave').disabled=true;$('galleryMute').textContent='Mute My Microphone';status('Left gallery.');
  }
  $('galleryJoin').addEventListener('click',async()=>{
   if(joined)return;if(auth.currentUser?.uid!==uids[role]){status('Wrong account for this link.');return;}
   $('galleryJoin').disabled=true;
   try{
    local=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
    $('gallery_'+role).srcObject=local;joined=true;const gen=++generation;
    userMuted = false;
updateMicrophone();

    $('galleryMute').disabled=false;$('galleryLeave').disabled=false;
    for(const p of myPairs)if(p[1]===role)watch(p,gen);
    for(const p of myPairs)if(p[0]===role)await offer(p);
    status('Joined. Waiting for peers...');
   }catch(e){await leave();status('Could not join: '+e.message);}
  });
  $('galleryMute').addEventListener('click', () => {
  userMuted = !userMuted;

  updateMicrophone();
});
  $('galleryLeave').addEventListener('click',leave);
  onAuthStateChanged(auth,user=>{panel.hidden=!(user&&user.uid===uids[role]);if(panel.hidden&&joined)void leave();});
  window.addEventListener('pagehide',()=>{for(const c of peers.values())c.pc.close();if(local)local.getTracks().forEach(t=>t.stop());});
 }
}
