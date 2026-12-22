# Master prompt: AI app security scanner for Antigravity

Dec 21, 2026 · @Samuel Emmanuel

## How to use this document

This document gives you one master brief for ChatGPT, eight phased build prompts for Antigravity, and the rules that keep the product safe and profitable. The product is a web app where a vibe coder pastes a site URL or a Git repository URL, the app scans it for exposed files and vulnerabilities, and then returns a detailed report with attacker-impact explanations and phased fix prompts. Visitors get 3 tests, then pay $5 or NGN 5,000 per month.

A clickable scaffold of the interface is in the companion design canvas, linked in the last section. Use it as the visual reference for Phase 3.

### The workflow

1. Paste **Prompt 1** (the master brief) into ChatGPT. Ask it to produce the full technical specification: database schema, API routes, job pipeline, scanner modules, report templates and the payment flow.
2. Review the specification. Check it against the product rules and guardrails below, especially ownership verification, the quota logic and the safety limits on the scanner.
3. Open Antigravity and paste the specification as the project brief, then paste **Phase prompts 2 to 9** one at a time, in order. Do not skip ahead. Test each phase against its acceptance criteria before moving on.
4. Run the acceptance tests in the last section before you take real payments.

### Why a phased build

A single giant prompt produces a large codebase nobody has checked. Phases keep every change small enough to test: scaffold, auth and quota, scanner engine, report, fix prompts, payments, hardening, launch. Each phase ends with tests and a short written summary, so you always know what exists and what is missing.

### Decisions already made

| Decision | Choice |
| --- | --- |
| Inputs | Live site URL or Git repository URL |
| Free usage | 3 tests per IP and per user. Test 1 gives the full report. Tests 2 and 3 give a summary only |
| Paid plan | $5 or NGN 5,000 per month for full reports |
| Payment methods | Paystack, Flutterwave, Monnify, PayPal and bank transfer |
| Audience | Vibe coders, beginners and mixed-level developers |
| Output | Findings, exposure details, attacker impact, and a phased fix prompt for each finding |

## Product rules and safety guardrails

A scanner that probes other people’s websites can be abused as a reconnaissance tool. These rules make the product a defensive tool for owners, protect you legally and keep payment providers comfortable. Treat them as requirements, not suggestions, and keep them inside the master brief.

### Scan modes

| Mode | What it does | Verification needed |
| --- | --- | --- |
| Repository scan | Static analysis of source code: secrets, dependency vulnerabilities, insecure patterns, missing access rules. Never runs the code | None for public repos. Private repos need read-only OAuth, which proves access |
| URL scan, passive | Loads the site once like a browser. Reads headers, cookies, TLS, scripts, source maps and keys visible in served JavaScript | None |
| URL scan, active exposure checks | Requests a fixed list of sensitive paths (for example `.env`, `.git/config`, backups, debug and API docs routes) | **Required.** Owner proves control by DNS TXT record, meta tag or a file at `/.well-known/` |

### Hard rules for the scanner

| Rule | Why it matters |
| --- | --- |
| No exploitation. No brute force, credential guessing, injection payloads, load testing or authentication bypass attempts | Keeps the product defensive and legal |
| Never call a provider with a discovered key to test whether it works. Report it as possibly live and tell the owner to rotate it | Using someone’s key is unauthorised access |
| Block SSRF: refuse localhost, private ranges, link-local and cloud metadata addresses. Resolve DNS once and pin the IP for the request | Otherwise users can make your scanner attack your own infrastructure |
| Cap requests per scan (for example 60), one request per second per host, fixed timeouts, stop on repeated 429 or 5xx, send an identifiable User-Agent with a contact URL | Prevents your scanner from harming the target |
| Run repository analysis in a sandbox with no network, CPU, memory and time limits, a read-only mount and no execution of repository code, scripts or install hooks | Hostile repositories are an attack on you |
| Store secrets only as redacted fingerprints (first 4 characters plus a hash), never raw. Never send raw secrets to a language model | A leak of your scan database must not leak customers’ keys |
| Every finding must carry evidence from the scanner: URL and status code, or file path and line. The language model explains and writes fix prompts but may not invent findings | Stops hallucinated reports and false alarms |
| Reports are private to the account that ran the scan. Delete raw evidence after 30 days | Privacy and breach exposure |
| Terms of service require the user to be authorised. Keep an audit log of who scanned what and when. Maintain a denylist for government, banking and major platform domains | Abuse prevention and a paper trail |

