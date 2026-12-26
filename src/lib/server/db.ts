import { createClient } from '@supabase/supabase-js';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '$app/env/private';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
	auth: { persistSession: false, autoRefreshToken: false }
});

/** The API returns at most this many rows at a time. */
const PAGE = 1000;

/** The part of a query builder that is used here. The rows are typed by whoever asks for them. */
interface Query {
	order(column: string): Query;
	range(
		from: number,
		to: number
	): PromiseLike<{ data: unknown[] | null; count: number | null; error: { message: string } | null }>;
}

/**
 * All rows of a query, however many they are.
 * `order` must single out every row, or a row could be repeated in the next page and another lost.
 */
export async function selectAll<Row>(build: () => unknown, order: string[]): Promise<Row[]> {
	const page = async (from: number) => {
		const query = order.reduce((q, column) => q.order(column), build() as Query);
		const { data, count, error } = await query.range(from, from + PAGE - 1);
		if (error) throw new Error(error.message);
		return { rows: (data ?? []) as Row[], count: count ?? 0 };
	};
	const { rows, count } = await page(0);
	const rest = await Promise.all(
		Array.from({ length: Math.max(0, Math.ceil(count / PAGE) - 1) }, (_, i) => page((i + 1) * PAGE))
	);
	return rows.concat(...rest.map((next) => next.rows));
}

/** `select` that also asks for the number of rows, which selectAll needs. */
export const from = (table: string, columns: string) =>
	supabase.from(table).select(columns, { count: 'exact' });
