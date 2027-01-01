<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import PlainBook from '#lib/components/PlainBook.svelte';
	import PagedBook from '#lib/components/PagedBook.svelte';
	import { reader, type Target, type View } from '#lib/reader/reader.svelte.ts';

	const target = (searchParams: { get(name: string): string | null }): Target => {
		const number = (name: string) => Number(searchParams.get(name)) || undefined;
		return {
			book: number('book'),
			chapter: number('chapter'),
			text: number('text'),
			hadith: number('hadith'),
			page: number('page'),
			volume: number('volume'),
			view: (searchParams.get('view') as View | null) ?? undefined
		};
	};

	afterNavigate(({ shallow, type }) => {
		// The reader keeps the address up to date by itself while pages are turned.
		if (shallow && type !== 'popstate') return;
		const saved = !location.search && reader.last;
		const { searchParams } = new URL(saved ? saved.href : location.href, location.href);
		void reader.open(target(searchParams));
	});

	const title = $derived(reader.book?.name.replace(/[\u064B-\u065F\u0670]/g, '') ?? 'القراءة');
</script>

<svelte:head><title>{title} | دواوين السنة</title></svelte:head>
<svelte:window onscroll={() => reader.onscroll()} />

{#if reader.book && !reader.paged}
	<PlainBook book={reader.book} />
{:else}
	<PagedBook />
{/if}