### What the report may say about attackers

Each finding explains, in defensive terms, what an attacker could gain: for example reading customer records, taking over accounts, running up bills or defacing the site. It describes the impact and the path in general terms, and it never includes working exploit code, payloads or step-by-step attack instructions. The focus is always the fix.

### Honest positioning

The product is an automated first-pass scanner. It is not a penetration test, a compliance certificate or a guarantee. Say so on the report and the terms page.

## Recommended stack

The stack favours tools you already use (Next.js, Supabase, Paystack, Flutterwave) and splits the app in two: a web app for users and a separate worker for scans. Scans need long run times and sandboxing, which serverless functions handle poorly.

| Layer | Choice | Why |
| --- | --- | --- |
| Web app | Next.js (App Router) with TypeScript, Tailwind CSS and shadcn/ui | Fast to build, strong typing, large ecosystem, works well with AI coding tools |
| Hosting for the web app | Vercel | Simple deploys, preview environments, edge network |
| Database and auth | Supabase Postgres with Row Level Security, email and GitHub or Google sign-in | You know it, RLS protects reports per user, built-in auth |
| Job queue | pg-boss on the same Postgres (or BullMQ with Redis if load grows) | One less service to run, reliable retries |
| Scan worker | Node.js service in Docker on Fly.io, Railway or a VPS, one fresh container per scan | Long-running jobs, isolation, no serverless time limit |
| Sandbox for repository scans | Ephemeral container with no network after clone, read-only filesystem, CPU and memory limits, ideally gVisor or a Firecracker micro-VM | Hostile repositories cannot reach your systems |
| Static analysis | Semgrep (open-source rules), gitleaks for secrets, OSV-Scanner for dependencies | Proven open-source tools that you orchestrate, rather than writing detectors from scratch |
| Exposure probes | Custom Node module using a safe HTTP client, fixed path list, request caps and SSRF protection | Full control over what is requested and how politely |
| Optional browser pass | Headless Chromium through Playwright to capture scripts and source maps of single-page apps | Many AI-built apps render client-side |
| AI layer | Provider-agnostic adapter (OpenAI or Anthropic) with structured JSON output validated by Zod | Explains findings and writes fix prompts without inventing findings |
| Rate limits and quota | Upstash Redis for IP limits, Postgres for per-user and per-target counts | Fast checks plus durable records |
| Payments | Paystack (NGN cards and transfers), Flutterwave, Monnify (Nigerian bank transfer), PayPal (USD), manual bank transfer with admin confirmation | Covers local and international buyers |
| Email | Resend or Postmark | Receipts, verification and reminders |
| Reports | HTML report in the app and PDF export through Playwright | Shareable and printable |
| Quality | Vitest, Playwright end-to-end tests, Sentry, structured logs | Catch regressions in the scanner and the payment flow |

### Alternatives you may hear about

- **Fully serverless scanning.** Cheaper to start but hits time limits and cannot sandbox properly. Avoid for repository scans.
- **A custom detector for every vulnerability.** Slow to build and easy to get wrong. Orchestrate Semgrep, gitleaks and OSV, then add custom rules only for AI-builder patterns such as exposed Supabase keys and missing row-level security.
- **A single large prompt that “scans” by asking a model.** Produces confident but unverified claims. Findings must come from real checks.

### Data model at a glance

`users`, `ip_usage`, `targets` (hashed URL or repo, verification status), `scans` (status, mode, tier of report), `findings` (severity, category, evidence, redacted), `reports`, `fix_phases`, `plans`, `payments`, `subscriptions`, `audit_log`.

## Prompt 1: the master brief for ChatGPT

Paste everything in the box into ChatGPT as one message. Replace the product name if you like. ChatGPT will return the full technical specification that you then take into Antigravity.

