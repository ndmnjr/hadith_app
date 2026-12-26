<script lang="ts">
	import FloatingArrows from '#lib/components/FloatingArrows.svelte';
	import IndexPanel from '#lib/components/IndexPanel.svelte';
	import StudyPanel from '#lib/components/StudyPanel.svelte';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<div id="read">
	<IndexPanel />
	{@render children()}
	<FloatingArrows />
	<StudyPanel />
</div>
