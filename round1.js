// Round 1 and its original question history, extracted without changing the quiz logic.
import {initializeApp} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js';
import {getAuth,onAuthStateChanged,signInWithEmailAndPassword,signOut} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import {getDatabase,ref,onValue,set,runTransaction} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-database.js';
const firebaseConfig={apiKey:'AIzaSyCMiN2lfDmVqGTsZbmrmkyRrqDW0RvvOhE',authDomain:'teamquiztest.firebaseapp.com',databaseURL:'https://teamquiztest-default-rtdb.europe-west1.firebasedatabase.app',projectId:'teamquiztest',storageBucket:'teamquiztest.firebasestorage.app',messagingSenderId:'340147261969',appId:'1:340147261969:web:3157e2ee9842f633ea17b0'};
// Replace all three values with the Firebase Authentication UIDs for your quizmaster and team accounts.
const USERS={admin:'o3pQcqk8QgVnGD6pKJfcqhbGMAf2',team1:'lo4m9BjcmhN5AZz5oifpdGsRVmY2',team2:'2EcKT6xeJzNdgYU6J9TAPTBFVjv1'};
const QUESTIONS=['LLWN TFRC HRST MSSY','RCK NRN DTH CHR STM STR','FRY TLF NWY RK','FLZ NVDD','CHR STMS TMD NTL TTHB LLSND'];
const $=id=>document.getElementById(id), params=new URLSearchParams(location.search), requested=params.get('role')||'team1';
const roles=['admin','team1','team2'];const role=roles.includes(requested)?requested:'team1';
$('loginTitle').textContent=role==='admin'?'Quizmaster sign in':(role==='team1'?'Team 1':'Team 2')+' sign in';$('roleHint').textContent='Use the login assigned to this screen.';
const app=initializeApp(firebaseConfig),auth=getAuth(app),db=getDatabase(app);let current=null,answers={},unsubs=[];
function clearListeners(){unsubs.forEach(f=>f());unsubs=[]}
function message(text){$('status').textContent=text}
function draw(){const q=current?.question??0,active=!!current?.active,ended=!!current?.ended;let heading=ended?'Quiz finished':active?'Question '+q+' of '+QUESTIONS.length:'Waiting for quizmaster';message(heading);
if(role==='admin'){$('adminQuestion').textContent=active?'Current: '+QUESTIONS[q-1]:ended?'Quiz finished':'No question launched yet';$('launch').disabled=active||ended;$('next').disabled=!active||q>=QUESTIONS.length;$('launch').textContent='Launch Question 1';$('next').textContent='Launch Question '+(q+1);for(let n=1;n<=2;n++){const a=answers['team'+n];$('a'+n).textContent='Team '+n+': '+(a?'Submitted':'Waiting');$('v'+n).textContent=a?.text??'No answer yet';}return;}
$('teamHeading').textContent=heading;$('questionText').textContent=active?QUESTIONS[q-1]:'';const mine=answers[role];$('answerForm').classList.toggle('hidden',!active||!!mine);$('teamMessage').textContent=ended?'Thanks for playing!':mine?'Answer submitted. Waiting for the next question.':active?'Enter your answer and submit it once.':'';
}
$('loginForm').addEventListener('submit',async e=>{e.preventDefault();$('loginError').textContent='';try{await signInWithEmailAndPassword(auth,$('email').value.trim(),$('password').value)}catch(err){$('loginError').textContent=err.message}});
$('logout').addEventListener('click',()=>signOut(auth));
onAuthStateChanged(auth,user=>{clearListeners();$('login').classList.toggle('hidden',!!user);$('app').classList.add('hidden');if(!user)return;if(user.uid!==USERS[role]){$('login').classList.remove('hidden');$('loginError').textContent='This account is not authorised for '+role+'. Check the account UID setup.';signOut(auth);return;}
$('app').classList.remove('hidden');$('admin').classList.toggle('hidden',role!=='admin');$('team').classList.toggle('hidden',role==='admin');$('who').textContent=role==='admin'?'Quizmaster':role==='team1'?'Team 1':'Team 2';unsubs.push(onValue(ref(db,'quiz/state'),s=>{current=s.val();answers={};if(current?.active){clearAnswerListener();watchAnswers()}draw()},err=>message('Database error: '+err.message)));});
let stopAnswers=null;function clearAnswerListener(){if(stopAnswers){stopAnswers();stopAnswers=null}}function watchAnswers(){if(!current?.active)return;const path='quiz/answers/'+current.question;if(role==='admin'){stopAnswers=onValue(ref(db,path),s=>{answers=s.val()||{};draw()},err=>message('Answers error: '+err.message))}else{stopAnswers=onValue(ref(db,path+'/'+role),s=>{answers[role]=s.val();draw()},err=>message('Answer error: '+err.message))}}
// One state update per button press. Only quizmaster UID may write this path (enforced in rules).
async function updateState(state){try{await set(ref(db,'quiz/state'),state)}catch(e){message('Could not update: '+e.message)}}
$('launch').addEventListener('click',()=>updateState({active:true,question:1,ended:false}));$('next').addEventListener('click',()=>{if(current?.active&&current.question<QUESTIONS.length)updateState({active:true,question:current.question+1,ended:false})});$('reset').addEventListener('click', async () => {
  if (!confirm('Reset the quiz and delete all submitted answers?')) {
    return;
  }

  try {
    // Stop the current question on all screens
    await set(ref(db, 'quiz/state'), {
      active: false,
      question: 0,
      ended: false
    });

    // Delete all previously submitted answers
    await set(ref(db, 'quiz/answers'), null);

    alert('Quiz reset successfully!');
  } catch (error) {
    alert('Reset failed: ' + error.message);
  }
});
$('answerForm').addEventListener('submit',async e=>{e.preventDefault();const text=$('answer').value.trim();if(!text||!current?.active||answers[role])return;const q=current.question;$('submitAnswer').disabled=true;try{const result=await runTransaction(ref(db,'quiz/answers/'+q+'/'+role),old=>old===null?{text}:undefined,{applyLocally:false});if(!result.committed)message('An answer has already been submitted.');$('answer').value=''}catch(err){$('teamMessage').textContent='Could not submit: '+err.message}finally{$('submitAnswer').disabled=false}});

