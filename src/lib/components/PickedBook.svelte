<script lang="ts">
	import { openPlace } from '#lib/actions.ts';
	import { ar, count, type Forms } from '#lib/arabic.ts';
	import { flyOpen } from '#lib/fly-open.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { startReading, turning } from '#lib/reader/turning.svelte.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import { printedBooks, volumeName } from '#lib/volumes.ts';

	/** What is under the shelf: the chosen book, and the volumes it holds */
	let { picked }: { picked: number } = $props();

	const BOOKS: Forms = ['كتاب واحد', 'كتابان', 'كتب', 'كتابًا'];
	const CHAPTERS: Forms = ['باب واحد', 'بابان', 'أبواب', 'بابًا'];
	const TEXTS: Forms = ['نص تجريبي واحد', 'نصان تجريبيان', 'نصوص تجريبية', 'نصًا تجريبيًا'];

	const book = $derived(printedBooks[picked]);
	const cover = $derived(`/covers/${picked + 1}.webp`);
	// Only the cover of the chosen book is loaded, so that it is here when the book opens.
	$effect(() => {
		new Image().src = cover;
	});

	const isOpen = (volume: number) => !!contents.volume(volume);
	function describe(volume: number) {
		if (!isOpen(volume)) return 'قريبًا';
		const books = contents.booksOf(volume);
		if (!books[0]?.from) return count(contents.volume(volume)!.texts, TEXTS);
		const chapters = books
			.flatMap((book) => book.chapters)
			.filter(({ id }) => !contents.headings.has(id)).length;
		return `${count(books.length, BOOKS)}، ${count(chapters, CHAPTERS)}، نص وصوت ومعانٍ وفوائد`;
	}
	const firstChapter = (volume: number) => contents.booksOf(volume)[0]?.chapters[0].id;

	function open(event: MouseEvent, volume: number) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
		event.preventDefault();
		const spine = document.getElementById('shelf')!.children[picked] as HTMLElement;
		flyOpen(spine, book, cover, () => {
			if (volume === 1) return void startReading();
			reader.usual();
			void openPlace({ chapter: firstChapter(volume) });
		});
	}
</script>

{#snippet link(volume: number, text: string, name?: string)}
	<a
		class={name}
		href="/read?chapter={firstChapter(volume)}"
		onclick={(event) => open(event, volume)}>{text}</a
	>
{/snippet}

<div class="in1" id="shown" aria-live="polite">
	<div>
		<small>المجلد {ar(picked + 1)} من ١٢</small>
		<h2>{book.name}</h2>
		<p>
			{book.volumes.length > 1
				? `فيه ${ar(book.volumes.length)} أقسام.`
				: describe(book.volumes[0])}
		</p>
	</div>
	{#if book.volumes.length > 1}
		<ul>
			{#each book.volumes as volume (volume)}
				<li>
					{#if isOpen(volume)}{@render link(volume, volumeName(volume))}{:else}<span
							>{volumeName(volume)}</span
						>{/if}<small>{describe(volume)}</small>
				</li>
			{/each}
		</ul>
	{:else if isOpen(book.volumes[0])}
		<div class="go2">
			{@render link(book.volumes[0], 'افتح المجلد', 'go')}
			{#if book.volumes[0] === 1 && contents.tree.intro.length}
				<button onclick={() => turning.openSection(1)}>مقدمة الكتاب</button>
			{/if}
		</div>
	{/if}
</div>
