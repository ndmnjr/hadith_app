<script lang="ts">
	import { ui, type RouteName } from '#lib/ui.svelte.ts';

	const LINKS: [href: string, name: string, routes: RouteName[]][] = [
		['/', 'الكتب', ['home', 'read', 'ch', 'intro']],
		['/search', 'البحث', ['search']],
		['/hadith-index', 'فهرس الأطراف', ['atraf']],
		['/narrators', 'الرواة', ['rawis']],
		['/musnad', 'مسند الرواة', ['musnad']],
		['/about', 'اعرف أكثر', ['about']]
	];
</script>

{#each LINKS as [href, name, routes] (href)}
	<a {href} aria-current={routes.includes(ui.route) ? 'page' : undefined}>{name}</a>
{/each}
