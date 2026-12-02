// Offline tests of candidate bot. All identifiers, credentials and messages are synthetic.
import fs from 'node:fs';import assert from 'node:assert/strict';
const s=fs.readFileSync(process.argv[2],'utf8');const calls=[];
const api=new Function('fetch',s.replace('export default {','return {'))(async(u,o)=>{calls.push({url:u,body:JSON.parse(o.body)});return {json:async()=>({ok:true,result:{message_id:123}})}});
const m=new Map();let writes=0;const env={BOT_TOKEN:'fake-fixture',WEBHOOK_SECRET:'fixture-only',ADMIN_ID:'9',STATE:{async get(k){return m.get(k)||null},async put(k,v){writes++;m.set(k,v)},async delete(k){writes++;m.delete(k)}}};
const rq=(path,method='POST',secret='fixture-only',data={})=>new Request('https://bot.invalid'+path,{method,headers:secret===null?{}:{'X-Telegram-Bot-Api-Secret-Token':secret},...(method==='POST'?{body:JSON.stringify(data)}:{})});
const ck=(name,v)=>{assert.ok(v,name);console.log('PASS '+name)};
for(const k of ['BOT_TOKEN','WEBHOOK_SECRET','ADMIN_ID','STATE']){const e={...env};delete e[k];ck('missing '+k,(await api.fetch(rq('/hook'),e)).status===503)}
ck('empty secret',(await api.fetch(rq('/hook','POST',''),{...env,WEBHOOK_SECRET:''})).status===503);
ck('missing webhook header',(await api.fetch(rq('/hook','POST',null),env)).status===403);ck('incorrect webhook header',(await api.fetch(rq('/hook','POST','wrong'),env)).status===403);
ck('old setup GET denied',(await api.fetch(rq('/setup?key=fixture-only','GET'),env)).status===405);ck('setup query only denied',(await api.fetch(rq('/setup?key=fixture-only','POST',null),env)).status===403);
for(const data of [null,{}, {message:{chat:{type:'private',id:1}}},{message:{from:{id:1},chat:{type:'group',id:1}}},{message:{from:{id:1},chat:{type:'private',id:2}}},{message:{from:{id:1},chat:{type:'private',id:1},text:{}}}])ck('malformed ignored '+JSON.stringify(data),(await api.fetch(rq('/hook','POST','fixture-only',data),env)).status===200);
ck('invalid no side effects',calls.length===0&&writes===0);ck('valid setup',(await api.fetch(rq('/setup'),env)).status===200&&calls.length===2);
const msg=(id,text,extra={})=>({message:{from:{id,first_name:'Test'},chat:{type:'private',id},text,message_id:5,...extra}});
ck('normal message',(await api.fetch(rq('/hook','POST','fixture-only',msg(1,'test message')),env)).status===200&&m.get('state:1')==='waiting');ck('mapping',m.get('map:123')==='1');
const before=calls.filter(c=>c.body.chat_id==='9').length;await api.fetch(rq('/hook','POST','fixture-only',msg(1,'another message')),env);ck('waiting prevents normal sequential resend',calls.filter(c=>c.body.chat_id==='9').length===before);
await api.fetch(rq('/hook','POST','fixture-only',msg(9,'answer',{reply_to_message:{message_id:123}})),env);ck('admin reply opens',!m.has('state:1')&&calls.some(c=>c.url.endsWith('/copyMessage')));
