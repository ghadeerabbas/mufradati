#!/bin/bash
# اختبارات ChatGPT الأمنية (مصدرها حزمته، مراجعة Claude): دوال الخادم الحقيقية في بيئة معزولة، قاعدة وهمية، لا شبكة ولا مفاتيح.
# mt-rd: بوّابة التفعيل في handleMt وhandleRd — الخادم المنشور (RELEASED) مقابل الحالي.
D=$(cd "$(dirname "$0")" && pwd); . "$D/../lib.sh"; W=$(mktemp -d)
B=$(base RELEASED); oldfile "$B" server/worker.src.js "$W/src_old.js"; cp "$R/server/worker.src.js" "$W/src_new.js"
cp "$D/mt-rd.mjs" "$W/"
{ cd "$W" && node mt-rd.mjs src_old.js src_new.js; echo __END; } | verdict
