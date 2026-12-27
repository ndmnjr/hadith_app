import type { Handle } from '@sveltejs/kit/hooks';

/** Addresses of the older sites, which are in bookmarks and messages, and where each one is now */
function newAddress({ pathname, search, searchParams }: URL): string | undefined {
	const path = pathname.replace(/\.html$/, '');
	if (path === '/hadith') {
		const id = searchParams.get('id');
		return id ? `/h/${id}` : '/';
	}
	if (path === '/browse') {
		const page = searchParams.get('page');
		return searchParams.get('volume') === '1' ? `/read?volume=1&page=${page ?? 5}` : '/';
	}
	if (path === '/index') return '/';
	return path === pathname ? undefined : path + search;
}

export const handle: Handle = ({ event, resolve }) => {
	const location = newAddress(event.url);
	return location
		? new Response(null, { status: 308, headers: { location } })
		: resolve(event);
};
