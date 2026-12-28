<script lang="ts">
	import { ar } from '#lib/arabic.ts';
	import { display, type Choices } from '#lib/display.svelte.ts';
	import { keepPlace, ui } from '#lib/ui.svelte.ts';

	interface Option<K extends keyof Choices> {
		key: K;
		label: string;
		values: [Choices[K], string][];
		class?: string;
	}
	const option = <K extends keyof Choices>(option: Option<K>) => option as Option<keyof Choices>;

	const LOOK = option({
		key: 'look',
		label: 'الشكل',
		class: 'looks',
		values: [
			['main', 'افتراضي'],
			['blue', 'أزرق'],
			['classic', 'كلاسيكي'],
			['calm', 'هادئ']
		]
	});
	const MODE = option({
		key: 'mode',
		label: 'الوضع',
		values: [
			['light', 'فاتح'],
			['dark', 'داكن'],
			['dim', 'داكن مطفي'],
			['auto', 'حسب الجهاز']
		]
	});
	const PAPER = option({
		key: 'paper',
		label: 'لون الورق في الوضع الفاتح',
		class: 'papers',
		values: [
			['white', 'أبيض'],
			['ivory', 'عاجي'],
			['cream', 'كريمي']
		]
	});
	const PAPERS: Record<string, string> = { white: '#fff', ivory: '#fffcf5', cream: '#fdf8ea' };
	const READING = [
		option({
			key: 'leading',
			label: 'تباعد الأسطر',
			values: [
				[1.9, 'متقارب'],
				[2.2, 'متوسط'],
				[2.7, 'واسع']
			]
		}),
		option({
			key: 'width',
			label: 'عرض النص',
			values: [
				[600, 'ضيق'],
				[720, 'متوسط'],
				[960, 'واسع']
			]
		}),
		option({
			key: 'benefits',
			label: 'مكان الفوائد',
			values: [
				['side', 'في لوحة جانبية'],
				['under', 'تحت كل نص']
			]
		}),
		option({
			key: 'notes',
			label: 'الحاشية في عرض الصفحات',
			values: [
				['apart', 'حاشية مستقلة'],
				['inline', 'حاشية مدمجة']
			]
		})
	];
	const SMALLEST = 17;
	const LARGEST = 45;

	function choose(key: keyof Choices, value: Choices[keyof Choices]) {
		keepPlace(() => display.set({ [key]: value }));
		if (key === 'benefits' && value === 'side' && ui.wide.current && ui.reading) {
			ui.toggle('study', true);
			ui.popup = 'display';
		}
	}
	const size = $derived(display.all.size);
</script>

{#snippet choices({ key, label, values, class: name }: Option<keyof Choices>, reading = false)}
	<div class={['o', { rd: reading, wide: key === 'width' }]}>
		<span>{label}</span>
		<div role="group" aria-label={label} class={name}>
			{#each values as [value, text] (value)}
				<button
					aria-pressed={display.all[key] === value}
					style={key === 'paper' ? `--p: ${PAPERS[String(value)]}` : undefined}
					onclick={() => choose(key, value)}
					>{#if key === 'look'}<i class={String(value)}></i>{/if}{text}</button
				>
			{/each}
		</div>
	</div>
{/snippet}

<div id="opts">
	{@render choices(LOOK)}
	{@render choices(MODE)}
	{@render choices(PAPER)}
	<div class="o rd">
		<span>حجم الخط</span>
		<div role="group" aria-label="حجم الخط" class="size">
			<i aria-hidden="true">أ</i>
			<input
				type="range"
				id="fsr"
				min={SMALLEST}
				max={LARGEST}
				step="1"
				aria-label="حجم الخط"
				value={size}
				style="--p: {((size - SMALLEST) / (LARGEST - SMALLEST)) * 100}%"
				oninput={(event) => choose('size', Number(event.currentTarget.value))}
			/>
			<i aria-hidden="true">أ</i><b id="fsv">{ar(size)}</b>
		</div>
	</div>
	{#each READING as item (item.key)}{@render choices(item, true)}{/each}
	<label class="sw rd"
		>خط تحت الكلمات المشروحة<input
			type="checkbox"
			role="switch"
			checked={display.all.underline}
			onchange={(event) => display.set({ underline: event.currentTarget.checked })}
		/></label
	>
</div>
