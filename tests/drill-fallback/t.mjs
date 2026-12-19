import fs from 'node:fs';import path from 'node:path';
const R=process.argv[2],H=fs.readFileSync(path.join(R,'index.html'),'utf8');
const out=[],T=(n,ok,d)=>out.push(`${ok?'PASS':'FAIL'} ${n}${d!==undefined?' → '+d:''}`);
const grab=name=>{const i=H.indexOf('function '+name+'(');let d=0,j=H.indexOf('{',i);for(;j<H.length;j++){if(H[j]==='{')d++;else if(H[j]==='}'&&!--d)break}return H.slice(i,j+1)};
const src=grab('stationWords')+'\n'+grab('drillWords');
const NOW=Date.parse('2026-12-19T15:00:00Z');
const FD=class extends Date{constructor(...a){a.length?super(...a):super(NOW)}static now(){return NOW}};
const mk=(env)=>new Function('STN','LOG','P','W','EXTRAW','OTHERC','ST_WORDS','Date',`const dkey=t=>new Date(t).toISOString().slice(0,10),today=()=>dkey(Date.now()),isDue=p=>!!p&&dkey(p.due||0)<=today(),isNewF=x=>x[3]===1||x[3]===4,uniq=a=>{const s=new Set;return a.filter(w=>!s.has(w.k)&&s.add(w.k))};${src};return {stationWords,drillWords}`)(env.STN,env.LOG,env.P,env.W,[],{},5,FD);
const w=k=>({k,de:k,ar:'م'+k});
// ١) الحالة العادية: كلمات المحطة معروفة → نفسها فقط
{const ts=NOW-3600e3,LOG=['a','b','c','d','e'].map((k,i)=>[ts+i*10,k,0,1]),P=Object.fromEntries(['a','b','c','d','e','x'].map(k=>[k,{box:1,due:NOW+864e5}]));
 const F=mk({STN:[[ts]],LOG,P,W:['a','b','c','d','e','x'].map(w)});const r=F.drillWords(0).map(x=>x.k);
 T('١) كلمات المحطة معروفة: التدريب عليها هي نفسها (لا تغيير في السلوك)',r.join()==='a,b,c,d,e',r.join())}
// ٢) حالة علي: سجلّ المحطة لا يطابق (الكلمات الجديدة ليست في الملف المحمَّل) → يكتمل بما تعلّمه اليوم ثم المستحق
{const ts=NOW-3600e3,LOG=[[ts,'n1',0,1],[ts+5,'n2',0,1],[NOW-7200e3,'t1',0,1],[NOW-5000e3,'t2',0,1],[NOW-30*864e5,'old',0,1]];
 const P={n1:{box:1},n2:{box:1},t1:{box:1,due:NOW+864e5},t2:{box:1,due:NOW+864e5},old:{box:3,due:NOW-5*864e5},d2:{box:2,due:NOW-864e5},z:{box:4,due:NOW+9e9}};
 const F=mk({STN:[[ts]],LOG,P,W:['t1','t2','old','d2','z'].map(w)});
 T('٢) قبل الإصلاح (stationWords): لا كلمات معروفة للمحطة → «لم أجد كلمات هذه المحطة»',F.stationWords(0).length<2);
 const r=F.drillWords(0).map(x=>x.k);
 T('٢) الآن: تدريب بخمس كلمات',r.length===5,r.join());
 T('٢) الترتيب: ما تعلّمه اليوم (الأحدث أولًا) ثم المستحق (الأقدم استحقاقًا أولًا) ثم الباقي',r.join()==='t2,t1,old,d2,z',r.join())}
// ٣) لا كلمات متعلَّمة إطلاقًا → يبقى أقل من كلمتين (الرسالة كما كانت، لا تدريب فارغ)
{const F=mk({STN:[[NOW-3600e3]],LOG:[],P:{},W:[w('q')]});T('٣) لا شيء متعلَّم: أقل من كلمتين (تبقى الرسالة)',F.drillWords(0).length<2)}
// ٤) كلمة في P لكنها ليست في أي منهاج محمَّل → لا تُضاف (لا بطاقة بلا معنى)
{const F=mk({STN:[[NOW-3600e3]],LOG:[],P:{ghost:{box:1,due:NOW-1},a:{box:1,due:NOW-1},b:{box:1,due:NOW-2}},W:['a','b'].map(w)});const r=F.drillWords(0).map(x=>x.k);
 T('٤) كلمة غير موجودة في المناهج المحمَّلة لا تُضاف',!r.includes('ghost')&&r.length===2,r.join())}
T('٥) startDrill يستعمل drillWords في المحاولتين (قبل تحميل كل المناهج وبعده)',/let ws=drillWords\(j\);if\(ws\.length<2\)\{await loadAllCourseWords\(\);ws=drillWords\(j\)\}/.test(H));
console.log(out.join('\n'));
