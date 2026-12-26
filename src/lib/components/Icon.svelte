<script lang="ts">
	import { icons, type IconName } from '#lib/icons.ts';

	interface Props {
		name: IconName;
		size?: number;
		width?: number;
	}
	let { name, size = 24, width }: Props = $props();
	const icon: { d: string; width?: number } = $derived(icons[name]);
</script>

<svg
	width={size}
	height={size}
	viewBox="0 0 24 24"
	fill="none"
	stroke="currentColor"
	stroke-width={width ?? icon.width ?? 1.9}
	stroke-linecap="round"
	stroke-linejoin="round"
	aria-hidden="true"
>
	<path d={icon.d} />
</svg>
