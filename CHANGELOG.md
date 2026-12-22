# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.8.0] - 2026-12-21

Breaking migration to the unified APCore SDK: **apcore-js 0.35.0 + apcore-kit 0.3.0**.
All 467 tests pass.

### Changed

- **Dependencies** — replaced the retired split packages (`apcore-toolkit`,
  `apcore-mcp`, `apcore-cli`, `apcore-a2a`) with `apcore-kit ^0.3.0` and raised
  the Core floor to `apcore-js ^0.35.0`. Both are required `peerDependencies`
  and installed as dev dependencies. Declared the Kit 0.3 Option B optional
  peers actually used by imported subpaths: `js-yaml ^4.3.3`,
  `@modelcontextprotocol/sdk 1.32.2`, `@modelcontextprotocol/node 2.1.2`,
  `@modelcontextprotocol/server 2.4.0`, `mcp-embedded-ui ^0.5.2`,
  `@a2a-js/sdk ^1.3.0`, `express ^5.3.0`, `jsonwebtoken ^9.0.3`,
  `ajv ^8.20.0`, `commander ^12.1.0`, `string-width ^7.2.0`,
  `wrap-ansi ^9.0.2`, and `@sinclair/typebox ^0.34.52`.
- **Third-party framework upgrades** — `@nestjs/common`, `@nestjs/core`,
  `@nestjs/platform-express`, and `@nestjs/testing` to `12.7.3` (no NestJS 12
  code changes were required); `rxjs ^7.8.2`, `reflect-metadata ^0.2.2`,
  `typescript ^7.1.2`, `vitest` / `@vitest/coverage-v8 ^5.1.2`, `zod ^4.6.7`,
  `@types/node ^26.6.12`, `@sinclair/typebox ^0.34.52`, `apdev-js ^0.2.8`. TypeScript 7 required removing the deprecated
  `baseUrl` tsconfig option; Vitest 8/oxc is configured with legacy decorators
  (`vitest.config.ts`).
- **Imports** — `apcore-js` imports use `apcore-kit/core`;
  `apcore-toolkit` → `apcore-kit/toolkit`; `apcore-mcp` → `apcore-kit/mcp`
  (with `toOpenaiTools`/`OpenAIConverter` on the independently gated
  `apcore-kit/mcp/openai` subpath); `apcore-cli` → `apcore-kit/cli`;
  `apcore-a2a` → `apcore-kit/a2a`.
- **Governance wiring** — `ApcoreModuleOptions` now accepts `authorizer`, `acl`
  (wrapped in `ACLAuthorizer`), `auditSink`, `auditFailurePolicy`,
  `approvalHandler`, `clock`, `admissionGuards`, `resourceFactories`,
  `unitOfWorkFactory`, `outcomeObservers`, `localZeroConfig`, `auditDisabled`,
  and a prebuilt `registry`. `Executor` is always in Governed Assembly Mode.
  Zero-option `ApcoreModule.forRoot()` mirrors `createApp()` local defaults
  (local zero-config + audit disabled) so existing simple setups keep working.
