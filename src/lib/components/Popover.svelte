<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		id: string;
		title: string;
		/** On phones a panel rises from the bottom, or drops from the top bar. */
		from?: 'bottom' | 'top';
		onclose: () => void;
		children: Snippet;
	}

	let { id, title, from = 'bottom', onclose, children }: Props = $props();

	/** The keyboard moves into the panel, and goes back to its button when the panel closes. */
	function focusInside(panel: HTMLElement) {
		const opener = document.activeElement;
		panel.focus({ preventScroll: true });
		return () => {
			const lost = document.activeElement === document.body || panel.contains(document.activeElement);
			if (lost && opener instanceof HTMLElement) opener.focus({ preventScroll: true });
		};
	}
</script>

<div
	{id}
	class={['popover-panel', from]}
	role="dialog"
	aria-labelledby="{id}-title"
	tabindex="-1"
	{@attach focusInside}
>
	<div class="head">
		<h2 id="{id}-title">{title}</h2>
		<button type="button" aria-label="إغلاق" onclick={onclose}>
			<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" /></svg>
		</button>
	</div>
	{@render children()}
</div>

<style>
	.popover-panel {
		position: fixed;
		z-index: 40;
		top: calc(var(--bar-height) + 8px);
		left: 20px;
		width: 380px;
		max-height: calc(100dvh - var(--bar-height) - 28px);
		overflow: auto;
		overscroll-behavior: contain;
		padding: 4px 20px 18px;
		background: var(--bg);
		color: var(--ink);
		border: 1px solid var(--line);
		border-radius: 14px;
		box-shadow: 0 16px 48px #0003;
		outline: none;
	}

	.head {
		position: sticky;
		top: -4px;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 10px;
		padding: 12px 0 8px;
		background: inherit;
	}

	h2 {
		margin: 0;
		font-size: 17px;
		font-weight: 600;
	}

	button {
		display: grid;
		place-items: center;
		flex: none;
		width: 44px;
		height: 44px;
		padding: 0;
		border: 0;
		border-radius: 50%;
		background: none;
		color: inherit;
	}

	button:hover {
		background: var(--soft);
	}

	svg {
		width: 20px;
		fill: none;
		stroke: currentColor;
		stroke-width: 2;
		stroke-linecap: round;
	}

	@media (max-width: 760px) {
		.popover-panel {
			inset-inline: 0;
			width: auto;
		}

		.bottom {
			top: auto;
			bottom: 0;
			max-height: 58dvh;
			border-width: 1px 0 0;
			border-radius: 18px 18px 0 0;
			padding-bottom: max(18px, env(safe-area-inset-bottom));
		}

		.top {
			top: var(--bar-height);
			max-height: calc(100dvh - var(--bar-height));
			border-width: 0 0 1px;
			border-radius: 0 0 18px 18px;
		}
	}
</style>
