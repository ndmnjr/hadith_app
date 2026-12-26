# منصة كتب الحديث للشيخ يحيى اليحيى

تطبيق MVP عربي بالكامل وبتخطيط RTL لعرض كتب الحديث والبحث فيها وفهرسة أطرافها ومسند الرواة.

## التقنية

- SvelteKit 3 وSvelte 5 وTypeScript
- Supabase PostgreSQL، والقراءة عبر دوال RPC من الخادم فقط
- Vercel، والإعدادات في `vercel.json`

| المكان | المحتوى |
|---|---|
| `src/routes/(site)/` | صفحات الزوار، ولكل صفحة مجلد |
| `src/routes/api/` | روابط البيانات التي تطلبها الصفحات أثناء التصفح |
| `src/lib/server/` | الاتصال بقاعدة البيانات، ولا يصل إلى المتصفح |
| `src/lib/components/` | الأجزاء المشتركة: القائمة والفلاتر والنتائج ونافذة الحديث |
| `src/lib/browse/` | تقسيم النصوص إلى صفحات الكتاب وعرضها |
| `src/theme.css` | ألوان الموقع وخطوطه، لكل شكل ولون ورق |
| `src/lib/display.svelte.ts` | خيارات «العرض» المحفوظة على جهاز القارئ |
| `src/app.css` | تنسيق الصفحات التي لم يصلها التصميم الجديد بعد |
| `static/` | خط النص والصور والأيقونات |
| `scripts/` و`supabase/` | سكربتات القاعدة وملفات الهجرة |

القوس في `(site)` يجمع صفحات الزوار دون أن يظهر في الرابط.

## التشغيل المحلي

تحتاج Node.js إصدار 22.18 أو أحدث، أو 24.

1. انسخ `.env.example` إلى `.env`.
2. أضف `SUPABASE_URL` و`SUPABASE_ANON_KEY`. أما `SUPABASE_DB_URL` فتحتاجه سكربتات القاعدة فقط.
3. شغل:

```bash
npm install
npm run dev
```

ثم افتح `http://localhost:5173`. أي تعديل تحفظه يظهر في الصفحة مباشرة.

قبل رفع أي تعديل:

```bash
npm run check
npm test
npm run build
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

### مقدمة المجلد

`20261226_volume_intro.sql` يضيف جدولين للمقدمة. هي تابعة للمجلد نفسه، وليست كتابًا ولا بابًا ولا حديثًا:

| الجدول | المحتوى |
|---|---|
| `volume_intro_sections` | قسم من المقدمة: ترتيبه وعنوانه ونصه، وفي النص علامة `data-p` عند بداية كل صفحة |
| `volume_intro_pages` | صفحة من المقدمة: حرفها في المطبوع، ومسار صورتها داخل `book-pages` |

المجلد الذي ليس له صفوف فيهما ليست له مقدمة.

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

- `/` الصفحة الرئيسية
- `/browse` عرض المجلدات والأحاديث، ومنها `/browse?volume=1&page=12`
- `/search` البحث في الأحاديث
- `/hadith-index` فهرس أطراف الحديث
- `/narrators` البحث في الرواة
- `/musnad` مسند الرواة
- `/hadith?id=1` عرض حديث مفرد
- `/about` اعرف أكثر

الروابط القديمة المنتهية بـ `.html` تتحول إلى هذه الروابط.