// Round 1 question history
const historyAuth = auth;
const historyDb = db;

const quizmasterUID = "o3pQcqk8QgVnGD6pKJfcqhbGMAf2";

const historyQuestions = ['LLWN TFRC HRST MSSY','RCK NRN DTH CHR STM STR','FRY TLF NWY RK','FLZ NVDD','CHR STMS TMD NTL TTHB LLSND'];
 
const historySection = document.createElement("section");
historySection.innerHTML = `
  <h2>Question History</h2>
  <div id="historyContent">Loading history...</div>
`;

document.getElementById("admin").appendChild(historySection);

const historyAnswers = {};
let historyListeners = [];

function displayHistory() {
  const container = document.getElementById("historyContent");
  container.replaceChildren();

  historyQuestions.forEach((question, index) => {
    const number = index + 1;
    const answers = historyAnswers[number] || {};

    if (!answers.team1 && !answers.team2) return;

    const block = document.createElement("div");
    block.style.marginBottom = "24px";

    const title = document.createElement("h3");
    title.textContent = `Question ${number}: ${question}`;
    block.appendChild(title);

    ["team1", "team2"].forEach((team, i) => {
      const paragraph = document.createElement("p");
      const label = document.createElement("strong");
      label.textContent = `Team ${i + 1}: `;

      paragraph.appendChild(label);
      paragraph.appendChild(
        document.createTextNode(
          answers[team]?.text || "No answer submitted"
        )
      );

      block.appendChild(paragraph);
    });

    container.appendChild(block);
  });

  if (!container.children.length) {
    container.textContent = "No previous answers yet.";
  }
}

onAuthStateChanged(historyAuth, user => {
  historyListeners.forEach(unsubscribe => unsubscribe());
  historyListeners = [];

  historySection.hidden = !user || user.uid !== quizmasterUID;

  if (historySection.hidden) return;

  historyQuestions.forEach((question, index) => {
    const number = index + 1;

    const unsubscribe = onValue(
      ref(historyDb, `quiz/answers/${number}`),
      snapshot => {
        historyAnswers[number] = snapshot.val() || {};
        displayHistory();
      },
      error => {
        document.getElementById("historyContent").textContent =
          "Unable to load history: " + error.message;
      }
    );

    historyListeners.push(unsubscribe);
  });
});
