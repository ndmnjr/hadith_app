import { defineEnvVars } from '@sveltejs/kit/env';

// Read when the site starts, on the server only. The same names are set in Vercel and in .env.
export const variables = defineEnvVars({
	SUPABASE_URL: { description: 'https://<project>.supabase.co' },
	SUPABASE_ANON_KEY: { description: 'Public key: it can only read' },
	SHOW_UNFINISHED: {
		description: 'true opens the volumes that are not finished; otherwise they are «قريبًا»',
		schema: (value) => value === 'true'
	}
});
