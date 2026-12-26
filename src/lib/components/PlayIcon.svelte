<script lang="ts">
	import { player } from '#lib/audio/player.svelte.ts';

	let { size = 26 }: { size?: number } = $props();
</script>

<svg width={size} height={size} viewBox="0 0 26 26" fill="currentColor" aria-hidden="true"
	><path d={player.playing ? 'M6 4h5v18H6zM15 4h5v18h-5z' : 'M8 4l14 9-14 9z'} /></svg
>