- **MCP/A2A** — `ApcoreMcpModuleOptions` replaces `mcpMiddleware` with
  `outcomeObservers` (forwarded as Kit's Step 11 `middleware` option) and adds
  `governance`, `acl`, `async`, and `hostConfig`; `ApcoreA2aModuleOptions` adds
  `governance` and `artifactLinks`. When explicit `governance` is supplied the
  services pass the Registry backend so Kit can compile a governed BoundEntry;
  otherwise the prebuilt Executor is used. Authenticated HTTP/SSE MCP and
  embedded/non-loopback A2A serving require that governance + `auth`.
- **Registry discovery** — Core `Registry.discover()` was removed.
  `ApcoreRegistryService.discover()` now performs explicit bounded discovery
  with `apcore-kit/toolkit`'s `scanExtensions()` for `extensionsDir`.
- **Docs/CI** — README, feature docs, examples, and CI (Node 22, frozen
  lockfile, typecheck) updated. Root `package-lock.json` and example npm
  lockfile removed in favor of pnpm lockfiles; `pnpm-workspace.yaml`
  allowlist updated for the new packages.

### Removed

- Re-exports and options for retired APCore 0.35/Kit 0.3 symbols:
  `Middleware`, `*Middleware`, `setAcl`, `ExecutionStrategy`, `PipelineEngine`,
  `buildStrategyFromConfig`, `registerStepType`, and `CallbackApprovalHandler`.
  `ApcoreModuleOptions.middleware`, `ApcoreMcpModuleOptions.strategy`,
  `mcpMiddleware`, and `mcpAcl` were removed; passing `middleware` throws an
  explicit migration error.
- Retired Node-only `apcore-js` passthrough subpaths (`/full`, `/config`,
  `/discovery`, `/sys-modules`, `/events`, `/compiler`, `/observability`).
  `Config`/`ACL`/`ACLRule` now come from `apcore-kit/config`, ops helpers from
  `apcore-kit/ops`, and runtime helpers from `apcore-kit/runtime`.

### Migration Notes

- **Destructive tools now require approval** under the fixed governed pipeline
  (`ExecutionPolicy.gate_destructive` defaults to `true`). Supply an
  `ApprovalHandler` on `ApcoreModule` (e.g. `new InMemoryApprovalHandler('approved')`
  for local demos/tests) or declare `gate_destructive: false` in policy. The
  ACL demo and examples/demo wire `InMemoryApprovalHandler('approved')`.
- **ACL** — pass a Kit `ACL` (from `apcore-kit/config`) as `acl`; it is wrapped
  in `ACLAuthorizer` for two-phase authorization. `ACLDeniedError` remains in
  Core (`apcore-kit/core`).
- **Toolkit compiler peer** — `apcore-kit/toolkit`'s `inferModuleSchemas` uses
  the optional `typescript` peer; installed as a dev dependency for builds.

## [0.7.4] - 2026-11-20

### Added

- `ZodAdapter` now understands **Zod 4** as well as Zod 3. Detection and
  conversion remain structural (Zod is never imported): Zod 4 is recognised by
  `_zod.def.type`, Zod 3 by `_def.typeName`, so the adapter works with either
  major version installed by the host application.
- Zod 4 support covers string formats (`email`, `url`, `uuid`), length checks,
  numeric bounds, `multipleOf`, records, pipes/transforms, `default` /
  `prefault`, literals, enums, and `z.int()` / `z.int32()` (mapped to JSON
  Schema `integer`).

### Fixed

- Preserve Zod 4 null literals, optional fields inside wrappers, strict
  objects, and integer-format bounds when validating module inputs through
  APCore.

### Security

- Upgrade `@modelcontextprotocol/sdk` to `^1.32.0` and the runtime dependency
  `js-yaml` to `^4.3.2`.

### Changed

- Development dependency `zod` moves from 3 to 4; the runtime adapter keeps
  supporting both major versions.
- Refresh the development toolchain to `vitest` / `@vitest/coverage-v8` 5.1.0,
  and include Node types in `tsconfig.json`.

## [0.7.2] - 2026-11-09

### Changed

- Requires `apcore-toolkit >=0.14.2`. `apcore-toolkit` 0.14.1 resolved its own
  `package.json` through `createRequire(import.meta.url)` at module load, which
  throws under `bun build --compile` (`Cannot find module '../package.json' from
  '/$bunfs/root/<entry>'`) and reports the host application's version inside
  bundles that emit real paths. Dependency floor only — `apcore-toolkit` stays an
  external dependency, so no build output changes.

## [0.7.1] - 2026-11-08

### Changed

- Raise the optional `apcore-mcp` peer floor to **0.23.5**, the first release
  whose Async Task Bridge matches `apcore-js` 0.32.3 (options constructor,
  `{ context }` submit, async `getStatus` / `listTasks`). 0.23.4 could install
  against 0.32.3 but failed at runtime. No source code changes are required.
- Add an end-to-end async task bridge test (submit → status) against the
  published `apcore-mcp` 0.23.5.

## [0.7.0] - 2026-11-03

Dependency uplift to the aligned apcore 0.32.3 / apcore-toolkit 0.14.1 / apcore-mcp 0.23.4 / apcore-cli 0.12.7 / apcore-a2a 0.8.5 train. All 453 tests pass.

### Changed

- **Dependency floors raised** — `apcore-js >= 0.32.3`, `apcore-toolkit >= 0.14.1`, `apcore-mcp >= 0.23.4`, `apcore-cli >= 0.12.7`, `apcore-a2a >= 0.8.5`.
- **Node.js floor raised to >= 20** — every upgraded apcore SDK declares `engines.node >= 20`. CI now runs Node 20.
- **MCP option forwarding completed** — `observability`, `outputFormat`, `redactOutput`, `trace`, `strategy`, `approvalStore`, `approvalNotify`, `mcpMiddleware`, and `mcpAcl` are now passed to `serve()` / `asyncServe()`. `mcpMiddleware` / `mcpAcl` map to apcore-mcp's `middleware` / `acl` option names.
- **pnpm supply-chain policy config added** — `pnpm-workspace.yaml` excludes the freshly published `apcore-mcp@0.23.4` from the minimum-release-age gate and allowlists the `esbuild` / `keytar` build scripts, so `pnpm install` works on a clean checkout. The demo's Dockerfile copies the same config.

### Fixed

- **`@ApTool` / `@ApModule` annotations were silently dropped by apcore's field-level merge** — `scannedModuleToFunctionModule()` converted camelCase `ModuleAnnotations` to the snake_case wire form before constructing `FunctionModule`, so multi-word fields (`requiresApproval`, `openWorld`, `cacheTtl`, `cacheKeyFields`, `paginationStyle`) never reached the registry. Annotations now stay camelCase, and `toModuleAnnotations()` additionally accepts snake_case binding YAML keys. `ApToolAnnotations` also exposes apcore's `discoverable` and `extra` fields.
- **`examples/demo` dependency floors** now track the upgraded SDK train.

## [0.6.0] - 2026-07-16

Reachable role-based ACL governance for NestJS routes + dependency uplift to the aligned apcore 0.26.0 / apcore-mcp 0.17.2 governance train. All 448 tests pass.

### Added

- **ACL demo (`examples/acl_demo/`)** — runnable NestJS app showing apcore Access Control List enforcement on module calls, matching the shared cross-integration contract: an `acl.yaml` (admins may call anything; `orders.list` public; else denied), an `OrdersController` that calls `orders.delete` / `orders.list` through `ApcoreExecutorService` and maps `ACLDeniedError` → HTTP 403, and an `X-Roles` demo auth shortcut mapped to an apcore `Identity` via `NestContextFactory`. Covered end-to-end by `tests/integration/acl-demo.spec.ts` (4 cases: admin allowed, anonymous/non-admin denied, public read).

### Fixed

- **`NestContextFactory` dropped roles** — it built `createIdentity(id, type)` without forwarding roles, so apcore ACL rules keyed on `roles` (e.g. `roles: [admin]`) **never matched** and role-based access control silently did nothing from NestJS routes. Roles are now parsed from a comma-separated `X-Roles` header and passed to `createIdentity(id, type, roles)`.

### Changed

- **Dependency floors raised to the aligned governance train and loosened from caret to `>=`** (matching the first-party apcore-dependency convention, so future apcore minor releases need no downstream edits): `apcore-js >= 0.26.0` (was `>= 0.25.0`), `apcore-toolkit >= 0.10.0` (was `^0.9.1`), `apcore-mcp >= 0.17.2`, `apcore-cli >= 0.10.4`, `apcore-a2a >= 0.4.4`.
- **Demo app moved to `examples/demo/`** (was `demo/`), consolidating all examples under `examples/` alongside the new `examples/acl_demo/`. README, the Dockerfile, and docker-compose were updated to the new build-context paths.

## [0.5.0] - 2026-07-06

### Added

- **`ACL.discover(config)` support in demo** — `demo/apcore.yaml` now declares `acl.root: ./acl.yaml`; `app.module.ts` calls `ACL.discover(config)` (new in apcore-js 0.25.0) instead of manually parsing the YAML. Both config and ACL are loaded in a single `Config.discover()` call at module startup.

### Changed

- **Dependency upgrades** — `apcore-js` ≥ 0.25.0, `apcore-toolkit` ^ 0.9.1, `apcore-mcp` ≥ 0.17.0, `apcore-cli` ≥ 0.10.2.
- **`register()`, `registerMethod()`, `registerService()`, `loadFromString()` are now `async`** — `Registry.register()` has returned `Promise<void>` since apcore-js 0.22.0. nestjs-apcore's wrappers now correctly `await` it, matching the fix in apcore-toolkit 0.9.1's `RegistryWriter`. `ApToolScannerService.onModuleInit()` is also now `async` so NestJS awaits tool registration before the app is marked ready. This is a **breaking change** for callers who relied on a synchronous return value from these methods.

### Migration Notes

**Async registration methods** — if you call any of these programmatically, add `await`:

```typescript
// Before (0.5.x)
const id = registry.registerMethod({ ... });
const ids = registry.registerService({ ... });
const ids = bindingLoader.loadFromString(yaml);

// After (0.6.0)
const id = await registry.registerMethod({ ... });
const ids = await registry.registerService({ ... });
const ids = await bindingLoader.loadFromString(yaml);
```

### Added

- **New MCP exports** — `MCPServerFactory` (`MCPServer` alias), `ExecutionRouter`, `RegistryListener`, `TransportManager`, `AsyncTaskBridge`, `createAsyncTaskBridge`, `META_TOOL_NAMES`, `APCORE_META_TOOL_PREFIX`, `ApprovalBridge`, `APPROVAL_META_TOOL_NAMES`, `ElicitationApprovalHandler`, `StorageBackedApprovalHandler`, `InMemoryApprovalStore`, `AnnotationMapper`, `McpSchemaConverter`, `McpErrorMapper`, `ModuleIDNormalizer`, `OpenAIConverter`, `toOpenaiTools`, `installObservability`, `parseTraceparent`, `buildTraceparent`, `REGISTRY_EVENTS`, `APCORE_EVENTS`, `MODULE_ID_PATTERN`, `ErrorCodes`, `MCP_PROGRESS_KEY`, `MCP_ELICIT_KEY`, `buildExplorerAuthHook` re-exported from `apcore-mcp`.
- **New MCP types** — `CallResult`, `HandleCallExtra`, `ExecutionRouterOptions`, `ObservabilityFlag`, `ObservabilityStack`, `AsyncTaskManagerLike`, `ApprovalStore`, `ApprovalRecord`, `ApprovalMetaToolName`, `ConvertOptions`, `ConvertRegistryOptions`, `BuildToolsOptions`, `UsageExporter`.
- **New A2A exports** — `A2AClient`, `AgentCardBuilder`, `SkillMapper`, `PartConverter`, `A2ASchemaConverter`, `A2AErrorMapper`, `A2AServerFactory`, `ApCoreAgentExecutor`, `createAuthMiddleware`, `authIdentityStore`, `getAuthIdentity` re-exported from `apcore-a2a`.
- **New CLI exports** — `main`, `applyToolkitIntegration`, `setAllOptionsHelp`, `LazyGroup`, `CliApprovalHandler`, `ApcliGroup`, `ApcliGroupError`, `RESERVED_GROUP_NAMES`, `APCLI_SUBCOMMAND_NAMES`, `DEFAULT_BUILTIN_GROUP_NAME`, `ExposureFilter`, `registerListCommand`, `registerDescribeCommand`, `registerExecCommand`, `registerValidateCommand`, `registerCompletionCommand`, `registerHealthCommand`, `registerUsageCommand`, `registerEnableCommand`, `registerDisableCommand`, `registerReloadCommand`, `registerConfigCommand`, `registerPipelineCommand`, `registerInitCommand`, `MaxDepthExceededError`, `CircularRefError`, `UnresolvableRefError`, `setLogLevel`, `getLogLevel`, `resolveRefs` re-exported from `apcore-cli`.
- **New CLI types** — `CreateCliOptions`, `ApplyToolkitIntegrationOptions`, `ApcliConfig`, `ApcliMode`.
- **New Toolkit exports** — `SCANNER_VERB_MAP`, `hasPathParams`, `resolveHttpVerb`, `generateSuggestedAlias`, `extractPathParamNames`, `substitutePathParams`, `formatSchema`, `formatModule`, `formatModules`, `formatCsv`, `formatJsonl`, `filterModules`, `deduplicateIds`, `inferAnnotationsFromMethod`, `BindingLoader`, `BindingLoadError`, `HTTPProxyRegistryWriter`, `HTTPProxyRegistryWriterError`, `InvalidFormatError` re-exported from `apcore-toolkit`.
- **New Toolkit types** — `SchemaStyle`, `ModuleStyle`, `GroupBy`, `FormatSchemaOptions`, `FormatModuleOptions`, `FormatModulesOptions`, `FormatCsvOptions`, `BindingLoadOptions`, `HTTPProxyRegistryWriterOptions`, `ProxyRegistry`.
- **`ApcoreMcpModuleOptions` extended** — New fields: `observability` (`ObservabilityFlag`), `outputFormat` (`'json' | 'csv' | 'jsonl'`), `redactOutput`, `trace`, `strategy`, `mcpMiddleware`, `mcpAcl`, `approvalStore`, `approvalNotify`. `metricsCollector` now also accepts `true` to auto-instantiate the built-in metrics collector.

### Changed

- **Dependency upgrades** — `apcore-js` ≥ 0.24.0, `apcore-toolkit` ^ 0.8.1, `apcore-mcp` ≥ 0.16.0, `apcore-cli` ≥ 0.10.0, `apcore-a2a` ≥ 0.4.0. Dev dependencies updated to NestJS 11.
- **`ApcoreExecutorService.validate()` is now `async`** — Returns `Promise<PreflightResult>` to match the upstream `apcore-js` 0.24.0 API. Callers must `await` the result.
- **`normalizeResult` inlined** — `normalizeResult()` was removed from `apcore-js` 0.24.0; an equivalent local helper is now used in `ApcoreRegistryService` and `ApBindingLoader`.

### Removed

The following symbols were removed from upstream `apcore-cli` 0.10.x and are no longer re-exported:

- `BUILTIN_COMMANDS`
- `buildProgramManPage`
- `registerShellCommands` (replaced by `registerCompletionCommand`)
- `registerDiscoveryCommands` (replaced by individual `registerListCommand` / `registerDescribeCommand` / `registerExecCommand` / `registerValidateCommand`)
- `getDisplay`, `getCliDisplayFields` (moved to internal use in apcore-cli)
- `mapType`, `extractHelp` (moved to internal use in apcore-cli)
- `flattenParams` (removed from `apcore-toolkit`)

### Migration Notes

**`validate()` is now async:**

```typescript
// Before (0.4.x)
const result = service.validate('mod.action', {});

// After (0.5.0)
const result = await service.validate('mod.action', {});
```

**Removed CLI exports** — replace `registerDiscoveryCommands(program, executor)` with the four individual registrars:

```typescript
// Before
registerDiscoveryCommands(program, executor);

// After
registerListCommand(program, executor);
registerDescribeCommand(program, executor);
registerExecCommand(program, executor);
registerValidateCommand(program, executor);
```

## [0.4.0] - 2026-03-30

### Added

- **CLI module** — `ApcoreCliModule.forRoot()` and `ApcoreCliService` for integrating `apcore-cli` into a NestJS application. `ApcoreModule.forRoot()` / `forRootAsync()` now accept an optional `cli` config and automatically import `ApcoreCliModule`.
- **A2A module** — `ApcoreA2aModule.forRoot()` and `ApcoreA2aService` for integrating the Agent-to-Agent (`apcore-a2a`) protocol server. `ApcoreModule.forRoot()` / `forRootAsync()` now accept an optional `a2a` config and automatically import `ApcoreA2aModule`.
- **CLI re-exports** — `createCli`, `buildModuleCommand`, `LazyModuleGroup`, `GroupedModuleGroup`, `BUILTIN_COMMANDS`, audit-logger helpers (`AuditLogger`, `setAuditLogger`, `getAuditLogger`), auth/security primitives (`AuthProvider`, `ConfigEncryptor`, `Sandbox`), error classes (`ApprovalTimeoutError`, `ApprovalDeniedError`, `AuthenticationError`, `ConfigDecryptionError`, `ModuleExecutionError`, `ModuleNotFoundError`, `SchemaValidationError`), formatting utilities, and `EXIT_CODES` / `exitCodeForError` re-exported from `nestjs-apcore`.
- **A2A re-exports** — `serveA2A`, `asyncServeA2A`, `A2AJWTAuthenticator`, and associated `A2AAuthenticator` / `A2AClaimMapping` types re-exported for convenience.
- **Toolkit additions** — `deepResolveRefs`, `AIEnhancer`, `DisplayResolver`, `createWriteResult`, `WriteError`, verifier chain utilities (`YAMLVerifier`, `SyntaxVerifier`, `RegistryVerifier`, `MagicBytesVerifier`, `JSONVerifier`, `runVerifierChain`), and related option types re-exported from `apcore-toolkit`.
- **DI tokens** — `APCORE_CLI_MODULE_OPTIONS` and `APCORE_A2A_MODULE_OPTIONS` constants exported for custom provider overrides.

## [0.3.2] - 2026-03-22

### Changed
- Rebrand: aipartnerup → aiperceivable

## [0.3.1] - 2026-03-15

### Changed

- **Demo** — Renamed `examples/` directory to `demo/` and switched to pnpm for Docker builds.

### Added

- **CI** — Initial GitHub Actions workflow for build, test, and pre-commit checks.

## [0.3.0] - 2026-03-15

### Changed

- **Consolidated module** — MCP server and tool scanner integration moved directly into `ApcoreModule`, simplifying setup. `ApcoreModule.forRoot()` now accepts an optional `mcp` config and automatically imports `ApcoreMcpModule` and registers `ApToolScannerService` — no need to import them separately.
- **`forRoot()` default** — `ApcoreModule.forRoot()` can now be called with no arguments for a minimal Registry + Executor setup.
- **`forRootAsync()` MCP** — Added static `mcp` option to `ApcoreModuleAsyncOptions` for defining MCP config at module-definition time.
- **README** — Updated Quick Start and API Reference to reflect the consolidated module pattern.

## [1.1.0] - 2026-03-14

### Changed

- **Package publishing** — Removed the `"private"` field from `package.json` to allow npm publishing.

## [1.0.0] - 2026-03-14

### Added

- **apcore-toolkit integration** — Adopted `apcore-toolkit`'s `ScannedModule` as the intermediate representation for all module creation paths (decorator scanner, programmatic registration, YAML binding loader). Added `scannedModuleToFunctionModule()` and `toModuleAnnotations()` shared factory utilities.
- **`asyncServe` support** — Re-exported `asyncServe` and `APCoreMCP` class from `apcore-mcp` for programmatic server management.
- **Serialisation helpers** — `ApcoreRegistryService.toScannedModule()`, `toDict()`, and `toDicts()` for converting registered modules to toolkit intermediates and snake_case dictionaries.
- **Toolkit re-exports** — `BaseScanner`, `createScannedModule`, `cloneModule`, schema extraction utilities, writers (`YAMLWriter`, `TypeScriptWriter`, `RegistryWriter`), and serialisation helpers (`moduleToDict`, `modulesToDicts`, `annotationsToDict`, `toMarkdown`, etc.) re-exported from `nestjs-apcore`.
- **New types** — `ScanOptions`, `BoundExecuteFn`, `PreflightResult`, `PreflightCheckResult`, and additional `apcore-mcp` option types (`AsyncServeOptions`, `AsyncServeApp`, `APCoreMCPOptions`, etc.).

### Changed

- **`normalizeReturnValue` → `normalizeResult`** — Replaced local `normalizeReturnValue()` helpers in `ApcoreRegistryService` and `ApBindingLoader` with `normalizeResult()` from `apcore-js`.
- **`validate()` signature** — `ApcoreExecutorService.validate()` now returns `PreflightResult` (was `ValidationResult`) and accepts optional `context` parameter.
- **Schema handling** — Module creation now uses plain JSON Schema objects (`Record<string, unknown>`) instead of TypeBox `TSchema` for input/output schemas, improving interoperability.
- **Scanner refactor** — `ApToolScannerService` refactored to produce `ScannedModule` intermediates via `apcore-toolkit` before converting to `FunctionModule`.

## [0.1.0] - 2026-03-01

Initial release.

### Added

- **Core module** — `ApcoreModule.forRoot()` / `forRootAsync()` providing `ApcoreRegistryService` and `ApcoreExecutorService` as global NestJS singletons wrapping the upstream `apcore-js` `Registry` and `Executor`.
- **MCP module** — `ApcoreMcpModule.forRoot()` / `forRootAsync()` providing `ApcoreMcpService` that wraps `serve()` and `toOpenaiTools()` from `apcore-mcp`. Supports `stdio`, `streamable-http`, and `sse` transports, Tool Explorer UI, JWT authentication, Prometheus metrics, and lifecycle management via `OnApplicationBootstrap` / `OnModuleDestroy`.
- **Decorators** — `@ApTool`, `@ApModule`, `@ApContext` for marking NestJS service methods as apcore tools. `ApToolScannerService` auto-discovers decorated methods at startup and registers them as `FunctionModule` instances.
- **Programmatic registration** — `ApcoreRegistryService.registerMethod()` and `registerService()` for registering methods without decorators.
- **YAML binding loader** — `ApBindingLoader` for registering tools from YAML files, supporting `module_id`, `target`, schemas, annotations, and tags.
- **Schema adapters** — Pluggable schema extraction with 4 built-in adapters (TypeBox at priority 100, Zod at 50, raw JSON Schema at 30, class-validator DTO at 20). `SchemaExtractor` auto-detects format via priority chain. Custom adapters supported via `SchemaExtractor.registerAdapter()`.
- **Re-exported helpers** — `reportProgress`, `elicit`, `createBridgeContext`, `JWTAuthenticator`, `getCurrentIdentity`, `identityStorage` and associated types re-exported from `nestjs-apcore` for convenience.
- **ID generation utilities** — `normalizeClassName`, `normalizeMethodName`, `generateModuleId` for consistent module ID generation (e.g. `EmailService.sendBatch` → `email.send_batch`).
- **Demo app** — Complete NestJS application in `demo/` with `TodoModule` (CRUD + REST controller, dual-protocol) and `WeatherModule` (DI chain with `GeoService`). Demonstrates optional JWT authentication via `JWT_SECRET` env var and `getCurrentIdentity()` usage inside a tool method. Includes Dockerfile, docker-compose.yml, and README with test token and cURL examples.
- **Test suite** — 358 tests across 17 test files covering all modules, services, decorators, schema adapters, YAML binding loader, ID generation utilities, and integration scenarios.
