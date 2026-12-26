<script lang="ts">
	import { turning } from '#lib/reader/turning.svelte.ts';
	import Icon from './Icon.svelte';
</script>

<div class="fl" role="group" aria-label="تقليب الصفحات">
	<button
		id="flR"
		hidden={turning.previous.disabled}
		title={turning.previous.label}
		aria-label={turning.previous.label}
		onclick={() => turning.previous.go()}><Icon name="back" width={2.2} /></button
	>
	<button
		id="flL"
		hidden={turning.next.disabled}
		title={turning.next.label}
		aria-label={turning.next.label}
		onclick={() => turning.next.go()}><Icon name="forward" width={2.2} /></button
	>
</div>
