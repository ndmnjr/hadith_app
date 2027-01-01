<script lang="ts">
	import { page } from '$app/state';
	import { openPlace } from '#lib/actions.ts';
	import { ar, bareText, toNumber } from '#lib/arabic.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { turning } from '#lib/reader/turning.svelte.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import type { TreeChapter } from '#lib/types.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { volumeName } from '#lib/volumes.ts';
	import CloseButton from './CloseButton.svelte';

	let query = $state('');
	let panel: HTMLElement;
	let tree: HTMLElement;

	const volume = $derived(ui.route === 'intro' ? turning.volume : reader.volume);
	const intro = $derived(contents.introOf(volume));
	const all = $derived(contents.booksOf(volume));
	const openBook = $derived(all.find((book) => book.id === reader.book?.id) ?? all[0]);
	const number = $derived(query.trim() ? toNumber(query) : NaN);
	const name = $derived(bareText(query));
	const has = (chapter: TreeChapter) => bareText(chapter.name).includes(name);
	const books = $derived(
		all
			.map((book) => ({
				...book,
				chapters: book.chapters
					.filter((chapter) => !chapter.parent)
					.map((chapter) => {
						const under = contents.headings.get(chapter.id) ?? [];
						return { ...chapter, under: has(chapter) ? under : under.filter(has) };
					})
					.filter((chapter) => chapter.under.length || has(chapter))
			}))
			.filter((book) => book.chapters.length)
	);
	const pageBook = $derived(
		all.find((book) => book.from && book.from <= number && book.to! >= number)
	);
	const hadithBook = $derived(all.find((book) => book.numbers.includes(number)));
	/** At a collective heading it is the first chapter under it */
	const current = $derived(
		ui.reading ? (contents.headings.get(reader.chapter)?.[0].id ?? reader.chapter) : 0
	);

	// A new page of the site starts with the whole index.
	$effect(() => {
		void page.route.id;
		query = '';
	});

	// The current chapter stays in sight while the text is scrolled, and when the panel opens.
	$effect(() => {
		void current;
		if (!ui.index) return;
		const button = tree.querySelector<HTMLElement>('[aria-current=true]');
		if (!button?.offsetParent) return;
		const [row, frame] = [button.getBoundingClientRect(), panel.getBoundingClientRect()];
		if (row.top < frame.top + 130 || row.bottom > frame.bottom - 20) {
			panel.scrollTop += row.top - frame.top - frame.height * 0.4;
		}
	});

	function openChapter(chapter: number) {
		reader.usual();
		void openPlace({ chapter });
	}
	function openHadith(hadith: number) {
		reader.usual();
		void openPlace({ hadith, volume });
	}
</script>

<aside id="index" aria-label="الفهرس" bind:this={panel}>
	<div class="ttl">
		<h2 id="volT">{volumeName(volume)}</h2>
		<CloseButton onclick={() => ui.toggle('index', false)} />
	</div>
	<input
		id="find1"
		type="search"
		placeholder="اسم باب، أو رقم صفحة أو حديث"
		aria-label="ابحث في الفهرس"
		autocomplete="off"
		bind:value={query}
		onkeydown={(event) => {
			if (event.key === 'Enter') tree.querySelector<HTMLElement>('details button')?.click();
		}}
	/>
	{#if intro.length}
		<details id="introT" open={ui.route === 'intro'}>
			<summary>مقدمة الكتاب</summary>
			<div>
				{#each intro as section, i (i)}
					<button
						aria-current={ui.route === 'intro' && turning.section === i + 1}
						onclick={() => turning.openSection(volume, i + 1)}>{section.title}</button
					>
				{/each}
			</div>
		</details>
	{/if}
	<div id="tree" bind:this={tree}>
		{#if number}
			{#each new Set([pageBook, hadithBook]) as book (book?.id)}
				{#if book}
					<details open>
						<summary>{book.name}</summary>
						<div>
							{#if book === pageBook}
								<button onclick={() => openPlace({ page: number, volume, view: reader.pageView })}
									>افتح صفحة {ar(number)}</button
								>
							{/if}
							{#if book === hadithBook}
								<button onclick={() => openHadith(number)}>افتح الحديث {ar(number)}</button>
							{/if}
						</div>
					</details>
				{/if}
			{/each}
			{#if !pageBook}
				{#if all[0]?.from}
					<p>صفحات هذا المجلد من {ar(all[0].from)} إلى {ar(all.at(-1)!.to!)}.</p>
				{:else}
					<p>هذا المجلد بلا أرقام صفحات بعد.</p>
				{/if}
			{/if}
			{#if !hadithBook && all.length}
				<p>أحاديث هذا المجلد من {ar(all[0].numbers[0])} إلى {ar(all.at(-1)!.numbers.at(-1)!)}.</p>
			{/if}
		{:else}
			{#each books as book (book.id)}
				<details open={!!name || book.id === openBook.id || books.length === 1}>
					<summary
						>{book.name}{#if book.from}<span aria-label="صفحة {ar(book.from)}">{ar(book.from)}</span
							>{/if}</summary
					>
					<div>
						{#each book.chapters as chapter (chapter.id)}
							{#if chapter.under.length}
								<details
									class="group"
									open={!!name || chapter.under.some(({ id }) => id === current)}
								>
									<summary
										>{chapter.name}{#if chapter.from}<span aria-label="صفحة {ar(chapter.from)}"
												>{ar(chapter.from)}</span
											>{/if}</summary
									>
									<div>{#each chapter.under as one (one.id)}{@render row(one)}{/each}</div>
								</details>
							{:else}
								{@render row(chapter)}
							{/if}
						{/each}
					</div>
				</details>
			{:else}
				<p>لا يوجد باب بهذا الاسم. جرّب كلمة أخرى.</p>
			{/each}
		{/if}
	</div>
</aside>

{#snippet row({ id, name, from }: TreeChapter)}
	<button aria-current={id === current} onclick={() => openChapter(id)}
		><span>{name}</span>{#if from}<i aria-label="صفحة {ar(from)}">{ar(from)}</i>{/if}</button
	>
{/snippet}
