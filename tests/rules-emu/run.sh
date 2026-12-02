#!/bin/bash
# قواعد Firestore في المحاكي المحلي (مشروع demo-* وهمي، عنوان 127.0.0.1 فقط). لا مفاتيح، ولا اتصال بقاعدة الإنتاج، ولا نشر.
# الاستعمال: tests/rules-emu/run.sh <ملف القواعد المقترحة> <ملف القواعد المنشورة>
#   1) المقترحة: كل فحوص القبول والرفض.  2) المنشورة: فحوص القبول وحدها (ما تكتبه الصفحتان اليوم مقبول قبل التغيير).
# يحتاج Java وnpm؛ يُشغَّل في سير «اختبار قواعد Firestore بالمحاكي» على GitHub Actions، لا ضمن run-all.sh.
set -euo pipefail
D=$(cd "$(dirname "$0")" && pwd); NEW=$(realpath "$1"); OLD=$(realpath "$2"); cd "$D"
[ -x node_modules/.bin/firebase ] || { echo "SKIP لا توجد أدوات Firebase: npm install في $D أولًا"; exit 3; }
unset GOOGLE_APPLICATION_CREDENTIALS FIREBASE_TOKEN || true
for pair in "candidate:$NEW" "base:$OLD"; do
  mode=${pair%%:*}; file=${pair#*:}; cp "$file" rules.under-test
  echo "== $mode: $(basename "$file")"
  node_modules/.bin/firebase emulators:exec --only firestore --project demo-mufradati-rules --config firebase.json "node rules.mjs rules.under-test $mode"
done
rm -f rules.under-test
