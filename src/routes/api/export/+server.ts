import { error } from '@sveltejs/kit';
import { cached, filtersOf, numbers, withParts } from '#lib/server/api.ts';
import { exportRows, type ExportRequest } from '#lib/server/search.ts';

export async function GET({ url }) {
	const requests: Record<string, ExportRequest> = {
		search: { kind: 'search', query: (url.searchParams.get('q') ?? '').slice(0, 300) },
		index: { kind: 'index', parts: withParts(url) },
		narrators: { kind: 'narrators', ids: numbers(url, 'id') },
		musnad: { kind: 'musnad', hadiths: numbers(url, 'hadiths')[0] ?? 1 }
	};
	const request = requests[url.searchParams.get('kind') ?? ''];
	if (!request) error(400);
	return cached(await exportRows(request, filtersOf(url)));
}
