<script lang="ts">
	import { ui } from '#lib/ui.svelte.ts';
	import DisplayOptions from './DisplayOptions.svelte';
	import HelpPanel from './HelpPanel.svelte';
	import MarksPanel from './MarksPanel.svelte';
	import Popup from './Popup.svelte';
	import SiteLinks from './SiteLinks.svelte';
</script>

<Popup name="display" title="العرض"><DisplayOptions /></Popup>
<Popup name="menu" title="القائمة">
	<nav>
		<SiteLinks />
		<button class="mh" onclick={() => ui.toggle('help', true)}>معنى الألوان والأقواس</button>
	</nav>
</Popup>
<Popup name="help" title="معنى الألوان والأقواس"><HelpPanel /></Popup>
<Popup name="marks" title="علاماتي"><MarksPanel /></Popup>
