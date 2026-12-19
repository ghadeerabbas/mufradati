#!/bin/bash
# الخطوة ٣ (اختبار الرجوع): شيفرة خادم الإنتاج المنشورة فعلًا (519fc03، أو PROD_SRV) مقابل الحالية، على قاعدة في الذاكرة.
# جديد ← رجوع إلى القديم ← جديد، مع تطبيق بالمنطق الجديد («مفرداتي ٢» 0.2.9+) وتطبيق بالقديم (الموقع الحالي و0.2.5). لا شبكة ولا مفاتيح.
D=$(cd "$(dirname "$0")" && pwd); . "$D/../lib.sh"; W=$(mktemp -d)
P=${PROD_SRV:-519fc03}; git -C "$R" rev-parse -q --verify "$P^{commit}" >/dev/null || { echo "FAIL نسخة الإنتاج $P غير موجودة"; exit 1; }
oldfile "$P" server/worker.js "$W/w_old.mjs"; cp "$R/server/worker.js" "$W/w_new.mjs"
oldfile "$P" core.js "$W/core_old.js"; cp "$R/core.js" "$W/core_new.js"
{ cd "$D" && node scen.mjs "$W" "$R"; echo __END; } | verdict
