<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import { hifz, type Hidden } from '#lib/reader/hifz.svelte.ts';
	import { turning } from '#lib/reader/turning.svelte.ts';

	const HIDDEN: [Hidden, string][] = [
		['all', 'إخفاء الكل'],
		['half', 'نصف الكلمات'],
		['start', 'إلا أوائل الجمل']
	];
	const done = $derived(!hifz.left);
</script>

<div id="hz" role="group" aria-label="وضع الحفظ">
	<div class="hzT">
		<b>وضع الحفظ</b>
		<span id="hzN" role="status"
			>{done
				? 'انكشف النص كله'
				: `انكشف ${ar(hifz.total - hifz.left)} من ${ar(hifz.total)}`}</span
		>
		<div class="hzM" role="group" aria-label="ما يُخفى">
			{#each HIDDEN as [hidden, name] (hidden)}
				<button aria-pressed={hifz.hidden === hidden} onclick={() => hifz.setHidden(hidden)}
					>{name}</button
				>
			{/each}
		</div>
	</div>
	<div class="hzB">
		<button id="hzNext" onclick={() => hifz.next()}
			>{done ? (turning.next.disabled ? 'أخفِ من جديد' : turning.next.label) : 'اكشف كلمة'}</button
		>
		<button disabled={done} onclick={() => hifz.next(true)}>اكشف جملة</button>
		<button disabled={!hifz.shownAny} onclick={() => hifz.again()}>أخفِ من جديد</button>
		<button onclick={() => hifz.stop()}>إنهاء</button>
	</div>
</div>
