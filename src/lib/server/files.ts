import { FILES_URL, SUPABASE_URL } from '$app/env/private';

const STORAGE = `${SUPABASE_URL}/storage/v1/object/public`;

/**
 * The address of an audio file or a page image. The database keeps the addresses of Supabase
 * Storage; with FILES_URL the same paths are read from a copy of the files somewhere else.
 */
export const fileUrl = (address: string) =>
	FILES_URL && address.startsWith(`${STORAGE}/`)
		? FILES_URL + address.slice(STORAGE.length)
		: address;

export const pageImageUrl = (path: string) => fileUrl(`${STORAGE}/book-pages/${path}`);
