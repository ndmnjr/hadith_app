<script lang="ts">
	import { tick } from 'svelte';
	import { ar, toNumber } from '#lib/arabic.ts';
	import { toast } from '#lib/toast.svelte.ts';

	interface Props {
		page: number;
		total: number;
		/** Results in a page */
		size?: number;
		/** What is counted, when it is not hadiths */
		unit?: string;
		/** Element that the page scrolls to */
		top?: string;
		onpage: (page: number) => void;
	}
	let { page, total, size = 20, unit = '', top = '.bar2', onpage }: Props = $props();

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

	async function go(number: number) {
		onpage(number);
		await tick();
		const element = document.querySelector<HTMLElement>(top);
		if (!element) return;
		scrollTo(0, Math.max(0, scrollY + element.getBoundingClientRect().top - 80));
		element.focus({ preventScroll: true });
	}
	function onsubmit(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
		event.preventDefault();
		const input = event.currentTarget.querySelector('input')!;
		const number = toNumber(input.value);
		if (Number.isInteger(number) && number >= 1 && number <= last) {
			input.value = '';
			void go(number);
		} else {
			toast.show(`اكتب رقمًا من ١ إلى ${ar(last)}.`);
			input.select();
		}
	}
</script>

{#if last > 1}
	<nav class="pgr" aria-label="صفحات النتائج">
		<button class="pv" disabled={page <= 1} onclick={() => go(page - 1)}>السابق</button>
		<div>
			{#each numbers as number, i (i)}
				{#if number}
					<button
						aria-label="صفحة {ar(number)}"
						aria-current={number === page ? 'page' : undefined}
						onclick={() => go(number)}>{ar(number)}</button
					>
				{:else}<i>…</i>{/if}
			{/each}
		</div>
		<button class="pv" disabled={page >= last} onclick={() => go(page + 1)}>التالي</button>
		<p>
			{unit}{ar((page - 1) * size + 1)} إلى {ar(Math.min(total, page * size))} من {ar(total)}
		</p>
		{#if last > 3}
			<form class="pgo" novalidate {onsubmit}>
				<label
					>اذهب إلى صفحة <input
						inputmode="numeric"
						enterkeyhint="go"
						autocomplete="off"
						maxlength="4"
						placeholder={ar(page)}
						aria-label="رقم الصفحة، من ١ إلى {ar(last)}"
					/></label
				>
				من {ar(last)} <button>اذهب</button>
			</form>
		{/if}
	</nav>
{/if}
