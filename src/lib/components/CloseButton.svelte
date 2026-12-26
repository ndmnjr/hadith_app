<script lang="ts">
	import Icon from './Icon.svelte';

	let { id, onclick }: { id?: string; onclick: () => void } = $props();
</script>

<button {id} data-close aria-label="إغلاق" {onclick}><Icon name="close" size={20} /></button>
