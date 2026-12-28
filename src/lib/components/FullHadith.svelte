<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { openPlace } from '#lib/actions.ts';
	import { getHadith } from '#lib/api.ts';
	import { ar } from '#lib/arabic.ts';
	import { modal } from '#lib/modal.ts';
	import { drawFullText, hasLongTakhreej, hasNotes } from '#lib/reader/full-text.ts';
	import { read, save } from '#lib/storage.ts';
	import { toast } from '#lib/toast.svelte.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { volumeName } from '#lib/volumes.ts';
	import CloseButton from './CloseButton.svelte';
	import HadithButtons from './HadithButtons.svelte';

	let { id, benefits }: { id: number; benefits: boolean } = $props();

	const KEY = 'full-hadith';
	const loading = $derived(getHadith(id));
	let options = $state.raw({
		notesApart: false,
		longTakhreej: false,
		...read<{ notesApart: boolean; longTakhreej: boolean }>(KEY)
	});
	let body = $state<HTMLElement>()!;

	async function set(changes: Partial<typeof options>) {
		const top = body.scrollTop;
		options = { ...options, ...changes };
		save(KEY, options);
		await tick();
		body.scrollTop = top;
	}

	const close = () => (ui.full = null);
	const pages = (from: number | null, to: number | null) =>
		from ? `، ص ${ar(from)}${to! > from ? ` إلى ${ar(to!)}` : ''}` : '';

	/** The printed page, or the whole book when its pages have no images yet */
	async function openInBook(book: number) {
		await openPlace({ text: id, view: 'print' });
		if (!contents.books.get(book)?.from) {
			toast.show('لا توجد صفحات مطبوعة لهذا المجلد بعد، ففُتح في عرض الكتب.');
		}
	}

	const showBenefits = (root: HTMLElement) =>
		untrack(() => {
			const card = root.querySelector('.fc');
			if (card) body.scrollTop = card.getBoundingClientRect().top - body.getBoundingClientRect().top - 12;
		});
</script>

{#snippet choice(label: string, names: [string, string], value: boolean, onchoose: (value: boolean) => void)}
	<div class="seg" role="group" aria-label={label}>
		{#each names as name, i (name)}
			<button aria-pressed={value === !!i} onclick={() => onchoose(!!i)}>{name}</button>
		{/each}
	</div>
{/snippet}

<div
	id="full"
	role="presentation"
	onclick={(event) => event.target === event.currentTarget && close()}
	{@attach modal}
>
	<!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role (HTML allows it) -->
	<section role="dialog" aria-modal="true" aria-labelledby="fullT" aria-describedby="fullS">
		{#await loading}
			<header>
				<div><h2 id="fullT">الحديث</h2><p id="fullS">جارٍ تحميل النص…</p></div>
				<CloseButton id="fullX" onclick={close} />
			</header>
			<div id="fullB" bind:this={body}></div>
		{:then { volume, book, chapter, from, to, texts }}
			<header>
				<div>
					<h2 id="fullT">الحديث {ar(texts[0].no)}</h2>
					<p id="fullS">{volumeName(volume)}{pages(from, to)}</p>
				</div>
				<CloseButton id="fullX" onclick={close} />
			</header>
			<!-- svelte-ignore a11y_no_noninteractive_tabindex (it scrolls) -->
			<div id="fullB" tabindex="0" role="group" aria-label="نص الحديث" bind:this={body}>
				<header>
					<h1>{contents.bookName(book)}</h1>
					{#if contents.headingName(chapter)}<h2>{contents.headingName(chapter)}</h2>{/if}
					<h2>{contents.chapterName(chapter)}</h2>
				</header>
				<div
					{@attach (root) => {
						const text = drawFullText(texts, { ...options, benefitsOf: benefits ? id : undefined });
						if (texts.length > 1) text.querySelector(`[data-text="${id}"]`)?.classList.add('me');
						root.replaceChildren(text);
					}}
					{@attach showBenefits}
				></div>
			</div>
			<footer>
				{#if hasNotes(texts) || hasLongTakhreej(texts)}
					<div id="fullO">
						{#if hasNotes(texts)}
							{@render choice(
								'الحاشية',
								['حاشية مدمجة', 'حاشية مستقلة'],
								options.notesApart,
								(notesApart) => set({ notesApart })
							)}
						{/if}
						{#if hasLongTakhreej(texts)}
							{@render choice(
								'التخريج',
								['تخريج مختصر', 'تخريج مطوّل'],
								options.longTakhreej,
								(longTakhreej) => set({ longTakhreej })
							)}
						{/if}
					</div>
				{/if}
				<div class="ac" id="fullA">
					<button class="go" onclick={() => openInBook(book)}
						>افتحه <span class="lg">في موضعه{' '}</span>بالكتاب</button
					>
					<HadithButtons id={texts[0].id} share />
				</div>
			</footer>
		{:catch}
			<header>
				<div><h2 id="fullT">الحديث</h2><p id="fullS">تعذّر تحميل النص. جرّب بعد لحظات.</p></div>
				<CloseButton id="fullX" onclick={close} />
			</header>
		{/await}
	</section>
</div>
