/**
 * Original miniature synthetic enterprise knowledge base for "Meridian Works"
 * (a completely fictional software company — no real companies, people, or
 * proprietary internal data).
 *
 * Purpose: Powers the static, in-browser RAG pipeline demo illustrating how
 * Guidely (in development; user-reported dataset: 454 files, 395 knowledge-base
 * documents, 120 synthetic employee profiles, 16 departments, 8 products,
 * 24 projects, 25 customers, 50 support tickets, 200 evaluation questions)
 * indexes, retrieves, and cites enterprise documentation.
 */

import type {
  CorpusDocType,
  CorpusDocument,
  EvalQuestion,
} from '../../algorithms/rag/types';

export type { CorpusDocType, CorpusDocument, EvalQuestion };

export interface CorpusMetadata {
  readonly companyName: string;
  readonly isFictional: true;
  readonly disclaimer: string;
  readonly demoCounts: {
    readonly documents: number;
    readonly evalQuestions: number;
    readonly answerableQuestions: number;
    readonly unanswerableQuestions: number;
  };
  readonly guidelyReportedDataset: {
    readonly status: 'USER-REPORTED (in development)';
    readonly files: number;
    readonly knowledgeBaseDocs: number;
    readonly syntheticEmployeeProfiles: number;
    readonly departments: number;
    readonly products: number;
    readonly projects: number;
    readonly customers: number;
    readonly supportTickets: number;
    readonly evaluationQuestions: number;
  };
}

