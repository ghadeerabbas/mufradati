#!/bin/bash
# 0.2.10: مفتاح إيقاف الحفظ (HOLD="1" في إعدادات الخادم). شيفرة الخادم الحالية مع قاعدة وتخزين في الذاكرة. لا شبكة ولا مفاتيح.
D=$(cd "$(dirname "$0")" && pwd); . "$D/../lib.sh"; W=$(mktemp -d)
cp "$R/server/worker.js" "$W/w_old.mjs";cp "$R/server/worker.js" "$W/w_new.mjs";cp "$R/core.js" "$W/core_old.js";cp "$R/core.js" "$W/core_new.js"
{ cd "$D" && node srv.mjs "$W" "$R"; echo __END; } | verdict
