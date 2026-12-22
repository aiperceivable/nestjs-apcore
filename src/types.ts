// Re-export upstream types from apcore-kit/core
export type {
  ModuleAnnotations,
  ModuleExample,
  Module,
  Context,
  Identity,
  ModuleDescriptor,
  PreflightResult,
  PreflightCheckResult,
  ValidationResult,
} from 'apcore-kit/core';
import type {
  ACL,
  ACLOptions,
} from 'apcore-kit/config';
import type {
  AdmissionGuard,
  ApprovalHandler,
  AuditFailurePolicy,
  AuditSink,
  Authorizer,
  Clock,
  OutcomeObserver,
  Registry,
  ResourceFactory,
  UnitOfWorkFactory,
} from 'apcore-kit/core';

// ---------------------------------------------------------------------------
// Annotation / option types for decorators and module configuration
// ---------------------------------------------------------------------------

/** Annotations describing tool behavior characteristics. */
export interface ApToolAnnotations {
  readonly?: boolean;
  destructive?: boolean;
  idempotent?: boolean;
  requiresApproval?: boolean;
  openWorld?: boolean;
  streaming?: boolean;
  cacheable?: boolean;
  cacheTtl?: number;
  cacheKeyFields?: string[] | null;
  paginated?: boolean;
  paginationStyle?: 'cursor' | 'offset' | 'page';
  /** Whether the module appears in enumeration surfaces. Default: true. */
  discoverable?: boolean;
  /** Extension dictionary for ecosystem package metadata. */
  extra?: Record<string, unknown>;
}

/** Example entry for a tool invocation. */
export interface ApToolExample {
  title: string;
  inputs: Record<string, unknown>;
  output: Record<string, unknown>;
  description?: string;
}

/** Options accepted by the @ApTool decorator. */
export interface ApToolOptions {
  description: string;
  id?: string | null;
  inputSchema?: unknown | null;
  outputSchema?: unknown | null;
  annotations?: ApToolAnnotations | null;
  tags?: string[];
  documentation?: string | null;
  examples?: ApToolExample[];
}

/** Options accepted by the @ApModule decorator. */
export interface ApModuleOptions {
  namespace: string;
  description?: string | null;
  tags?: string[];
  annotations?: ApToolAnnotations | null;
}

// ---------------------------------------------------------------------------
// NestJS dynamic-module option types
// ---------------------------------------------------------------------------

/** Options for ApcoreModule.forRoot(). */
export interface ApcoreModuleOptions {
  /**
   * Directory used for explicit file-system module discovery.
   *
   * Call `ApcoreRegistryService.discover()` (or provide a prebuilt `registry`
   * created with `createDiscoveryRegistry`) to load extensions. Core 0.35
   * removed implicit `Registry.discover()`.
   */
  extensionsDir?: string | null;
  /** Prebuilt Core Registry. When omitted, a fresh Registry is created. */
  registry?: Registry | null;
  /** Kit ACL instance. Wrapped in `ACLAuthorizer` for the governed executor. */
  acl?: ACL | ACLOptions | null;
  /** Explicit Core Authorizer. Takes precedence over `acl`. */
  authorizer?: Authorizer | null;
  /** Fail-closed audit sink. When omitted, audit is disabled (local mode). */
  auditSink?: AuditSink | null;
  /** Audit failure policy. Default: `'fail_closed'` when an auditSink is set. */
  auditFailurePolicy?: AuditFailurePolicy;
  /** Snapshot-bound three-method ApprovalHandler. */
  approvalHandler?: ApprovalHandler | null;
  /** Monotonic clock implementation. */
  clock?: Clock | null;
  /** Step 8 admission guards (e.g. `CircuitBreakerGuard`). */
  admissionGuards?: readonly AdmissionGuard[];
  /** Step 9 resource factories. */
  resourceFactories?: readonly ResourceFactory[];
  /** Step 9 optional unit-of-work factory. */
  unitOfWorkFactory?: UnitOfWorkFactory | null;
  /** Step 11 read-only outcome observers (replaces retired middleware). */
  outcomeObservers?: readonly OutcomeObserver[];
  /**
   * Explicit local zero-config mode. Defaults to `true` when no authorizer or
   * ACL is configured (mirrors `createApp()`).
   */
  localZeroConfig?: boolean;
  /** Explicitly disable audit writes. Defaults to `true` when no auditSink is set. */
  auditDisabled?: boolean;
  bindings?: string | null;
  /** Optional MCP server configuration. If provided, ApcoreMcpModule is automatically imported. */
  mcp?: ApcoreMcpModuleOptions;
  /** Optional CLI configuration. If provided, ApcoreCliModule is automatically imported. */
  cli?: ApcoreCliModuleOptions;
  /** Optional A2A server configuration. If provided, ApcoreA2aModule is automatically imported. */
  a2a?: ApcoreA2aModuleOptions;
  schema?: {
    adapters?: string[];
    strictOutput?: boolean;
  };
}

