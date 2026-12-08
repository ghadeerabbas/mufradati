// 0.2.8 (الخادم والموقع): ملخّص لوحة المشرف من الخادم (ssum)، ودمجه في اللوحة دون أن يغلبه ملخّص أقدم، و«تحقق» بعد الاسترجاع.
// شيفرة الخادم الحقيقية (worker.js) مع قاعدة وتخزين في الذاكرة ومفاتيح تجريبية. لا شبكة ولا بيانات حقيقية.
import {T,out,app,user,station,memfs,DB,post} from '../backup-diff/it.mjs';import {ctl} from '../backup-diff/it.mjs';
import fs from 'node:fs';import path from 'node:path';import {env} from '../backup-diff/it.mjs';
const ROOT='projects/mufradati-406bd/databases/(default)/documents',sleep=ms=>new Promise(r=>setTimeout(r,ms));
const enc=v=>v===null||v===undefined?{nullValue:null}:typeof v==='string'?{stringValue:v}:typeof v==='boolean'?{booleanValue:v}:typeof v==='number'?(Number.isInteger(v)?{integerValue:String(v)}:{doubleValue:v}):Array.isArray(v)?{arrayValue:{values:v.map(enc)}}:(v&&v.ms!==undefined&&Object.keys(v).length===1)?{timestampValue:new Date(v.ms).toISOString()}:{mapValue:{fields:Object.fromEntries(Object.entries(v).map(([k,x])=>[k,enc(x)]))}};

