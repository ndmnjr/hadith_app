<script lang="ts">
	import { hifz } from '#lib/reader/hifz.svelte.ts';
	import { ui } from '#lib/ui.svelte.ts';
	import Icon from './Icon.svelte';
</script>

<div class="md" role="group" aria-label="أوضاع القراءة">
	<button aria-pressed={hifz.on} onclick={() => hifz.toggle()}
		><Icon name="hide" size={20} />الحفظ</button
	>
	<button aria-pressed={ui.focus} onclick={() => ui.setFocus(!ui.focus)}
		><Icon name="focus" size={20} />التركيز</button
	>
</div>