/** Async options for ApcoreModule.forRootAsync(). */
export interface ApcoreModuleAsyncOptions {
  imports?: unknown[];
  useFactory: (
    ...args: unknown[]
  ) => Promise<ApcoreModuleOptions> | ApcoreModuleOptions;
  inject?: unknown[];
  /**
   * Static surface configurations — evaluated at module-definition time.
   *
   * Because `useFactory` resolves asynchronously, dynamic-module imports
   * must be decided statically. Provide surface config here rather than
   * returning it from the factory.
   */
  mcp?: ApcoreMcpModuleOptions;
  cli?: ApcoreCliModuleOptions;
  a2a?: ApcoreA2aModuleOptions;
}

/** Options for ApcoreMcpModule.forRoot(). */
export interface ApcoreMcpModuleOptions {
  transport?: 'stdio' | 'streamable-http' | 'sse';
  host?: string;
  port?: number;
  name?: string;
  version?: string;
  tags?: string[] | null;
  prefix?: string | null;
  explorer?: boolean;
  explorerPrefix?: string;
  allowExecute?: boolean;
  explorerTitle?: string;
  explorerProjectName?: string;
  explorerProjectUrl?: string;
  dynamic?: boolean;
  validateInputs?: boolean;
  logLevel?: 'DEBUG' | 'INFO' | 'WARNING' | 'ERROR' | 'CRITICAL';
  onStartup?: () => void | Promise<void>;
  onShutdown?: () => void | Promise<void>;
  metricsCollector?: import('apcore-kit/mcp').MetricsExporter | boolean;
  authenticator?: import('apcore-kit/mcp').Authenticator;
  requireAuth?: boolean;
  exemptPaths?: string[];
  approvalHandler?: unknown;
  outputFormatter?: (result: Record<string, unknown>) => string;
  /** Enable full observability stack (metrics + usage observers). */
  observability?: import('apcore-kit/mcp').ObservabilityFlag;
  /** Built-in output format ("json", "csv", "jsonl"). */
  outputFormat?: 'json' | 'csv' | 'jsonl';
  /** Redact sensitive fields from tool output. Default: true. */
  redactOutput?: boolean;
  /** Enable pipeline trace in tool responses. Default: false. */
  trace?: boolean;
  /**
   * Optional Step 11 OutcomeObserver instances forwarded to the MCP server
   * (`serve()` / `asyncServe()` accept them under the `middleware` option).
   */
  outcomeObservers?: unknown[];
  /**
   * Governed registry backend configuration. When supplied, the MCP server is
   * started from the Registry with this authorizer/audit sink (required for
   * authenticated HTTP/SSE serving). A prebuilt Executor otherwise owns its
   * governance.
   */
  governance?: {
    authorizer: import('apcore-kit/core').Authorizer;
    auditSink?: import('apcore-kit/core').AuditSink | null;
  };
  /** Kit ACL for a registry-backed MCP server (defaults to Config `mcp.acl`). */
  acl?: unknown;
  /** Pluggable ApprovalStore for async approval polling. */
  approvalStore?: unknown;
  /** Callback invoked when a new approval is requested. */
  approvalNotify?: (approvalId: string, moduleId: string, args: Record<string, unknown>) => Promise<void>;
  /** Configure the Async Task Bridge (`true` by default in apcore-kit/mcp). */
  async?: boolean | { enabled?: boolean; maxConcurrent?: number; maxTasks?: number };
  /** Opt into Config Bus host configuration for an explicitly supplied backend. */
  hostConfig?: boolean;
}

/** Async options for ApcoreMcpModule.forRootAsync(). */
export interface ApcoreMcpModuleAsyncOptions {
  imports?: unknown[];
  useFactory: (
    ...args: unknown[]
  ) => Promise<ApcoreMcpModuleOptions> | ApcoreMcpModuleOptions;
  inject?: unknown[];
}

