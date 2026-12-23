// Round 2 musical introduction. Does not change Round 2 questions or buzzer logic.
import {getApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,set,get} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
const role=new URLSearchParams(location.search).get('role');
const ids={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
if(ids[role]){
 const auth=getAuth(getApp()),db=getDatabase(getApp());
 const signal=ref(db,'quiz/round2Intro');
 const audio=new Audio('round2-intro.mp3');audio.preload='auto';
 let pendingDay=null;
 let lastId=null,first=true,unsub=null;
 const message=document.createElement('span');message.id='r2IntroMessage';message.setAttribute('aria-live','polite');
 message.style.cssText='display:block;font-size:13px;margin-top:6px;color:#53718a';
 const target=role==='admin'?document.getElementById('qmRound2'):document.getElementById('team');
 if(target){
  const enable=document.createElement('button');enable.type='button';enable.id='r2IntroEnable';enable.textContent='Enable Christmas Intro Audio';
  enable.onclick=async()=>{
   try{
    // A local user gesture may be needed before remotely requested sound plays.
    audio.muted=true;await audio.play();audio.pause();audio.currentTime=0;audio.muted=false;
    message.textContent='Christmas intro audio enabled.';
   }catch(e){audio.muted=false;message.textContent='Audio activation unsuccessful: '+e.message;}
  };
  if(role==='admin'){
   const play=document.createElement('button');play.type='button';play.textContent='Play Christmas Intro';play.id='r2IntroPlay';
   play.onclick = async () => {
  try {
    const stateRef = ref(db, 'quiz/round2');
    const snapshot = await get(stateRef);
    const state = snapshot.val();

    if (state?.mode === 'days' && !state.clueShown) {
      const currentDay = state.day;

      // Show the opening line, but keep the clue hidden.
      await set(stateRef, {
        ...state,
        introPlaying: true
      });

      // Play the music on all screens.
      await set(signal, { id: Date.now() });

      // Wait for the music duration, then reveal the clue.
      const revealClue = async () => {
        const latest = (await get(stateRef)).val();

        if (
          latest?.mode === 'days' &&
          latest.day === currentDay &&
          !latest.clueShown
        ) {
          await set(stateRef, {
            ...latest,
            introPlaying: false,
            clueShown: true
          });
        }
      };

      const scheduleReveal = () => {
        const duration = audio.duration;

        if (Number.isFinite(duration) && duration > 0) {
          setTimeout(() => {
            revealClue().catch(error => {
              message.textContent = error.message;
            });
          }, Math.ceil(duration * 1000) + 250);
        } else {
          message.textContent =
            'Music duration unavailable. Clue not revealed.';
        }
      };

      if (audio.readyState >= 1) {
        scheduleReveal();
      } else {
        audio.addEventListener(
          'loadedmetadata',
          scheduleReveal,
          { once: true }
        );
      }

    } else {
      // Allow the music to be replayed without changing the question.
      await set(signal, { id: Date.now() });
    }

  } catch (error) {
    message.textContent = 'Intro error: ' + error.message;
  }
};

   audio.addEventListener('ended',async()=>{
     if(pendingDay===null)return;
     const day=pendingDay;pendingDay=null;
     try{
       const stateRef=ref(db,'quiz/round2');
       const snapshot=await get(stateRef);const state=snapshot.val();
       if(state?.mode==='days' && state.day===day && state.introPlaying && !state.clueShown){
         await set(stateRef,{...state,introPlaying:false,clueShown:true});
       }
     }catch(e){message.textContent='Could not reveal clue: '+e.message;}
   });
   target.appendChild(play);
   const info=document.getElementById('qmRound2Info');if(info)info.after(message);else target.after(message);
   // Quizmaster also needs to enable audio on their own laptop.
   target.appendChild(enable);
  }else{
   const panel=document.createElement('div');panel.id='r2IntroAudioSetup';panel.style.cssText='padding:6px 0';
   panel.append(enable,message);target.appendChild(panel);
  }
  onAuthStateChanged(auth,user=>{
   if(unsub){unsub();unsub=null;}first=true;
   if(!user||user.uid!==ids[role])return;
   unsub=onValue(signal,snap=>{
    const value=snap.val();
    if(first){first=false;lastId=value?.id??null;return;}
    if(!value||value.id===lastId)return;
    lastId=value.id;
    audio.pause();audio.currentTime=0;
    audio.play().then(()=>{message.textContent='Playing Christmas intro.';}).catch(e=>{message.textContent='Music could not play automatically: '+e.message;});
   },e=>{message.textContent='Music connection error: '+e.message;});
  });
 }
}
