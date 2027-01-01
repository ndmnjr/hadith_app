import type {
	ListResults,
	MusnadResults,
	NarratorName,
	NarratorResults,
	SearchResults,
	SearchTab
} from '../types.ts';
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
