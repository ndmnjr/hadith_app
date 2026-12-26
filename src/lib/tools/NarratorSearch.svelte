<script lang="ts">
	import { tick } from 'svelte';
	import { getJson } from '#lib/api.ts';
	import { bareText } from '#lib/arabic.ts';

	interface Suggestion {
		id: number;
		name: string;
		aliases: string[];
	}
	let { onchoose }: { onchoose: (id: number) => void } = $props();

	let query = $state('');
	let names = $state.raw<Suggestion[] | null>(null);
	let input: HTMLInputElement;
	let list = $state<HTMLElement>();

	$effect(() => {
		if (!bareText(query)) {
			names = null;
			return;
		}
		const request = new AbortController();
		const wait = setTimeout(async () => {
			try {
				names = await getJson(`/api/narrators?q=${encodeURIComponent(query)}`, request.signal);
			} catch (cause) {
				if (!request.signal.aborted) console.error(cause);
			}
		}, 120);
		return () => {
			clearTimeout(wait);
			request.abort();
		};
	});

	const close = () => (names = null);
	function choose(id: number) {
		query = '';
		close();
		onchoose(id);
	}
	function onInputKey(event: KeyboardEvent) {
		if (event.key === 'Escape') close();
		if (!names?.length) return;
		if (event.key === 'Enter') {
			event.preventDefault();
			choose(names[0].id);
		} else if (event.key === 'ArrowDown') {
			event.preventDefault();
			void tick().then(() => list?.querySelector('button')?.focus());
		}
	}
	function onListKey(event: KeyboardEvent) {
		const button = event.target as HTMLElement;
		const next =
			event.key === 'ArrowDown'
				? button.nextElementSibling
				: event.key === 'ArrowUp'
					? button.previousElementSibling
					: null;
		if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
		event.preventDefault();
		((next as HTMLElement | null) ?? input).focus();
	}
</script>

<svelte:document
	onclick={(event) => {
		if (!(event.target as Element).closest('#rf')) close();
	}}
/>

<div class="ask" id="rf">
	<label for="ri">اسم الراوي أو كنيته</label>
	<div>
		<input
			id="ri"
			type="search"
			placeholder="مثال: ابن عمر"
			autocomplete="off"
			role="combobox"
			aria-expanded={!!names}
			aria-controls="rs"
			bind:this={input}
			bind:value={query}
			onkeydown={onInputKey}
		/>
	</div>
	<div id="rs" role="listbox" tabindex="-1" hidden={!names} bind:this={list} onkeydown={onListKey}>
		{#each names ?? [] as { id, name, aliases } (id)}
			<button role="option" aria-selected="false" onclick={() => choose(id)}
				><b>{name}</b><span>{aliases.join('، ')}</span></button
			>
		{:else}
			<p>لا يوجد راوٍ بهذا الاسم.</p>
		{/each}
	</div>
</div>