/** Options for ApcoreCliModule.forRoot(). */
export interface ApcoreCliModuleOptions {
  /** Path to the extensions directory (default: ./extensions). */
  extensionsDir?: string;
  /** Program name shown in help output (default: inferred from argv). */
  progName?: string;
  /**
   * Show all options in `--help` output, including built-in apcore options.
   * Users can also toggle this at runtime with `--help --verbose`.
   * Default: false.
   */
  verboseHelp?: boolean;
  /**
   * Base URL for online documentation.
   *
   * Per-command help shows `Docs: {url}/commands/{name}`.
   * Man page SEE ALSO includes `Full documentation at {url}`.
   * No default — disabled when not set.
   */
  docsUrl?: string | null;
}

/** Async options for ApcoreCliModule.forRootAsync(). */
export interface ApcoreCliModuleAsyncOptions {
  imports?: unknown[];
  useFactory: (
    ...args: unknown[]
  ) => Promise<ApcoreCliModuleOptions> | ApcoreCliModuleOptions;
  inject?: unknown[];
}

/** Options for ApcoreA2aModule.forRoot(). */
export interface ApcoreA2aModuleOptions {
  /** Agent card name (default: inferred from registry config). */
  name?: string;
  /** Agent card description (default: inferred from registry config). */
  description?: string;
  /** Agent card version (default: inferred from registry config). */
  version?: string;
  /** Public URL of this A2A server (used in the agent card). */
  url?: string;
  /** Host address for the standalone HTTP server. Default: "0.0.0.0". */
  host?: string;
  /**
   * Port for the standalone HTTP server.
   *
   * When set, `ApcoreA2aService` starts a standalone server on
   * `onApplicationBootstrap`. Omit to use `asyncServe()` for embedding.
   */
  port?: number;
  /** Optional Authenticator for request auth. */
  auth?: unknown;
  /** Optional task store for A2A task persistence. */
  taskStore?: unknown;
  /** CORS allowed origins. */
  corsOrigins?: string[];
  /** Enable the A2A explorer UI. Default: false. */
  explorer?: boolean;
  /** URL prefix for the explorer. Default: "/explorer". */
  explorerPrefix?: string;
  /**
   * Explicit Core governance for A2A serving from the Registry.
   *
   * Required by apcore-kit/a2a for embedded (`asyncServe()`) and non-loopback
   * serving, together with an authenticated transport (`auth`).
   */
  governance?: {
    authorizer: import('apcore-kit/core').Authorizer;
    auditSink: import('apcore-kit/core').AuditSink;
  };
  /** Optional artifact link policy forwarded to apcore-kit/a2a. */
  artifactLinks?: unknown;
  /** Execution timeout in seconds. Default: 300 (5 minutes). */
  executionTimeout?: number;
  /** Enable Prometheus /metrics endpoint. Default: false. */
  metrics?: boolean;
  /** Log level for the standalone server. */
  logLevel?: string;
  /** Graceful shutdown timeout in seconds. Default: 30. */
  shutdownTimeout?: number;
}

/** Async options for ApcoreA2aModule.forRootAsync(). */
export interface ApcoreA2aModuleAsyncOptions {
  imports?: unknown[];
  useFactory: (
    ...args: unknown[]
  ) => Promise<ApcoreA2aModuleOptions> | ApcoreA2aModuleOptions;
  inject?: unknown[];
}

// ---------------------------------------------------------------------------
// Internal registration types used by the scanning / bridging layer
// ---------------------------------------------------------------------------

/** Options for registering a single method as an apcore module. */
export interface RegisterMethodOptions {
  instance: object;
  method: string;
  description: string;
  id?: string;
  inputSchema?: unknown;
  outputSchema?: unknown;
  annotations?: ApToolAnnotations;
  tags?: string[];
  documentation?: string | null;
  examples?: ApToolExample[];
}

/** Options for registering an entire service (multiple methods) at once. */
export interface RegisterServiceOptions {
  instance: object;
  description?: string;
  methods: string[] | '*';
  exclude?: string[];
  namespace?: string;
  annotations?: ApToolAnnotations;
  tags?: string[];
  methodOptions?: Record<string, Partial<RegisterMethodOptions>>;
}
