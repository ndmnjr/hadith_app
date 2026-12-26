<script lang="ts">
	import { tick } from 'svelte';
	import { ar, toNumber } from '#lib/arabic.ts';
	import { player } from '#lib/audio/player.svelte.ts';
	import { repeatPanel } from '#lib/audio/repeat-panel.svelte.ts';
	import { marks } from '#lib/reader/marks.svelte.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import StepInput from './StepInput.svelte';

	const choice = $derived(repeatPanel.choice);
	const complete = $derived(choice.kind === 'hadiths' || !!(choice.first && choice.last));
	let pageText = $state('');
	let pageError = $state('');
	let name = $state<string | null>(null);
	let find = $state<HTMLFormElement>();

	const ENDS = [
		['from', 'من', 'من كتاب', 'من حديث'],
		['to', 'إلى', 'إلى كتاب', 'إلى حديث']
	] as const;
	const numbers = (book: number) => contents.books.get(book)?.numbers ?? [];

	function chooseKind(kind: typeof choice.kind) {
		repeatPanel.set({ kind });
		if (kind === 'words' && !choice.first) void ask('first');
	}
	/** Starts from the page of the chosen word, or the page that is open */
	async function ask(end: 'first' | 'last') {
		repeatPanel.asking = end;
		pageText = ar(choice[end]?.page ?? reader.page);
		pageError = '';
		await tick();
		find?.scrollIntoView({ block: 'nearest' });
	}
	$effect(() => {
		// After the first word is picked on the page, the panel opens again and asks for the last.
		if (repeatPanel.asking && !pageText) void ask(repeatPanel.asking);
	});

	async function openPage(event: SubmitEvent) {
		event.preventDefault();
		if (await repeatPanel.find(toNumber(pageText))) return;
		const books = player.recorded.map((id) => contents.books.get(id)!);
		pageError = `الصفحات المتاحة من ${ar(books[0].from!)} إلى ${ar(books.at(-1)!.to!)}.`;
	}

	const suggested = $derived(
		choice.kind === 'words'
			? `من ${choice.first?.text} إلى ${choice.last?.text}`
			: `الأحاديث ${ar(choice.from.no)} إلى ${ar(choice.to.no)}`
	);
	const focusName = (input: HTMLInputElement) => {
		input.focus();
		input.select();
		input.form!.scrollIntoView({ block: 'nearest' });
	};
	function keep(event: SubmitEvent) {
		event.preventDefault();
		marks.add({ name: name?.trim() || 'نطاق تكرار', range: $state.snapshot(choice) });
		name = null;
		toast.show('حُفظ النطاق في علاماتك.');
	}
</script>

<div class="top">
	<h2>التكرار والنطاق</h2>
	<button id="close" aria-label="إغلاق" onclick={() => (ui.panel = null)}
		><svg
			width="20"
			height="20"
			viewBox="0 0 20 20"
			fill="none"
			stroke="currentColor"
			stroke-width="2.4"
			stroke-linecap="round"
			aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" /></svg
		></button
	>
</div>
<h3>النطاق</h3>
<div class="row" id="kinds">
	<button aria-pressed={choice.kind === 'hadiths'} onclick={() => chooseKind('hadiths')}
		>من حديث إلى حديث</button
	>
	<button aria-pressed={choice.kind === 'words'} onclick={() => chooseKind('words')}
		>نطاق مخصص</button
	>
