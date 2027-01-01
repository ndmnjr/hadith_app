<script lang="ts">
	import { ar, count, type Forms } from '#lib/arabic.ts';
	import { flyOpen } from '#lib/fly-open.ts';
	import { startReading, turning } from '#lib/reader/turning.svelte.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import { hasMeanings, printedBooks, volumeName } from '#lib/volumes.ts';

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
		const ids = new Set(books.map(({ id }) => id));
		const layers = [
			'نص',
			contents.tree.recordings.some((recording) => ids.has(recording.book)) && 'صوت',
			hasMeanings(volume) && 'معانٍ',
			contents.volume(volume)!.hasBenefits && 'فوائد'
		];
		return `${count(books.length, BOOKS)}، ${count(chapters, CHAPTERS)}، ${layers.filter(Boolean).join(' و')}`;
	}
	const firstChapter = (volume: number) => contents.booksOf(volume)[0]?.chapters[0].id;

	function open(event: MouseEvent, volume: number) {
		if (event.metaKey || event.ctrlKey || event.shiftKey || event.button) return;
		event.preventDefault();
		const spine = document.getElementById('shelf')!.children[picked] as HTMLElement;
		flyOpen(spine, book, cover, () => {
			void startReading(volume);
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
			{#if contents.introOf(book.volumes[0]).length}
				<button onclick={() => turning.openSection(book.volumes[0], 1)}>مقدمة الكتاب</button>
			{/if}
		</div>
	{/if}
</div>
