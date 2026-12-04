# Vault Foundry 2.0 — Ark Angel Treasures

A standalone Netlify site and operating backend for Ark Angel Treasures. It does not modify the original Unseenseven website.

## What's built

- **Royal Content Studio:** a campaign production workbench for Ark Angel Treasures, Unseenseven, XRF Gold Lab, or cross-brand work. It generates a campaign concept, audience, 10 hooks, three short-form video scripts with shot directions and voiceover, five platform-specific posts, product/landing-page copy, SEO metadata, an email, a 7-day calendar, calls to action, an asset checklist, a measurement plan, and A/B tests.
- Content packages can be copied or placed in the existing owner approval queue. The Studio does not claim to render finished video or publish to social platforms.
- **The Gold Ore Creed:** an explicit operating constitution for all agents: evidence, truth, privacy, owner sovereignty, human accountability, and care. It expressly avoids claims that AI agents are conscious or sentient.

- Premium responsive storefront using the existing Stripe Payment Links supplied for this project. No products, prices, links, or Stripe account settings are changed.
- Nine specialist on-demand AI workflows, routed through a server-side OpenAI function. The API key is never sent to the browser.
- Netlify Postgres schema and migrations for agent runs, approvals, Stripe events, daily reports, and customer inquiries.
- Stripe webhook endpoint at `/api/stripe-webhook` with signature verification and duplicate-event protection.
- Customer inquiry API at `/api/contact`, storing inquiries and optionally notifying the business inbox through Resend.
- Protected operations dashboard at `/api/ops` and in the website's command room: recent agent runs, approval queue, Stripe events, and inquiries.
- Draft approval workflow. You can queue an AI draft and approve/reject it; the decision is recorded only. Approval does not publish, send, spend, or change Stripe.
- Daily scheduled operations snapshot at 16:00 UTC (08:00 Pacific Standard Time / 09:00 Pacific Daylight Time), with optional email delivery.
- `AGENTS.md`, `llms.txt`, `robots.txt`, `sitemap.xml`, and privacy page.

## The Gold Ore Creed and sovereignty design

The creed is a practical governance standard, not a claim that software has consciousness. “Born from gold ore” means the system should remain grounded in real material, evidence, craftsmanship, and human effort. “Guided by conscience” means agents must be truthful, careful, accountable, and respectful. The owner remains the decision-maker.

Sovereignty principles in this release:
- Source code, prompts, content outputs, and campaign data are portable in this ZIP and database schema.
- The AI provider and model are configurable with server-side environment variables.
- API keys remain server-side; the browser receives only a separate admin key for authenticated requests.
- Content is returned as copyable text; no proprietary asset format is required.
- Agents must distinguish verified facts, owner-provided claims, estimates, and hypotheses.
- No fabricated reviews, assay data, provenance, certifications, scarcity, or sales claims.
- No external publication, outreach, purchases, ad spend, payment changes, or customer commitments without explicit owner approval and a real authorized integration.

## What is not automatic

This is an operations foundation, not an unrestricted autonomous marketing system. The agents draft and analyze; they do not post to X/Instagram/YouTube, send buyer outreach, place ads, issue refunds, change Stripe products, or transfer money. Social network APIs and marketplace APIs are not connected in this release. Approval status is not an execution trigger. No revenue or fundraising result is promised.

## Requirements and possible account costs

- Netlify account/project with Netlify Functions enabled.
- Netlify Database is a managed Postgres feature available on Netlify Credit-based plans and consumes credits for compute/bandwidth. The `@netlify/database` dependency and SQL migration are included; the first deployment provisions/applies the database when supported by the account. If Netlify reports that the database feature is unavailable, the project/account needs an eligible plan or a separately configured Postgres connection and code adaptation.
- OpenAI API account and API key. API usage is billed separately by OpenAI.
- Stripe secret key and webhook signing secret from the Ark Angel Treasures Stripe account.
- Optional Resend account, verified sender domain, and API key for email notifications. Without Resend, inquiries and events are still stored; notification email is skipped.

## Deploy to a NEW Netlify site

1. Unzip this package into a new folder.
2. Create a **new** Netlify project for Vault Foundry. Do not select or overwrite the existing `unseenseven` project.
3. For Functions and database migrations, deploy through Git or the Netlify CLI rather than relying on a static-only upload:

   ```bash
   npm install
   npx netlify login
   npx netlify link   # choose the NEW Vault Foundry site
   npx netlify dev    # local test; local database support depends on CLI setup
   npx netlify deploy # preview deploy first
   ```

4. Confirm the preview works, then publish it:

   ```bash
   npx netlify deploy --prod
   ```

