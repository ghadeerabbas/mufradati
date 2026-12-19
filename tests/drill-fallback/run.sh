#!/bin/bash
# 0.2.10 (مشكلة علي): تدريب المحطة حين لا تُعرف كلمات المحطة. دوال الموقع الحقيقية (stationWords وdrillWords) مع بيانات وهمية. لا شبكة.
D=$(cd "$(dirname "$0")" && pwd); . "$D/../lib.sh"
{ cd "$D" && node t.mjs "$R"; echo __END; } | verdict
