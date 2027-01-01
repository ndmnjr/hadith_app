<script lang="ts">
	import { turning } from '#lib/reader/turning.svelte.ts';
</script>

<dl>
	<dt>الأسود</dt>
	<dd>ما اتفق عليه البخاري ومسلم، بلفظ البخاري.</dd>
	<dt class="bukhari">(الأحمر)</dt>
	<dd>ما رواه البخاري فقط، ويكون بين قوسين.</dd>
	<dt class="muslim">الأخضر</dt>
	<dd>ما رواه مسلم فقط. في الحاشية يبقى باللون الأسود كما في الكتاب المطبوع.</dd>
	<dt>[ ]</dt>
	<dd>زيادة للبخاري، موجودة عند مسلم من حديث صحابي آخر.</dd>
	<dt>●</dt>
	<dd>رواية تابعة للحديث الذي قبلها.</dd>
	<dt>*</dt>
	<dd>عنوان باب لم يبوّب به البخاري.</dd>
</dl>
<p class="cap">تراجم الرواة تجدها في <a href="/narrators">صفحة الرواة</a>.</p>
<button class="lnk" onclick={() => turning.openSection(1, 3)}>اقرأ المنهج كاملًا في المقدمة</button>
