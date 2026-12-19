// داخل الصفحة (أداة ftest) بحساب المشرف (0.2.10): قائمة التخزين تتأخّر حتى دقيقة في إظهار نسخة جديدة؛
// النسخة التي أعادها «نسخة الآن» تظهر فورًا، ولا تتكرّر حين تظهر في القائمة، وتختفي بعد دقيقتين إن لم تظهر
const _ap=apiPost;let LIST=[];
apiPost=async(p,b)=>{if(p==="/backup"&&b.op==="list")return {items:LIST};if(p==="/errs")return {items:[]};if(p==="/backup"&&b.op==="now")return {key:"bak-x",n:5,at:Date.now(),why:"manual"};return _ap(p,b)};
document.querySelectorAll("nav button,.panel").forEach(x=>x.classList.remove("on"));$("safe").classList.add("on");await renderSafe();
const rows=k=>(($("safe").innerHTML.match(new RegExp(k,"g")))||[]).length;
$("bkNow").click();await sleep(400);
T('النسخة الجديدة تظهر فورًا رغم أن القائمة لم تُحدَّث بعد',rows("bak-x")>0,rows("bak-x"));
const one=rows("bak-x");LIST=[{key:"bak-x",n:5,at:Date.now(),why:"manual"}];
await renderSafe();await sleep(50);T('حين تظهر في القائمة: مرة واحدة لا مرتين',rows("bak-x")===one,rows("bak-x")+' / '+one);
LIST=[];await renderSafe();await sleep(50);T('ظهرت في القائمة مرة: لا تُضاف بعدها من الذاكرة',rows("bak-x")===0,rows("bak-x"));
BKNEW=[{it:{key:"bak-y",n:1},t0:Date.now()-121e3}];await renderSafe();await sleep(50);T('بعد دقيقتين دون أن تظهر: لا تُعرض من الذاكرة',rows("bak-y")===0);
apiPost=_ap;
