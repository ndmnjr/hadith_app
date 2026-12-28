<script lang="ts" generics="T">
	import { onDestroy, tick } from 'svelte';
	import { MediaQuery } from 'svelte/reactivity';
	import { ar } from '#lib/arabic.ts';
	import { contents } from '#lib/tree.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import { volumeIds } from '#lib/volumes.ts';
	import { idsOf, levelsOf, matches, type Level, type Tool } from './tool.svelte.ts';

	let { tool }: { tool: Tool<T> } = $props();

	const narrow = new MediaQuery('max-width: 900px');
	const levels = $derived(levelsOf(tool.shown));
	/** Kept here, so that a choice does not close the list it was made in */
	const opened = $state<Record<Level, boolean>>({ volumes: false, books: true, chapters: false });
	const queries = $state<Record<Level, string>>({ volumes: '', books: '', chapters: '' });
	/** A heading shows with any of its chapters, and all of them show with it. */
	const visible = ({ level, options }: (typeof levels)[number]) => {
		const found = new Set(
			options.filter(({ name }) => matches(name, queries[level])).map(({ id }) => id)
		);
		return options.filter(
			({ id, parent, under }) =>
				found.has(id) || (parent && found.has(parent)) || under?.some((one) => found.has(one))
		);
	};

	onDestroy(() => tool.close());
	$effect(() => {
		if (!narrow.current) tool.close();
	});

	function ontoggle(event: Event & { currentTarget: HTMLDetailsElement }) {
		const { open } = event.currentTarget;
		if (!narrow.current || open === ui.filters) return;
		if (!open) return tool.close();
		for (const level of Object.keys(queries) as Level[]) queries[level] = '';
		tool.open();
	}
	async function apply() {
		tool.applyDraft();
		await tick();
		document.querySelector('.bar2')?.scrollIntoView({ block: 'center' });
	}
</script>

<div class="flt">
	<details class="all" open={!narrow.current || ui.filters} {ontoggle}>
		<summary
			>تصفية النتائج{narrow.current && !ui.filters && tool.count
				? ` (${ar(tool.count)})`
				: ''}</summary
		>
		<div class="fb">
			{#each levels as group (group.level)}
				{const { level, title, options } = $derived(group)}
				{const chosen = $derived(tool.shown[level])}
				{const visibleOptions = $derived(visible(group))}
				{const shown = $derived(new Set(visibleOptions.map(({ id }) => id)))}
				<details bind:open={opened[level]}>
					<summary>{title}{chosen.length ? ` (${ar(chosen.length)})` : ''}</summary>
					{#if options.length > 8}
						<input
							type="search"
							placeholder="ابحث"
							aria-label="ابحث في {title}"
							bind:value={queries[level]}
						/>
					{/if}
					<div class="sa">
						<button type="button" onclick={() => tool.mark(level, idsOf(visibleOptions), true)}
							>تحديد الكل</button
						>
						<button type="button" onclick={() => tool.mark(level, idsOf(visibleOptions), false)}
							>إلغاء الكل</button
						>
					</div>
					<div class="ls">
						{#each options as { id, name, under, parent } (id)}
							{const ids = $derived(under ?? [id])}
							{const some = $derived(ids.some((one) => chosen.includes(one)))}
							{const all = $derived(some && ids.every((one) => chosen.includes(one)))}
							<label hidden={!shown.has(id)} class={{ group: under, under: parent }}
								><input
									type="checkbox"
									checked={all}
									indeterminate={some && !all}
									onchange={(event) => tool.mark(level, ids, event.currentTarget.checked)}
								/><span>{name}</span></label
							>
						{/each}
					</div>
					{#if level === 'volumes' && contents.tree.volumes.length < volumeIds.length}
						<p class="cap">بقية المجلدات قريبًا.</p>
					{/if}
				</details>
			{/each}
		</div>
		<div class="fa">
			<button type="button" class="go" onclick={apply}>تطبيق</button>
			<button type="button" onclick={() => tool.clear()}>مسح الفلاتر</button>
		</div>
	</details>
</div>
