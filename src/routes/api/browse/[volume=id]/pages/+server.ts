import { error } from '@sveltejs/kit';
import { getPageTexts } from '#lib/server/browse.ts';

const MAX_PAGES = 10;

export async function GET({ params, url }) {
	const from = Number(url.searchParams.get('from'));
	const to = Number(url.searchParams.get('to'));
	if (!Number.isInteger(from) || !Number.isInteger(to) || to < from || to - from >= MAX_PAGES) {
		error(400, 'أرقام الصفحات غير صحيحة');
	}
	return Response.json(await getPageTexts(params.volume, from, to));
}
