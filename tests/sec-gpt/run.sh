#!/bin/bash
# اختبارات ChatGPT الأمنية (مصدرها حزمته، مراجعة Claude): الشيفرة الحقيقية في بيئة معزولة، قاعدة وهمية، لا شبكة ولا مفاتيح.
# كل ملف اختبار يُشغَّل إن وُجد في الفرع (فلا تتعارض الفروع حين تُدمج):
#   mt-rd.mjs     بوّابة التفعيل في handleMt وhandleRd: الخادم المنشور (RELEASED) مقابل الحالي
#   bot-guard.mjs حارس بوت تيليغرام: bot/worker.js الحالي
D=$(cd "$(dirname "$0")" && pwd); . "$D/../lib.sh"; W=$(mktemp -d)
B=$(base RELEASED); oldfile "$B" server/worker.src.js "$W/src_old.js"; cp "$R/server/worker.src.js" "$W/src_new.js"; cp "$R/bot/worker.js" "$W/bot.js"
cp "$D"/*.mjs "$W/"
{ cd "$W"
  [ -f mt-rd.mjs ] && { node mt-rd.mjs src_old.js src_new.js || echo "FAIL mt-rd.mjs انتهى بخطأ"; }
  [ -f bot-guard.mjs ] && { node bot-guard.mjs bot.js || echo "FAIL bot-guard.mjs انتهى بخطأ"; }
  echo __END; } | verdict