export const MERIDIAN_CORPUS: readonly CorpusDocument[] = [
  {
    id: 'pol-pto',
    title: 'Paid Time Off & Leave Policy',
    department: 'People Operations',
    type: 'policy',
    updated: '2026-01-15',
    body: `## Annual Vacation Allowance
Full-time Meridian Works employees receive 22 days of paid vacation per calendar year, accrued evenly each month starting on the hire date. Up to 5 unused vacation days may carry over into the following calendar year; any remaining balance above 5 days expires on March 31 unless local labor law mandates a higher carry-over floor.

## Sick Leave & Parental Leave
Employees receive 10 paid sick days per year for illness, mental health recovery, or medical appointments, with no doctor note required for absences under 3 consecutive business days. Primary and secondary caregivers are eligible for 14 weeks of fully paid parental leave after six months of continuous employment, which may be taken continuously or split across two blocks within 12 months of birth or adoption.

## Requesting & Approving Time Off
Submit vacation requests in WorkPulse at least 10 business days ahead for leaves longer than three days so teams can plan coverage. Managers must respond within 3 business days. Company-wide winter recharge days run from December 24 through January 1 and do not deduct from personal vacation balances.`,
  },
  {
    id: 'pol-remote',
    title: 'Remote & Hybrid Work Policy',
    department: 'People Operations',
    type: 'policy',
    updated: '2026-02-02',
    body: `## Hybrid Hubs & Remote Eligibility
Meridian Works operates a remote-first engineering culture with collaborative hubs in Austin, Dublin, and Singapore. Employees living within 40 kilometers of a hub are encouraged to join team anchor days every Tuesday and Wednesday, while fully remote teammates work from approved time zones with at least four hours of overlap with their squad core window (10:00 to 14:00 UTC for Platform squads).

## Home-Office Equipment Allowance
Every newly hired remote or hybrid employee receives a one-time $1,200 USD home-office equipment allowance to purchase an ergonomic chair, standing desk, external monitor, or lighting. Receipts must be submitted in SpendTrack within 90 days of the start date. In addition, full-time remote staff receive a recurring $75 monthly internet and workspace utility stipend paid automatically through payroll.

## Temporary Work From Abroad
Employees may work temporarily from an approved international destination for up to 20 business days per calendar year. Requests require manager sign-off and a People Operations tax-compliance review at least 15 business days before departure.`,
  },
  {
    id: 'pol-stipend',
    title: 'Learning & Conference Stipend Policy',
    department: 'People Operations',
    type: 'policy',
    updated: '2026-01-20',
    body: `## Annual Learning Budget
Meridian Works provides every full-time employee with a $2,000 USD annual learning and conference stipend to invest in technical books, accredited courses, cloud certifications, workshops, and industry conferences. Unused stipend balances reset on December 31 and do not roll over into the next fiscal year.

## Eligible Expenses & Conference Days
Eligible costs include conference admission tickets, workshop labs, exam vouchers, technical subscriptions, and reasonable economy travel or lodging for one approved external conference per year. In addition to the monetary budget, employees receive up to 4 paid learning days annually so conference attendance and certification exams do not consume personal vacation leave.

## Approval & Reimbursement Workflow
Purchases under $250 may be expensed directly in SpendTrack under cost center LND-400 without prior approval. Expenses of $250 or more require pre-approval from your engineering manager in SpendTrack before booking. Itemized receipts and proof of payment must be uploaded within 30 calendar days, and approved reimbursements are settled in the next bi-weekly payroll run.`,
  },
  {
    id: 'pol-review',
    title: 'Performance Review & Promotion Cycle',
    department: 'People Operations',
    type: 'policy',
    updated: '2026-02-10',
    body: `## Semiannual Calibration Cadence
Meridian Works runs two formal review cycles each year: a lightweight mid-year growth check-in in June and a comprehensive annual performance and compensation review in December. Both cycles evaluate impact against our four engineering rubric pillars: technical craft, system ownership, cross-team collaboration, and operational reliability.

## Peer Feedback & Self-Reflections
During each cycle, employees complete a structured self-reflection citing concrete project outcomes, design docs, and incident learnings. Managers collect written peer feedback from three to five collaborators across engineering, product, and design. Calibration committees meet by engineering level to keep promotion criteria consistent across departments.

## Promotion Criteria & Compensation Adjustments
To be nominated for promotion, an engineer must demonstrate sustained performance at the target level for at least two consecutive quarters. Merit salary adjustments take effect on January 1, while off-cycle promotions may be approved in June with VP Engineering sign-off. Written promotion packets are archived in WorkPulse and shared openly with the employee during the final review meeting.`,
  },
  {
    id: 'pol-security',
    title: 'Information Security & Access Control Policy',
    department: 'Security & IT',
    type: 'policy',
    updated: '2026-02-18',
    body: `## Authentication & Hardware MFA
All Meridian Works workforce accounts authenticate through Okta SSO. Hardware FIDO2 security keys (YubiKey 5 series) are mandatory for multi-factor authentication on production infrastructure, source control, and cloud billing consoles; SMS and voice codes are permanently disabled. Master vault passphrases must be at least 16 characters long, stored in 1Password Enterprise, and rotated every 180 days for break-glass root credentials, while standard SSO passwords follow NIST guidance and rotate only upon suspected compromise.

## Least-Privilege Production Access
Production databases and Kubernetes clusters enforce just-in-time (JIT) elevation via AccessGate with a maximum session duration of 4 hours. Every elevation requires a linked Jira ticket or active incident ID and peer approval in the #sec-approvals channel. Standing admin privileges on production accounts are prohibited.

## Contractor SSO Provisioning & Offboarding
External contractors are provisioned strictly through the Okta Contractor Lifecycle group, scoped to named repositories and staging environments only. Access expires automatically after 90 days unless renewed by the sponsoring director, and departing personnel have all active tokens revoked within 15 minutes of HR offboarding.`,
  },
  {
    id: 'guide-incident',
    title: 'Incident Response & On-Call Runbook',
    department: 'Platform Engineering',
    type: 'guide',
    updated: '2026-02-22',
    body: `## Severity Levels & Acknowledgement Windows
Meridian Works classifies operational incidents into four severities. Sev-1 (complete service outage, data loss risk, or active security breach) requires on-call engineer acknowledgement within 5 minutes and initial customer status page updates within 15 minutes. Sev-2 (degraded core workflows or regional latency breach) requires acknowledgement within 15 minutes. Sev-3 and Sev-4 issues are triaged during standard business hours.

## Command Roles & Escalation Path
When a Sev-1 or Sev-2 incident opens via PagerBeacon, the primary on-call engineer becomes Incident Commander until relieved, assigns a dedicated Communications Lead, and spins up an incident war room in #inc-active. If a Sev-1 page goes unacknowledged after 5 minutes, PagerBeacon escalates automatically to the secondary on-call engineer, and after 10 minutes to the Engineering Manager on duty.

## Blameless Postmortems
Every Sev-1 and Sev-2 incident requires a blameless postmortem document published in the Engineering Wiki within 48 business hours of resolution. Postmortems must record timeline metrics, contributing root causes, detection gaps, and tracked remediation Jira tickets with owners and due dates.`,
  },
  {
    id: 'guide-hardware',
    title: 'Laptop Provisioning & Hardware Lifecycle',
    department: 'Security & IT',
    type: 'guide',
    updated: '2026-01-28',
    body: `## Standard Developer Machines
New engineers choose between a 16-inch MacBook Pro (36 GB RAM, 1 TB SSD) or a ThinkPad X1 Carbon running Ubuntu LTS (32 GB RAM, 1 TB NVMe). Security & IT ships pre-enrolled devices via courier five business days prior to the employee's start date, enrolled in Kandji or Fleet MDM with full-disk encryption (FileVault or LUKS) enabled before first boot.

## Laptop Refresh Cycle & Repairs
Production laptops follow a standard 36-month hardware refresh cycle. Three months before a device reaches 36 months of service, IT automatically sends a refresh selection form so engineers can order a replacement and migrate data seamlessly. Damaged or failing laptops are replaced within 48 hours via express loaner shipment from the regional IT depot in Austin, Dublin, or Singapore.

## Endpoint Security & Retirement
All company laptops run automated OS patching within 14 days of critical security releases and prohibit unauthorized local administrator accounts outside approved engineering developer profiles. Retired machines must be returned in the prepaid shipping kit within 15 business days for certified cryptographic wipe and responsible recycling.`,
  },
  {
    id: 'guide-onboarding',
    title: 'Engineering 30-60-90 Day Onboarding Guide',
    department: 'People Operations',
    type: 'guide',
    updated: '2026-02-05',
    body: `## First 30 Days: Foundations & First Merge
During days 1 through 30, new engineers complete Security & IT setup, enroll their YubiKey in Okta, pair with an assigned onboarding buddy, and ship their first production pull request by the end of week two. New hires attend architecture briefings for PulseGrid and LedgerFlow, shadow one on-call shift without holding the pager, and document any setup friction they encounter in the onboarding wiki.

## Days 31 to 60: Feature Ownership & Shadowing
Between days 31 and 60, engineers own a scoped feature or service improvement end-to-end—from writing a short Request for Comments (RFC) to instrumenting metrics and deploying behind a feature flag. They join the secondary on-call rotation, participate in code reviews across their squad's primary repositories, and review recent postmortems to learn operational norms.

## Days 61 to 90: Independent Delivery & Calibration
By day 90, engineers independently design and deliver a multi-sprint project milestone, lead a sprint demo, and join the primary on-call rotation. At the end of week 12, the hiring manager hosts a 90-day alignment check-in to review rubric progress and set goals for the next review cycle.`,
  },
  {
    id: 'guide-devsetup',
    title: 'Local Development & CI Environment Setup',
    department: 'Platform Engineering',
    type: 'guide',
    updated: '2026-02-14',
    body: `## Toolchain Bootstrap
Meridian Works standardizes local developer environments with mise for runtime versions (Node 22, Python 3.12, Go 1.23) and Docker Compose for backing services (PostgreSQL 16, Redis 7, and local ClickHouse). Run \`./scripts/bootstrap.sh\` from the monorepo root to install pre-commit hooks, configure signed Git commits with SSH keys, and seed synthetic local fixtures.

## Pull Request & CI Pipeline Gates
Every pull request triggers GitHub Actions workflows that enforce strict TypeScript type-checking, Ruff/ESLint linting, unit test suites, and secret scanning via Gitleaks. Integration tests run against ephemeral test containers and must pass before merge. Main branch protection requires at least one approving review from a CODEOWNERS member and a clean linear history via squash-and-merge.

## Staging Deployments & Feature Flags
Merged commits deploy automatically to the shared staging cluster within 12 minutes using ArgoCD. Risky schema migrations must follow the expand-and-contract pattern with zero-downtime lock timeouts set to 3 seconds. New user-facing changes roll out progressively via FlagDock percentages (5%, 25%, 100%) before removing legacy code paths.`,
  },
  {
    id: 'prod-pulsegrid',
    title: 'PulseGrid Telemetry Platform Overview',
    department: 'Product Engineering',
    type: 'product',
    updated: '2026-02-19',
    body: `## Product Purpose & Target Customers
PulseGrid is Meridian Works' flagship real-time telemetry and operational metrics platform built for high-throughput SaaS engineering teams. It ingests structured OpenTelemetry metrics, distributed traces, and custom business counters, rendering sub-second live dashboards without requiring customers to manage their own time-series clusters.

## Ingestion & Storage Architecture
Edge collector nodes written in Rust terminate gRPC and HTTP/2 telemetry streams, apply schema validation and cardinality guardrails, and batch payloads into Kafka topics partitioned by tenant ID. Stream workers write hot 14-day metrics into ClickHouse shards with tiered cold rollups archived to Parquet files in object storage for 13 months of historical retention.

## Cardinality Limits & Query Engine
To protect cluster stability, PulseGrid enforces a default cap of 10,000 unique label combinations per metric series per tenant (Enterprise tiers support up to 100,000 with pre-aggregated rollup rules). The Query API compiles PromQL-compatible expressions into vectorized ClickHouse SQL and caches hot 1-minute dashboard windows in Redis for 20 seconds.`,
  },
  {
    id: 'prod-pulsegrid-alerts',
    title: 'PulseGrid Alerting Rules & SLA Tiers',
    department: 'Product Engineering',
    type: 'product',
    updated: '2026-02-21',
    body: `## Alert Evaluation Engine
PulseGrid evaluates threshold, anomaly, and multi-window burn-rate alert rules every 30 seconds across streaming metric windows. Rules support composite expressions (such as latency p99 combined with error rate) and require a configurable pending duration—defaulting to 2 consecutive evaluation windows—to filter transient spikes before firing notifications.

## Critical Alert SLAs & Escalation Routing
PulseGrid defines three alert priorities: Informational, Warning, and Critical. Critical alerts guarantee notification dispatch within 30 seconds of rule breach under our Enterprise 99.95% uptime SLA (Pro tier offers 99.9% uptime). Critical alerts route immediately to customer PagerDuty, Opsgenie, or Slack webhooks; if unacknowledged for 10 minutes, PulseGrid automatically triggers secondary escalation policies and posts an executive digest alert after 20 minutes.

## Maintenance Windows & Silencing
Teams can schedule recurring maintenance windows or ad-hoc silences scoped by service tag and environment via the Alerting API or Terraform provider. All silenced events remain logged in the audit trail for post-incident review and SLA credit reporting.`,
  },
  {
    id: 'prod-ledgerflow',
    title: 'LedgerFlow Billing & Reconciliation Overview',
    department: 'Product Engineering',
    type: 'product',
    updated: '2026-02-11',
    body: `## Core Capabilities
LedgerFlow is Meridian Works' automated usage-based billing and double-entry invoice reconciliation engine designed for B2B finance and platform teams. It converts metered product usage events into auditable ledger postings, calculates tiered pricing and proration, generates PDF and JSON invoices, and reconciles bank settlement feeds automatically.

## Double-Entry Ledger Architecture
Every financial mutation in LedgerFlow is recorded as an immutable, append-only journal entry in PostgreSQL with strict serializable isolation on account balances. Corrections never overwrite historical rows; instead, LedgerFlow appends offsetting credit memos or adjustment entries linked to the original invoice ID so external auditors can replay any closing balance deterministically.

## ERP Connectors & Closing Workflows
Out-of-the-box connectors synchronize finalized journal batches nightly with NetSuite, Xero, and QuickBooks Online. Automated variance detectors flag settlement mismatches exceeding $0.05 or unallocated wire transfers directly in the Finance Ops queue, reducing month-end close reconciliation time for typical mid-market customers from five days to under four hours.`,
  },
  {
    id: 'prod-ledgerflow-webhooks',
    title: 'LedgerFlow Webhook Signing & Retry Guide',
    department: 'Product Engineering',
    type: 'product',
    updated: '2026-02-24',
    body: `## Cryptographic Signature Verification
Every outbound LedgerFlow webhook includes the \`X-LedgerFlow-Signature\` header formatted as \`t=<unix_timestamp>,v1=<hex_hmac>\`. The signature is an HMAC-SHA256 digest computed over \`<timestamp>.<raw_request_body>\` using the endpoint's rotating signing secret. Receivers must verify the HMAC with a constant-time comparison and reject timestamps older than 5 minutes (300 seconds) to prevent replay attacks.

## Delivery Retries & Exponential Backoff
LedgerFlow considers any HTTP 2xx response returned within 10 seconds a successful delivery. On timeouts or non-2xx responses, the delivery worker retries up to 8 times over 24 hours using exponential backoff with jitter (1m, 5m, 15m, 1h, 2h, 4h, 6h, 10h). After 8 consecutive failures, the event moves to the Dead Letter Queue and alerts the customer's webhook admin.

## Idempotency Keys & Consumer Deduplication
Because network timeouts after processing can cause at-least-once redelivery, every webhook carries a globally unique \`event_id\` and \`X-LedgerFlow-Idempotency-Key\` header. Consumers must persist processed \`event_id\` values in a unique-indexed table for at least 72 hours and treat duplicate deliveries as no-ops returning HTTP 200.`,
  },
  {
    id: 'proj-horizon',
    title: 'Project Horizon — Multi-Region Failover Initiative',
    department: 'Platform Engineering',
    type: 'project',
    updated: '2026-02-26',
    body: `## Objective & Scope
Project Horizon upgrades Meridian Works' core infrastructure from single-region active-passive hosting in \`us-east-1\` to active-active multi-region operation across \`us-east-1\` (Virginia) and \`eu-central-1\` (Frankfurt). The initiative covers PulseGrid ingestion pipelines, LedgerFlow read replicas, and global edge routing, targeting general availability in Q3 2026.

## Reliability Targets (RPO & RTO)
Project Horizon establishes hard disaster-recovery targets: a Recovery Point Objective (RPO) of under 30 seconds for LedgerFlow financial transactions via synchronous regional WAL shipping, and an RPO of under 60 seconds for PulseGrid telemetry streams. The Recovery Time Objective (RTO) for full regional traffic failover is strictly under 4 minutes, automated via health-checked GeoDNS and Envoy global load balancing.

## Milestones & Chaos Game Days
Phase 1 (completed January 2026) deployed regional ClickHouse shards and cross-region Kafka MirrorMaker pipelines. Phase 2 introduces automated database promotion runbooks and monthly Chaos Game Days where Platform Engineering intentionally blackholes primary region ingress for 15 minutes in staging to verify the 4-minute RTO budget.`,
  },
  {
    id: 'proj-compass',
    title: 'Project Compass — Unified Design Tokens & Accessibility Audit',
    department: 'Design Systems',
    type: 'project',
    updated: '2026-02-12',
    body: `## Design Token Unification
Project Compass consolidates styling across PulseGrid, LedgerFlow, and the Meridian Works customer portal into a single versioned CSS custom-property token package (\`@meridian/tokens\`). Semantic color, spacing, elevation, and typography tokens replace 14 legacy stylesheet overrides, supporting synchronized light, dark, and high-contrast themes without runtime CSS-in-JS overhead.

## WCAG 2.2 AA Compliance Audit
Every core component—including data tables, time-series chart legends, filter drawers, and billing modals—is audited against WCAG 2.2 Level AA criteria. Requirements include a minimum 4.5:1 text contrast ratio, 3:1 contrast for focus rings and non-text UI indicators, full keyboard navigation without focus traps, and reduced-motion fallbacks honoring \`prefers-reduced-motion: reduce\`.

## Rollout & Automated Regression Checks
Automated Playwright plus axe-core accessibility gates now run on every Design Systems pull request, blocking merges on any serious or critical violation. PulseGrid completed token migration in February 2026, and LedgerFlow's invoice workspace is scheduled to finish adoption by April 2026.`,
  },
  {
    id: 'tkt-mw-1042',
    title: 'Ticket MW-1042: PulseGrid Dashboard Latency Spike on High-Cardinality Tags',
    department: 'Customer Reliability',
    type: 'ticket',
    updated: '2026-02-08',
    body: `## Incident Summary
Customer Northstar Logistics reported PulseGrid dashboard p99 load times spiking from 320 ms to 9.4 seconds across their checkout service overview, triggering intermittent HTTP 504 timeouts during peak afternoon traffic.

## Root Cause Analysis
Investigation revealed that a customer deployment accidentally attached raw UUID \`request_id\` values as a metric label on \`http_server_duration_ms\`. This blew past the tenant's 10,000-series cardinality ceiling, generating 480,000 ephemeral time series in under an hour and causing ClickHouse group-by aggregations to spill to disk and evict hot Redis dashboard cache keys.

## Resolution & Preventive Action
Customer Reliability temporarily isolated the affected metric via a collector drop rule for the \`request_id\` tag and purged the exploded partition index, restoring p99 dashboard latency to 290 ms within 18 minutes. As a permanent fix, Product Engineering enabled strict edge-collector cardinality circuit breakers by default and shipped an automated Slack warning whenever a tenant crosses 80% of its unique label quota.`,
  },
  {
    id: 'tkt-mw-1089',
    title: 'Ticket MW-1089: LedgerFlow Duplicate Invoice Webhook Delivery After Retry',
    department: 'Customer Reliability',
    type: 'ticket',
    updated: '2026-02-16',
    body: `## Incident Summary
Customer Harborline Freight reported receiving two \`invoice.finalized\` webhook deliveries for the same invoice ID (\`inv_88412\`), causing their downstream ERP sync script to post a duplicate accounts-receivable entry.

## Root Cause Analysis
Logs confirmed that LedgerFlow delivered the first webhook at 14:02:11 UTC, but the customer's webhook receiver performed a synchronous PDF fetch before replying, exceeding LedgerFlow's 10-second HTTP timeout. LedgerFlow's retry worker treated the timeout as a failed attempt and redelivered the same payload 60 seconds later with the identical \`event_id\` and \`X-LedgerFlow-Idempotency-Key\`. The customer's handler lacked deduplication on \`event_id\`.

## Resolution & Preventive Action
Customer Reliability guided Harborline Freight to return HTTP 200 immediately after signature verification, enqueue processing asynchronously, and store \`event_id\` in a PostgreSQL unique constraint table for 72 hours. LedgerFlow's documentation and starter SDK templates were updated to highlight idempotency checks and include an automated duplicate-delivery test fixture.`,
  },
  {
    id: 'tkt-mw-1114',
    title: 'Ticket MW-1114: SAML SSO Login Loop for New Contractors After IdP Sync',
    department: 'Security & IT',
    type: 'ticket',
    updated: '2026-02-20',
    body: `## Incident Summary
Three newly onboarded external security contractors experienced an infinite SAML SSO redirect loop when signing into the internal Engineering Wiki and staging PulseGrid console immediately after their Okta accounts were activated.

## Root Cause Analysis
Audit logs showed the contractors were added to the Okta Contractor Lifecycle group, but their SAML assertion omitted the \`meridian_role\` custom attribute because the overnight SCIM attribute sync had not yet run for newly created contractor profiles. When the target application received a valid SAML token without a mapped role claim, it rejected the session and bounced the browser back to Okta, creating a login loop.

## Resolution & Preventive Action
Security & IT resolved the issue immediately by forcing an on-demand Okta group-rule evaluation and verifying the \`meridian_role=contractor-staging\` claim in the SAML tracer. To prevent recurrence, IT updated the contractor provisioning workflow to trigger synchronous SCIM role assignment on account creation and added an explicit "Missing Role Claim" error screen instead of silent redirects.`,
  },
  {
    id: 'org-directory',
    title: 'Meridian Works Organization & Department Directory',
    department: 'Executive Operations',
    type: 'guide',
    updated: '2026-02-01',
    body: `## Company Overview
Meridian Works is a fictional B2B infrastructure software company employing approximately 140 team members distributed across Austin, Dublin, Singapore, and remote locations. Leadership organizes the company into seven core departments that collaborate through written RFCs and public Slack channels.

## Departments & Primary Channels
- **Platform Engineering** (Lead: Tomasz Kowalski, #plat-eng): Owns Kubernetes clusters, multi-region failover (Project Horizon), CI/CD pipelines, and on-call tooling.
- **Product Engineering** (Lead: Priya Subramanian, #prod-eng): Builds and operates PulseGrid and LedgerFlow core product features and public APIs.
- **Security & IT** (Lead: Devon Brooks, #sec-it-help): Manages Okta SSO, YubiKey MFA, AccessGate JIT elevation, endpoint MDM, and SOC 2 compliance.
- **Customer Reliability** (Lead: Nadia Mansoor, #cust-reliability): Handles enterprise escalations, support ticket root-cause analysis, and SLA reporting.
- **Design Systems** (Lead: Kenji Sato, #design-systems): Maintains \`@meridian/tokens\`, component libraries, and WCAG 2.2 AA accessibility standards (Project Compass).
- **People Operations** (Lead: Claire Beaumont, #people-ops): Runs onboarding, PTO, learning stipends, and semiannual calibration cycles.
- **Finance & Legal** (Lead: Mateo Alvarez, #fin-ops): Oversees SpendTrack reimbursements, vendor procurement, and contract review.`,
  },
  {
    id: 'faq-internal',
    title: 'Meridian Works Internal Operations FAQ',
    department: 'Workplace & IT',
    type: 'faq',
    updated: '2026-02-23',
    body: `## How do I connect to the corporate VPN?
Most internal web applications use Okta Zero-Trust proxy without a legacy VPN. When accessing private staging VPC subnets or internal databases, launch TailGuard VPN from your menu bar and authenticate with your Okta SSO session and YubiKey tap. TailGuard sessions automatically expire after 12 hours.

## How are routine expenses and travel approved?
Submit receipts in SpendTrack with a business justification and department cost center. Expenses under $250 auto-approve within your manager's budget; amounts between $250 and $2,500 require manager approval, and purchases over $2,500 require Finance & Legal sign-off in #fin-ops.

## Where do I check live service status or request a visitor badge?
Internal and customer-facing service health is published in real time at \`status.meridianworks.example\` and mirrored in the #service-status Slack channel. To host a guest at the Austin, Dublin, or Singapore hub, register the visitor in Envoy Reception at least 24 hours in advance so Workplace Ops can print a temporary escort-required badge and send NDA check-in instructions.`,
  },
];

