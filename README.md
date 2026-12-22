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

`20260601_baseline_schema.sql` يسجّل الجداول الموجودة أصلًا في القاعدة، ولا يغيّر شيئًا فيها.
`20261223_reading_layers.sql` يضيف جداول جديدة دون تعديل جدول `hadith`:

| الجدول | المحتوى |
|---|---|
| `words` | كل كلمة من اسم الكتاب والباب ونص الحديث، بترتيبها وصفحتها |
| `recordings` | ملفات الصوت، مرتبة داخل الكتاب |
| `word_timings` | بداية كل كلمة ونهايتها في التسجيل |
| `word_meanings` | معنى كلمة أو عبارة، من أول كلمة إلى آخر كلمة |
| `hadith_fawaid` | فوائد الحديث |

```bash
npm run apply:migration -- supabase/migrations/20261223_reading_layers.sql
npm run import:words -- --volume 1
npm run import:meanings -- --volume 1 --file glossary-vol1.json --review review.json
```

أمرا الاستيراد تجربة فقط ولا يحفظان شيئًا حتى تضيف `--apply`. وبعد تصحيح أي نص أعد تشغيل
`import:words`، فتبقى أرقام الكلمات ومعها المعاني والتوقيت.

## الصفحات

- `/index.html` الصفحة الرئيسية
- `/browse.html` عرض المجلدات والأحاديث
- `/search.html` البحث في الأحاديث
- `/hadith-index.html` فهرس أطراف الحديث
- `/narrators.html` البحث في الرواة
- `/musnad.html` مسند الرواة
- `/hadith.html?id=1` عرض حديث مفرد
