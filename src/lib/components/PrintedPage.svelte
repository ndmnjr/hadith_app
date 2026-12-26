<script lang="ts">
	import { getPrintedPage } from '#lib/api.ts';
	import { ar } from '#lib/arabic.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { benefitsHtml } from '#lib/reader/text-html.ts';
	import type { PrintedPage } from '#lib/types.ts';

	let { volume, page }: { volume: number; page: number } = $props();

	const loading = $derived(getPrintedPage(`${volume}/${page}`));

	// The pages on both sides are fetched while this one is read.
	$effect(() => {
		for (const near of [reader.turns.next, reader.turns.previous]) {
			if (near === null) continue;
			getPrintedPage(`${volume}/${near}`).then(
				({ src }) => (new Image().src = src),
				() => {} // It is asked for again when the reader turns to it
			);
		}
	});

	const at = (x: number, y: number, w: number, h: number) =>
		`left:${x}%;top:${y}%;width:${w}%;height:${h}%`;

	/** The space between a word and the one before it, when both are on the same line */
	function gapBefore({ boxes }: PrintedPage, i: number) {
		const [word, x, y, w, h] = boxes[i];
		const [before, bx, by] = boxes[i - 1] ?? [];
		return before === word - 1 && Math.abs(by - y) < 0.1 && bx > x + w
			? { after: before, style: at(x + w, y, bx - x - w, h) }
			: null;
	}

	/** Texts that end on this page, with their benefits */
	const benefits = $derived(
		reader.shown.filter(
			(text) =>
				text.benefits.length &&
				reader.index!.page(reader.index!.range('text', text.id)[1]) === page
		)
	);
</script>

<div class="leaf">
	{#await loading}
		<p role="status">جارٍ تحميل الصفحة…</p>
	{:then printed}
		<div class="paper">
			<div
				class="sheet"
				style="aspect-ratio:{printed.width}/{printed.height}"
				{@attach (sheet) => reader.drawPrint(sheet)}
			>
				<img src={printed.src} alt="صفحة {ar(page)} من الكتاب المطبوع" />
				{#each printed.boxes as [word, ...box], i (word)}
					{const gap = $derived(gapBefore(printed, i))}
					{#if gap}<span class="gap" data-after={gap.after} style={gap.style}></span>{/if}
					<span data-w={word} style={at(...box)}>{reader.index?.word(word)} </span>
				{/each}
			</div>
		</div>
	{:catch}
		<p>تعذّر تحميل الصفحة. جرّب بعد لحظات.</p>
	{/await}
	{#each benefits as text (text.id)}
		{const [from] = $derived(reader.index!.range('text', text.id))}
		{@html benefitsHtml(text.benefits, `فوائد «${reader.index!.phrase(from, from + 3)}…»`)}
	{/each}
</div>
