// G1 «A+»: محاكاة تزامن التحدي. دالة التحدي الحقيقية من الخادم المنشور (القديم) والحالي (الجديد)، بقاعدة وهمية ذرّية تحترم
// شرط updateTime، وزمن انتقال عشوائي، وحلقة الإعادة العامة في نقطة الدخول (3 محاولات كما هي)، وسلوك الصفحة الفعلي
// (إجابات بالتتابع، 3 محاولات لكل إجابة، واستطلاع st). لا شبكة ولا مفاتيح ولا بيانات حقيقية. الاستعمال: node duel-sim.mjs OLD NEW
import { readFileSync } from 'node:fs';
const [OLD, NEW] = process.argv.slice(2);
if (!OLD || !NEW) throw Error('Usage: node duel-sim.mjs OLD_SOURCE NEW_SOURCE');
const N = 10, DLEN = 600000;
function load(path) {
  const s = readFileSync(path, 'utf8'), a = s.indexOf('const dAct ='), b = s.indexOf('/* ---------- نقطة الدخول', a);
  if (a < 0 || b < a) throw Error('section');
  return new Function('const isActive=async()=>true, DUEL_N=10, DUEL_MAX=4, ONLINE=90000, INV_TTL=60000, dQt=d=>15, dLen=d=>' + DLEN + ', loadCfg=async()=>{}, CFG={duel:{qt:15}}, loginOf=u=>u.uid;' +
    'const frGet=async(fs,u)=>{const d=await fs.get("fr/"+u);return Object.assign({list:{},inv:null},d?d.data:{})};' +
    s.slice(a, b) + 'return {handleDuel,duelFinishW,dProg,dAct};')();
}
const sleep = ms => new Promise(r => setTimeout(r, ms));
const rnd = (a, b) => a + Math.random() * (b - a);
const clone = x => JSON.parse(JSON.stringify(x));
let n = 0, bad = 0;
const check = (name, ok, info = '') => { n++; if (!ok) bad++; console.log((ok ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')) };
const info = s => console.log('INFO ' + s);
// قاعدة ذرّية: الشروط تُفحص لحظة الالتزام، وكل الكتابات تُطبَّق معًا أو لا شيء. forceConflicts: عدد التزامات التحدي التي تُرفض قسرًا
function makeDB(seed, lat, forceConflicts = 0) {
  const M = new Map(Object.entries(seed).map(([k, v]) => [k, { data: clone(v), v: 1 }])); const hist = [];
  const db = {
    M, hist, gets: 0, commits: 0, conflicts: 0, ops: 0,
    async get(k) { db.gets++; db.ops++; await sleep(rnd(...lat)); const d = M.get(k); return d ? { data: clone(d.data), updateTime: String(d.v) } : null },
    async commit(ws) {
      db.ops++; await sleep(rnd(...lat));
      const cond = ws.some(w => w.ifUpdateTime !== undefined);
      if (cond && forceConflicts > 0) { forceConflicts--; db.conflicts++; const e = Error('conflict'); e.conflict = true; throw e }
      for (const w of ws) if (w.ifUpdateTime !== undefined) { const c = M.get(w.path); if (!c || String(c.v) !== w.ifUpdateTime) { db.conflicts++; const e = Error('conflict'); e.conflict = true; throw e } }
      for (const w of ws) { const c = M.get(w.path); const nd = { ...(w.merge && c ? c.data : {}), ...clone(w.data) }; M.set(w.path, { data: nd, v: (c ? c.v : 0) + 1 }); if (w.path.startsWith('duel/')) hist.push(clone(nd)) }
      db.commits++;
    }
  };
  return db;
}
// نقطة الدخول كما هي: 3 محاولات عند التعارض. يُرجع {status,json} أو null (خطأ يراه العميل)، مع عدد عمليات Firestore في الطلب
async function server(api, fs, uid, body, stats) {
  let ops = 0; const t0 = Date.now(), pfs = { get: k => (ops++, fs.get(k)), commit: ws => (ops++, fs.commit(ws)) };   // عدّاد لهذا الطلب وحده
  let out = null;
  for (let t = 0; t < 3; t++) {
    try { out = await api.handleDuel(pfs, { uid }, body, {}); break }
    catch (e) { if (!e.conflict || t === 2) { out = null; break } }
  }
  if (stats) { stats.maxOps = Math.max(stats.maxOps, ops); stats.maxMs = Math.max(stats.maxMs, Date.now() - t0) }
  return out;
}
function seedDuel(P, extra = {}) {
  const ps = Array.from({ length: P }, (_, k) => 'u' + k), d = { ps, nm: {}, st: 'on', s: Date.now() - 2000, rank: [], qt: 15, ...extra };
  for (const u of ps) { d['p_' + u] = { i: 0, c: 0, ms: 0, d: false }; if (u !== ps[0]) d['a_' + u] = 'acc' }
  const seed = { 'duel/abcdefg': d };
  for (const x of ps) seed['fr/' + x] = { list: Object.fromEntries(ps.filter(y => y !== x).map(y => [y, { s: 'f', w: 0, l: 0 }])) };
  return { ps, seed, id: 'abcdefg' };
}
const wins = fs => [...fs.M.keys()].filter(k => k.startsWith('fr/')).reduce((a, k) => a + Object.values(fs.M.get(k).data.list).reduce((b, y) => b + (y.w || 0), 0), 0);
// حالة نهائية سليمة: كل إجابة مؤكَّدة للعميل محفوظة، لا تغيير بعد الإنهاء، الترتيب مطابق، وعدّاد الفوز مرة واحدة على الأكثر
async function verdictOf(api, fs, ps, id, acked, quitter) {
  const fin = fs.M.get('duel/' + id).data;
  const k0 = fs.hist.findIndex(h => h.st === 'done'); let after = 0;
  if (k0 >= 0) for (const h of fs.hist.slice(k0 + 1)) for (const u of ps) if (JSON.stringify(h['p_' + u]) !== JSON.stringify(fs.hist[k0]['p_' + u])) after++;
  let rankOk = true;
  if (fin.st === 'done') { const c = clone(fin); c.st = 'on'; await api.duelFinishW({ get: async () => null }, c, 0); rankOk = JSON.stringify(c.rank) === JSON.stringify(fin.rank) }
  const lostAck = ps.filter(u => (fin['p_' + u] || {}).i < acked[u]).length;          // إجابة أكّدها الخادم ثم اختفت
  const chain = ps.filter(u => u !== quitter && (fin['p_' + u] || {}).i < N).length;    // لاعب لم تكتمل إجاباته
  const w = wins(fs);
  return { done: fin.st === 'done', after, rankOk, lostAck, chain, wlOk: ps.length === 2 ? w <= 1 : w === 0 };
}
async function oneDuel(api, P, lat, think, quit, stats) {
  const { ps, seed, id } = seedDuel(P), fs = makeDB(seed, lat), acked = Object.fromEntries(ps.map(u => [u, 0]));
  const quitter = quit ? ps[1] : null;
  const player = async u => {
    for (let i = 1; i <= N; i++) {
      await sleep(think());
      if (u === quitter && i === N) { await server(api, fs, u, { op: 'quit', id }, stats); return }
      for (let t = 0; t < 3; t++) {
        const j = await server(api, fs, u, { op: 'ans', id, i, ok: Math.random() < 0.7 ? 1 : 0 }, stats);
        if (!j) stats.nulls++;
        const me = j && j.json && j.json.p && j.json.p[u]; if (me && me.i >= i) { acked[u] = Math.max(acked[u], i); break }
        if (j && j.json && j.json.st && j.json.st !== 'on') return;
      }
    }
  };
  let stop = false;
  const poller = (async () => { while (!stop) { await sleep(60); await server(api, fs, ps[0], { op: 'st', id }, stats) } })();
  await Promise.all(ps.map(player)); stop = true; await poller; await server(api, fs, ps[0], { op: 'st', id }, stats);
  return verdictOf(api, fs, ps, id, acked, quitter);
}
async function batch(api, label, P, runs, lat, think, quit) {
  const stats = { nulls: 0, maxOps: 0, maxMs: 0 }, agg = { notDone: 0, after: 0, rankBad: 0, lostAck: 0, chain: 0, wlBad: 0 };
  for (let r = 0; r < runs; r++) {
    const x = await oneDuel(api, P, lat, think, quit, stats);
    if (!x.done) agg.notDone++; agg.after += x.after; if (!x.rankOk) agg.rankBad++; agg.lostAck += x.lostAck; agg.chain += x.chain; if (!x.wlOk) agg.wlBad++;
  }
  return { label, ...agg, ...stats };
}
const OLDAPI = load(OLD), NEWAPI = load(NEW);
const ok0 = r => !r.notDone && !r.after && !r.rankBad && !r.lostAck && !r.chain && !r.wlBad;
const desc = r => `لم ينتهِ ${r.notDone} · بعد الإنهاء ${r.after} · ترتيب خاطئ ${r.rankBad} · إجابة مؤكدة ضاعت ${r.lostAck} · سلسلة انقطعت ${r.chain} · فوز مكرر ${r.wlBad} · ردود فاشلة ${r.nulls} · أقصى عمليات Firestore في طلب ${r.maxOps}`;

// 1) تزامن جماعي: 4 لاعبين، شبكة بطيئة وإجابات متزامنة تمامًا، ثم لاعبان مع انسحاب
// عدد التحديات لكل حالة: 6 افتراضيًا (نحو دقيقة)، وDUEL_SIM_RUNS=100 للفحص المعمّق
const RUNS = Math.max(1, +process.env.DUEL_SIM_RUNS || 6);
const scen = [
  ['4 لاعبين، شبكة بطيئة', 4, RUNS, [20, 150], () => rnd(20, 200), false],
  ['4 لاعبين، إجابات متزامنة تمامًا', 4, RUNS, [5, 40], () => 60, false],
  ['لاعبان مع انسحاب أثناء الإنهاء', 2, RUNS, [5, 40], () => rnd(20, 120), true],
];
for (const [label, P, runs, lat, think, quit] of scen) {
  const nw = await batch(NEWAPI, label, P, runs, lat, think, quit); check('الجديد: ' + label + ' — لا فقد ولا تكرار ولا قبول بعد الإنهاء', ok0(nw), desc(nw));
  const ol = await batch(OLDAPI, label, P, Math.min(runs, 5), lat, think, quit); info('المنشور للمقارنة: ' + label + ' — ' + desc(ol));
  check('الجديد: ' + label + ' — طلب واحد لا يتجاوز 40 عملية Firestore (حدّ الخطة المجانية 50 طلبًا فرعيًا)', nw.maxOps <= 40, 'أقصى ' + nw.maxOps);
}

// 2) ضياع الردّ بعد نجاح الكتابة: الصفحة تعيد الطلب نفسه
{
  const { ps, seed, id } = seedDuel(2), fs = makeDB(seed, [1, 3]);
  await server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 1 });            // نجح، والردّ «ضاع»
  const c1 = fs.commits, r = await server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 0 });   // إعادة الطلب نفسه (حتى لو تغيّر ok)
  const p = fs.M.get('duel/' + id).data.p_u0;
  check('إعادة الإجابة بعد ضياع الردّ: لا كتابة جديدة، والنتيجة الأولى باقية', fs.commits === c1 && p.i === 1 && p.c === 1 && r.json.p.u0.i === 1);
  for (let i = 2; i <= N; i++) await server(NEWAPI, fs, 'u0', { op: 'ans', id, i, ok: 1 });
  for (let i = 1; i <= N; i++) await server(NEWAPI, fs, 'u1', { op: 'ans', id, i, ok: 0 });
  const w1 = wins(fs), c2 = fs.commits;
  await server(NEWAPI, fs, 'u1', { op: 'ans', id, i: N, ok: 1 });              // إعادة الإجابة الأخيرة بعد الإنهاء
  await server(NEWAPI, fs, 'u0', { op: 'st', id });
  const d = fs.M.get('duel/' + id).data;
  check('إعادة الإجابة الأخيرة بعد الإنهاء: لا إنهاء ثانٍ ولا فوز مكرر ولا تغيير', d.st === 'done' && w1 === 1 && wins(fs) === 1 && fs.commits === c2 && d.p_u1.c === 0);
}

