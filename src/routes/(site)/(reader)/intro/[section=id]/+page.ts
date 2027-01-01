import { redirect } from '@sveltejs/kit';

/** Links from when only the first volume had an introduction */
export function load({ params }) {
	redirect(308, `/intro/1/${params.section}`);
}
