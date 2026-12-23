// Small, temporary Round 3 audio messages via Realtime Database (8kHz mu-law, max 8s).
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,set} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
const role=new URLSearchParams(location.search).get('role');
const users={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
const db=getDatabase(getApp());
const audioRef=ref(db,'quiz/round3SharedAudio');
const status=document.createElement('p');status.id='r3SharedStatus';status.setAttribute('aria-live','polite');
status.style.cssText='font-size:14px;color:#35607c;margin:6px 0';
let audioContext=null,lastNonce=null,unsub=null,initial=true;
function muEncode(sample){
 let x=Math.max(-1,Math.min(1,sample));const sign=x<0?0x80:0;x=Math.floor(Math.abs(x)*32767);
 x=Math.min(32635,x+132);let exponent=7,mask=0x4000;
 while(exponent>0&&!(x&mask)){exponent--;mask>>=1;}
 const mantissa=(x>>(exponent+3))&15;return (~(sign|(exponent<<4)|mantissa))&255;
}
function muDecode(code){const u=(~code)&255;let x=((u&15)<<3)+132;x<<=(u>>4)&7;x-=132;return (u&128)?-x/32768:x/32768;}
function base64Encode(bytes){let result='';for(let i=0;i<bytes.length;i+=4096)result+=String.fromCharCode(...bytes.subarray(i,i+4096));return btoa(result);}
function base64Decode(text){const raw=atob(text),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;}
function encode(buffer){
 const rate=8000,maxSeconds=8,total=Math.min(Math.floor(buffer.duration*rate),maxSeconds*rate);
 const result=new Uint8Array(total),step=buffer.sampleRate/rate;
 const channels=Array.from({length:buffer.numberOfChannels},(_,i)=>buffer.getChannelData(i));
 for(let i=0;i<total;i++){
  const index=Math.min(buffer.length-1,Math.floor(i*step));
  let sample=0;for(const channel of channels)sample+=channel[index];sample/=channels.length;
  result[i]=muEncode(sample);
 }
 return base64Encode(result);
}
export async function publishReversed(buffer,question,team){
 if(!buffer||!Number.isInteger(question)||question<1||question>6)throw new Error('Invalid recording or question.');
 const data=encode(buffer);
 if(data.length>90000)throw new Error('Recording too large. Try a shorter attempt.');
 await set(audioRef,{question,team,nonce:Date.now(),encoding:'mulaw8k',data});
 return Math.min(buffer.duration,8);
}
async function receive(record){
 if(!record||record.encoding!=='mulaw8k'||!record.data||record.data.length>90000)return;
 try{
  const bytes=base64Decode(record.data);
  audioContext??=new (window.AudioContext||window.webkitAudioContext)();
  await audioContext.resume();
  if(audioContext.state!=='running')throw new Error('Audio needs activation on this laptop.');
  const b=audioContext.createBuffer(1,bytes.length,8000),samples=b.getChannelData(0);
  for(let i=0;i<bytes.length;i++)samples[i]=muDecode(bytes[i]);
  const source=audioContext.createBufferSource();source.buffer=b;source.connect(audioContext.destination);source.start();
  status.textContent=`Playing Team ${record.team==='team1'?'1':'2'}'s reversed recording.`;
 }catch(e){status.textContent='Shared recording received, but playback was blocked: '+e.message;}
}
if(users[role]){
 const host=document.getElementById(role==='admin'?'admin':'round3Panel');
 if(host){
  const enable=document.createElement('button');enable.type='button';enable.textContent='Enable Shared Audio';enable.id='r3EnableShared';
  enable.onclick=async()=>{
   try{audioContext??=new (window.AudioContext||window.webkitAudioContext)();await audioContext.resume();
    status.textContent='Shared audio enabled.';}
   catch(e){status.textContent='Audio activation failed: '+e.message;}
  };
  if(role==='admin'){
   const row=document.getElementById('qmRound3');
   if(row)row.appendChild(enable);else host.appendChild(enable);
   const info=document.getElementById('qmRound3Info');if(info)info.after(status);else host.appendChild(status);
  }else{host.append(enable,status);}
  onAuthStateChanged(getAuth(getApp()),user=>{
   if(unsub){unsub();unsub=null;}initial=true;
   if(!user||user.uid!==users[role])return;
   unsub=onValue(audioRef,snap=>{
    const record=snap.val();
    if(initial){initial=false;lastNonce=record?.nonce??null;return;}
    if(!record)return;
    if(record.nonce===lastNonce)return;
    lastNonce=record.nonce;
    void receive(record);
   },e=>{status.textContent='Shared audio error: '+e.message;});
  });
 }
}