```text
ROLE
You are a principal software architect, application security engineer and product designer. Write the complete technical specification for a SaaS web app called "ShieldScan by iamSea AI" (working name). I will build it with the Google Antigravity IDE and an AI coding agent, so every section must be precise enough for an agent to implement without guessing.

PRODUCT
Users paste a live website URL or a Git repository URL. The app scans for publicly exposed files, leaked secrets and vulnerabilities, then produces a detailed report: what is exposed, the evidence, severity, what an attacker could gain from it (explained defensively, no exploit code), and a phased, copy-paste fix prompt for each finding that the user can give to their AI coding tool (Lovable, Bolt, Cursor, Claude Code, Antigravity).

AUDIENCE
Vibe coders, complete beginners and mixed-level developers. Plain English first. Technical detail is one click deeper (Simple view and Technical view toggle). Never assume the user knows security vocabulary.

SCAN MODES
1. Repository scan: static analysis only. Public repos need no verification. Private repos need read-only OAuth. Never execute repository code, install scripts or build steps.
2. URL scan, passive: one browser-like page load. Inspect headers, cookies, TLS, served JavaScript, referenced source maps and keys visible in served code.
3. URL scan, active exposure checks: request a FIXED list of sensitive paths (for example .env, .git/config, backups and archives, debug and API documentation routes, directory listings, CI and IDE folders). Requires proof of ownership first: DNS TXT record, meta tag or a file under /.well-known/. Refuse active checks without it.

NON-NEGOTIABLE SAFETY RULES (put these in the spec as requirements)
- No exploitation: no brute force, credential guessing, injection payloads, load testing or auth bypass attempts.
- Never use a discovered key to call a provider. Report it as possibly live and tell the owner to rotate it.
- SSRF protection: refuse localhost, private ranges, link-local and cloud metadata addresses; resolve DNS once and pin the IP; re-check on redirects.
- Politeness: max 60 requests per scan, 1 request per second per host, fixed timeouts, stop on repeated 429 or 5xx, identifiable User-Agent with a contact URL.
- Repository analysis runs in an ephemeral sandbox: no network after clone, read-only filesystem, CPU, memory and time limits.
- Secrets are stored only as redacted fingerprints (first 4 characters plus a hash). Raw secrets are never stored, logged or sent to a language model.
- Every finding must carry scanner evidence (URL and status code, or file path and line). The language model may explain and write fix prompts but may not invent findings. Add a confidence level: Confirmed, Likely or Possible.
- Reports are private to the account that ran the scan. Delete raw evidence after 30 days.
- Terms require the user to be authorised to scan the target. Keep an audit log. Keep a denylist of government, banking and major platform domains.
- The product is an automated first-pass scanner, not a penetration test or certificate. Say so on every report.

SCANNER CHECK CATALOG (expand with severity, evidence format and false-positive controls)
Exposure checks: EXP-01 .env and config files; EXP-02 .git directory; EXP-03 backups and archives (zip, sql, bak, old); EXP-04 public source maps; EXP-05 debug, admin and API documentation routes; EXP-06 directory listing; EXP-07 CI, IDE and editor folders; EXP-08 package manifests and lockfiles with sensitive info; EXP-09 secrets in served JavaScript.
Transport and browser checks: HDR-01 security headers; HDR-02 cookie flags; HDR-03 CORS misconfiguration; TLS-01 HTTPS and HSTS.
Backend-as-a-service checks (verified owners only, metadata only): SUP-01 public Supabase or Firebase keys and whether row rules appear open. Use zero-row requests such as limit=0 so that no user data is ever read.
Repository checks: REP-S secrets via gitleaks; REP-D vulnerable dependencies via OSV; REP-A insecure code patterns via Semgrep with custom rules for AI-builder mistakes (secret keys with public prefixes, service-role keys in client code, missing row-level security in migrations, routes without auth or ownership checks, string-built SQL, unsafe HTML rendering, CORS wildcard with credentials, webhooks without signature verification, prices or roles accepted from the client, debug flags); REP-C config hygiene (committed .env, missing .gitignore, exposed example credentials).
Severity rubric: Critical (direct data or account takeover or money loss), High, Medium, Low, Info. Define each.

REPORT DESIGN
Full report sections: executive summary (risk score 0 to 100, counts by severity, top 3 risks); findings (ID, title, severity, confidence, where found, redacted evidence, what is exposed, what an attacker could do in general terms, how easy it is, fix summary, fix phase); how findings chain together; fix roadmap by phase; fix prompts; retest instructions; disclaimer.
Summary report (for limited tests): risk score, counts by severity, category names and number of findings hidden. No evidence, no attacker-impact detail, no fix prompts.
Fix phases: Phase 1 Contain now (rotate keys, remove exposed files). Phase 2 Lock data access. Phase 3 Harden the app (auth, rate limits, validation, headers). Phase 4 Prevent recurrence (CI scanning, dependencies, rules file). Phase 5 Verify and retest.
Fix prompt template per finding: context, exact location, goal, step-by-step instructions, constraints (change nothing else, no new packages without asking), and how to verify the fix.

USAGE QUOTA
Each person gets 3 tests, counted per signed-in user AND per hashed IP address (either limit reached blocks). Test 1 returns the FULL report. Tests 2 and 3 return the SUMMARY report only. From test 4 show the payment gate. Failed or errored scans do not count. Re-scanning the same target within 24 hours returns the cached result without counting. Require a verified email before the first scan. Explain the limits of IP counting (shared networks, VPNs) and add device and cookie signals plus abuse monitoring.

PAID PLAN
Price: USD 5 or NGN 5,000 per month. Monthly access gives full reports with fair use cap of 60 scans per month (flag as an assumption I can change). Payment methods: Paystack, Flutterwave, Monnify, PayPal and manual bank transfer. Use recurring billing where a provider supports it and a 30-day pass with renewal reminders where it does not. Grant access only from server-side state changed by verified, idempotent webhooks plus a server-side verification call to the provider. Check amount and currency. Never trust the browser redirect. Bank transfer flow: show account details, user uploads proof, admin approves, access starts. Do not invent provider API fields: where unsure write VERIFY IN PROVIDER DOCS.

TECH STACK (use unless you can justify a better one)
Next.js App Router with TypeScript, Tailwind and shadcn/ui on Vercel; Supabase Postgres with Row Level Security and Auth; pg-boss job queue; separate Node scan worker in Docker on Fly.io or Railway with one ephemeral container per scan; Semgrep, gitleaks and OSV-Scanner orchestrated by the worker; custom exposure-probe module; optional Playwright pass for single-page apps; provider-agnostic AI adapter with Zod-validated JSON output; Upstash Redis for IP limits; Resend for email; Vitest and Playwright tests; Sentry.

PLATFORM SECURITY
The platform itself must pass the iamSea SEA Method: no secrets in the browser, RLS on every table, ownership checks on every route, strict input validation, rate limits on all expensive endpoints, verified webhooks, security headers, audit logs, backups, and an incident playbook.

UI PAGES
Landing; Scan (URL or repo input with auto-detect); Ownership verification; Live progress; Report (Simple and Technical toggle, severity filters, phase tabs, copy buttons for fix prompts, PDF export); Scan history; Pricing and paywall; Checkout method picker; Account and billing; Admin (bank transfer approvals, abuse queue); Terms, Privacy and Acceptable Use.

WHAT I WANT YOU TO OUTPUT (in this order, using headings and tables)
1. Architecture overview and a description of the system diagram.
2. Final tech stack with one-line justifications and the alternatives rejected.
3. Database schema as SQL, including indexes and Row Level Security policies.
4. API routes with Zod request and response schemas, auth requirements and rate limits.
5. Scan pipeline and job state machine, including failure and timeout handling.
6. Scanner module specs for every check in the catalog: ID, severity, evidence, false-positive controls, safe request budget.
7. Report templates for full and summary reports, plus the risk score formula.
8. Fix-prompt generator spec with the five phases and the template.
9. Quota and entitlement logic as pseudo-code covering user, IP, device, target and caching.
10. Payment integration spec per provider: checkout, webhook verification, idempotency, renewals, failures, refunds.
11. Platform security hardening list mapped to the SEA Method.
12. UI spec: pages, components, states, empty and error states, and exact copy for the paywall.
13. Test plan and acceptance criteria, including abuse tests such as SSRF attempts and quota bypass attempts.
14. An eight-phase build plan with a ready-to-paste Antigravity prompt for each phase.

RULES FOR YOUR ANSWER
- Ask at most 5 clarifying questions, then continue using stated assumptions. List every assumption.
- Write schema, Zod schemas and pseudo-code only. No full application code yet.
- Prefer tables and checklists. Keep plain-English explanations for beginners.
- Flag legal, privacy and payment-compliance risks I must check with a professional.
```