</div>
{#if choice.kind === 'hadiths'}
	<div id="byHad">
		{#each ENDS as [end, label, bookLabel, hadithLabel] (end)}
			{const place = $derived(choice[end])}
			<div class="row">
				<label for="book-{end}">{label}</label>
				<select
					id="book-{end}"
					aria-label={bookLabel}
					value={place.book}
					onchange={(event) => {
						const book = Number(event.currentTarget.value);
						repeatPanel.setEnd(end, { book, no: numbers(book).at(end === 'from' ? 0 : -1)! });
					}}
				>
					{#each player.recorded as id (id)}
						<option value={id}>{contents.bookName(id)}</option>
					{/each}
				</select>
				<select
					aria-label={hadithLabel}
					value={place.no}
					onchange={(event) =>
						repeatPanel.setEnd(end, { book: place.book, no: Number(event.currentTarget.value) })}
				>
					{#each numbers(place.book) as no (no)}
						<option value={no}>الحديث {ar(no)}</option>
					{/each}
				</select>
			</div>
		{/each}
	</div>
{:else}
	<div id="byWord">
		<div class="row" id="ends">
			{#each [['first', 'البداية'], ['last', 'النهاية']] as const as [end, label] (end)}
				{const pick = $derived(choice[end])}
				<button class={['word', { on: repeatPanel.asking === end }]} onclick={() => ask(end)}
					><small>{label}</small>{#if pick}<b>{pick.text}</b>
						<small>صفحة {ar(pick.page)}</small>{:else}اختر الكلمة{/if}</button
				>
			{/each}
		</div>
		{#if repeatPanel.asking}
			<form class="row" id="find" novalidate bind:this={find} onsubmit={openPage}>
				<p id="ask">
					في أي صفحة {repeatPanel.asking === 'first' ? 'تبدأ' : 'تنتهي'}؟ اكتب رقمها ثم اضغط على
					الكلمة فيها.
				</p>
				<input
					id="pg"
					inputmode="numeric"
					autocomplete="off"
					aria-label="رقم الصفحة"
					bind:value={pageText}
				/>
				<button class="go">افتح الصفحة</button>
				{#if pageError}<p id="err" role="alert">{pageError}</p>{/if}
			</form>
		{/if}
		{#if choice.first && choice.last}
			<div class="row">
				<p class="sum" id="sum">
					من ص {ar(choice.first.page)} «{choice.first.text}» إلى ص {ar(choice.last.page)} «{choice
						.last.text}»
				</p>
			</div>
		{/if}
	</div>
{/if}
<div class="row">
	<label class="chk"
		><input
			type="checkbox"
			role="switch"
			checked={choice.withNames}
			onchange={(event) => repeatPanel.set({ withNames: event.currentTarget.checked })}
		/><span>تشغيل أسماء الأبواب</span></label
	>
</div>
<h3>تكرار كل حديث</h3>
<div class="row" id="each">
	<StepInput
		label="عدد تكرار كل حديث"
		value={choice.each}
		onchange={(each) => repeatPanel.set({ each })}
	/><span>مرة</span>
</div>
<h3>تكرار النطاق كاملًا</h3>
<div class={['row', { off: !choice.times }]} id="counts">
	<StepInput
		label="عدد تكرار النطاق"
		value={choice.times}
		onchange={(times) => repeatPanel.set({ times })}
	/><span>مرة</span>
	<button
		type="button"
		id="inf"
		aria-pressed={!choice.times}
		onclick={() => repeatPanel.set({ times: choice.times ? 0 : 1 })}>بلا توقف</button
	>
</div>
{#if name !== null}
	<form class="row nm" id="keepF" onsubmit={keep}>
		<input maxlength="60" aria-label="اسم النطاق" bind:value={name} {@attach focusName} />
		<button class="go">احفظ</button>
	</form>
{/if}
<div class="row last">
	<button
		class="go"
		id="start"
		disabled={!complete}
		style:opacity={complete ? 1 : 0.4}
		onclick={() => repeatPanel.play()}>ابدأ</button
	>
	<button
		type="button"
		onclick={() => {
			repeatPanel.clear();
			name = null;
		}}>مسح الاختيارات</button
	>
	{#if complete}
		<button type="button" onclick={() => (name = name === null ? suggested : null)}
			>احفظ النطاق</button
		>
	{/if}
	{#if player.repeat}
		<button
			onclick={() => {
				player.endRepeat();
				ui.panel = null;
			}}>إلغاء التكرار</button
		>
	{/if}
</div>
