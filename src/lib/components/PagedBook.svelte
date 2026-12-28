<script lang="ts">
	import { untrack } from 'svelte';
	import { ar } from '#lib/arabic.ts';
	import { reader, type View } from '#lib/reader/reader.svelte.ts';
	import { hasShortSources } from '#lib/reader/text-html.ts';
	import { turning } from '#lib/reader/turning.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import LongTakhreej from './LongTakhreej.svelte';
	import PrintedPage from './PrintedPage.svelte';
	import ViewModes from './ViewModes.svelte';

	const VIEWS: [View, string][] = [
		['pages', 'صفحات رقمية'],
		['print', 'صفحات مطبوعة'],
		['books', 'كتب']
	];

	let title: HTMLElement;
	let list: HTMLElement;
	let foot: HTMLElement;
	$effect(() => reader.mount(title, list, foot));
	$effect(() => {
		void reader.index;
		untrack(() => reader.draw());
	});
	$effect(() => {
		void [reader.notesApart, reader.longTakhreej];
		untrack(() => {
			reader.placeNotes();
			reader.show();
		});
	});

	const canShorten = $derived(
		reader.view !== 'print' && !reader.notesApart && hasShortSources(reader.book?.texts ?? [])
	);
	const pageName = $derived(reader.whole || !reader.page ? '' : `صفحة ${ar(reader.page)}`);

	// A sideways swipe turns the page.
	let start: Touch | null = null;
	function ontouchend(event: TouchEvent) {
		if (!start) return;
		const across = event.changedTouches[0].clientX - start.clientX;
		const down = event.changedTouches[0].clientY - start.clientY;
		if (Math.abs(across) > 70 && Math.abs(across) > 2.5 * Math.abs(down)) {
			void reader.turn(across > 0 ? 1 : -1);
		}
	}
	function onkeydown(event: KeyboardEvent) {
		if ((event.target as Element).closest?.('input, select, summary') || ui.full || ui.share) return;
		if (event.key === 'ArrowLeft') void reader.turn(1);
		if (event.key === 'ArrowRight') void reader.turn(-1);
	}
</script>

<svelte:document {onkeydown} />

<main
	id="main"
	class={{ sep: reader.notesApart }}
	ontouchstart={(event) => (start = event.touches.length === 1 ? event.touches[0] : null)}
	{ontouchend}
>
	<div class="view">
		<div role="group" aria-label="طريقة العرض">
			{#each VIEWS as [view, name] (view)}
				<button aria-pressed={reader.view === view} onclick={() => reader.setView(view)}
					>{name}</button
				>
			{/each}
		</div>
		<ViewModes />
		{#if canShorten}<LongTakhreej />{/if}
		<span id="pageTop">{pageName}</span>
	</div>
	<div class="leafy">
		{#if reader.failed}
			<p>
				تعذّر تحميل النص. <button class="lnk" onclick={() => location.reload()}>أعد المحاولة</button>
			</p>
		{:else if !reader.book}
			<p role="status">جارٍ تحميل النص…</p>
		{/if}
		<!-- svelte-ignore a11y_missing_content (BookView writes the name of the book in it) -->
		<h1
			id="book"
			bind:this={title}
			hidden={reader.view === 'print' || !(reader.whole || reader.firstPageOfBook)}
		></h1>
		<div id="list" bind:this={list} hidden={reader.view === 'print'}></div>
		<div id="foot" bind:this={foot} hidden={reader.view === 'print'}></div>
		{#if reader.view === 'print' && reader.page && reader.book}
			<div id="print"><PrintedPage volume={reader.volume} page={reader.page} /></div>
		{/if}
	</div>
	<nav class="turn" id="turn" aria-label="التنقل" hidden={!reader.book}>
		<button id="prev" disabled={turning.previous.disabled} onclick={() => turning.previous.go()}
			>{turning.previous.label}</button
		>
		<span id="pageNo" role="status">{pageName}</span>
		<button id="next" disabled={turning.next.disabled} onclick={() => turning.next.go()}
			>{turning.next.label}</button
		>
	</nav>
</main>
