<script lang="ts">
	import { display, type Choices } from '#lib/display.svelte.ts';
	import { hifz } from '#lib/reader/hifz.svelte.ts';
	import { reader } from '#lib/reader/reader.svelte.ts';
	import { hasShortSources } from '#lib/reader/text-html.ts';
	import { keepPlace, ui } from '#lib/ui.svelte.ts';
	import Icon from './Icon.svelte';

	const NOTES: { key: 'notes' | 'takhreej'; label: string; values: [string, string][] }[] = [
		{
			key: 'notes',
			label: 'الحاشية في عرض الصفحات',
			values: [
				['apart', 'حاشية مستقلة'],
				['inline', 'حاشية مدمجة']
			]
		},
		{
			key: 'takhreej',
			label: 'التخريج',
			values: [
				['short', 'تخريج مختصر'],
				['long', 'تخريج مطوّل']
			]
		}
	];
	const shortSources = $derived(hasShortSources(reader.book?.texts ?? []));
	/** A printed page stays as it was printed, and a whole book always has its footnotes inside the text. */
	const choices = $derived(
		NOTES.filter(({ key }) =>
			key === 'notes' ? !reader.whole && reader.view === 'pages' : reader.view !== 'print' && shortSources
		)
	);
	const open = $derived(ui.popup === 'notes' && choices.length > 0);

	const choose = (key: 'notes' | 'takhreej', value: string) =>
		keepPlace(() => display.set({ [key]: value } as Choices));
</script>

<div class="md" role="group" aria-label="أوضاع القراءة">
	<div class="nt">
		<button
			data-open="notes"
			aria-expanded={open}
			disabled={!choices.length}
			onclick={() => ui.toggle('notes')}
			><Icon name="notes" size={20} />الحاشية<Icon name="down" size={15} /></button
		>
		{#if open}
			<div class="nt-menu" role="group" aria-label="الحاشية">
				{#each choices as { key, label, values } (key)}
					<div class="o">
						<span>{label}</span>
						<div role="group" aria-label={label}>
							{#each values as [value, name] (value)}
								<button
									aria-pressed={display.all[key] === value}
									onclick={() => choose(key, value)}>{name}</button
								>
							{/each}
						</div>
					</div>
				{/each}
			</div>
		{/if}
	</div>
	<button aria-pressed={hifz.on} onclick={() => hifz.toggle()}
		><Icon name="hide" size={20} />الحفظ</button
	>
	<button aria-pressed={ui.focus} onclick={() => ui.setFocus(!ui.focus)}
		><Icon name="focus" size={20} />التركيز</button
	>
</div>
