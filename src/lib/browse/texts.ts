import { error } from '@sveltejs/kit';
import { browser } from '$app/env';
import type { TextRow, VolumeIndex } from '../types.ts';

type Fetch = typeof fetch;

async function getJson<T>(fetch: Fetch, url: string): Promise<T> {
	const response = await fetch(url);
	if (!response.ok) error(response.status, `${url}: ${response.status}`);
	return response.json();
}

/**
 * Texts of one volume, fetched as they are read and kept, so that going back to a page
 * is instant and the next pages can be fetched ahead.
 */
export class VolumeTexts {
	readonly index: VolumeIndex;
	#rows = new Map<number, TextRow>();
	#pages = new Map<number, Promise<void>>();
	#books = new Map<number, Promise<TextRow[]>>();

	constructor(index: VolumeIndex) {
		this.index = index;
	}

	get rows(): TextRow[] {
		return [...this.#rows.values()];
	}

	/** Makes sure the texts of pages from..to are here, with one request for the missing ones. */
	async ensurePages(fetch: Fetch, from: number, to: number): Promise<void> {
		const { id, firstPage, lastPage } = this.index;
		if (firstPage === null || lastPage === null) return;
		const wanted: number[] = [];
		for (let page = Math.max(from, firstPage); page <= Math.min(to, lastPage); page += 1) {
			wanted.push(page);
		}
		const missing = wanted.filter((page) => !this.#pages.has(page));
		if (missing.length) {
			const request = getJson<TextRow[]>(
				fetch,
				`/api/browse/${id}/pages?from=${missing[0]}&to=${missing.at(-1)}`
			).then((rows) => rows.forEach((row) => this.#rows.set(row.hadith_id, row)));
			for (const page of missing) this.#pages.set(page, request);
			request.catch(() => missing.forEach((page) => this.#pages.delete(page)));
		}
		await Promise.all(wanted.map((page) => this.#pages.get(page)));
	}

	book(fetch: Fetch, bookId: number): Promise<TextRow[]> {
		let request = this.#books.get(bookId);
		if (!request) {
			request = getJson<TextRow[]>(fetch, `/api/browse/${this.index.id}/books/${bookId}`);
			this.#books.set(bookId, request);
			request.catch(() => this.#books.delete(bookId));
		}
		return request;
	}
}

const volumes = new Map<number, Promise<VolumeTexts>>();

/** In the browser a volume is kept while the site is open. The server starts afresh each time. */
export function openVolume(fetch: Fetch, volumeId: number): Promise<VolumeTexts> {
	const kept = volumes.get(volumeId);
	if (kept) return kept;
	const opened = getJson<VolumeIndex>(fetch, `/api/browse/${volumeId}`).then(
		(index) => new VolumeTexts(index)
	);
	if (browser) {
		volumes.set(volumeId, opened);
		opened.catch(() => volumes.delete(volumeId));
	}
	return opened;
}
