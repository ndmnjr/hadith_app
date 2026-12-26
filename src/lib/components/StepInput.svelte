<script lang="ts">
	import { ar, toNumber } from '#lib/arabic.ts';

	interface Props {
		label: string;
		/** 0 is without end */
		value: number;
		onchange: (value: number) => void;
	}
	let { label, value, onchange }: Props = $props();

	function oninput(event: Event & { currentTarget: HTMLInputElement }) {
		const input = event.currentTarget;
		const number = toNumber(input.value.replace(/[^\d٠-٩]/g, ''));
		input.value = number ? ar(number) : '';
		onchange(number || 1);
	}
	const by = (step: number) => onchange(value ? Math.min(999, Math.max(1, value + step)) : 1);
</script>

<div class="step">
	<button type="button" aria-label="أقل" onclick={() => by(-1)}>−</button>
	<input
		inputmode="numeric"
		autocomplete="off"
		maxlength="3"
		aria-label={label}
		value={value ? ar(value) : ''}
		{oninput}
		onfocus={(event) => event.currentTarget.select()}
		onblur={(event) => (event.currentTarget.value = value ? ar(value) : '')}
		onkeydown={(event) => event.key === 'Enter' && event.currentTarget.blur()}
	/>
	<button type="button" aria-label="أكثر" onclick={() => by(1)}>+</button>
</div>
