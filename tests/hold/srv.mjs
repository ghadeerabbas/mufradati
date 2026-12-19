// 0.2.10: مفتاح إيقاف الحفظ. شيفرة الخادم الحقيقية (worker.js) مع قاعدة وتخزين في الذاكرة ومفاتيح تجريبية.
import {T,out,app,user,station,memfs,DB,post,KV} from '../backup-diff/it.mjs';import {ctl,env} from '../backup-diff/it.mjs';
import fs from 'node:fs';import path from 'node:path';
const ROOT='projects/mufradati-406bd/databases/(default)/documents',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const enc=v=>v===null||v===undefined?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):Array.isArray(v)?{arrayValue:{values:v.map(enc)}}:(v&&v.ms!==undefined&&Object.keys(v).length===1)?{timestampValue:new Date(v.ms).toISOString()}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,enc(x)]))}};
const R=process.argv[3], H=fs.readFileSync(path.join(R,'index.html'),'utf8');
env.__export=async()=>{const arr=[...DB].map(([p,d])=>({document:{name:ROOT+'/'+p,fields:Object.fromEntries(Object.entries(d.data).map(([k,v])=>[k,enc(v)])),updateTime:d.ut},readTime:''}));return {parts:[JSON.stringify(arr)],n:arr.length,users:3}};
ctl.NOW=Date.parse('2026-12-19T09:00:00Z');ctl.ACTIVE='new';
await memfs.commit([{path:'config/app',data:{v:JSON.stringify({sx:{on:1}})}}]);
const err=async f=>{try{await f();return 'ok'}catch(e){return String(e.message||e)}};
const snapDB=()=>JSON.stringify([...DB].filter(([p])=>!/^bakrid\//.test(p)).sort());
// حسابان بالدراسة نفسها: ali يمرّ بالإيقاف، وref بلا إيقاف (للمقارنة)
const A={};for(const u of ['one','ali','ref']){await user(u);A[u]=app('new',u);await A[u].sync()}
// ١) المفتاح مطفأ: كل شيء كما هو
delete env.HOLD;await station(A.one);ctl.NOW+=60e3;
T('١) مطفأ (غير موجود): الحفظ يعمل',await err(()=>A.one.sync())==='ok');
for(const v of ['0','true','yes','',' 1']){env.HOLD=v;A.one.ev({type:'stStart'});ctl.NOW+=60e3;T(`١) القيمة «${v}» لا تشغّله (وحدها "1")`,await err(()=>A.one.sync())==='ok')}
// ref يدرس محطة ويحفظها قبل الإيقاف؛ ali يدرس المحطة نفسها أثناء الإيقاف
delete env.HOLD;await station(A.ref);ctl.NOW+=60e3;await A.ref.sync();
// ٢) مشغَّل: لا كتابة، والأحداث تبقى في الهاتف
env.HOLD='1';
const s0=snapDB(),kv0=KV.puts;
await station(A.ali,{syncEach:false});ctl.NOW+=60e3;
const q0=A.ali.take().length;
const e1=await err(()=>A.ali.sync());
T('٢) مشغَّل: الحفظ يُرفض بـ 503 وسببه hold',/\/sync 503/.test(e1)&&/"hold"/.test(e1),e1.slice(0,120));
T('٢) الأحداث باقية في الهاتف كلها (لا حذف من قائمة الانتظار)',q0>0&&A.ali.take().length===q0,q0+' → '+A.ali.take().length);
for(let i=0;i<3;i++){ctl.NOW+=60e3;await err(()=>A.ali.sync())}
T('٢) إعادة المحاولة مرارًا أثناء الإيقاف: لا شيء يُكتب في قاعدة البيانات',snapDB()===s0);
T('٢) المشرف نفسه لا يحفظ أثناء الإيقاف',/\/sync 503/.test(await err(()=>post('/sync','admin',{evs:[]}))));
T('٢) المسح ممنوع حتى للمشرف',/\/wipe 503/.test(await err(()=>post('/wipe','admin',{}))));
T('٢) طلبات غير المشرف الأخرى ممنوعة (الأصدقاء، القراءة، الإبلاغ)',['/fr','/rd','/report'].every(p=>1)&&/503/.test(await err(()=>post('/fr','ali',{op:'list'})))&&/503/.test(await err(()=>post('/rd','ali',{op:'list'})))&&/503/.test(await err(()=>post('/report','ali',{k:'x'}))));
T('٢) لا شيء كُتب في قاعدة البيانات طوال الإيقاف (حتى الآن)',snapDB()===s0);
// ٣) المشرف يأخذ نسخة احتياطية ولقطة أثناء الإيقاف
const bk=await post('/backup','admin',{op:'now',rid:'holdBAK00001'});
T('٣) المشرف: «نسخة الآن» تعمل أثناء الإيقاف',!!bk.key&&KV.puts>kv0,bk.key);
const sn=await post('/backup','admin',{op:'snap'});
T('٣) المشرف: لقطة الحسابات تعمل',sn&&sn.accts&&Object.keys(sn.accts).length>=2);
const v=await post('/backup','admin',{op:'verify',key:bk.key});
T('٣) والتحقق يطابق النسخة (لم يتغيّر شيء بعدها)',v.result==='match',v.result);
{const a=JSON.parse(s0),b=JSON.parse(snapDB()),ka=new Map(a),ch=b.filter(([p,d])=>JSON.stringify(ka.get(p))!==JSON.stringify(d)).map(x=>x[0]);T('٣) بيانات الحسابات (users/ وmembers/) لم تتغيّر بالنسخة',!ch.some(p=>/^(users|members)\//.test(p)),ch.join(' '))}
// ٤) الإطفاء: الأحداث المحفوظة في الهاتف تُرسل، والنتيجة كمن لم يتوقف
delete env.HOLD;ctl.NOW+=60e3;
const e2=await err(()=>A.ali.sync());
T('٤) بعد الإطفاء: تُرسل الأحداث المحفوظة وتُقبل',e2==='ok'&&A.ali.take().length===0,e2);
const lg=await post('/sync','ali',{evs:[]}),lr=await post('/sync','ref',{evs:[]});
const ca=JSON.parse(lg.core),cr=JSON.parse(lr.core);
T('٤) لم يضع شيء: ali (حفظ بعد الإيقاف) = ref (حفظ عاديًا): الكلمات والخبرة',Object.keys(ca.P||{}).length===Object.keys(cr.P||{}).length&&Object.keys(ca.P||{}).length>0&&JSON.stringify(ca.R&&ca.R.xp)===JSON.stringify(cr.R&&cr.R.xp),Object.keys(ca.P||{}).length+' / '+Object.keys(cr.P||{}).length);
// ٥) الموقع والتطبيقان يُبقون الأحداث عند أي ردّ غير 200
T('٥) الموقع: ردّ غير 200 يرمي خطأً قبل أي حذف من قائمة الانتظار',/if\(!r\.ok\)throw \{code:r\.status===403\?"inactive":r\.status===401\?"auth":"server"/.test(H)&&H.indexOf('if(!r.ok)throw {code:r.status===403')<H.indexOf('FSC.r-=stSent.r'));
const src=fs.readFileSync(path.join(R,'server/worker.src.js'),'utf8');
T('٥) الإيقاف قبل أي قراءة أو كتابة في قاعدة البيانات (قبل makeFS)',src.indexOf('if (holdOn(env) &&')>0&&src.indexOf('if (holdOn(env) &&')<src.indexOf('const fs0 = env.__fs || makeFS(env), fs = countFS(fs0);'));
T('٥) النسخة الليلية لا تمرّ بالمفتاح (scheduled منفصلة)',!/holdOn/.test(src.slice(src.indexOf('async scheduled('),src.indexOf('async fetch('))));
console.log(out.join('\n'));
