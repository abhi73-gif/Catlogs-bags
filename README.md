# Novelty & Quality | Cloudflare Workers + Supabase

This standalone build replaces the original Sites login, D1 and R2. No Cloudflare R2 activation required. It starts with 29 sample entries. It does not export existing hosted records, accounts or media.

1. Create a new project at https://supabase.com/dashboard . In SQL Editor, run setup.sql. Verify public.nq_catalog has one row and Storage has a private nq-catalog bucket. Keep the Data API enabled. Use a fresh project without broad Storage policies.
2. Under Authentication > Users create your own email/password user and confirm the email. Copy the user's UUID. Disable open signups. There is no first-user claim.
3. Extract the ZIP. Replace the old repository contents on a separate branch with this entire project, including package-lock.json and public. Do not merge old vite.config.ts or old app routes back in. In wrangler.jsonc, change novelty-quality to your existing Cloudflare Worker name if different.
4. Workers Builds commands are npm run build and npx wrangler deploy. Node 24 recommended. In Cloudflare Worker Settings > Variables and Secrets add the following runtime values, then redeploy. Build variables alone are insufficient.
   - SUPABASE_URL = https://YOUR_PROJECT_REF.supabase.co (project URL)
   - SUPABASE_PUBLISHABLE_KEY = sb_publishable_... (Supabase Settings > API Keys)
   - SUPABASE_SECRET_KEY = sb_secret_... (encrypted Worker secret, server only)
   - ADMIN_USER_ID = UUID from step 2

Never put the secret key or password in GitHub, a browser bundle, screenshots or chat. The secret key has elevated access. Restrict login attempts with Cloudflare rate limiting on POST /api/catalog?login before public launch.
5. Open /api/catalog on the live domain. Expect JSON and admin false when signed out. A 503 means check runtime variables, SQL and API permissions. Open /#admin and sign in, add a test item with a photo, save, refresh, sign out and check in a private window. Confirm hidden rates stay hidden. Sessions last up to one hour. Sign in again after expiry. Unsubmitted uploads may require manual cleanup in Storage.
6. Optional checks after npm ci: node test.cjs (mock services), npx tsc --noEmit, npm run build, npx wrangler deploy --dry-run.
