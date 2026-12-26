<script lang="ts">
	import '@fontsource/ibm-plex-sans-arabic/arabic-400.css';
	import '@fontsource/ibm-plex-sans-arabic/latin-400.css';
	import '@fontsource/ibm-plex-sans-arabic/arabic-500.css';
	import '@fontsource/ibm-plex-sans-arabic/latin-500.css';
	import '@fontsource/ibm-plex-sans-arabic/arabic-600.css';
	import '@fontsource/ibm-plex-sans-arabic/latin-600.css';
	import '@fontsource/amiri/arabic-400.css';
	import '@fontsource/amiri/latin-400.css';
	import '@fontsource/amiri/arabic-700.css';
	import '@fontsource/amiri/latin-700.css';
	// Kitab has no space of its own: the spaces between the words come from this font.
	import '@fontsource/noto-naskh-arabic/arabic-400.css';
	import '@fontsource/noto-naskh-arabic/latin-400.css';
	import '@fontsource/noto-naskh-arabic/arabic-700.css';
	import '@fontsource/noto-naskh-arabic/latin-700.css';
	import '../site.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
