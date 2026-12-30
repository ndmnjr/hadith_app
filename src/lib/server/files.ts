import { FILES_URL, SUPABASE_URL } from '$app/env/private';
import { addressIn } from '../file-address.ts';

const STORAGE = `${SUPABASE_URL}/storage/v1/object/public`;

/**
 * The address of an audio file or a page image, from its path or from its full address in
 * Supabase Storage. With FILES_URL the files are read from a copy with the same paths.
 */
export const fileUrl = (file: string) => addressIn(file, STORAGE, FILES_URL);

export const pageImageUrl = (path: string) => fileUrl(`book-pages/${path}`);
