import { version } from '$app/env';
import type { PrintedPage, ReaderBook, WholeHadith } from './types.ts';

/**
 * The browser may keep an answer for a day. The version of the site in the address
 * stops an updated site from reading what the one before it left there.
 */
const ofThisVersion = (url: string) => `${url}${url.includes('?') ? '&' : '?'}v=${version}`;

export async function getJson<T>(url: string, signal?: AbortSignal): Promise<T> {
	const response = await fetch(ofThisVersion(url), { signal });
	if (!response.ok) throw new Error(`${url}: ${response.status}`);
	return response.json();
}

/** Keeps what was fetched while the site is open. A failed request is forgotten, to be tried again. */
function keep<T>(url: (id: number | string) => string) {
	const kept = new Map<number | string, Promise<T>>();
	return (id: number | string): Promise<T> => {
		let request = kept.get(id);
		if (!request) {
			request = getJson<T>(url(id));
			kept.set(id, request);
			request.catch(() => kept.delete(id));
		}
		return request;
	};
}

export const getBook = keep<ReaderBook>((id) => `/api/books/${id}`);
export const getHadith = keep<WholeHadith>((id) => `/api/hadith/${id}`);
export const getPrintedPage = keep<PrintedPage>((page) => `/api/pages/${page}`);
