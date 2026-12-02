// Local emulator only. No production credentials; never connects to production. (مصدره حزمة ChatGPT، تكييف Claude)
// الاستعمال: node rules.mjs RULES_FILE [candidate|base]
//   candidate: كل الفحوص (القبول والرفض) على القواعد المقترحة
//   base:      فحوص القبول وحدها على القواعد المنشورة، للتأكد أن ما تكتبه الصفحتان اليوم مقبول قبل التغيير وبعده
import { readFileSync } from 'node:fs';
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing';
import { doc, setDoc, updateDoc, getDoc, serverTimestamp, deleteField } from 'firebase/firestore';
const endpoint = process.env.FIRESTORE_EMULATOR_HOST;
if (!endpoint || !/^(127\.0\.0\.1|localhost):\d+$/.test(endpoint)) throw new Error('Start a local Firestore emulator first');
const [host, port] = endpoint.split(':');
const env = await initializeTestEnvironment({projectId:'demo-mufradati-rules',firestore:{host,port:Number(port),rules:readFileSync(process.argv[2],'utf8')}});
const active = env.authenticatedContext('learnerA',{email:'learnerA@example.com'}).firestore();
const legacy = env.authenticatedContext('legacyA').firestore();
const outsider = env.authenticatedContext('strangerA').firestore();
const anon = env.unauthenticatedContext().firestore();
const admin = env.authenticatedContext('adminA',{email:'admin@mufradati.app'}).firestore();
const ref = (db,uid='learnerA')=>doc(db,'users',uid);
const base={login:'learnerA',course:'test',last:0,first:0,days:1,total:3,acc:100,started:2,mem:1,words:9,streak:1,best:1,sd:'2026-11-25',lv:1,gems:2,fz:0,ach:0,quizzes:0,qacc:0,d14:Array(14).fill(0),at:0,ms:{total:2,parts:{prog:1,xp:1,dur:0,reg:0,acc:0}},lg:null};
let n=0; const MODE=process.argv[3]||'candidate'; if(!['candidate','base'].includes(MODE)) throw new Error('mode');
const reject=async(label,fn)=>{ if(MODE==='candidate') await check(label,fn); };
let bad=0;
async function check(label,fn){n++;try{await fn();console.log('PASS '+label)}catch(e){bad++;console.log('FAIL '+label+' — '+String(e&&e.message||e).split('\n')[0].slice(0,200))}}
try {
 await env.clearFirestore();
 await env.withSecurityRulesDisabled(async ctx=>{let db=ctx.firestore();await setDoc(doc(db,'members','learnerA'),{no:1});await setDoc(ref(db,'legacyA'),{sum:{legacyField:'old'},main:1});await setDoc(doc(db,'users','learnerA','data','core'),{v:'{}'});});
 await check('valid existing v1 summary on active account',()=>assertSucceeds(setDoc(ref(active),{sum:base,name:'Learner',prefs:'{}',updated:serverTimestamp()})));
 await check('page write exactly as published page does it (set merge, server timestamp)',()=>assertSucceeds(setDoc(ref(active),{sum:{...base,at:Date.now()},name:'Learner',prefs:'{"E":{},"S":{"dir":"de","ts":1}}',updated:serverTimestamp()},{merge:true})));
 await check('page write exactly as the sync-fix branch page does it (adds ls, sf, sk)',()=>assertSucceeds(setDoc(ref(active),{sum:{...base,at:Date.now(),ls:20000,sf:0,sk:0},name:'Learner',prefs:'{}',updated:serverTimestamp()},{merge:true})));
 await check('valid future sync telemetry',()=>assertSucceeds(updateDoc(ref(active),{sum:{...base,lg:9,ls:-1,sf:1,sk:2},updated:serverTimestamp()})));
 await check('old summary unchanged by preference write',()=>assertSucceeds(updateDoc(ref(legacy,'legacyA'),{prefs:'{}'})));
 await check('legacy user can replace old summary',()=>assertSucceeds(updateDoc(ref(legacy,'legacyA'),{sum:base})));
 for(const [label,patch] of Object.entries({unknown:{extra:{}},wrongType:{total:'3'},negative:{total:-1},noDaily:{d14:deleteField()},shortDaily:{d14:[0]},longDaily:{d14:Array(15).fill(0)},nestedDaily:{d14:[{},...Array(13).fill(0)]},negativeDaily:{d14:[-1,...Array(13).fill(0)]},hugeLogin:{login:'a'.repeat(255)},badPercent:{acc:101},badLeague:{lg:10},badMeasure:{ms:{total:2,parts:{}}},extraMeasure:{ms:{...base.ms,extra:1}},badPart:{ms:{total:2,parts:{...base.ms.parts,prog:31}}},invalidTimestamp:{at:'today'},badStorage:{ls:-2},badCounter:{sf:1.5}})) {
   // Missing key is tested with a complete map replacement, not a nested field transform.
   let s={...base,...patch}; if(label==='noDaily') delete s.d14;
   await reject('reject '+label,()=>assertFails(updateDoc(ref(active),{sum:s})));
 }
 await reject('reject arbitrary summary map',()=>assertFails(updateDoc(ref(active),{sum:{x:'arbitrary'}})));
 await reject('reject incorrect updated time',()=>assertFails(updateDoc(ref(active),{updated:1})));
 await reject('reject direct progress write',()=>assertFails(setDoc(doc(active,'users','learnerA','data','core'),{v:'changed'})));
 await reject('reject server field mutation',()=>assertFails(updateDoc(ref(active),{main:1})));
 await reject('reject other account write',()=>assertFails(updateDoc(ref(active,'legacyA'),{sum:base})));
 await reject('reject unactivated account create',()=>assertFails(setDoc(ref(outsider,'strangerA'),{sum:base})));
 await reject('reject anonymous read',()=>assertFails(getDoc(ref(anon))));
 await check('allow own progress read',()=>assertSucceeds(getDoc(doc(active,'users','learnerA','data','core'))));
 await check('allow admin read',()=>assertSucceeds(getDoc(ref(admin))));
 console.log((n-bad)+'/'+n+' passed');process.exitCode=bad?1:0;
} finally { await env.cleanup(); }