export const MERIDIAN_EVAL_QUESTIONS: readonly EvalQuestion[] = [
  {
    id: 'eval-01',
    question:
      'How many days of paid vacation do Meridian Works employees receive, and how many unused days can carry over?',
    expectedDocIds: ['pol-pto'],
    category: 'single-doc',
    notes: 'Direct HR policy lookup (22 days vacation, up to 5 days carry-over).',
  },
  {
    id: 'eval-02',
    question:
      'What hardware MFA and just-in-time access rules apply to production infrastructure?',
    expectedDocIds: ['pol-security'],
    category: 'single-doc',
    notes: 'Security policy: YubiKey FIDO2 MFA, AccessGate 4-hour JIT elevation.',
  },
  {
    id: 'eval-03',
    question:
      'What are the key milestones in the 30-60-90 day engineering onboarding plan?',
    expectedDocIds: ['guide-onboarding'],
    category: 'single-doc',
    notes: 'Onboarding guide covering first PR, RFC/shadowing, independent milestone.',
  },
  {
    id: 'eval-04',
    question:
      'What caused the PulseGrid dashboard latency spike in ticket MW-1042 and how was it fixed?',
    expectedDocIds: ['tkt-mw-1042'],
    category: 'single-doc',
    notes: 'Support ticket lookup: raw UUID request_id tag cardinality explosion.',
  },
  {
    id: 'eval-05',
    question:
      'What are the RPO and RTO disaster-recovery targets for Project Horizon multi-region failover?',
    expectedDocIds: ['proj-horizon'],
    category: 'single-doc',
    notes: 'Project brief lookup: RPO < 30s LedgerFlow / < 60s PulseGrid, RTO < 4 min.',
  },
  {
    id: 'eval-06',
    question:
      'How much is the annual learning and conference stipend and what is the SpendTrack approval threshold?',
    expectedDocIds: ['pol-stipend'],
    category: 'single-doc',
    notes: 'Learning policy lookup: $2,000 annual stipend, <$250 no pre-approval.',
  },
  {
    id: 'eval-07',
    question:
      'How does LedgerFlow verify webhook signatures and prevent duplicate invoice webhook processing after retries?',
    expectedDocIds: ['prod-ledgerflow-webhooks', 'tkt-mw-1089'],
    category: 'multi-doc',
    notes: 'Combines LedgerFlow Webhook Signing Guide and Ticket MW-1089 resolution.',
  },
  {
    id: 'eval-08',
    question:
      'What is the Sev-1 incident response acknowledgement window and how do PulseGrid critical alert SLAs escalate?',
    expectedDocIds: ['guide-incident', 'prod-pulsegrid-alerts'],
    category: 'multi-doc',
    notes: 'Combines Incident Response Runbook and PulseGrid Alerting SLAs.',
  },
  {
    id: 'eval-09',
    question:
      'What home-office equipment allowance and laptop refresh cycle apply to remote engineers?',
    expectedDocIds: ['pol-remote', 'guide-hardware'],
    category: 'multi-doc',
    notes: 'Combines Remote Work Policy ($1,200 allowance) and Hardware Lifecycle (36-month refresh).',
  },
  {
    id: 'eval-10',
    question:
      'How is contractor Okta SSO access provisioned and how do we fix contractor SAML login loops?',
    expectedDocIds: ['pol-security', 'tkt-mw-1114'],
    category: 'multi-doc',
    notes: 'Combines Information Security Policy (Contractor Lifecycle group) and Ticket MW-1114.',
  },
  {
    id: 'eval-11',
    question:
      'What is Meridian Works Series C valuation and planned IPO listing date on the NASDAQ?',
    expectedDocIds: [],
    category: 'unanswerable',
    notes: 'Deliberately unanswerable — no funding, valuation, or IPO information exists in the corpus.',
  },
  {
    id: 'eval-12',
    question:
      'What are the daily vegan cafeteria lunch specials and subterranean parking garage validation rates at the Tokyo office?',
    expectedDocIds: [],
    category: 'unanswerable',
    notes: 'Deliberately unanswerable — no Tokyo office, cafeteria menu, or parking rates exist in the corpus.',
  },
];

export const MERIDIAN_CORPUS_METADATA: CorpusMetadata = {
  companyName: 'Meridian Works',
  isFictional: true,
  disclaimer:
    'Synthetic fictional enterprise knowledge base created specifically for the static in-browser Guidely RAG pipeline visualization. Not real company data.',
  demoCounts: {
    documents: MERIDIAN_CORPUS.length,
    evalQuestions: MERIDIAN_EVAL_QUESTIONS.length,
    answerableQuestions: MERIDIAN_EVAL_QUESTIONS.filter(
      (q) => q.category !== 'unanswerable',
    ).length,
    unanswerableQuestions: MERIDIAN_EVAL_QUESTIONS.filter(
      (q) => q.category === 'unanswerable',
    ).length,
  },
  guidelyReportedDataset: {
    status: 'USER-REPORTED (in development)',
    files: 454,
    knowledgeBaseDocs: 395,
    syntheticEmployeeProfiles: 120,
    departments: 16,
    products: 8,
    projects: 24,
    customers: 25,
    supportTickets: 50,
    evaluationQuestions: 200,
  },
};