### Optional second message

After ChatGPT answers, send: “Review your own specification as a hostile security reviewer and as a product manager. List the 10 biggest risks or gaps, then update the specification to fix them.” Use the revised version.

## Prompts 2 to 9: phased build prompts for Antigravity

Paste the specification from ChatGPT into Antigravity first as the project brief. Then paste these prompts one at a time. At the end of each phase, ask the agent to run its tests and write a short summary of what exists and what is missing. Commit when the phase passes.

### Prompt 2: Phase 1, scaffold and foundations

```text
Build Phase 1 of ShieldScan by iamSea AI using the attached specification.
Create a Next.js App Router project with TypeScript, Tailwind and shadcn/ui, plus a Supabase project connection, a /worker folder for the scan service (Node, Docker) and a shared /packages/core folder for Zod schemas and types.
Implement: folder structure, environment variable handling with a server-only env module, base layout, landing page and navigation, Supabase auth (email and GitHub sign-in, verified email required), the database migrations from the spec with Row Level Security on every table, and a CI workflow running lint, typecheck, tests and gitleaks.
Rules: no secrets in client code, never use a public prefix on a secret, every new table gets RLS and policies in the same migration. Do not build scanning yet.
DONE WHEN: app runs locally, a user can sign up and sign in, RLS tests prove one user cannot read another user's rows, and CI is green. Summarise what exists and what is missing.
```

