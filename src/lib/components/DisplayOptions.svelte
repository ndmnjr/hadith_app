<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import { display, type Choices } from '#lib/display.svelte.ts';
	import { toArabicDigits } from '#lib/text.ts';

	/** The text options are offered only where there is a text to read. */
	let { reading }: { reading: boolean } = $props();

	type Options<K extends keyof Choices> = [value: NonNullable<Choices[K]>, label: string][];

	const LOOKS: Options<'look'> = [
		['main', 'افتراضي'],
		['blue', 'أزرق'],
		['classic', 'كلاسيكي'],
		['calm', 'هادئ']
	];
	const MODES: Options<'mode'> = [
		['light', 'فاتح'],
		['dark', 'داكن'],
		['dim', 'داكن مطفي'],
		['auto', 'حسب الجهاز']
	];
	const PAPERS: Options<'paper'> = [
		['white', 'أبيض'],
		['ivory', 'عاجي'],
		['cream', 'كريمي']
	];
	const LEADINGS: Options<'leading'> = [
		[1.9, 'متقارب'],
		[2.2, 'متوسط'],
		[2.7, 'واسع']
	];
	const WIDTHS: Options<'width'> = [
		[600, 'ضيق'],
		[720, 'متوسط'],
		[960, 'واسع']
	];
	const MIN_SIZE = 17;
	const MAX_SIZE = 45;

	// The defaults of the text are in theme.css.
	const phone = new MediaQuery('max-width: 760px');
	const { look = 'main', mode = 'auto', paper = 'white', leading = 2.2, width = 720 } =
		$derived(display.choices);
	const size = $derived(display.choices.size ?? (phone.current ? 23 : 27));
</script>

{#snippet choice<K extends keyof Choices>(
	key: K,
	label: string,
	options: Options<K>,
	chosen: Choices[K]
)}
	<div class={['option', key]}>
		<span>{label}</span>
		<div role="group" aria-label={label}>
			{#each options as [value, text] (value)}
				<button
					type="button"
					class="is-{value}"
					aria-pressed={value === chosen}
					onclick={() => display.set({ [key]: value })}
					>{#if key === 'look'}<i></i>{/if}{text}</button
				>
			{/each}
		</div>
	</div>
{/snippet}

{@render choice('look', 'الشكل', LOOKS, look)}
{@render choice('mode', 'الوضع', MODES, mode)}
{@render choice('paper', 'لون الورق في الوضع الفاتح', PAPERS, paper)}
{#if reading}
	<div class="option size">
		<label for="reading-size">حجم الخط</label>
		<div>
			<i aria-hidden="true">أ</i>
			<input
				id="reading-size"
				type="range"
				min={MIN_SIZE}
				max={MAX_SIZE}
				value={size}
				style:--filled="{((size - MIN_SIZE) / (MAX_SIZE - MIN_SIZE)) * 100}%"
				oninput={(event) => display.set({ size: event.currentTarget.valueAsNumber })}
			/>
			<i class="large" aria-hidden="true">أ</i>
			<b>{toArabicDigits(size)}</b>
		</div>
	</div>
	{@render choice('leading', 'تباعد الأسطر', LEADINGS, leading)}
	{@render choice('width', 'عرض النص', WIDTHS, width)}
{/if}

<style>
	.option {
		margin-bottom: 14px;
	}

	.option:last-child {
		margin-bottom: 0;
	}

	.option > :is(span, label) {
		display: block;
		margin-bottom: 5px;
		color: var(--muted);
		font-size: 14px;
	}

	.option > div {
		display: flex;
		padding: 4px;
		border-radius: 10px;
		background: var(--soft);
	}

	button {
		flex: 1;
		min-height: 40px;
		padding: 0 4px;
		border: 0;
		border-radius: 7px;
		background: none;
		color: inherit;
		white-space: nowrap;
	}

	button[aria-pressed='true'] {
		background: var(--brand);
		color: var(--on-brand);
		font-weight: 500;
	}

	.look > div,
	.paper > div {
		gap: 8px;
		padding: 0;
		background: none;
	}

	.look button {
		padding: 0 0 6px;
		overflow: hidden;
		border: 1px solid var(--line);
	}

	/* A small page of each look: cover, paper, cover */
	.look i {
		display: block;
		height: 44px;
		margin-bottom: 6px;
		background: linear-gradient(#0d3b2a 30%, #fff 0 78%, #0d3b2a 0);
	}

	.is-blue i {
		background: linear-gradient(#142c6b 30%, #fff 0 78%, #142c6b 0);
	}

	.is-classic i {
		background: linear-gradient(#4b2a1a 30%, #fdf8ea 0 78%, #4b2a1a 0);
	}

	.is-calm i {
		background: linear-gradient(#fff 28%, #0f6674 0 31%, #fff 0);
	}

	.paper button,
	.paper button[aria-pressed='true'] {
		min-height: 52px;
		border: 1px solid var(--line);
		background: #fff;
		color: #15181d;
		font-weight: 400;
	}

	.paper .is-ivory.is-ivory {
		background: #fffcf5;
	}

	.paper .is-cream.is-cream {
		background: #fdf8ea;
	}

	.paper button[aria-pressed='true'] {
		outline: 3px solid var(--brand);
		outline-offset: 1px;
	}

	.paper button:focus-visible {
		outline: 3px solid var(--focus);
		outline-offset: 3px;
	}

	.size > div {
		align-items: center;
		gap: 10px;
		min-height: 52px;
		padding-inline: 14px;
	}

	.size i {
		font: 700 17px/1 var(--font-text);
	}

	.size .large {
		font-size: 29px;
	}

	.size b {
		min-width: 26px;
		font-weight: 500;
		text-align: center;
	}

	input {
		flex: 1;
		min-width: 0;
		height: 44px;
		margin: 0;
		appearance: none;
		background: none;
		cursor: pointer;
		touch-action: pan-y;
	}

	input::-webkit-slider-runnable-track {
		height: 6px;
		border-radius: 3px;
		background: linear-gradient(to left, var(--brand) var(--filled), var(--line) var(--filled));
	}

	input::-webkit-slider-thumb {
		appearance: none;
		width: 24px;
		height: 24px;
		margin-top: -9px;
		border: 3px solid var(--bg);
		border-radius: 50%;
		background: var(--brand);
		box-shadow: 0 0 0 1px var(--brand);
	}

	input::-moz-range-track {
		height: 6px;
		border-radius: 3px;
		background: var(--line);
	}

	input::-moz-range-progress {
		height: 6px;
		border-radius: 3px;
		background: var(--brand);
	}

	input::-moz-range-thumb {
		width: 19px;
		height: 19px;
		border: 3px solid var(--bg);
		border-radius: 50%;
		background: var(--brand);
		box-shadow: 0 0 0 1px var(--brand);
	}

	/* A phone is always narrower than the text */
	@media (max-width: 760px) {
		.width {
			display: none;
		}
	}

	@media (max-width: 380px) {
		button {
			padding: 0 2px;
			font-size: 14.5px;
		}
	}
</style>
