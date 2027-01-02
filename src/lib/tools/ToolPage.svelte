<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';
	import { ar } from '#lib/arabic.ts';
	import Icon from '#lib/components/Icon.svelte';
	import { toast } from '#lib/toast.svelte.ts';
	import { exportResults, type FileType } from './export.ts';
	import FiltersPanel from './FiltersPanel.svelte';
	import { idsOf, levelsOf, scopeOf, type Tool } from './tool.svelte.ts';

	interface Props {
		title: string;
		intro: string;
		tool: Tool<T>;
		/** The line above the results */
		note: string;
		/** Address of all the results. Without it there is nothing to export. */
		exportUrl?: string;
		/** At the start of an exported file, with what was asked */
		exportTitle?: string;
		/** Under the title */
		ask?: Snippet;
		children: Snippet;
	}
	let { title, intro, tool, note, exportUrl, exportTitle = title, ask, children }: Props = $props();

	const FILES: FileType[] = ['Word', 'Excel', 'PDF'];
	let menu = $state(false);
	let noteElement: HTMLElement;

	const chips = $derived(
		levelsOf(tool.applied).map((group) => ({
			...group,
			chosen: group.options.filter(({ id }) => tool.applied[group.level].includes(id))
		}))
	);

	async function save(type: FileType) {
		menu = false;
		try {
			await exportResults(exportUrl!, type, { title: exportTitle, scope: scopeOf(tool.applied) });
		} catch (cause) {
			console.error(cause);
			toast.show(
				type === 'PDF'
					? 'تعذّر فتح صفحة الطباعة. اسمح للمتصفح بفتح النوافذ ثم جرّب.'
					: 'تعذّر تصدير النتائج. جرّب بعد لحظات.'
			);
		}
	}
</script>

<svelte:head><title>{title} | دواوين السنة</title></svelte:head>
<svelte:document
	onclick={(event) => {
		if (!(event.target as Element).closest('.exp')) menu = false;
	}}
/>

<section class="site tool">
	<header>
		<h1>{title}</h1>
		<p>{intro}</p>
		{@render ask?.()}
	</header>
	<div class="cols">
		<FiltersPanel {tool} />
		<div class="res">
			<div class="bar2" tabindex="-1">
				<p role="status" tabindex="-1" bind:this={noteElement}>{note}</p>
				<div class="chips">
					{#each chips as { level, title: name, options, chosen } (level)}
						{#if chosen.length > 4}
							<button onclick={() => tool.choose(level, [])}
								>{name}: {chosen.length === idsOf(options).length ? 'الكل' : ar(chosen.length)}<span
									aria-hidden="true">×</span
								></button
							>
						{:else}
							{#each chosen as option (option.id)}
								<button onclick={() => tool.mark(level, [option.id], false)}
									>{option.name}<span aria-hidden="true">×</span></button
								>
							{/each}
						{/if}
					{/each}
					{#if tool.count}
						<button
							class="wipe"
							onclick={() => {
								tool.clear();
								noteElement.focus({ preventScroll: true });
							}}>مسح الفلاتر</button
						>
					{/if}
				</div>
				{#if exportUrl}
					<div class="exp">
						<button aria-expanded={menu} onclick={() => (menu = !menu)}
							><Icon name="download" size={20} />تصدير</button
						>
						<div hidden={!menu}>
							{#each FILES as type (type)}
								<button onclick={() => save(type)}>{type}</button>
							{/each}
						</div>
					</div>
				{/if}
			</div>
			<div>
				{#if tool.failed}
					<p class="no2">
						تعذّر جلب النتائج.
						<button class="lnk" onclick={() => location.reload()}>أعد المحاولة</button>
					</p>
				{:else}
					{@render children()}
				{/if}
			</div>
		</div>
	</div>
</section>
