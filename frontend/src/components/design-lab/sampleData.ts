export type DesignConceptId = "command" | "studio" | "terminal";

export type SampleNode = {
  id: string;
  label: string;
  path: string;
  layer: "api" | "domain" | "infra" | "data";
  loc: number;
  complexity: number;
  fanIn: number;
  fanOut: number;
  riskScore: number;
  role: string;
  x: number;
  y: number;
  symbols: Array<{ name: string; kind: "function" | "class" | "async"; line: number }>;
  imports: string[];
  dependents: string[];
  notes: string;
};

export type SampleEdge = {
  source: string;
  target: string;
  kind: "confirmed" | "inferred";
  label: string;
};

export type SampleFinding = {
  id: string;
  severity: "HIGH" | "MEDIUM" | "LOW";
  category: string;
  file: string;
  line: number;
  title: string;
  evidence: string;
  remediation: string;
  confidence: string;
};

export type SampleJob = {
  id: string;
  name: string;
  status: "completed" | "running" | "queued";
  duration: string;
  detail: string;
  timestamp: string;
};

export const SAMPLE_REPO = {
  name: "acme/payments-core",
  branch: "main",
  commit: "a4f92c1",
  indexedAt: "2m ago",
  filesCount: 148,
  symbolsCount: 1240,
  edgesCount: 312,
  avgRiskScore: 34.8,
  testCoverage: "81.4%",
  securityFindingsCount: 3,
};

export const SAMPLE_NODES: SampleNode[] = [
  {
    id: "gateway",
    label: "checkout_router.py",
    path: "src/api/checkout_router.py",
    layer: "api",
    loc: 284,
    complexity: 18,
    fanIn: 2,
    fanOut: 4,
    riskScore: 68,
    role: "api-endpoint-handler",
    x: 110,
    y: 120,
    symbols: [
      { name: "create_checkout_session", kind: "async", line: 42 },
      { name: "handle_webhook", kind: "async", line: 118 },
      { name: "CheckoutPayload", kind: "class", line: 15 },
    ],
    imports: ["src/auth/jwt_guard.py", "src/domain/ledger_service.py"],
    dependents: ["src/main.py"],
    notes: "High fan-out entry point; webhook handler lacks idempotency key cache.",
  },
  {
    id: "auth",
    label: "jwt_guard.py",
    path: "src/auth/jwt_guard.py",
    layer: "api",
    loc: 162,
    complexity: 11,
    fanIn: 9,
    fanOut: 2,
    riskScore: 74,
    role: "auth-middleware",
    x: 310,
    y: 55,
    symbols: [
      { name: "verify_bearer_token", kind: "async", line: 28 },
      { name: "require_scope", kind: "function", line: 89 },
    ],
    imports: ["src/infra/redis_client.py"],
    dependents: ["src/api/checkout_router.py", "src/api/refund_router.py"],
    notes: "Load-bearing auth boundary (9 dependents). Revocation list checked via Redis.",
  },
  {
    id: "ledger",
    label: "ledger_service.py",
    path: "src/domain/ledger_service.py",
    layer: "domain",
    loc: 412,
    complexity: 29,
    fanIn: 7,
    fanOut: 3,
    riskScore: 86,
    role: "core-business-logic",
    x: 310,
    y: 185,
    symbols: [
      { name: "LedgerService", kind: "class", line: 22 },
      { name: "record_double_entry", kind: "async", line: 104 },
      { name: "reconcile_settlement", kind: "async", line: 245 },
    ],
    imports: ["src/infra/stripe_adapter.py", "src/data/postgres_pool.py"],
    dependents: ["src/api/checkout_router.py", "src/workers/settlement_job.py"],
    notes: "Highest load-bearing score in repo. Double-entry invariants tested in 14 unit tests.",
  },
  {
    id: "stripe",
    label: "stripe_adapter.py",
    path: "src/infra/stripe_adapter.py",
    layer: "infra",
    loc: 238,
    complexity: 16,
    fanIn: 4,
    fanOut: 2,
    riskScore: 62,
    role: "external-integration",
    x: 520,
    y: 120,
    symbols: [
      { name: "StripeAdapter", kind: "class", line: 19 },
      { name: "charge_payment_intent", kind: "async", line: 74 },
      { name: "issue_refund", kind: "async", line: 152 },
    ],
    imports: ["src/infra/redis_client.py"],
    dependents: ["src/domain/ledger_service.py"],
    notes: "External payment gateway wrapper. Currently retries inline without circuit breaker.",
  },
  {
    id: "redis",
    label: "redis_client.py",
    path: "src/infra/redis_client.py",
    layer: "infra",
    loc: 94,
    complexity: 6,
    fanIn: 6,
    fanOut: 0,
    riskScore: 41,
    role: "cache-client",
    x: 520,
    y: 250,
    symbols: [
      { name: "get_redis_pool", kind: "function", line: 14 },
      { name: "acquire_lock", kind: "async", line: 48 },
    ],
    imports: [],
    dependents: ["src/auth/jwt_guard.py", "src/infra/stripe_adapter.py"],
    notes: "Shared connection pool. Good candidate for idempotency & rate-limit keys.",
  },
  {
    id: "postgres",
    label: "postgres_pool.py",
    path: "src/data/postgres_pool.py",
    layer: "data",
    loc: 145,
    complexity: 8,
    fanIn: 11,
    fanOut: 0,
    riskScore: 54,
    role: "database-pool",
    x: 310,
    y: 300,
    symbols: [
      { name: "get_tx_session", kind: "async", line: 31 },
      { name: "run_migration_check", kind: "function", line: 98 },
    ],
    imports: [],
    dependents: ["src/domain/ledger_service.py"],
    notes: "Transactional PostgreSQL pool (SQLAlchemy async).",
  },
];