### Prompt 3: Phase 2, scan input, verification and quota

```text
Build Phase 2: scan submission, ownership verification and usage quota.
Implement the Scan page that accepts a site URL or a Git repository URL, auto-detects the mode, normalises and validates the input with Zod, and rejects private, local and denylisted targets (SSRF protection with DNS resolve-and-pin and redirect re-checks).
Implement ownership verification for URL targets: generate a token, support DNS TXT record, meta tag and /.well-known file methods, and a Verify button that checks them. Passive scans need no verification; active exposure checks are blocked until verified.
Implement the quota exactly as specified: 3 tests per signed-in user and per hashed IP (either limit reached blocks). Test 1 = full report tier, tests 2 and 3 = summary tier, test 4 onwards = paywall response. Failed scans do not count. Same target within 24 hours returns the cached result without counting. Record usage in Postgres and enforce IP limits in Redis.
Write unit tests for every quota branch, including attempts to bypass by changing headers, using a second account on the same IP and rescanning with URL variations.
DONE WHEN: all quota and SSRF tests pass and the API never trusts client-provided tier or counts.
```

### Prompt 4: Phase 3, scan engine and worker

```text
Build Phase 3: the scan pipeline.
Implement the pg-boss queue, the scan job state machine (queued, running, completed, failed, timed_out) and the Docker worker that processes jobs with one ephemeral container per scan.
Implement the safe HTTP client (request budget of 60, 1 request per second per host, timeouts, identifiable User-Agent, stop on 429 or 5xx) and the checks EXP-01 to EXP-09, HDR-01 to HDR-03, TLS-01 and SUP-01 from the specification. Each check returns a structured finding with ID, severity, confidence, evidence (redacted) and location. Secrets are stored only as first 4 characters plus a hash.
Implement repository scanning: shallow clone, then gitleaks, OSV-Scanner and Semgrep with custom rules for the AI-builder mistakes listed in the spec, in a sandbox with no network, read-only filesystem and CPU, memory and time limits. Never execute repository code or install dependencies.
Create a fixtures folder with intentionally vulnerable local test targets and repos, and write tests that confirm each check fires and does not fire on a clean fixture.
DONE WHEN: scans of the fixtures produce the expected findings and no check ever sends more than the request budget.
```

### Prompt 5: Phase 4, report generation

```text
Build Phase 4: reports.
Implement the risk score formula from the specification and the AI layer that turns structured findings into plain-English explanations. The model receives only redacted structured findings and must return JSON validated by Zod. It may not add findings, change severities or include exploit code. Add a validator that rejects any output that mentions a finding ID that does not exist.
Implement the FULL report and the SUMMARY report as server-side tiers: the summary tier must not even load evidence, attacker-impact text or fix prompts from the database, so they cannot leak through the API or the page source.
Build the report UI with Simple and Technical views, severity filters, a risk score header, counts by severity, per-finding cards, and the disclaimer. Add PDF export for full reports.
DONE WHEN: summary-tier API responses contain no detailed fields, and a snapshot test confirms it.
```

### Prompt 6: Phase 5, phased fix prompts

