import { musnadPageSize, pageAfter } from '../page-sizes.ts';
import type {
	ListResults,
	MusnadResults,
	NarratorName,
	NarratorResults,
	SearchResults,
	SearchTab
} from '../types.ts';
import { pageSize } from './page-size.svelte.ts';
import { Tool } from './tool.svelte.ts';

class SearchTool extends Tool<SearchResults> {
	query = $state('');
	tab = $state<SearchTab>('all');
	page = $state(1);

	constructor() {
		super(() => (this.page = 1));
	}
	/** A new query shows all kinds again */
	ask(query: string) {
		this.query = query;
		this.show('all');
	}
	show(tab: SearchTab) {
		this.tab = tab;
		this.page = 1;
	}
}

class IndexTool extends Tool<ListResults> {
	page = $state(1);
	/** Whether the parts of narrations are in the results and in the exported files */
	parts = $state(true);

	showParts(parts: boolean) {
		this.parts = parts;
		this.page = 1;
	}

	constructor() {
		super(() => (this.page = 1));
	}
}

class NarratorsTool extends Tool<NarratorName[] | NarratorResults[]> {
	order = $state<'count' | 'name'>('count');
	/** Page of each chosen narrator */
	pages = $state<Record<number, number>>({});
	/** Whether long biographies are shown in full */
	wholeBio = $state(false);

	constructor() {
		super(() => (this.pages = {}));
	}
}

class MusnadTool extends Tool<MusnadResults> {
	/** Narrators with this number of hadiths */
	hadiths = $state(1);
	page = $state(1);

	constructor() {
		super(() => (this.page = 1));
	}
}

export const searchTool = new SearchTool();
export const indexTool = new IndexTool();
export const narratorsTool = new NarratorsTool();
export const musnadTool = new MusnadTool();

/** Changes how many results a page has. Every list stays at the first result of its open page. */
export function setPageSize(size: number) {
	const before = pageSize.value;
	pageSize.value = size;
	const after = (page: number) => pageAfter(page, before, size);
	searchTool.page = after(searchTool.page);
	indexTool.page = after(indexTool.page);
	for (const [id, page] of Object.entries(narratorsTool.pages)) {
		narratorsTool.pages[Number(id)] = after(page);
	}
	const hadiths = musnadTool.results?.hadiths ?? musnadTool.hadiths;
	musnadTool.page = pageAfter(
		musnadTool.page,
		musnadPageSize(before, hadiths),
		musnadPageSize(size, hadiths)
	);
}
