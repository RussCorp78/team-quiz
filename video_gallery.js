// Christmas Quiz: three-way video and audio gallery (WebRTC + Firebase signaling).
// No recording or Firebase media storage. Each participant must click Join Video Gallery.
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,onChildAdded,push,set} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';

const role=new URLSearchParams(location.search).get('role');
const users={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
const pairs=[
  {id:'adminTeam1',caller:'admin',callee:'team1'},
  {id:'adminTeam2',caller:'admin',callee:'team2'},
  {id:'team1Team2',caller:'team1',callee:'team2'}
];
if(users[role]){
  const host=document.getElementById(role==='admin'?'admin':'team');
  if(host){
    const panel=document.createElement('section');panel.id='liveVideoGallery';panel.hidden=true;
    panel.innerHTML=`<h2>Live Team Gallery</h2><p id="galleryStatus" aria-live="polite">Not connected</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:14px">
      ${['admin','team1','team2'].map(r=>`<div><strong>${r==='admin'?'Quizmaster':r==='team1'?'Team 1':'Team 2'}${r===role?' (you)':''}</strong><video id="gallery_${r}" autoplay playsinline ${r===role?'muted':''} style="display:block;width:100%;aspect-ratio:4/3;object-fit:cover;background:#1b293c;border-radius:10px"></video><small id="state_${r}">${r===role?'Your camera':'Waiting for connection'}</small></div>`).join('')}</div>
      <button type="button" id="galleryJoin">Join Video Gallery</button>
      <button type="button" id="galleryMute" disabled>Mute My Microphone</button>
      <button type="button" id="galleryLeave" disabled>Leave Gallery</button>
      <p style="font-size:.9em">Use headphones to avoid feedback. Everyone can hear everyone during this initial test.</p>`;
    host.appendChild(panel);
    // Allow participants to start remote video playback manually
['admin', 'team1', 'team2'].forEach(team => {
  if (team === role) return;

  const video = panel.querySelector('#gallery_' + team);

  video.addEventListener('click', async () => {
    try {
      await video.play();
    } catch (error) {
      console.error('Video playback failed:', error);
      panel.querySelector('#state_' + team).textContent =
        'Playback error: ' + error.name;
    }
  });
});
    const $=id=>panel.querySelector('#'+id);
    const db=getDatabase(getApp()),auth=getAuth(getApp());
    const activePairs=pairs.filter(p=>p.caller===role||p.callee===role);
    let stream=null,joined=false,joinsAt=0,connections=new Map();
    const status=t=>$('galleryStatus').textContent=t;
    const path=p=>'quiz/videoCalls/'+p.id;
    const localVideo=$('gallery_'+role);
    const sessions=new Map();
    function cleanPair(p){const c=connections.get(p.id);if(!c)return;c.unsubs.forEach(u=>u());c.pc.close();connections.delete(p.id);}
    async function leave(){
      joined=false;
      for(const p of activePairs){const c=connections.get(p.id);if(c&&p.caller===role){try{await set(ref(db,path(p)+'/offer'),null);}catch(e){console.warn('Could not clear offer',e);}}cleanPair(p);}
      if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}
      localVideo.srcObject=null;
      for(const r of Object.keys(users)){if(r!==role){$('gallery_'+r).srcObject=null;$('state_'+r).textContent='Disconnected';}}
      $('galleryJoin').disabled=false;$('galleryMute').disabled=true;$('galleryLeave').disabled=true;$('galleryMute').textContent='Mute My Microphone';status('Left gallery.');
    }
    async function createConnection(p,session){
      cleanPair(p);
      const peer=p.caller===role?p.callee:p.caller;
      const pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
      const c={pc,session,peer,unsubs:[],remoteReady:false,queued:[]};connections.set(p.id,c);
      stream.getTracks().forEach(track=>pc.addTrack(track,stream));
      pc.ontrack=e=>{const video=$('gallery_'+peer);if(e.streams[0]){video.srcObject=e.streams[0];video.play().catch(()=>{$('state_'+peer).textContent='Tap video to enable playback';});}};
      pc.onconnectionstatechange = () => {
  $('state_' + peer).textContent =
    'Connection: ' + pc.connectionState +
    ' | ICE: ' + pc.iceConnectionState;
};

pc.oniceconnectionstatechange = () => {
  $('state_' + peer).textContent =
    'Connection: ' + pc.connectionState +
    ' | ICE: ' + pc.iceConnectionState;
};
      const own=role+'Candidates',other=peer+'Candidates';
      pc.onicecandidate=e=>{if(e.candidate&&joined)push(ref(db,path(p)+'/'+own),{session,candidate:e.candidate.toJSON()}).catch(err=>status('Candidate write error: '+err.message));};
      c.unsubs.push(onChildAdded(ref(db,path(p)+'/'+other),s=>{const v=s.val();if(!v||v.session!==session||!v.candidate)return;if(!c.remoteReady)c.queued.push(v.candidate);else pc.addIceCandidate(v.candidate).catch(console.warn);},err=>status('Candidate read error: '+err.message)));
      return c;
    }
    async function remoteDescription(c,desc){await c.pc.setRemoteDescription(desc);c.remoteReady=true;for(const v of c.queued.splice(0)){try{await c.pc.addIceCandidate(v);}catch(e){console.warn('ICE candidate rejected',e);}}}
    async function startOffer(p){
      const session=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
      const c=await createConnection(p,session);
      const offer=await c.pc.createOffer();await c.pc.setLocalDescription(offer);
      await set(ref(db,path(p)+'/offer'),{session,createdAt:Date.now(),description:{type:offer.type,sdp:offer.sdp}});
      c.unsubs.push(onValue(ref(db,path(p)+'/answer'),async s=>{const v=s.val();if(!v||v.session!==session||c.remoteReady)return;try{await remoteDescription(c,v.description);}catch(e){status('Answer error: '+e.message);}},err=>status('Answer read error: '+err.message)));
    }
    function watchOffer(p){
      const un=onValue(ref(db,path(p)+'/offer'),async s=>{
        const v=s.val();if(!joined||!v?.description||!v.session)return;
        // Do not answer a stale call from an earlier test session.
        if(!v.createdAt||v.createdAt<joinsAt-300000)return;
        if(connections.get(p.id)?.session===v.session)return;
        try{
          const c=await createConnection(p,v.session);
          await remoteDescription(c,v.description);
          const answer=await c.pc.createAnswer();await c.pc.setLocalDescription(answer);
          await set(ref(db,path(p)+'/answer'),{session:v.session,description:{type:answer.type,sdp:answer.sdp}});
        }catch(e){status('Could not answer '+p.id+': '+e.message);}
      },err=>status('Offer read error: '+err.message));
      // Keep the offer listener even when its peer connection is recreated.
      offerListeners.push(un);
    }
    let offerListeners=[];
    $('galleryJoin').addEventListener('click',async()=>{
      if(joined)return;
      if(auth.currentUser?.uid!==users[role]){status('Please use the correct login.');return;}
      $('galleryJoin').disabled=true;
      try{
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
        localVideo.srcObject=stream;joined=true;joinsAt=Date.now();
        $('galleryMute').disabled=false;$('galleryLeave').disabled=false;
        for(const p of activePairs){if(p.caller!==role)watchOffer(p);}
        for(const p of activePairs){if(p.caller===role)await startOffer(p);}
        status('Gallery started. Waiting for other participants...');
      }catch(e){status('Could not join gallery: '+e.message);await leave();status('Could not join gallery: '+e.message);}
    });
    $('galleryMute').addEventListener('click',()=>{if(!stream)return;const tracks=stream.getAudioTracks();const enabled=!tracks.some(t=>t.enabled);tracks.forEach(t=>t.enabled=enabled);$('galleryMute').textContent=enabled?'Mute My Microphone':'Unmute My Microphone';status(enabled?'Microphone on':'Microphone muted');});
    $('galleryLeave').addEventListener('click',async()=>{offerListeners.forEach(f=>f());offerListeners=[];await leave();});
    onAuthStateChanged(auth,user=>{panel.hidden=!(user&&user.uid===users[role]);if(panel.hidden&&joined){offerListeners.forEach(f=>f());offerListeners=[];void leave();}});
    window.addEventListener('pagehide',()=>{offerListeners.forEach(f=>f());for(const c of connections.values())c.pc.close();if(stream)stream.getTracks().forEach(t=>t.stop());});
  }
}
