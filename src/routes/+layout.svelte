<script lang="ts">
	import 'bootstrap/dist/css/bootstrap.rtl.min.css';
	import '../app.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

{@render children()}
