<script lang="ts">
	import { ar, escapeHtml } from '#lib/arabic.ts';
	import { benefitsHtml, buttonsHtml, numberHtml } from '#lib/reader/text-html.ts';
	import { turning } from '#lib/reader/turning.svelte.ts';
	import type { ReaderBook, ReaderText } from '#lib/types.ts';
	import { volumeName } from '#lib/volumes.ts';
	import ViewModes from './ViewModes.svelte';

	/** A volume that has no page numbers or audio yet: the whole book, with footnotes after each chapter */
	let { book }: { book: ReaderBook } = $props();

	let long = $state(false);
	const hasLong = $derived(book.texts.some((text) => text.longTakhreej));

	interface Note {
		no: number;
		lines: string[];
	}
	/** Texts from the footnotes, and long references, become notes of the text before them. */
	function withNotes(texts: ReaderText[]) {
		const rows: { text: ReaderText; note?: Note }[] = [];
		const notes: Note[] = [];
		const add = (line: string) => {
			const row = rows.at(-1)!;
			if (!row.note) notes.push((row.note = { no: notes.length + 1, lines: [] }));
			row.note.lines.push(line);
		};
		const small = (words?: string) => (words ? ` <small>${escapeHtml(words)}</small>` : '');
		for (const text of texts) {
			if (text.type.startsWith('h_') && rows.length) {
				add(text.html + small(long ? text.longTakhreej : text.takhreej));
				continue;
			}
			rows.push({ text });
			if (long && text.longTakhreej) add(small(text.longTakhreej));
		}
		return { rows, notes };
	}
	const chapters = $derived(
		book.chapters.map((chapter) => ({
			...chapter,
			...withNotes(book.texts.filter((text) => text.chapter === chapter.id))
		}))
	);
</script>

<article id="chv" class="intro">
	<div class="view">
		<span>{volumeName(book.volume)}</span>
		<ViewModes />
		{#if hasLong}
			<label class="sw"
				>التخريج المطوّل<input type="checkbox" role="switch" bind:checked={long} /></label
			>
		{/if}
	</div>
	<div class="leafy">
		<h1>{book.name}</h1>
		{#key book}
			{#each chapters as { id, name, isHeading, rows, notes } (id)}
				<section class={['ck', { group: isHeading }]} data-chap={id}>
					<h2>{name}</h2>
					{#each rows as { text, note } (text.id)}
						<article id="t{text.id}">
							<p class="text">
								{@html numberHtml(text.type, text.no) + text.html}{#if note}<sup>({ar(note.no)})</sup
									>{/if}{@html buttonsHtml(text)}
							</p>
							{@html benefitsHtml(text.benefits)}
						</article>
					{/each}
					{#if notes.length}
						<div class="notes fnote" role="group" aria-label="الحاشية">
							{#each notes as { no, lines } (no)}
								<div>
									<b>({ar(no)})</b>
									<div>{#each lines as line, i (i)}<p>{@html line}</p>{/each}</div>
								</div>
							{/each}
						</div>
					{/if}
				</section>
			{/each}
		{/key}
	</div>
	<nav>
		<button hidden={turning.previous.disabled} onclick={() => turning.previous.go()}
			>{turning.previous.label}</button
		>
		<button hidden={turning.next.disabled} onclick={() => turning.next.go()}
			>{turning.next.label}</button
		>
	</nav>
</article>
