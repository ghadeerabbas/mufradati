#!/bin/bash
# نشر الخادم التجريبي وحده (بعد موافقة صاحب المشروع). يرفض قبل أي اتصال إن كان الإعداد ناقصًا أو يشير إلى الإنتاج.
# الاستعمال (من الحاسوب، بمفتاح Cloudflare للحساب التجريبي فقط): bash tools/deploy-staging.sh [--dry]
set -euo pipefail
cd "$(git rev-parse --show-toplevel)/server"; C=wrangler.staging.toml
die(){ echo "توقّف النشر التجريبي: $1"; exit 2; }
grep -v '^\s*#' "$C" | grep -q 'REQUIRED' && die "قيم لم تُملأ في $C: $(grep -n REQUIRED "$C" | grep -v ':\s*#' | cut -d: -f1 | tr '\n' ' ')"
grep -qE '^name = "mufradati-api-stg"$' "$C" || die "اسم الخادم يجب أن يبقى mufradati-api-stg"
grep -qE '^MUF_ENV = "staging"$' "$C" || die "MUF_ENV يجب أن يكون staging"
grep -v '^\s*#' "$C" | grep -qiE 'mufradati-406bd|github\.io|afunogrv|ADMIN_EMAIL = "admin@mufradati\.app"' && die "الإعداد يشير إلى الإنتاج (ومنه بريد مشرف الإنتاج)"
# الحساب نفسه مسموح (قرار 2 كانون الأول 2026)، والفصل بالاسم والروابط: لا اسم خادم الإنتاج، ولا مخزن نسخه، ولا ربط الذكاء الاصطناعي
STG_ACC=$(grep -E '^account_id' "$C" | cut -d'"' -f2)
grep -v '^\s*#' "$C" | grep -qE '^name = "mufradati-api"$' && die "اسم خادم الإنتاج"
PROD_KV=$(grep -A2 'kv_namespaces' wrangler.toml 2>/dev/null | grep -oE '[0-9a-f]{32}' || true)
[ -n "$PROD_KV" ] && grep -v '^\s*#' "$C" | grep -q "$PROD_KV" && die "مخزن النسخ الاحتياطية للإنتاج"
grep -v '^\s*#' "$C" | grep -qE '^\[ai\]|binding = "AI"' && die "ربط الذكاء الاصطناعي ممنوع في التجريبية"
[ -n "${CLOUDFLARE_ACCOUNT_ID:-}" ] && [ "$CLOUDFLARE_ACCOUNT_ID" != "$STG_ACC" ] && die "CLOUDFLARE_ACCOUNT_ID لا يطابق الحساب التجريبي"
python3 build.py >/dev/null
if [ "${1:-}" = "--dry" ]; then npx wrangler deploy -c "$C" --dry-run; else npx wrangler deploy -c "$C"; fi
