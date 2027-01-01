<script lang="ts">
	import { tick } from 'svelte';
	import { ar, toNumber } from '#lib/arabic.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { PAGE_SIZES } from '#lib/page-sizes.ts';
	import { pageSize } from './page-size.svelte.ts';
	import { setPageSize } from './state.svelte.ts';

	interface Props {
		page: number;
		total: number;
		/** How many of what is counted are in a page of this size, when it is not hadiths */
		sizeOf?: (size: number) => number;
		/** What is counted, when it is not hadiths */
		unit?: string;
		sizeLabel?: string;
		/** Element that the page scrolls to */
		top?: string;
		onpage: (page: number) => void;
	}
	let {
		page,
		total,
		sizeOf = (size) => size,
		unit = '',
		sizeLabel = 'في الصفحة',
		top = '.bar2',
		onpage
	}: Props = $props();

	/** What is written in the box of the page number, until it is opened or left */
	let typed = $state<string | null>(null);
	let wrong = $state(false);

	const size = $derived(sizeOf(pageSize.value));
	const last = $derived(Math.ceil(total / size));
	/** Page numbers, and null where some are left out */
	const numbers = $derived.by(() => {
		const near = [...new Set([1, page - 1, page, page + 1, last])]
			.filter((number) => number > 0 && number <= last)
			.sort((a, b) => a - b);
		return near.flatMap((number, i) => {
			const skipped = i ? number - near[i - 1] - 1 : 0;
			return skipped === 0 ? [number] : skipped === 1 ? [number - 1, number] : [null, number];
		});
	});

	function reset() {
		typed = null;
		wrong = false;
	}
	// A number that was not opened does not stay over other results.
	$effect(() => {
		void [page, total, size];
		reset();
	});

	async function toTop() {
		await tick();
		const element = document.querySelector<HTMLElement>(top);
		if (!element) return;
		scrollTo(0, Math.max(0, scrollY + element.getBoundingClientRect().top - 80));
		element.focus({ preventScroll: true });
	}
	function go(number: number) {
		reset();
		onpage(number);
		void toTop();
	}
	function onsubmit(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
		event.preventDefault();
		if (!typed?.trim()) return;
		const number = toNumber(typed);
		if (number === page) reset();
		else if (Number.isInteger(number) && number >= 1 && number <= last) go(number);
		else {
			wrong = true;
			event.currentTarget.querySelector('input')!.select();
		}
	}
</script>

{#if total > sizeOf(PAGE_SIZES[0])}
	<nav class="pgr" aria-label="صفحات النتائج">
		{#if last > 1}
			<form novalidate {onsubmit}>
				<button
					type="button"
					aria-label="السابق"
					title="السابق"
					disabled={page <= 1}
					onclick={() => go(page - 1)}><Icon name="back" size={20} width={2.2} /></button
				>
				{#each numbers as number, i (i)}
					{#if number === page}
						<span class="box">
							<input
								inputmode="numeric"
								enterkeyhint="go"
								autocomplete="off"
								maxlength="4"
								aria-label="رقم الصفحة، من ١ إلى {ar(last)}"
								aria-invalid={wrong}
								value={typed ?? ar(page)}
								onfocus={(event) => event.currentTarget.select()}
								oninput={(event) => {
									typed = event.currentTarget.value;
									wrong = false;
								}}
								onblur={() => {
									if (!typed?.trim()) reset();
								}}
								onkeydown={(event) => {
									if (event.key === 'Escape') reset();
								}}
							/>{#if typed?.trim() && toNumber(typed) !== page}<button class="ok">اذهب</button>{/if}
						</span>
					{:else if number}
						<button type="button" aria-label="صفحة {ar(number)}" onclick={() => go(number)}
							>{ar(number)}</button
						>
					{:else}<i>…</i>{/if}
				{/each}
				<button
					type="button"
					aria-label="التالي"
					title="التالي"
					disabled={page >= last}
					onclick={() => go(page + 1)}><Icon name="forward" size={20} width={2.2} /></button
				>
			</form>
		{/if}
		<div class={['foot', { wrong }]}>
			<p role="status">
				{#if wrong}اكتب رقمًا من ١ إلى {ar(last)}.{:else}
					{unit}{ar((page - 1) * size + 1)} إلى {ar(Math.min(total, page * size))} من {ar(total)}
				{/if}
			</p>
			<label
				>{sizeLabel}
				<span
					><select
						value={pageSize.value}
						onchange={(event) => {
							setPageSize(Number(event.currentTarget.value));
							void toTop();
						}}
					>
						{#each PAGE_SIZES as offered (offered)}<option value={offered}>{ar(offered)}</option
							>{/each}
					</select><Icon name="down" size={16} width={2.4} /></span
				></label
			>
		</div>
	</nav>
{/if}
