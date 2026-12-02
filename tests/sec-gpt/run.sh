#!/bin/bash
# اختبارات ChatGPT الأمنية (مصدرها حزمته، مراجعة Claude): الشيفرة الحقيقية في بيئة معزولة، قاعدة وهمية، لا شبكة ولا مفاتيح.
# كل ملف اختبار يُشغَّل إن وُجد في الفرع، والملف نفسه مشترك بين فروع gpt فلا تتعارض حين تُدمج:
#   mt-rd.mjs               G2: بوّابة التفعيل في handleMt وhandleRd — الخادم المنشور (RELEASED) مقابل الحالي
#   bot-guard.mjs           G4: حارس بوت تيليغرام — bot/worker.js الحالي
#   duel-final.mjs          G1: إنهاء التحدي الذرّي — المنشور مقابل الحالي (حالات حتمية)
#   firestore-transport.mjs G1: الشروط المسبقة في طبقة Firestore — الحالي
#   duel-sim.mjs            G1: محاكاة تزامن 2–4 لاعبين وسلوك الصفحة — المنشور مقابل الحالي
D=$(cd "$(dirname "$0")" && pwd); . "$D/../lib.sh"; W=$(mktemp -d)
B=$(base RELEASED); oldfile "$B" server/worker.src.js "$W/src_old.js"; cp "$R/server/worker.src.js" "$W/src_new.js"; cp "$R/bot/worker.js" "$W/bot.js"
cp "$D"/*.mjs "$W/"
t(){ local f=$1; shift; [ -f "$f" ] || return 0; node "$f" "$@" || echo "FAIL $f انتهى بخطأ"; }
{ cd "$W"
  t mt-rd.mjs src_old.js src_new.js
  t bot-guard.mjs bot.js
  t duel-final.mjs src_old.js src_new.js
  t firestore-transport.mjs src_new.js
  t duel-sim.mjs src_old.js src_new.js
  echo __END; } | verdict