const R=process.argv[3], H=fs.readFileSync(path.join(R,'index.html'),'utf8');
env.__export=async()=>{const arr=[...DB].map(([p,d])=>({document:{name:ROOT+'/'+p,fields:Object.fromEntries(Object.entries(d.data).map(([k,v])=>[k,enc(v)])),updateTime:d.ut},readTime:''}));return {parts:[JSON.stringify(arr)],n:arr.length,users:3}};
ctl.NOW=Date.parse('2026-12-08T09:00:00Z');ctl.ACTIVE='new';
await memfs.commit([{path:'config/app',data:{v:JSON.stringify({sx:{on:1}})}}]);
const U=['ali','moh'];const A={};for(const u of U){await user(u);A[u]=app('new',u);await A[u].sync()}
const uidOf=u=>[...DB.keys()].find(p=>/^members\//.test(p)&&DB.get(p).data&&0)||null;
const udoc=u=>{for(const [p,d] of DB)if(/^users\/[^/]+$/.test(p)&&d.data&&d.data.ssum&&d.data.ssum.login===u)return {p,d};return null};
// ١) الخادم يكتب الملخّص بعد الحفظ
for(let s=0;s<2;s++)await station(A.ali);ctl.NOW+=60e3;await A.ali.sync();
let x=udoc('ali');const snap=(await post('/backup','admin',{op:'snap'})).accts;const sa=Object.values(snap).find(a=>a.name==='ali'||true&&x&&a);
T('١) بعد الحفظ يكتب الخادم ssum في users/{uid} باسم الدخول ومصدره',!!x&&x.d.data.ssum.src==='srv'&&x.d.data.ssum.login==='ali',x&&JSON.stringify(x.d.data.ssum).slice(0,160));
const live=snap[x.p.split('/')[1]];
T('١) أرقامه = أرقام الحالة الرسمية (لقطة الخادم): الجواهر والسلسلة والمستوى والمراجعات',live&&x.d.data.ssum.gems===live.gems&&x.d.data.ssum.streak===live.streak&&x.d.data.ssum.lv===live.lv&&x.d.data.ssum.total===live.reviews,live&&JSON.stringify({g:live.gems,s:live.streak,lv:live.lv,r:live.reviews}));
T('١) نشاط اليوم ظاهر (آخر يوم في d14، وكلمات بدأها)',x.d.data.ssum.d14[13]>0&&x.d.data.ssum.started>0&&x.d.data.ssum.sd!=='');
T('١) الحساب الآخر لم يتأثّر',!udoc('moh')||udoc('moh').d.data.ssum.started===0);
// ٢) لا كتابة إن لم يتغيّر
const ut0=x.d.ut;ctl.NOW+=60e3;await A.ali.sync();
T('٢) مزامنة بلا تغيير في الحالة لا تعيد كتابة وثيقة المستخدم',udoc('ali').d.ut===ut0);
// ٣) الحقول التي يكتبها الموقع في الوثيقة نفسها تبقى (كتابة بالدمج)
const p=x.p;DB.set(p,{data:{...DB.get(p).data,sum:{login:'ali',course:'a1',words:200,gems:1,at:ctl.NOW+999e3},name:'Ali',prefs:'{}'},ut:DB.get(p).ut});
await station(A.ali);ctl.NOW+=60e3;await A.ali.sync();
const d3=DB.get(p).data;
T('٣) كتابة الخادم بالدمج: sum والاسم والتفضيلات التي كتبها الموقع تبقى كما هي',d3.sum&&d3.sum.course==='a1'&&d3.name==='Ali'&&d3.prefs==='{}'&&d3.ssum.gems!==1);
// ٤) اللوحة: دمج الملخّصين (usum في index.html)
const src=H.match(/function usum\(u\)\{[\s\S]*?\n  return [^\n]*\}\}/);const usum=new Function(src[0]+';return usum')();
const m=usum({sum:{login:'ali',course:'a1',words:200,gems:1,streak:9,at:9e15,ms:{a:1}},ssum:{gems:30,streak:2,started:7,at:1,login:'ali',src:'srv'}});
T('٤) ملخّص الخادم يتقدّم في الأرقام ولو كان sum «أحدث» وقتًا (جهاز قديم كتبه): لا يغلبه ملخّص أقدم',m.gems===30&&m.streak===2);
T('٤) وما لا يعرفه الخادم يبقى من sum: المنهج وعدد كلماته وقياسات الجهاز',m.course==='a1'&&m.words===200&&m.ms.a===1);
const m2=usum({ssum:{gems:3,started:7,login:'kid'}});
T('٤) حساب يدرس من التطبيق وحده (لا sum): يظهر من ssum، والكلمات = ما بدأه',m2.gems===3&&m2.words===7&&m2.login==='kid');
T('٤) حساب بلا ssum (قبل النشر): sum كما كان',usum({sum:{gems:5}}).gems===5&&usum({})===null);
T('٤) اللوحة تدمجهما في الموضعين اللذين تُحمَّل فيهما قائمة المستخدمين',(H.match(/\.map\(u=>\(\{\.\.\.u,sum:usum\(u\)\}\)\)/g)||[]).length===2);
// ٥) «تحقق» بعد الاسترجاع: نقطة الحفظ وسجلّ المزامنة الفارغان يعادلان الغياب
const k=(await post('/backup','admin',{op:'now',rid:'v028REST0001'})).key;ctl.NOW+=60e3;
await station(A.moh);ctl.NOW+=60e3;await A.moh.sync();
let v=await post('/backup','admin',{op:'verify',key:k});
T('٥) بعد دراسة لاحقة: «تحقق» يكشف الفرق',v.result!=='match');
// الاسترجاع نفسه يكتب في Firestore بمفتاح الخدمة (لا يُحاكى هنا): نطبّق ما يكتبه حرفيًا: وثائق النسخة، ثم restoreExtra من شيفرة الخادم
const zlib=(await import('node:zlib')).default;
const dec=f=>{const k=Object.keys(f)[0],v=f[k];return k==='stringValue'?v:k==='integerValue'?+v:k==='doubleValue'?v:k==='booleanValue'?v:k==='nullValue'?null:k==='arrayValue'?(v.values||[]).map(dec):k==='mapValue'?Object.fromEntries(Object.entries(v.fields||{}).map(([a,b])=>[a,dec(b)])):v};
const bak=JSON.parse(zlib.gunzipSync(Buffer.from((await post('/backup','admin',{op:'download',key:k})).b64,'base64')).toString()).parts.flat().map(x=>x.document);
for(const d of bak){const q=d.name.slice(ROOT.length+1);DB.set(q,{data:Object.fromEntries(Object.entries(d.fields).map(([a,b])=>[a,dec(b)])),ut:'r'+q})}
const wsrc=fs.readFileSync(process.argv[2]+'/w_new.mjs','utf8'),rx=new Function('DOCROOT',wsrc.slice(wsrc.indexOf('function restoreExtra('),wsrc.indexOf('// تفكّ النسخة وتعيد وثائقها'))+';return restoreExtra')(ROOT);
const uids=[...new Set([...DB.keys()].filter(q=>/^users\/[^/]+$/.test(q)).map(q=>q.split('/')[1]))];
for(const w of rx(new Set(bak.map(d=>d.name)),uids))DB.set(w.update.name.slice(ROOT.length+1),{data:{v:w.update.fields.v.stringValue},ut:'x'});
const r={ok:true};ctl.NOW+=60e3;
const empties=[...DB].filter(([q,d])=>/\/data\/(ck|sx)$/.test(q)&&(d.data.v===''||d.data.v==='{}')).length;
v=await post('/backup','admin',{op:'verify',key:k});
T('٥) الاسترجاع كتب نقطة حفظ أو سجلّ مزامنة فارغًا لحساب لم يكن له (كما صُمّم)',r.ok&&empties>0,String(empties));
T('٥) و«تحقق» بعده: مطابقة كاملة (الفارغ = الغياب)',v.result==='match',JSON.stringify(Object.fromEntries(Object.entries(v.accts||{}).map(([u,a])=>[u,a.docs]))).slice(0,300));
const src5=fs.readFileSync(path.join(R,'server/worker.src.js'),'utf8');
T('٥) المساواة للفارغ في ck وsx وحدهما (الحالة والسجل والأسئلة تُقارن كما هي)',/const vac = \(k, d\) => !d \|\| \(\(k === "ck" \|\| k === "sx"\)/.test(src5));
T('٥) اللوحة تسمّي البندين بالعربية (لا undefined)',/sx:"سجلّ المزامنة الجديدة",sxa:"أرشيف المزامنة الجديدة"/.test(H));
console.log(out.join('\n'));
