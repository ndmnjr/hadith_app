import type { Handle } from '@sveltejs/kit/hooks';

/** Links to the pages of the older site ended in .html; they now go to the same page here. */
export const handle: Handle = ({ event, resolve }) => {
	const old = /^\/([a-z-]+)\.html$/.exec(event.url.pathname);
	if (old) {
		const path = old[1] === 'index' ? '/' : `/${old[1]}`;
		return new Response(null, { status: 308, headers: { location: path + event.url.search } });
	}
	return resolve(event);
};