// 3) تزامن محدّد: نسختان من الإجابة نفسها، وانسحاب مع إجابة، وإجابة مع إنهاء المهلة
{
  let { seed, id } = seedDuel(2), fs = makeDB(seed, [1, 10]);
  await Promise.all([server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 1 }), server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 0 })]);
  let p = fs.M.get('duel/' + id).data.p_u0;
  check('الإجابة نفسها مرتين في اللحظة نفسها: تُقبل مرة واحدة', p.i === 1 && p.h.length === 1 && p.c === (p.h === '1' ? 1 : 0));
  ({ seed, id } = seedDuel(2)); fs = makeDB(seed, [1, 10]);
  await Promise.all([server(NEWAPI, fs, 'u0', { op: 'quit', id }), server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 1 })]);
  p = fs.M.get('duel/' + id).data.p_u0;
  check('الانسحاب مع إجابة في اللحظة نفسها: لا يمحو أحدهما الآخر بصمت', (p.q === 1 && p.d && p.i <= 1) || (!p.q && p.i === 1));
  ({ seed, id } = seedDuel(2, { s: Date.now() - DLEN - 6000 })); fs = makeDB(seed, [1, 10]);
  await Promise.all([server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 1 }), server(NEWAPI, fs, 'u1', { op: 'st', id }), server(NEWAPI, fs, 'u0', { op: 'st', id })]);
  const d = fs.M.get('duel/' + id).data, k0 = fs.hist.findIndex(h => h.st === 'done');
  check('إجابة بعد انقضاء المهلة مع إنهاء متزامن: تُرفض، وإنهاء واحد', d.st === 'done' && d.p_u0.i === 0 && fs.hist.filter(h => h.st === 'done').length >= 1 && fs.hist.slice(k0 + 1).every(h => JSON.stringify(h.p_u0) === JSON.stringify(d.p_u0)));
}