export const SAMPLE_EDGES: SampleEdge[] = [
  { source: "gateway", target: "auth", kind: "confirmed", label: "IMPORTS" },
  { source: "gateway", target: "ledger", kind: "confirmed", label: "IMPORTS" },
  { source: "auth", target: "redis", kind: "confirmed", label: "IMPORTS" },
  { source: "ledger", target: "stripe", kind: "confirmed", label: "IMPORTS" },
  { source: "ledger", target: "postgres", kind: "confirmed", label: "IMPORTS" },
  { source: "stripe", target: "redis", kind: "inferred", label: "INFERRED_LOCK" },
];

export const SAMPLE_FEATURE_LAB = {
  prompt: "Add Redis-backed idempotency & circuit breaker to StripeAdapter",
  confidence: "High (92% grounded in AST + import graph)",
  affectedFiles: [
    { path: "src/infra/stripe_adapter.py", impact: "Direct modify", risk: "Medium" },
    { path: "src/infra/redis_client.py", impact: "Direct reuse", risk: "Low" },
    { path: "src/domain/ledger_service.py", impact: "Transitive caller", risk: "High" },
    { path: "tests/test_stripe_adapter.py", impact: "Add 4 regression tests", risk: "Low" },
  ],
  approaches: [
    {
      name: "Approach A: Redis Idempotency + Sliding Window Breaker (Recommended)",
      pros: "Zero new infra dependencies; reuses existing redis_client.py pool; atomic SET NX EX.",
      cons: "Requires Redis availability fallback (fail-open vs fail-closed policy).",
    },
    {
      name: "Approach B: In-process tenacity circuit breaker only",
      pros: "No Redis hop; simplest implementation.",
      cons: "State not shared across horizontally scaled API workers.",
    },
  ],
  planSteps: [
    "Add `acquire_idempotency_key()` and `record_breaker_failure()` helpers to `src/infra/redis_client.py`.",
    "Wrap `StripeAdapter.charge_payment_intent()` with idempotency check and 5-failure circuit open state.",
    "Surface `PaymentGatewayUnavailable` cleanly in `LedgerService.record_double_entry()`.",
    "Run `pytest tests/test_stripe_adapter.py tests/test_ledger_service.py` in isolated git worktree.",
  ],
  sampleDiff: `--- a/src/infra/stripe_adapter.py
+++ b/src/infra/stripe_adapter.py
@@ -71,6 +71,12 @@ class StripeAdapter:
     async def charge_payment_intent(self, order_id: str, amount_cents: int) -> dict:
+        if await self.redis.is_circuit_open("stripe"):
+            raise PaymentGatewayUnavailable("Stripe circuit breaker open")
+        cached = await self.redis.get_idempotent_result(f"stripe:charge:{order_id}")
+        if cached is not None:
+            return cached
         return await self._post_intent(order_id, amount_cents)`,
};

export const SAMPLE_FINDINGS: SampleFinding[] = [
  {
    id: "SEC-01",
    severity: "HIGH",
    category: "Webhook Verification",
    file: "src/api/checkout_router.py",
    line: 124,
    title: "Timestamp tolerance not enforced on Stripe signature header",
    evidence: "stripe.Webhook.construct_event(payload, sig, secret) called without tolerance=300",
    remediation: "Pass explicit tolerance=300 and reject replayed event IDs via Redis.",
    confidence: "94% (AST match)",
  },
  {
    id: "SEC-02",
    severity: "MEDIUM",
    category: "Auth / Session",
    file: "src/auth/jwt_guard.py",
    line: 41,
    title: "JWT decode allows fallback algorithm list",
    evidence: 'algorithms=["HS256", "RS256"] permits key-confusion if public key is misconfigured',
    remediation: "Pin algorithms to a single expected asymmetric algorithm (RS256).",
    confidence: "89% (AST match)",
  },
  {
    id: "QUAL-01",
    severity: "LOW",
    category: "Maintainability",
    file: "src/domain/ledger_service.py",
    line: 245,
    title: "Cyclomatic complexity (29) exceeds threshold (15)",
    evidence: "reconcile_settlement() contains 11 nested branches and 4 exception handlers",
    remediation: "Extract settlement batching into a dedicated ReconciliationPipeline helper.",
    confidence: "100% (Deterministic)",
  },
];

export const SAMPLE_JOBS: SampleJob[] = [
  {
    id: "job-894",
    name: "AST + Tree-sitter Incremental Index",
    status: "completed",
    duration: "1.84s",
    detail: "148 files parsed, 1,240 symbols, 312 import edges",
    timestamp: "12:46:10",
  },
  {
    id: "job-895",
    name: "Static Security & Secret Scan",
    status: "completed",
    duration: "0.62s",
    detail: "3 findings (1 HIGH, 1 MEDIUM, 1 LOW), 0 raw secrets exposed",
    timestamp: "12:46:12",
  },
  {
    id: "job-896",
    name: "Feature Lab Worktree Dry-Run",
    status: "running",
    duration: "4.10s",
    detail: "Validating StripeAdapter idempotency plan against 14 ledger tests...",
    timestamp: "12:47:55",
  },
];
