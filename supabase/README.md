# Optional staging file storage

Use synthetic data only. Firebase still handles identity and Firestore profiles. Switching providers does not migrate files. Leave VITE_SUPABASE_PROJECT_REF unset for Firebase Storage.

1. Create a dedicated Supabase staging project. Run setup.sql once in its SQL editor. Check that medlink-private is private.
2. For MedLink-Staging (Ireland), from the repository root, authenticate with Supabase CLI 3.7.0 and run `npx --offline supabase functions deploy medlink-files --remote=pdcwidieiywfgxmboevk --use-api --no-verify-jwt --yes`. Keep config.toml in place. The function verifies Firebase tokens itself. Never put a service role key or database password in the frontend.
3. Set `VITE_SUPABASE_PROJECT_REF=pdcwidieiywfgxmboevk` in the staging build environment. Rebuild the frontend and deploy only to medlink-staging-a90e4b.web.app. Emulator and Pages previews bypass this integration.
4. With two verified test accounts, upload a JPEG and an Arabic-named PDF. Reload on another device, verify their contents and delete them. Confirm the second account cannot list or read the first account's files. Check NFC sharing remains unchanged. Unset the variable and rebuild to roll back. Remove any test objects separately.

Run `node --test supabase/functions/medlink-files/handler.test.mjs` for isolated handler tests. These use mock claims and storage. Run `deno check supabase/functions/medlink-files/index.ts` to verify imports and types.
