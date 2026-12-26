<script lang="ts">
	import { onDestroy, tick } from 'svelte';
	import { openPlace } from '#lib/actions.ts';
	import { ar } from '#lib/arabic.ts';
	import { marks, type Mark, type RepeatChoice } from '#lib/reader/marks.svelte.ts';
	import { repeatPanel } from '#lib/audio/repeat-panel.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import Icon from './Icon.svelte';

	let renaming = $state<Mark | null>(null);
	let undo = $state<HTMLButtonElement>();

	onDestroy(() => marks.forget());

	const times = (n: number) =>
		n === 0
			? 'بلا توقف'
			: n === 1
				? 'مرة واحدة'
				: n === 2
					? 'مرتين'
					: `${ar(n)} ${n < 11 ? 'مرات' : 'مرة'}`;
	function describe({ kind, from, to, first, last, each, times: all }: RepeatChoice) {
		const range =
			kind === 'words' && first && last
				? `من «${first.text}» ص ${ar(first.page)} إلى «${last.text}» ص ${ar(last.page)}`
				: `من الحديث ${ar(from.no)} إلى ${ar(to.no)}`;
		return `${range}. كل حديث ${times(each)}، والنطاق ${times(all)}`;
	}

	function open(mark: Mark) {
		ui.closeAll();
		if (mark.hadith) void openPlace({ text: mark.hadith.id });
		else if (mark.range) void repeatPanel.play(mark.range);
	}
	async function remove(mark: Mark) {
		marks.remove(mark);
		await tick();
		undo?.focus();
	}
	const focus = (input: HTMLInputElement) => {
		input.focus();
		input.select();
	};
</script>

<div id="mkL">
	{#each marks.list as mark (mark.id)}
		{#if mark === marks.removed}
			<div class="mk">
				<p>حُذفت «{mark.name}»</p>
				<button class="lnk" bind:this={undo} onclick={() => marks.undo()}>تراجع</button>
			</div>
		{:else if mark === renaming}
			<div class="mk">
				<form
					class="nm"
					onsubmit={(event) => {
						event.preventDefault();
						const name = new FormData(event.currentTarget).get('name');
						marks.rename(mark, String(name).trim());
						renaming = null;
					}}
				>
					<input
						name="name"
						maxlength="60"
						aria-label="اسم العلامة"
						value={mark.name}
						{@attach focus}
					/><button class="go">احفظ</button>
				</form>
			</div>
		{:else}
			<div class="mk">
				<button data-goto onclick={() => open(mark)}
					><b>{mark.name}</b><small
						>{mark.range ? describe(mark.range) : `${mark.hadith?.opening}…`}</small
					></button
				>
				<button
					class="ib"
					aria-label="غيّر الاسم"
					title="غيّر الاسم"
					onclick={() => (renaming = mark)}><Icon name="rename" size={20} /></button
				>
				<button
					class="ib"
					aria-label="احذف العلامة"
					title="احذف العلامة"
					onclick={() => remove(mark)}><Icon name="remove" size={20} /></button
				>
			</div>
		{/if}
	{:else}
		<p class="no2">
			لا توجد علامات بعد. اضغط رمز العلامة بجانب أي حديث، أو احفظ نطاقًا من لوحة التكرار.
		</p>
	{/each}
</div>
<p class="cap">محفوظة على هذا الجهاز فقط، وبدون تسجيل دخول.</p>
