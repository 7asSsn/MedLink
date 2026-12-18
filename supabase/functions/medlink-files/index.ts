import { createRemoteJWKSet, jwtVerify } from 'npm:jose@6.3.1';
import { createClient } from 'npm:@supabase/supabase-js@2.120.1';
import { handle } from './handler.mjs';

const project = 'medlink-staging-a90e4b';
const keys = createRemoteJWKSet(new URL('https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com'));
const client = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
  auth: { persistSession: false, autoRefreshToken: false }
});
const verify = async (token: string) => (await jwtVerify(token, keys, {
  algorithms: ['RS256'], issuer: 'https://securetoken.google.com/' + project,
  audience: project, requiredClaims: ['exp', 'iat', 'sub'], maxTokenAge: '1h'
})).payload;

Deno.serve(req => handle(req, verify, client.storage.from('medlink-private')));
