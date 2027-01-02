<script lang="ts">
	import { ar, count, NARRATORS, toNumber } from '#lib/arabic.ts';
	import { musnadPageSize } from '#lib/page-sizes.ts';
	import OpeningLine from '#lib/tools/OpeningLine.svelte';
	import { pageSize } from '#lib/tools/page-size.svelte.ts';
	import Pager from '#lib/tools/Pager.svelte';
	import { musnadTool as tool } from '#lib/tools/state.svelte.ts';
	import ToolPage from '#lib/tools/ToolPage.svelte';

	$effect(() =>
		tool.load(
			tool.url('musnad', { hadiths: tool.hadiths, page: tool.page, size: pageSize.asked })
		)
	);
	const results = $derived(tool.results);
	const most = $derived(Math.max(...(results?.bars.map((bar) => bar.narrators) ?? [])));

	/** What is written in the box of the number of hadiths, until it is opened or left */
	let typed = $state<string | null>(null);
	/** A number that no narrator has here */
	let missing = $state<number | null>(null);
	/** The numbers next to it that some narrators have */
	const nearest = $derived.by(() => {
		if (missing === null) return [];
		const numbers = (results?.bars ?? []).map((bar) => bar.hadiths).sort((a, b) => a - b);
		const near = [
			numbers.findLast((number) => number < missing!),
			numbers.find((number) => number > missing!)
		];
		return near.filter((number) => number !== undefined);
	});

	let bars = $state<HTMLElement>();
	// What was written does not stay over other results, and the chosen bar is brought into sight.
	$effect(() => {
		void results;
		typed = missing = null;
		const bar = bars?.querySelector('[aria-pressed="true"]')?.getBoundingClientRect();
		if (!bar) return;
		const frame = bars!.getBoundingClientRect();
		if (bar.left >= frame.left && bar.right <= frame.right) return;
		bars!.scrollBy({ left: bar.left + bar.width / 2 - frame.left - frame.width / 2 });
	});

	function choose(hadiths: number) {
		typed = missing = null;
		tool.hadiths = hadiths;
		tool.page = 1;
	}
	function onsubmit(event: SubmitEvent & { currentTarget: HTMLFormElement }) {
		event.preventDefault();
		const input = event.currentTarget.querySelector('input')!;
		const number = toNumber(input.value);
		if (results!.bars.some((bar) => bar.hadiths === number)) {
			input.blur();
			return choose(number);
		}
		missing = Number.isInteger(number) && number > 0 ? number : 0;
		input.select();
	}
</script>

<ToolPage
	title="مسند الرواة"
	intro="اكتب عدد الأحاديث أو اختره لترى من روى هذا العدد في النطاق الذي حددته."
	{tool}
	note={results?.total
		? `${count(results.total, NARRATORS)}، لكل منهم ${count(results.hadiths)}`
		: ''}
	exportUrl={results?.total
		? tool.url('export', { kind: 'musnad', hadiths: results.hadiths })
		: undefined}
>
	{#if results?.total}
		<form class="hmany" novalidate {onsubmit}>
			<label for="hmany">عدد الأحاديث</label>
			<input
				id="hmany"
				inputmode="numeric"
				enterkeyhint="go"
				autocomplete="off"
				maxlength="5"
				aria-invalid={missing !== null}
				aria-describedby="hnone"
				value={typed ?? ar(results.hadiths)}
				onfocus={(event) => event.currentTarget.select()}
				oninput={(event) => {
					typed = event.currentTarget.value;
					missing = null;
				}}
				onblur={() => {
					if (!typed?.trim()) typed = null;
				}}
			/>
			<button>عرض</button>
			<p id="hnone" role="status">
				{#if missing}
					لا أحد من الرواة له {count(missing)} في هذا النطاق.
					<span
						>الأقرب: {#each nearest as number (number)}
							<button type="button" class="lnk" onclick={() => choose(number)}>{ar(number)}</button>
						{/each}</span
					>
				{:else if missing === 0}اكتب رقمًا، مثل {ar(5)}.{/if}
			</p>
		</form>
		<div class="bars" role="group" aria-label="عدد الأحاديث" bind:this={bars}>
			{#each results.bars as { hadiths, narrators } (hadiths)}
				<button
					aria-pressed={hadiths === results.hadiths}
					aria-label="{count(hadiths)}: {ar(narrators)} من الرواة"
					onclick={() => choose(hadiths)}
					><i style="height: {Math.max(4, (narrators / most) * 100)}%"></i><span>{ar(hadiths)}</span
					></button
				>
			{/each}
		</div>
		<p class="cap">تحت كل عمود عدد الأحاديث، وارتفاعه عدد الرواة. اضغط عمودًا أو اكتب العدد.</p>
		{#each results.narrators as { id, name, count: number, rows } (id)}
			<section class="rw s">
				<h2><a href="/narrators?id={id}">{name}</a></h2>
				{#each rows as hit (hit.id)}<OpeningLine {hit} />{/each}
				{#if number > rows.length}
					<a class="lnk" href="/narrators?id={id}">بقية أحاديثه ({ar(number - rows.length)})</a>
				{/if}
			</section>
		{/each}
		<Pager
			page={tool.page}
			total={results.total}
			sizeOf={(size) => musnadPageSize(size, results.hadiths)}
			sizeLabel="الأحاديث في الصفحة"
			unit="الرواة "
			onpage={(number) => (tool.page = number)}
		/>
	{:else if results}
		<p class="no2">لا يوجد رواة في هذا النطاق.</p>
	{/if}
</ToolPage>
