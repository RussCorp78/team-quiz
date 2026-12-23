// Round 3 recorder, local test stage. No recordings are uploaded or broadcast.
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
import {publishReversed} from './round3-shared-audio.js';
const role=new URLSearchParams(location.search).get('role');
const ids={team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
if(ids[role]){
 const host=document.getElementById('round3Panel');
 if(host){
  const recorder=document.createElement('section');recorder.id='r3Recorder';recorder.hidden=true;
  recorder.innerHTML=`<h3>Record your backwards quote</h3>
   <div class="r3-rec-buttons"><button id="r3Record" type="button">Start Recording</button><button id="r3Stop" type="button" disabled>Stop</button></div>
   <canvas id="r3Wave" width="520" height="70" aria-label="Microphone waveform"></canvas>
   <label class="r3-trim"><input type="checkbox" id="r3Trim" checked> Remove leading and trailing silence</label>
   <div class="r3-rec-buttons"><button id="r3Normal" type="button" disabled>Play Normal (private)</button><button id="r3Reverse" type="button" disabled>Play Reversed (everyone)</button></div>
   <p id="r3RecStatus" aria-live="polite">Ready to record.</p>
   <p class="r3-note">Play Normal stays private. Play Reversed shares up to 8 seconds with everyone.</p>`;
  // Place recorder immediately after the quote/transcript, before audio setup messages.
  host.insertBefore(recorder,host.querySelector('#r3EnableAudio'));
  const $=id=>recorder.querySelector('#'+id);
  const css=document.createElement('style');css.textContent=`
   #r3Recorder{background:#f6f9fd;color:#152232;border:1px solid #a4bdc9;margin:14px 0;padding:16px;border-radius:8px}
   #r3Recorder h3{margin:0 0 10px}
   #r3Wave{display:block;width:100%;height:70px;background:#111827;border-radius:8px;margin:8px 0}
   #r3Recorder .r3-rec-buttons{display:flex;flex-wrap:wrap;gap:8px}
   #r3Recorder button{margin:4px 0}
   #r3Recorder .r3-trim{display:flex;align-items:center;gap:8px;font-weight:normal}
   #r3Recorder .r3-trim input{width:auto}
   #r3Recorder .r3-note{font-size:14px;color:#43536a}
   #r3Recorder h3{font-size:18px}
   #r3Recorder{padding:10px 14px;margin:4px 0 12px}
   `;document.head.appendChild(css);
  const canvas=$('r3Wave'),ctx=canvas.getContext('2d');
  let stream=null,mediaRecorder=null,chunks=[],buffer=null,audioCtx=null,analyser=null,source=null,animation=null,playSource=null;
  let activeQuestion=null,allowed=false,unsubscribe=null;
  const say=text=>{$('r3RecStatus').textContent=text;};
  function idle(){ctx.fillStyle='#111827';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#374151';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,canvas.height/2);ctx.lineTo(canvas.width,canvas.height/2);ctx.stroke();}
  function wave(){if(!analyser)return;animation=requestAnimationFrame(wave);const samples=new Uint8Array(analyser.frequencyBinCount);analyser.getByteTimeDomainData(samples);ctx.fillStyle='#111827';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.strokeStyle='#38bdf8';ctx.lineWidth=2;ctx.beginPath();samples.forEach((v,i)=>{const x=i*canvas.width/samples.length,y=v/255*canvas.height;if(!i)ctx.moveTo(x,y);else ctx.lineTo(x,y);});ctx.stroke();}
  function stopPlayback(){try{playSource?.stop();}catch{}playSource=null;}
  function stopCapture(){
   if(mediaRecorder?.state==='recording')mediaRecorder.stop();
   if(stream){stream.getTracks().forEach(track=>track.stop());stream=null;}
   if(animation)cancelAnimationFrame(animation);animation=null;
   try{source?.disconnect();}catch{}source=null;analyser=null;idle();
  }
  function reset(){stopPlayback();stopCapture();buffer=null;chunks=[];$('r3Normal').disabled=true;$('r3Reverse').disabled=true;$('r3Stop').disabled=true;$('r3Record').disabled=!allowed;say('Ready to record.');}
  function trim(input){
   if(!$('r3Trim').checked)return input;
   let first=input.length,last=-1;
   for(let ch=0;ch<input.numberOfChannels;ch++){
    const samples=input.getChannelData(ch);
    for(let i=0;i<samples.length;i++)if(Math.abs(samples[i])>.02){first=Math.min(first,i);break;}
    for(let i=samples.length-1;i>=0;i--)if(Math.abs(samples[i])>.02){last=Math.max(last,i);break;}
   }
   if(last<first)return input;
   const pad=Math.floor(input.sampleRate*.05);first=Math.max(0,first-pad);last=Math.min(input.length-1,last+pad);
   const result=audioCtx.createBuffer(input.numberOfChannels,last-first+1,input.sampleRate);
   for(let ch=0;ch<input.numberOfChannels;ch++)result.getChannelData(ch).set(input.getChannelData(ch).subarray(first,last+1));
   return result;
  }
  $('r3Record').onclick=async()=>{
   if(!allowed)return;
   try{
    if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw new Error('Recording is unavailable in this browser.');
    audioCtx??=new (window.AudioContext||window.webkitAudioContext)();await audioCtx.resume();
    stream=await navigator.mediaDevices.getUserMedia({audio:true});
    if(!allowed){stopCapture();return;}
    analyser=audioCtx.createAnalyser();analyser.fftSize=1024;source=audioCtx.createMediaStreamSource(stream);source.connect(analyser);wave();
    chunks=[];buffer=null;stopPlayback();
    mediaRecorder=new MediaRecorder(stream);
    const questionAtStart=activeQuestion;
    mediaRecorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};
    mediaRecorder.onstop=async()=>{
     const parts=chunks.slice();stopCapture();
     if(!allowed||activeQuestion!==questionAtStart)return;
     try{
      const blob=new Blob(parts,{type:mediaRecorder.mimeType});
      buffer=await audioCtx.decodeAudioData(await blob.arrayBuffer());
      if(!allowed||activeQuestion!==questionAtStart){buffer=null;return;}
      $('r3Normal').disabled=false;$('r3Reverse').disabled=false;
      say(`Recorded ${buffer.duration.toFixed(1)} seconds. Listen privately or record again.`);
     }catch(e){say('Could not process recording: '+e.message);}
    };
    mediaRecorder.start();$('r3Record').disabled=true;$('r3Stop').disabled=false;$('r3Normal').disabled=true;$('r3Reverse').disabled=true;
    say('Recording... read the reversed transcript aloud.');
   }catch(e){stopCapture();$('r3Record').disabled=!allowed;$('r3Stop').disabled=true;say('Microphone error: '+e.message);}
  };
  $('r3Stop').onclick=()=>{if(mediaRecorder?.state==='recording'){say('Processing recording...');mediaRecorder.stop();$('r3Stop').disabled=true;$('r3Record').disabled=!allowed;}};
  async function play(reverse){
   if(!allowed||!buffer)return;
   try{
    await audioCtx.resume();stopPlayback();const src=trim(buffer);
    const copy=audioCtx.createBuffer(src.numberOfChannels,src.length,src.sampleRate);
    for(let ch=0;ch<src.numberOfChannels;ch++){
     const target=copy.getChannelData(ch);target.set(src.getChannelData(ch));if(reverse)target.reverse();
    }
    playSource=audioCtx.createBufferSource();playSource.buffer=copy;playSource.connect(audioCtx.destination);playSource.start();
    say(`${reverse?'Playing reversed':'Playing normal'} privately (${copy.duration.toFixed(1)} seconds).`);
   }catch(e){say('Playback error: '+e.message);}
  }
  $('r3Normal').onclick=()=>play(false);
  $('r3Reverse').onclick=async()=>{
   if(!allowed||!buffer||!activeQuestion)return;
   const btn=$('r3Reverse');btn.disabled=true;
   try{
    const src=trim(buffer),length=Math.min(src.length,Math.floor(src.sampleRate*8));
    const reversed=audioCtx.createBuffer(src.numberOfChannels,length,src.sampleRate);
    for(let ch=0;ch<src.numberOfChannels;ch++){
     const original=src.getChannelData(ch),target=reversed.getChannelData(ch);
     // Reverse the complete trimmed recording, then retain the first 8 seconds.
     for(let i=0;i<length;i++)target[i]=original[src.length-1-i];
    }
    say('Sharing reversed recording...');
    const seconds=await publishReversed(reversed,activeQuestion,role);
    say(`Shared ${seconds.toFixed(1)} seconds. Other screens should play it.`);
   }catch(e){say('Could not share recording: '+e.message);}
   finally{btn.disabled=!allowed||!buffer;}
  };
  idle();
  onAuthStateChanged(getAuth(getApp()),user=>{
   if(unsubscribe){unsubscribe();unsubscribe=null;}
   if(!user||user.uid!==ids[role]){allowed=false;recorder.hidden=true;reset();return;}
   unsubscribe=onValue(ref(getDatabase(getApp()),'quiz/round3'),snap=>{
    const state=snap.val();const turn=state?.question%2===1?'team1':'team2';
    const canRecord=state?.mode==='active'&&turn===role&&state.stage!=='answer';
    const key=canRecord?state.question:null;
    if(key!==activeQuestion||canRecord!==allowed){allowed=canRecord;activeQuestion=key;reset();}
    recorder.hidden=!canRecord;
   },err=>say('Recorder state error: '+err.message));
  });
 }
}