// 4) استنفاد المحاولات: 503 «busy» دون أي كتابة، ثم تُقبل الإجابة نفسها مرة واحدة حين يزول التعارض
{
  const { seed, id } = seedDuel(2), fs = makeDB(seed, [1, 3], 8);
  const r = await server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 1 });
  check('استنفاد 8 محاولات: ردّ 503 busy، ولا كتابة، ولا تتضاعف مع حلقة الإعادة العامة', r && r.status === 503 && r.json.error === 'busy' && fs.commits === 0 && fs.conflicts === 8);
  const r2 = await server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 1 }), p = fs.M.get('duel/' + id).data.p_u0;
  check('بعد الاستنفاد: إعادة الصفحة تُقبل مرة واحدة', r2.status === 200 && p.i === 1 && p.c === 1 && fs.commits === 1);
}

// 5) الزمن: أسوأ حالة لطلب واحد (8 محاولات) بزمن انتقال ثابت لكل عملية Firestore، يُقاس ثم يُقدَّر لـ 150ms
{
  const L = 20, { seed, id } = seedDuel(2), fs = makeDB(seed, [L, L], 8), t0 = Date.now();
  await server(NEWAPI, fs, 'u0', { op: 'ans', id, i: 1, ok: 1 });
  const ms = Date.now() - t0, perTry = 2 * L, est150 = Math.round(ms / perTry * 300 + 7 * 30);
  info(`أسوأ حالة مقيسة: ${ms}ms لثماني محاولات بزمن ${L}ms لكل عملية؛ تقدير بزمن 150ms لكل عملية: نحو ${est150}ms (الصفحة لا تضع مهلة لطلب التحدي)`);
  check('أسوأ حالة لطلب واحد ضمن الحدّ المتوقع (8 × عمليتين + انتظار ≤ 7 × 60ms)', ms <= 8 * 2 * L + 7 * 60 + 200, ms + 'ms');
}

// 6) المعالج: متوسط وقت المعالج لطلب إجابة دون تزامن (Node، تقديري لا يطابق workerd تمامًا)
{
  const { seed, id } = seedDuel(4), fs = makeDB(seed, [0, 0]); let cpu = 0, k = 0;
  for (let i = 1; i <= N; i++) for (const u of ['u0', 'u1', 'u2', 'u3']) { const c0 = process.cpuUsage(); await NEWAPI.handleDuel(fs, { uid: u }, { op: 'ans', id, i, ok: 1 }, {}); const c = process.cpuUsage(c0); cpu += (c.user + c.system) / 1000; k++ }
  info(`وقت المعالج: متوسط ${(cpu / k).toFixed(2)}ms لطلب الإجابة (40 طلبًا، 4 لاعبين، تشمل الإنهاء)؛ عمليات Firestore: ${fs.gets} قراءة و${fs.commits} كتابة`);
  check('وقت المعالج لطلب الإجابة أقل من 5ms في المتوسط', cpu / k < 5, (cpu / k).toFixed(2) + 'ms');
}
console.log(`${n - bad}/${n} passed`); process.exitCode = bad ? 1 : 0;
