# منصة كتب الحديث للشيخ يحيى اليحيى

تطبيق MVP عربي بالكامل وبتخطيط RTL لعرض كتب الحديث والبحث فيها وفهرسة أطرافها ومسند الرواة.

## التقنية

- SvelteKit 3 وSvelte 5 وTypeScript
- Supabase PostgreSQL، والقراءة من الخادم فقط
- Vercel، والإعدادات في `vercel.json`

| المكان | المحتوى |
|---|---|
| `src/routes/(site)/` | صفحات الزوار، ولكل صفحة مجلد |
| `src/routes/h/` | رابط كل حديث، ومنه عنوان الحديث ووصفه عند مشاركته |
| `src/routes/api/` | روابط البيانات التي تطلبها الصفحات أثناء التصفح |
| `src/lib/server/` | قراءة القاعدة والبحث والفهارس والتصدير، ولا يصل إلى المتصفح |
| `src/lib/components/` | أجزاء الواجهة: الشريط والقارئ والمشغل والنوافذ |
| `src/lib/reader/` | القارئ: الصفحات والحواشي والتقليب والعلامات والحفظ |
| `src/lib/audio/` | المشغل ومتابعة الكلمة والتكرار |
| `src/lib/tools/` | الأجزاء المشتركة بين البحث والفهارس: التصفية والنتائج والتصدير |
| `src/site.css` | تنسيق الموقع كله، ومنه ألوان كل شكل |
| `src/lib/display.svelte.ts` | خيارات «العرض» المحفوظة على جهاز القارئ |
| `static/` | خط النص وأغلفة المجلدات والأيقونات |
| `scripts/` و`supabase/` | سكربتات القاعدة وملفات الهجرة |

القوس في `(site)` يجمع صفحات الزوار دون أن يظهر في الرابط.

## التشغيل المحلي

تحتاج Node.js إصدار 22.18 أو أحدث، أو 24.

1. انسخ `.env.example` إلى `.env`.
2. أضف `SUPABASE_URL` و`SUPABASE_ANON_KEY`. أما `SUPABASE_DB_URL` فتحتاجه سكربتات القاعدة فقط.
   و`SHOW_UNFINISHED=true` يفتح المجلدات التي لم تكتمل، وبدونه تظهر «قريبًا».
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

### الصوت والصور من Cloudflare R2

`recordings.url` فيه رابط Supabase Storage كاملًا (المجلدان 1 و2)، أو المسار وحده للملفات التي في R2 فقط،
مثل `audio/vol-3/reciter-1/book-28/001.mp3`. وإذا كان `FILES_URL` في `.env` قرأ الموقع الصوت وصور الصفحات منه
بالمسارات نفسها، وبدونه يبقى على Supabase. رابط `r2.dev` للتجربة فقط، والموقع المنشور يحتاج دومينًا.

```bash
npm run copy:files
npm run copy:files -- --from folder
```

الأول ينسخ ملفات Supabase إلى R2، والثاني يرفع مجلدًا من جهازك فيه `audio/vol-3/...` أو
`book-pages/vol-7/...`. ويحتاجان متغيرات `R2_` في `.env`. الملف الموجود في R2 بالحجم نفسه لا يُرفع ثانية،
فإذا انقطع النسخ شغّل الأمر مرة أخرى.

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

- `/` الصفحة الرئيسية ورف المجلدات
- `/read` القارئ، ومنه `/read?page=12` و`/read?chapter=3` و`/read?text=1`
- `/intro/1` مقدمة المجلد
- `/h/1` رابط حديث، ويفتحه في موضعه من القارئ
- `/search` البحث في الأحاديث والأبواب والرواة والفوائد
- `/hadith-index` فهرس الأطراف
- `/narrators` الرواة
- `/musnad` مسند الرواة
- `/about` اعرف أكثر

الروابط القديمة (المنتهية بـ `.html` و`/browse` و`/hadith?id=1`) تتحول إلى هذه الروابط.

البيانات تبقى في ذاكرة الخادم عشر دقائق، فالتعديل على القاعدة يظهر في الموقع بعدها.