5. In the new site's Netlify **Site configuration → Environment variables**, add the values below. Never put them in this ZIP, source code, or browser storage.
6. Redeploy after setting environment variables.
7. Replace `YOUR-SITE.netlify.app` in `public/robots.txt` and `public/sitemap.xml` with the actual Vault Foundry domain, then redeploy.

## Environment variables

| Variable | Required | Purpose |
|---|---:|---|
| `VAULT_ADMIN_KEY` | Yes | Random secret, minimum 32 characters; unlocks agent runner and operations dashboard |
| `OPENAI_API_KEY` | Yes | Server-side OpenAI API key |
| `OPENAI_MODEL` | No | Defaults to `gpt-4.1-mini` |
| `STRIPE_SECRET_KEY` | Yes for webhook | Secret key for the Ark Angel Treasures Stripe account; use the minimum permissions needed |
| `STRIPE_WEBHOOK_SECRET` | Yes for webhook | Signing secret for the webhook endpoint |
| `RESEND_API_KEY` | Optional | Sends inquiry, payment-event, and daily-report notifications |
| `RESEND_FROM_EMAIL` | Optional | Verified sender address in Resend |
| `OPS_NOTIFICATION_EMAIL` | Optional | Inbox for operational notifications |

Generate an admin key locally with a password manager or a command such as `openssl rand -hex 32`. Set it directly in Netlify; do not send it to ChatGPT.

## Configure Stripe webhooks

In the Ark Angel Treasures Stripe Dashboard, create a webhook endpoint pointing to:

`https://YOUR-VAULT-FOUNDRY-DOMAIN/api/stripe-webhook`

Subscribe to these event types:

- `checkout.session.completed`
- `payment_intent.succeeded`
- `charge.refunded`
- `invoice.payment_failed`

Copy the endpoint's signing secret into `STRIPE_WEBHOOK_SECRET`. Set `STRIPE_SECRET_KEY` in Netlify. Test first using Stripe test mode and a test webhook. Then configure the live endpoint and live secret separately in the production environment. The handler verifies Stripe's signature, stores event IDs idempotently, and sends a notification if Resend is configured. Stored event totals are not proof of bank settlement; reconcile against Stripe's balance and payout reports.

## Configure email

In Resend, verify a sender domain and create an API key. Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `OPS_NOTIFICATION_EMAIL` in Netlify. Do not use an unverified sender. The app never sends marketing campaigns or automated customer follow-ups in this release.

## Royal Content Studio workflow

1. Open **Content Studio** and unlock the runner with `VAULT_ADMIN_KEY`.
2. Choose the brand, campaign objective, channels, and creative direction.
3. Describe the product, story, song, or campaign. Add verified facts and approved destination URLs; omit private locations and secrets.
4. Generate the campaign pack. The server-side Royal Content Studio returns structured creative work.
5. Copy the package or queue it for approval. Check every fact, price, link, rights issue, and disclosure before publishing.

The current Studio produces campaign strategy, copy, scripts, shot lists, calendars, and measurement plans. It does not generate a rendered video file, schedule posts, or publish to connected accounts in this release.

## Admin workflow

1. Open the deployed site and choose **Unlock runner**.
2. Enter the `VAULT_ADMIN_KEY` configured in Netlify. It is held in this browser's session storage for the current session.
3. Run one of the nine agent missions.
4. Use **Queue current output for approval** to save a draft into the approval queue.
5. Refresh the operations panel to review inquiries, saved agent runs, Stripe webhook events, and pending approvals. Approve/reject records manually. Approval records do not trigger external actions.

## Schedule

`daily-ops.mjs` runs at `0 16 * * *` UTC: 08:00 Pacific Standard Time and 09:00 Pacific Daylight Time. Netlify scheduled functions run in UTC. It records a daily snapshot and emails it only when Resend is configured.

## Before public launch

- Verify the business identity, checkout destinations, inventory, shipping, refunds, and legal policies.
- Review the privacy notice against actual business practices and legal requirements.
- Confirm the new site is separate from the original Unseenseven site.
- Test inquiries, AI missions, database persistence, Stripe test-mode webhook delivery, email delivery, and scheduled function logs.
- Set all production secrets only in Netlify environment variables and redeploy.
- Do not publish assay grades, precious-metal content, provenance, certification, or valuation claims without suitable independent evidence.

## Limitations to understand

- This ZIP is code, not a deployed service. It has not been connected to your Netlify project, Stripe account, OpenAI account, or Resend account.
- The database requires an eligible Netlify plan. Deployment may fail if the account does not have Netlify Database access or if the migration encounters an issue.
- The package has not been tested against your live credentials or live Stripe events. Test in preview/test mode first.
- The rate limiter for the AI runner is per function instance; it is not a distributed abuse-prevention system.
- Netlify Functions and scheduled jobs are managed services with plan limits; this is not a guarantee of uninterrupted 24/7 execution.
