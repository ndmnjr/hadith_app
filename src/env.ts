import { defineEnvVars } from '@sveltejs/kit/env';

// Missing values do not stop the build. Pages that read data fail until they are set.
const optional = (value: string | undefined) => value || 'http://missing.invalid';

// Read when the site starts, on the server only. The same names are set in Vercel and in .env.
export const variables = defineEnvVars({
	SUPABASE_URL: { description: 'https://<project>.supabase.co', schema: optional },
	SUPABASE_ANON_KEY: { description: 'Public key: it can only read', schema: optional }
});
