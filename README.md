# منصة كتب الحديث للشيخ يحيى اليحيى

تطبيق MVP عربي بالكامل وبتخطيط RTL لعرض كتب الحديث والبحث فيها وفهرسة أطرافها ومسند الرواة.

## التقنية

- HTML حقيقي داخل `public/*.html`
- CSS حقيقي داخل `public/css/styles.css`
- JavaScript حقيقي داخل `public/js/app.js`
- Supabase PostgreSQL + RPC
- Vercel Static + Serverless config endpoint

## التشغيل المحلي

1. انسخ `.env.example` إلى `.env`.
2. أضف مفاتيح Supabase وقيمة `SUPABASE_DB_URL`.
3. شغل:

```bash
npm install
npm start
```

ثم افتح:

```text
http://localhost:3000
```

## قاعدة البيانات

ملف الهجرة الرئيسي:

```text
supabase/migrations/20260608_mvp_schema_rpc.sql
```

لتطبيقه:

```bash
npm run apply:migration
```

### طبقات القراءة

`20260601_baseline_schema.sql` هو مخطط القاعدة الفعلية قبل هذه الملفات، ولا يغيّر شيئًا فيها.
`20261223_reading_layers.sql` يضيف جداول جديدة دون تعديل جدول `hadith`:

| الجدول | المحتوى |
|---|---|
| `words` | كل كلمة من اسم الكتاب والباب ونص الحديث، بترتيبها وصفحتها |
| `reciters` | القراء، وكل قارئ صف واحد |
| `recordings` | ملفات الصوت، لكل قارئ ترتيبه داخل الكتاب |
| `word_timings` | بداية كل كلمة ونهايتها في التسجيل، فلكل قارئ توقيته |
| `word_meanings` | معنى كلمة أو عبارة، من أول كلمة إلى آخر كلمة |
| `hadith_fawaid` | فوائد الحديث |

```bash
node scripts/apply-migration.js supabase/migrations/20261223_reading_layers.sql
node scripts/import-words.js --volume 1
node scripts/import-meanings.js --volume 1 --file glossary-vol1.json --review review.json
```

أمرا الاستيراد تجربة فقط ولا يحفظان شيئًا حتى تضيف `--apply`. وبعد تصحيح أي نص أعد تشغيل
`import:words`، فتبقى أرقام الكلمات ومعها المعاني والتوقيت.

### صفحات الكتاب المطبوع

`20261224_printed_pages.sql` يضيف مكان حفظ الصور `book-pages` في Supabase Storage وجدولين:

| الجدول | المحتوى |
|---|---|
| `printed_pages` | صفحة من مجلد: مسار صورتها داخل `book-pages`، وعرضها وارتفاعها |
| `word_boxes` | مكان كل كلمة على صورة صفحتها، بالنسبة المئوية من الصورة كاملة |

صفحة الكلمة على المطبوع هي `word_boxes.page`. والكلمة التي ليست في المطبوع لا صف لها.

### نسخة محلية للتجربة

تحتاج Docker Desktop. الأوامر لـ PowerShell، والأمر الثالث يقرأ من القاعدة الفعلية فقط:

```powershell
npm install
npx supabase login
npx supabase db dump --remote=kslmekrqjypanipwsypr --data-only --schema public --file supabase/seed.sql
npx supabase start
$env:SUPABASE_DB_URL = "postgresql://postgres:postgres@127.0.0.1:54322/postgres"
node scripts/import-words.js --volume 1 --apply
node scripts/import-meanings.js --volume 1 --file glossary-vol1.json --apply
```

الجداول تظهر في `http://127.0.0.1:54323`. متغير `SUPABASE_DB_URL` يخص نافذة PowerShell نفسها، وبدونه
تستخدم السكربتات القاعدة المكتوبة في `.env`. لا تشغّل `supabase db push`، فهو يكتب على القاعدة الفعلية.

## الصفحات

- `/index.html` الصفحة الرئيسية
- `/browse.html` عرض المجلدات والأحاديث
- `/search.html` البحث في الأحاديث
- `/hadith-index.html` فهرس أطراف الحديث
- `/narrators.html` البحث في الرواة
- `/musnad.html` مسند الرواة
- `/hadith.html?id=1` عرض حديث مفرد
