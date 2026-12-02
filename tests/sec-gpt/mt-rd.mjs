// Local unit regression: actual source functions, synthetic Firestore/audio. No credentials or network.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
const [basePath,candidatePath]=process.argv.slice(2);
if(!basePath||!candidatePath) throw Error('Usage: node mt-rd.mjs BASE_SOURCE CANDIDATE_SOURCE');
function build(path){
  const s=readFileSync(path,'utf8');
  function part(a,b){const i=s.indexOf(a),j=s.indexOf(b,i+1);assert(i>=0&&j>i);return s.slice(i,j)}
  const active=part('const ACTIVE = new Map();','async function handleFriends('), handlers=part('async function handleMt(','export default'), split=part('function rdSplit(','async function rdHash(');
  return new Function("const ADMIN='admin@example.invalid'; const RD_MAX_LEN=1000,RD_MAX_S=100,RD_ABBR=/$a/; const b64=()=> 'fake'; let audio=0; const rdAudio=async()=>{audio++;return new Uint8Array([1])}; "+active+split+handlers+"return {handleMt,handleRd,audio:()=>audio};")();
}
function db(){const data=new Map([['members/learner',{data:{no:2}}],['users/legacy',{data:{name:'legacy'}}],['rd/learner',{data:{g_demo:{ti:'Test',s:['Hallo.'],ar:['مرحبا'],o:1},g_hide:{ti:'Hidden',s:['Test.'],h:1}}}],['mt/learner',{data:{m_demo:{id:'demo',i:1,r:'{}',f:'{}',z:0}}}]]);const reads=[],writes=[];return {data,reads,writes,async get(k){reads.push(k);return data.get(k)||null},async commit(ws){for(const w of ws){writes.push(w.path);if(w.del)data.delete(w.path);else data.set(w.path,{data:w.merge?{...(data.get(w.path)?.data||{}),...w.data}:w.data})}}}}
let n=0,bad=0;function check(name,ok){n++;if(!ok)bad++;console.log((ok?'PASS ':'FAIL ')+name)}
const anon={uid:'stranger',email:'stranger@example.invalid'},user={uid:'learner',email:'learner@example.invalid'},legacy={uid:'legacy',email:'legacy@example.invalid'},admin={uid:'admin1',email:'admin@example.invalid'};
let f=db(),api=build(basePath);
let old=await api.handleMt(f,anon,{op:'save',set:'demo',i:1,r:{0:{v:'2',ok:true}}});check('baseline inactive math accepted',old.status===200&&f.data.has('mt/stranger'));
old=await api.handleRd(f,anon,{op:'list'},{});check('baseline inactive reading accepted',old.status===200);
f=db();api=build(candidatePath);
for(const op of ['get','save','vis','reset','unknown']){const r=await api.handleMt(f,anon,{op,set:'demo',u:'learner'});check('inactive mt '+op,r.status===403&&r.json.error==='inactive')}
for(const op of ['list','get','pos','aud','save','del','reset','vis','split','unknown']){const r=await api.handleRd(f,anon,{op,id:'demo',u:'learner'},{});check('inactive rd '+op,r.status===403&&r.json.error==='inactive')}
check('no protected collection read',f.reads.every(k=>/^(members|users)\//.test(k)));check('no writes/audio',!f.writes.length&&!api.audio());
check('member math get',(await api.handleMt(f,user,{op:'get'})).json.m.demo.i===1);
check('member math save',(await api.handleMt(f,user,{op:'save',set:'demo',i:2})).status===200);
check('member math ignores foreign target',(await api.handleMt(f,user,{op:'save',set:'demo',u:'legacy',i:3})).status===200&&!f.data.has('mt/legacy'));
check('member admin operation denied',(await api.handleMt(f,user,{op:'reset',set:'demo'})).status===400);
check('member reading list filters hidden',(await api.handleRd(f,user,{op:'list'},{})).json.g.length===1);
check('member reading get',(await api.handleRd(f,user,{op:'get',id:'demo'},{})).status===200);
check('member reading hidden',(await api.handleRd(f,user,{op:'get',id:'hide'},{})).status===404);
check('member reading position',(await api.handleRd(f,user,{op:'pos',id:'demo',i:1,u:'legacy'},{})).status===200&&!f.data.has('rd/legacy'));
check('member reading audio',(await api.handleRd(f,user,{op:'aud',id:'demo',i:0},{})).status===200&&api.audio()===1);
check('member reading admin op denied',(await api.handleRd(f,user,{op:'del',id:'demo'},{})).status===403);
check('legacy math',(await api.handleMt(f,legacy,{op:'get'})).status===200);
check('legacy reading',(await api.handleRd(f,legacy,{op:'list'},{})).status===200);
check('admin math',(await api.handleMt(f,admin,{op:'get',u:'learner'})).status===200);
check('admin reading hidden',(await api.handleRd(f,admin,{op:'get',u:'learner',id:'hide'},{})).status===200);
check('admin reading reset',(await api.handleRd(f,admin,{op:'reset',u:'learner',id:'demo'},{})).status===200);
check('admin math reset',(await api.handleMt(f,admin,{op:'reset',u:'learner',set:'demo'})).status===200);
console.log(`${n-bad}/${n} passed`);process.exitCode=bad?1:0;
