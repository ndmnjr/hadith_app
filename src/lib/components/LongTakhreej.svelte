<script lang="ts">
	import { display } from '#lib/display.svelte.ts';
	import { keepPlace } from '#lib/ui.svelte.ts';
</script>

<label class="sw"
	>تخريج الحاشية المطوّل<input
		type="checkbox"
		role="switch"
		checked={display.all.takhreej === 'long'}
		onchange={({ currentTarget }) =>
			keepPlace(() => display.set({ takhreej: currentTarget.checked ? 'long' : 'short' }))}
	/></label
>