```text
Build Phase 5: the fix prompt generator.
For each finding, generate a copy-paste prompt for AI coding tools using the template: context, exact location, goal, step-by-step instructions, constraints (change nothing else, no new packages without asking, never print secrets), and how to verify. Group findings into Phase 1 Contain now, Phase 2 Lock data access, Phase 3 Harden the app, Phase 4 Prevent recurrence and Phase 5 Verify and retest, and also generate one combined prompt per phase.
Add a Copy button, a tool selector (Cursor, Claude Code, Lovable, Bolt, Antigravity) that adapts wording, and a retest checklist per phase. For a finding that involved a secret, the first instruction must always be to rotate the key before anything else.
DONE WHEN: prompts are deterministic where possible, reference only real findings and evidence, and every prompt includes a verification step.
```

### Prompt 7: Phase 6, pricing, paywall and payments

```text
Build Phase 6: monetisation.
Implement the paywall shown from test 4 onwards, with USD 5 or NGN 5,000 per month, currency chosen by country with a manual toggle. Build the checkout method picker for Paystack, Flutterwave, Monnify, PayPal and manual bank transfer.
For each provider implement: checkout creation from the server using the price in the database, webhook endpoint that verifies the signature on the raw body, a server-side verification call to the provider, amount and currency checks, idempotent processing, and a subscriptions record with status and current_period_end. Use recurring billing where the provider supports it and a 30-day pass with renewal reminder emails where it does not. Where you are unsure of a provider API field write VERIFY IN PROVIDER DOCS instead of guessing.
Implement manual bank transfer: show account details with a unique reference, proof upload to a private bucket, an admin approval screen, and access granted only on approval. Add a 3-day grace period, cancellation, receipts by email and an entitlement check used by every report request.
Test with provider sandbox modes only. Never grant access from the browser redirect.
DONE WHEN: forged, replayed and underpaid webhooks are rejected or ignored, and access can only change through verified server-side events.
```

### Prompt 8: Phase 7, hardening and abuse protection

```text
Build Phase 7: hardening.
Audit the platform against the iamSea SEA Method and fix every gap: secrets, auth and session settings, RLS and ownership checks on every route, strict input validation, rate limits on login, scan, verification, payment and report endpoints, security headers and CSP, CORS, safe error handling, audit logging, abuse monitoring (many scans of many domains from one account, scans of denylisted domains), alerts, backups and an incident playbook.
Add an admin abuse queue, an account suspension switch, and a terms acceptance gate before the first scan.
Run an automated scan of our own app with our own scanner and fix what it finds.
DONE WHEN: the SEA 58-check list passes with no Critical failures and the report is saved in the repository.
```

### Prompt 9: Phase 8, launch

```text
Build Phase 8: launch readiness.
Add Terms of Service, Privacy Policy and Acceptable Use pages (drafts that I will have a lawyer review), a status page, onboarding copy for beginners, an example sample report, analytics for the funnel (visit, scan started, report viewed, paywall viewed, checkout started, paid), transactional emails, error monitoring and a production deploy guide.
Run end-to-end tests of the full journey: sign up, three scans with the correct tiers, paywall, payment in sandbox, full report, PDF export, cancellation.
Produce a launch checklist and a list of known limitations.
DONE WHEN: every item in the acceptance checklist passes and the deploy guide has been followed on a clean environment.
```

## Quota, pricing and payment logic

### What each test returns

| Test | Who | Result | What is locked |
| --- | --- | --- | --- |
| 1 | Verified free user | **Full report** with evidence, attacker impact and phased fix prompts | Nothing |
| 2 | Free user | **Summary only**: risk score, counts by severity, category names, number of findings hidden | Evidence, impact text, fix prompts |
| 3 | Free user | **Summary only**, same as test 2 | Same as test 2 |
| 4 and later | Free user | Paywall, no scan runs | Everything until payment |
| Any | Paid, active | Full reports within the fair use cap (assumption: 60 scans per month) | Nothing |
| Any | Paid, grace period (3 days after expiry) | Full reports, renewal banner | Nothing |

The tier is decided on the server and stored on the scan. The page never receives locked fields, so they cannot be read through the browser tools.

### Counting rules

- A test is counted per signed-in user and per hashed IP address. If either reaches 3, the next scan is blocked.
- Only completed scans count. Errors and timeouts on your side do not.
- Re-scanning the same normalised target within 24 hours returns the cached result without counting.
- IP counting is imperfect, because many people share one network and VPNs hide addresses. Combine it with verified email, a device cookie, and monitoring for many accounts from one IP.

### Payment methods

Check each provider’s current documentation, fees and approval requirements before building. Provider details change.

