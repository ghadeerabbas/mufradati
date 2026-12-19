// اختبار الرجوع: الخادم الجديد ← خادم الإنتاج القديم ← الجديد. الحسابات:
//  na: تطبيق بالمنطق الجديد (0.2.10) يمرّ بالرجوع · oa: تطبيق بالمنطق القديم (الموقع/0.2.5) يمرّ بالرجوع
//  nc وoc: الشيء نفسه بلا رجوع (خادم جديد دائمًا)، للمقارنة
import {T,out,app,user,station,memfs,DB,post,ctl,env} from '../backup-diff/it.mjs';
const INFO=(n,x)=>out.push('INFO '+n+(x!==undefined?' → '+x:''));
const day=n=>{ctl.NOW=Date.parse('2026-12-21T07:00:00Z')+n*864e5};
const err=async f=>{try{await f();return 'ok'}catch(e){return String(e.message||e).slice(0,160)}};
await memfs.commit([{path:'config/app',data:{v:JSON.stringify({sx:{on:1}})}}]);
const K={na:'new',oa:'old',nc:'new',oc:'old'},A={};
ctl.ACTIVE='new';day(0);for(const u in K){await user(u);A[u]=app(K[u],u);await A[u].sync()}
const words=X=>Object.keys(X.applyServer?JSON.parse(X._last||'{}').P||{}:{}).length;
const srvCore=async u=>JSON.parse((await post('/sync',u,{evs:[]})).core);
// يوم دراسة: محطتان (مع تدريب) ومهمة «perf» ثم مزامنة. كل الأحداث تُرسل معًا في النهاية (أسوأ حالة: بلا إنترنت أثناء الدراسة)
const study=async X=>{for(let s=0;s<2;s++)await station(X,{syncEach:false});X.ev({type:'quest',id:'perf'});return err(()=>X.sync())};
// ١) أسبوع على الخادم الجديد
for(let d=0;d<3;d++){day(d);for(const u in K)T(`١) يوم ${d+1} على الجديد: ${u} يحفظ`,await study(A[u])==='ok')}
const before={};for(const u in K)before[u]=await srvCore(u);
T('١) الخادم الجديد كتب وثائق المزامنة الجديدة (sx) والملخّص (ssum)',[...DB.keys()].some(p=>/\/data\/sx$/.test(p))&&[...DB].some(([p,d])=>/^users\/[^/]+$/.test(p)&&d.data&&d.data.ssum));
// ٢) الرجوع إلى خادم الإنتاج القديم
ctl.ACTIVE='old';const rej={};
for(let d=3;d<6;d++){day(d);for(const u of ['na','oa']){const r=await study(A[u]);T(`٢) يوم ${d+1} على القديم: ${u} يحفظ دون خطأ في الخادم`,r==='ok',r);rej[u]=(rej[u]||[]).concat(A[u].rej||[])}}
for(const u of ['nc','oc']){ctl.ACTIVE='new';for(let d=3;d<6;d++){day(d);await study(A[u])}}ctl.ACTIVE='old';
for(const u of ['na','oa']){const c=await srvCore(u);T(`٢) ${u}: الخادم القديم يقرأ حساب كتبه الجديد ويكمل عليه (كلماته تزيد، لا ضياع)`,Object.keys(c.P||{}).length>Object.keys(before[u].P||{}).length,Object.keys(before[u].P||{}).length+' → '+Object.keys(c.P||{}).length)}
INFO('٢) ما رفضه الخادم القديم من التطبيق الجديد (na)',JSON.stringify(rej.na||[]).slice(0,200));
INFO('٢) ما رفضه الخادم القديم من التطبيق القديم (oa)',JSON.stringify(rej.oa||[]).slice(0,200));
T('٢) لوحة المشرف على القديم: «نسخة الآن» تعمل',await err(()=>post('/backup','admin',{op:'list'}))==='ok');
// ٣) العودة إلى الخادم الجديد
ctl.ACTIVE='new';
for(let d=6;d<8;d++){day(d);for(const u in K){const r=await study(A[u]);T(`٣) يوم ${d+1} بعد العودة إلى الجديد: ${u} يحفظ`,r==='ok',r)}}
const fin={};for(const u in K)fin[u]=await srvCore(u);
const cnt=c=>Object.keys(c.P||{}).length, xp=c=>c.R&&(+c.R.xp||0);
T('٣) التطبيق الجديد: الكلمات المتعلَّمة بعد الرجوع والعودة = بلا رجوع (لا ضياع لدراسة)',cnt(fin.na)===cnt(fin.nc),cnt(fin.na)+' / '+cnt(fin.nc));
T('٣) التطبيق القديم: الكلمات المتعلَّمة = بلا رجوع',cnt(fin.oa)===cnt(fin.oc),cnt(fin.oa)+' / '+cnt(fin.oc));
// جائزة الدوري تختلف بالمركز (الحسابات الأربعة في المجموعة نفسها بالخبرة نفسها، فيُرتَّبون 1–4)؛ تُطرح لمقارنة الباقي
const lgG=c=>(c.LG&&c.LG.hist||[]).reduce((a,h)=>a+(+h.g||0),0);
for(const u in K)T(`٣) ${u}: تسوية الدوري مرة واحدة لهذا الأسبوع (لا تسوية مكرّرة بسبب الرجوع)`,(fin[u].LG.hist||[]).length===1,JSON.stringify(fin[u].LG.hist));
const ex=u=>A[u].earned()-lgG(fin[u]);
T('٣) لا مكافأة مكرّرة ولا ناقصة بسبب الرجوع: الجواهر (عدا جائزة الدوري) = بلا رجوع، للتطبيقين',ex('na')===ex('nc')&&ex('oa')===ex('oc'),'جديد '+ex('na')+'/'+ex('nc')+' · قديم '+ex('oa')+'/'+ex('oc'));
T('٣) والحالة على الخادم (المكافآت والصناديق والقطع) مطابقة بلا رجوع',JSON.stringify(fin.na.R)===JSON.stringify(fin.nc.R)&&JSON.stringify(fin.oa.R)===JSON.stringify(fin.oc.R));
INFO('٣) جوائز الدوري حسب المركز (ليست من الرجوع)',Object.keys(K).map(u=>u+':'+lgG(fin[u])).join(' '));
const B2=app('new','na');await B2.sync();T('٣) جهاز آخر بعد العودة يرى الحالة نفسها',B2.earned()===A.na.earned(),B2.earned()+' / '+A.na.earned());
console.log(out.join('\n'));
