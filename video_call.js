// Two-way WebRTC trial: Quizmaster <-> Team 1. Video is not recorded or uploaded.
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,onChildAdded,push,set,get} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';

const role=new URLSearchParams(location.search).get('role');
const allowed={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2'};
if(allowed[role]){
  const target=document.getElementById(role==='admin'?'admin':'team');
  if(target){
    const panel=document.createElement('section');
    panel.id='videoCallPanel';
    panel.innerHTML=`<h2>Live Video Call Test</h2><p>This is a separate two-way test between Quizmaster and Team 1. Close the earlier Video &amp; Audio Test camera before starting.</p>
      <p id="callStatus" aria-live="polite">Not connected</p>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(180px,1fr));gap:12px">
      <div><strong>Your camera</strong><video id="callLocal" autoplay muted playsinline style="width:100%;background:#172334;border-radius:8px"></video></div>
      <div><strong id="remoteLabel">Other participant</strong><video id="callRemote" autoplay playsinline controls style="width:100%;background:#172334;border-radius:8px"></video></div></div>
      <button type="button" id="callStart">${role==='admin'?'Start Call':'Join Call'}</button>
      <button type="button" id="callMute" disabled>Mute My Microphone</button>
      <button type="button" id="callEnd" disabled>End My Call</button>`;
    target.appendChild(panel);
    const $=id=>panel.querySelector('#'+id);
    $('remoteLabel').textContent=role==='admin'?'Team 1':'Quizmaster';
    const db=getDatabase(getApp()),auth=getAuth(getApp());
    const base='quiz/videoCalls/adminTeam1';
    const isAdmin=role==='admin';
    const ownCandidates=isAdmin?'adminCandidates':'team1Candidates';
    const peerCandidates=isAdmin?'team1Candidates':'adminCandidates';
    let pc=null,stream=null,session=null,unsub=[],queued=[],remoteSet=false,active=false;
    const status=text=>$('callStatus').textContent=text;
    function cleanListeners(){unsub.forEach(f=>f());unsub=[];}
    async function stop(){active=false;cleanListeners();if(pc){pc.close();pc=null;}if(stream){stream.getTracks().forEach(t=>t.stop());stream=null;}$('callLocal').srcObject=null;$('callRemote').srcObject=null;queued=[];remoteSet=false;session=null;$('callStart').disabled=false;$('callEnd').disabled=true;$('callMute').disabled=true;$('callMute').textContent='Mute My Microphone';status('Call stopped on this device.');}
    async function acceptCandidate(candidate){if(!pc||!active)return;if(!remoteSet){queued.push(candidate);return;}try{await pc.addIceCandidate(candidate);}catch(e){console.warn('ICE candidate rejected',e);}}
    async function flush(){for(const c of queued.splice(0))await acceptCandidate(c);}
    async function setRemote(desc){await pc.setRemoteDescription(desc);remoteSet=true;await flush();}
    function listenCandidates(){unsub.push(onChildAdded(ref(db,base+'/'+peerCandidates),s=>{const value=s.val();if(value?.session===session&&value.candidate)void acceptCandidate(value.candidate);},e=>status('Candidate access error: '+e.message)));}
    async function prepare(){
      if(active)return false;
      stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:'user'},audio:{echoCancellation:true,noiseSuppression:true,autoGainControl:true}});
      $('callLocal').srcObject=stream;
      pc=new RTCPeerConnection({iceServers:[{urls:'stun:stun.l.google.com:19302'}]});
      stream.getTracks().forEach(track=>pc.addTrack(track,stream));
      pc.ontrack=e=>{const remote=e.streams[0];if(remote){$('callRemote').srcObject=remote;$('callRemote').play().catch(()=>status('Video connected. Tap the remote video to enable audio.'));}};
      pc.onconnectionstatechange=()=>{if(pc)status('Connection: '+pc.connectionState);};
      pc.onicecandidate=e=>{if(e.candidate&&session)push(ref(db,base+'/'+ownCandidates),{session,candidate:e.candidate.toJSON()}).catch(err=>status('ICE upload failed: '+err.message));};
      active=true;$('callStart').disabled=true;$('callEnd').disabled=false;$('callMute').disabled=false;
      return true;
    }
    $('callStart').addEventListener('click',async()=>{
      try{
        if(auth.currentUser?.uid!==allowed[role]){status('Please sign in with the correct account.');return;}
        if(isAdmin){
          await prepare();
          session=Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
          listenCandidates();
          const offer=await pc.createOffer();await pc.setLocalDescription(offer);
          await set(ref(db,base+'/offer'),{session,description:{type:offer.type,sdp:offer.sdp}});
          unsub.push(onValue(ref(db,base+'/answer'),async s=>{const a=s.val();if(a?.session===session&&!remoteSet){try{await setRemote(a.description);}catch(e){status('Answer error: '+e.message);}}}));
          status('Call ready. Ask Team 1 to press Join Call.');
        }else{
          const snap=await get(ref(db,base+'/offer'));
          const offer=snap.val();if(!offer?.description){status('Quizmaster must start the call first.');return;}
          await prepare();session=offer.session;listenCandidates();
          await setRemote(offer.description);
          const answer=await pc.createAnswer();await pc.setLocalDescription(answer);
          await set(ref(db,base+'/answer'),{session,description:{type:answer.type,sdp:answer.sdp}});
          status('Answer sent. Connecting...');
        }
      }catch(e){status('Call failed: '+e.message);await stop();status('Call failed: '+e.message);}
    });
    $('callMute').addEventListener('click',()=>{if(!stream)return;const tracks=stream.getAudioTracks();const enabled=!tracks.some(t=>t.enabled);tracks.forEach(t=>t.enabled=enabled);$('callMute').textContent=enabled?'Mute My Microphone':'Unmute My Microphone';status(enabled?'Microphone on':'Microphone muted');});
    $('callEnd').addEventListener('click',stop);
    onAuthStateChanged(auth,user=>{panel.hidden=!(user&&user.uid===allowed[role]);if(panel.hidden&&active)void stop();});
    window.addEventListener('pagehide',()=>{if(stream)stream.getTracks().forEach(t=>t.stop());if(pc)pc.close();});
  }
}