| Method | Best for | Recurring monthly | Notes |
| --- | --- | --- | --- |
| Paystack | Nigerian cards, bank and USSD payments | Yes, through plans and saved authorisation | Verify the signature header on the raw webhook body, then call the verify endpoint |
| Flutterwave | Wider African and international card payments | Yes, through payment plans where available | Verify the secret hash header, then confirm the transaction through the API |
| Monnify | Nigerian bank transfers through reference accounts | Treat as a 30-day pass with renewal reminders | Strong for users who prefer transfer over cards |
| PayPal | International users paying in USD | Yes, through subscriptions | Verify webhooks with PayPal’s verification call |
| Bank transfer | Users without cards, lowest fees | Manual 30-day pass | User uploads proof, admin approves, access starts. Needs an admin queue and a unique payment reference |

### Rules for every provider

1. The server creates the checkout using the price stored in your database, never an amount from the browser.
2. The webhook is the source of truth. Verify its signature, look up the payment, and compare amount and currency with the plan.
3. Process each event once. Store provider event IDs and ignore replays.
4. Update the subscription record (status and period end) inside one database transaction.
5. Never grant access from the redirect page.
6. Send a receipt, and send a renewal reminder 5 days and 1 day before a pass expires.
7. Handle failure: failed renewal, chargeback, refund and cancellation each need a defined state and an email.

### Pricing display

Show USD 5 per month and NGN 5,000 per month as two fixed prices rather than converting live, choose the currency by country with a manual toggle, and keep both in one `plans` table so you can change them without code changes.

## Acceptance tests and launch checklist

Do not take real payments until every box below is ticked.

### Safety and abuse tests

- [ ] Scanning `localhost`, `127.0.0.1`, private ranges, link-local and cloud metadata addresses is refused, including through redirects and DNS tricks.
- [ ] Active exposure checks are blocked for a domain until ownership is proven.
- [ ] No scan sends more than its request budget, and one scan never sends more than 1 request per second to a host.
- [ ] A hostile repository (install scripts, huge files, symlinks, deep archives) cannot run code, reach the network or exhaust resources.
- [ ] Raw secrets never appear in the database, logs, language-model calls, reports or PDFs.
- [ ] The language model cannot add findings or change severities. An output that references an unknown finding is rejected.
- [ ] Denylisted domains are refused and the attempt is logged.

### Quota tests

- [ ] Test 1 returns a full report. Tests 2 and 3 return summaries. Test 4 returns the paywall.
- [ ] The API response of a summary contains no evidence, impact text or fix prompts, and neither does the page source.
- [ ] Two accounts from one IP share the IP limit. One account from two IPs shares the user limit.
- [ ] Changing headers such as `X-Forwarded-For` from the client does not change the counted IP.
- [ ] Failed scans are not counted. Repeat scans within 24 hours do not count.

### Payment tests (sandbox)

- [ ] A forged webhook gets 401. A replayed webhook changes nothing.
- [ ] An underpayment or wrong currency does not grant access.
- [ ] Opening the success page by hand grants nothing.
- [ ] Each of Paystack, Flutterwave, Monnify, PayPal and bank transfer completes a payment and activates 30 days of access.
- [ ] Expiry moves a user to grace for 3 days, then back to the free paywall. Renewal extends the period.
- [ ] Refunds and cancellations produce the right state and email.

### Platform security (SEA Method)

- [ ] RLS is on for every table, and a second user cannot read the first user’s scans, findings, reports or payments.
- [ ] Every route checks the session and the owner, and returns 404 for records that are not yours.
- [ ] Rate limits exist on sign-in, scan, verification, payment and report routes.
- [ ] Security headers, HTTPS and HSTS are active, and errors are generic.
- [ ] Backups run and one restore has been tested. Alerts reach your phone.
- [ ] The scanner has been run against the platform itself, and every Critical and High finding is fixed.

### Business and legal

- [ ] Terms of Service, Privacy Policy and Acceptable Use have been reviewed by a qualified lawyer.
- [ ] You have checked each payment provider’s approval, fees and rules for this kind of product.
- [ ] A refund policy is published, and a support email is monitored.
- [ ] The sample report and every page state that the scanner is automated and not a penetration test.

### Known limits to publish

The scanner cannot see inside logged-in areas, cannot confirm business-logic flaws such as price tampering without code review, and may produce false positives. Say so, and encourage a manual review of Critical findings.
