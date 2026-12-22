# nestjs-apcore

NestJS adapter for the [APCore](https://apstack.org) AI-Perceivable module ecosystem, built on **apcore-js 0.35** and the unified **apcore-kit 0.3** SDK. Turn your existing NestJS services into AI-callable [MCP](https://modelcontextprotocol.io/) tools and OpenAI-compatible function definitions — with zero changes to your business logic.

## Features

- **Decorator-driven** — Mark methods with `@ApTool` and classes with `@ApModule` to expose them as AI tools
- **Auto-discovery** — tools are scanned and registered at startup automatically
- **One-stop setup** — `ApcoreModule.forRoot()` handles Registry, Executor, Scanner, and optional MCP server in a single call
- **Multi-schema support** — TypeBox, Zod, class-validator DTOs, and plain JSON Schema, auto-detected via a priority chain
- **MCP server built-in** — Serve tools over stdio, Streamable HTTP, or SSE transports with optional Tool Explorer UI
- **OpenAI-compatible** — Convert registered tools to OpenAI function-calling format with `toOpenaiTools()`
- **YAML bindings** — Register tools declaratively from YAML files without touching source code
- **Dual access** — Services remain injectable into REST controllers while simultaneously available as MCP tools

## Installation

```bash
npm install nestjs-apcore apcore-js apcore-kit
```

**Peer dependencies** (required):

```bash
npm install @nestjs/common @nestjs/core reflect-metadata rxjs
```

`nestjs-apcore` follows the APCore Kit 0.3 **Option B** packaging model:
`apcore-js` and `apcore-kit` are required peers (single-copy Core identity is
guaranteed through `apcore-kit/core`), while `nestjs-apcore` declares the
optional Kit peer packages used by its MCP, A2A, CLI, and Toolkit surfaces
(`@modelcontextprotocol/sdk`, `@modelcontextprotocol/node`,
`@modelcontextprotocol/server`, `mcp-embedded-ui`, `@a2a-js/sdk`, `express`,
`jsonwebtoken`, `ajv`, `commander`, `string-width`, `wrap-ansi`, `js-yaml`,
`@sinclair/typebox`).

**Optional** (for schema adapters):

```bash
npm install zod                                # ZodAdapter
npm install class-validator class-transformer  # DtoAdapter
```

**Requirements:** Node.js >= 20.10 (apcore-kit floor; tests/CI run on Node 22), NestJS >= 10 (tested with NestJS 12)

## Quick Start

### 1. Wire up the module

```typescript
// app.module.ts
import { Module } from '@nestjs/common';
import { ApcoreModule } from 'nestjs-apcore';

@Module({
  imports: [
    ApcoreModule.forRoot({
      mcp: {
        transport: 'streamable-http',
        port: 8000,
        name: 'my-app',
        explorer: true,
        allowExecute: true,
      },
    }),
    TodoModule,
  ],
})
export class AppModule {}
```

### 2. Decorate your services

```typescript
// todo.service.ts
import { Injectable } from '@nestjs/common';
import { Type } from '@sinclair/typebox';
import { ApModule, ApTool } from 'nestjs-apcore';

@ApModule({ namespace: 'todo', description: 'Todo list management' })
@Injectable()
export class TodoService {
  private todos = [];

  @ApTool({
    description: 'List all todos, optionally filtered by status',
    inputSchema: Type.Object({
      done: Type.Optional(Type.Boolean()),
    }),
    annotations: { readonly: true, idempotent: true },
    tags: ['todo', 'query'],
  })
  list(inputs: Record<string, unknown>) {
    const { done } = inputs;
    const filtered = done !== undefined
      ? this.todos.filter((t) => t.done === done)
      : this.todos;
    return { todos: filtered, count: filtered.length };
  }

  @ApTool({
    description: 'Create a new todo item',
    inputSchema: Type.Object({
      title: Type.String(),
    }),
    annotations: { readonly: false },
    tags: ['todo', 'mutate'],
  })
  create(inputs: Record<string, unknown>) {
    const todo = { id: this.todos.length + 1, title: inputs.title, done: false };
    this.todos.push(todo);
    return todo;
  }
}
```

### 3. Boot the app

```typescript
// main.ts
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  await app.listen(3000);
  // MCP server starts automatically on port 8000
}
bootstrap();
```

Your service is now available as:
- **REST API** at `http://localhost:3000` (via NestJS controllers)
- **MCP server** at `http://localhost:8000` (for AI agents)
- **Tool Explorer** at `http://localhost:8000/explorer/` (interactive web UI)

## API Reference

### ApcoreModule

The single entry point. Provides the core `Registry`, `Executor`, and `ApToolScannerService` as global NestJS singletons. Optionally integrates the MCP server.

```typescript
// Sync — with MCP server
ApcoreModule.forRoot({
  extensionsDir?: string | null,   // loaded by ApcoreRegistryService.discover()
  registry?: Registry | null,      // prebuilt Registry (e.g. createDiscoveryRegistry)
  acl?: ACL | ACLOptions | null,   // wrapped in ACLAuthorizer (apcore-kit/config)
  authorizer?: Authorizer | null,  // explicit Core Authorizer (precedence over acl)
  auditSink?: AuditSink | null,    // fail-closed audit; omitted => audit disabled
  auditFailurePolicy?: 'fail_closed' | 'fail_open',
  approvalHandler?: ApprovalHandler | null,
  outcomeObservers?: OutcomeObserver[], // replaces retired middleware
  admissionGuards?: AdmissionGuard[],
  resourceFactories?: ResourceFactory[],
  unitOfWorkFactory?: UnitOfWorkFactory | null,
  localZeroConfig?: boolean,       // default: true when no authorizer/acl
  auditDisabled?: boolean,         // default: true when no auditSink
  mcp?: ApcoreMcpModuleOptions,  // if provided, MCP server starts automatically
})

// Sync — without MCP (Registry + Executor only)
ApcoreModule.forRoot()

// Async (e.g. inject ConfigService)
ApcoreModule.forRootAsync({
  imports: [ConfigModule],
  useFactory: (config: ConfigService) => ({
    extensionsDir: config.get('EXTENSIONS_DIR'),
  }),
  inject: [ConfigService],
  mcp: { transport: 'streamable-http', port: 8000 },  // static, evaluated at definition time
})
```

#### MCP Options

| Field | Type | Description |
|---|---|---|
| `transport` | `'stdio' \| 'streamable-http' \| 'sse'` | Transport protocol |
| `host` | `string` | Bind host |
| `port` | `number` | Bind port |
| `name` | `string` | Server name |
| `version` | `string` | Server version |
| `explorer` | `boolean` | Enable Tool Explorer web UI |
| `allowExecute` | `boolean` | Allow tool execution from Explorer |
| `authenticator` | `Authenticator` | JWT or custom auth strategy |
| `requireAuth` | `boolean` | Reject unauthenticated requests (default: `true`) |
| `exemptPaths` | `string[]` | Paths exempt from auth (default: `["/health", "/metrics"]`) |
| `tags` | `string[]` | Only expose tools with these tags |
| `prefix` | `string` | Only expose tools with this ID prefix |
| `logLevel` | `string` | `'DEBUG' \| 'INFO' \| 'WARNING' \| 'ERROR' \| 'CRITICAL'` |
| `metricsCollector` | `MetricsExporter \| true` | Enables `/metrics` endpoint; `true` auto-instantiates |
| `observability` | `ObservabilityFlag` | Full stack: metrics + usage observers + `/usage` endpoint |
| `outputFormat` | `'json' \| 'csv' \| 'jsonl'` | Built-in result serialisation format |
| `redactOutput` | `boolean` | Redact sensitive fields from tool output (default: `true`) |
| `trace` | `boolean` | Attach pipeline trace to tool responses (default: `false`) |
| `approvalHandler` | `ApprovalHandler` | Three-method Core ApprovalHandler (configure on `ApcoreModule` for a prebuilt Executor) |
| `approvalStore` | `ApprovalStore` | Pluggable approval store; auto-wires `StorageBackedApprovalHandler` |
| `approvalNotify` | `function` | Callback on new approval request (Slack/email fan-out) |
| `outcomeObservers` | `OutcomeObserver[]` | Step 11 OutcomeObservers (forwarded as Kit's `middleware` option) |
| `governance` | `{ authorizer, auditSink }` | Governed registry backend for authenticated HTTP/SSE serving |
| `acl` | `unknown` | Kit ACL for a registry-backed MCP server |
| `async` | `boolean \| object` | Async Task Bridge configuration |
| `hostConfig` | `boolean` | Opt into Config Bus host configuration |
| `onStartup` | `() => void` | Callback after server starts |
| `onShutdown` | `() => void` | Callback before server stops |

> **Governance note:** `strategy`, `middleware`, `mcpMiddleware`, and `mcpAcl`
> were removed in APCore 0.35/Kit 0.3. A prebuilt Executor owns its authorizer,
> audit sink, and approval handler — configure them on `ApcoreModule`. For
> authenticated HTTP/SSE MCP serving, supply `governance` (and an
> `authenticator`) so the Kit can compile a governed `BoundEntry` from the
> Registry. Destructive modules require an `ApprovalHandler` by default
> (`ExecutionPolicy` gates `destructive` unless `gate_destructive: false`).

#### Standalone MCP Module

If you prefer to configure the MCP server separately (e.g. different lifecycle), you can import `ApcoreMcpModule` directly:

```typescript
@Module({
  imports: [
    ApcoreModule.forRoot(),
    ApcoreMcpModule.forRoot({ transport: 'streamable-http', port: 8000 }),
  ],
})
export class AppModule {}
```

### Decorators

| Decorator | Target | Description |
|---|---|---|
| `@ApModule(opts)` | Class | Sets namespace for all `@ApTool` methods (e.g. `todo`) |
| `@ApTool(opts)` | Method | Registers the method as an AI-callable tool |
| `@ApContext()` | Parameter | Injects the apcore `Context` object (callerId, trace info) |

#### `@ApTool` options

```typescript
@ApTool({
  description: string,        // required
  id?: string,                 // auto-generated in snake_case if omitted (e.g. 'email.send_batch')
  inputSchema?: any,           // TypeBox, Zod, DTO class, or JSON Schema
  outputSchema?: any,
  annotations?: {
    readonly?: boolean,
    destructive?: boolean,
    idempotent?: boolean,
    requiresApproval?: boolean,
    openWorld?: boolean,
    streaming?: boolean,
  },
  tags?: string[],
  documentation?: string,
  examples?: ApToolExample[],
})
```

### Services

| Service | Description |
|---|---|
| `ApcoreRegistryService` | Register/unregister tools, query the registry — `register()`, `registerMethod()`, `registerService()` are async since 0.6.0 |
| `ApcoreExecutorService` | Execute tools: `call()`, `stream()`, `validate()` (async since 0.5.0) |
| `ApcoreMcpService` | MCP server lifecycle: `start()`, `stop()`, `restart()`, `toOpenaiTools()` |
| `ApcoreCliService` | CLI program/help integration — wraps `createCli()` and `configureManHelp()` from `apcore-kit/cli` |
| `ApcoreA2aService` | A2A server lifecycle: `start()`, `stop()`, `asyncServe()` (embedded/non-loopback requires `governance` + `auth`) |
| `ApToolScannerService` | Auto-discovers and registers `@ApTool` decorated methods at startup |

> **Breaking change in 0.5.0:** `ApcoreExecutorService.validate()` now returns `Promise<PreflightResult>` — add `await` at call sites.

### Schema Adapters

Schemas are auto-detected and converted via a priority chain:

| Adapter | Priority | Input |
|---|---|---|
| TypeBoxAdapter | 100 | `@sinclair/typebox` schemas |
| ZodAdapter | 50 | Zod schemas |
| JsonSchemaAdapter | 30 | Plain JSON Schema objects |
| DtoAdapter | 20 | `class-validator` decorated DTO classes |

### YAML Bindings

Register tools without decorators:

```yaml
bindings:
  - module_id: email.send
    target: EmailService.send
    description: Send an email
    input_schema:
      type: object
      properties:
        to: { type: string }
        subject: { type: string }
        body: { type: string }
    tags: [email, mutate]
    annotations:
      readonly: false
```

### JWT Authentication

Enable JWT auth by passing a `JWTAuthenticator` in the `mcp` config. The Explorer UI and `/health` endpoint are always exempt.

```typescript
import { ApcoreModule, JWTAuthenticator, getCurrentIdentity } from 'nestjs-apcore';

// In app.module.ts
ApcoreModule.forRoot({
  mcp: {
    transport: 'streamable-http',
    port: 8000,
    authenticator: process.env.JWT_SECRET
      ? new JWTAuthenticator({ secret: process.env.JWT_SECRET })
      : undefined,
  },
})

// Inside any @ApTool method
list(inputs: Record<string, unknown>) {
  const caller = getCurrentIdentity()?.id ?? 'anonymous';
  return { items: [...], caller };
}
```

### A2A Module

Expose your tools as an [Agent-to-Agent](https://a2aprotocol.ai/) server:

```typescript
ApcoreModule.forRoot({
  a2a: {
    name: 'my-agent',
    port: 9000,
    url: 'https://my-agent.example.com',
    explorer: true,
  },
})
```

Embed into the NestJS HTTP server instead of running standalone:

```typescript
const a2aApp = await a2aService.asyncServe();
nestApp.use('/a2a', a2aApp);
```

`apcore-kit/a2a` 0.3 requires explicit governance (`{ authorizer, auditSink }`)
and an authenticated transport (`auth`) for embedded `asyncServe()` and
non-loopback serving. Pass both in `ApcoreModule.forRoot({ a2a: { governance,
auth } })`; a local loopback standalone server can still serve a prebuilt
governed Executor without them.

The `A2AClient` is also re-exported for calling remote A2A servers:

```typescript
import { A2AClient } from 'nestjs-apcore';
const client = new A2AClient({ baseUrl: 'https://other-agent.example.com' });
const result = await client.runTask({ skill: 'weather.forecast', input: { city: 'Tokyo' } });
```

### CLI Module

Integrate `apcore-kit/cli` with NestJS for a standalone command-line interface:

```typescript
ApcoreModule.forRoot({
  cli: {
    progName: 'my-cli',
    docsUrl: 'https://docs.example.com',
  },
})
```

### Re-exported Utilities

All utilities are importable directly from `nestjs-apcore`.

**`apcore-kit/mcp` (and `apcore-kit/mcp/openai`):**
- `reportProgress`, `elicit`, `createBridgeContext`, `toOpenaiTools`
- `JWTAuthenticator`, `getCurrentIdentity`, `identityStorage`, `buildExplorerAuthHook`
- `MCPServerFactory` (`MCPServer`), `ExecutionRouter`, `AsyncTaskBridge`, `ApprovalBridge`
- `ElicitationApprovalHandler`, `StorageBackedApprovalHandler`, `InMemoryApprovalStore`
- `OpenAIConverter`, `AnnotationMapper`, `McpSchemaConverter`, `McpErrorMapper`, `ModuleIDNormalizer`
- `installObservability`, `parseTraceparent`, `buildTraceparent`
- Constants: `MCP_NAMESPACE`, `MCP_ENV_PREFIX`, `MCP_DEFAULTS`, `MCP_PROGRESS_KEY`, `MCP_ELICIT_KEY`, `REGISTRY_EVENTS`, `APCORE_EVENTS`, `MODULE_ID_PATTERN`, `ErrorCodes`

**`apcore-kit/a2a`:**
- `serveA2A`, `asyncServeA2A`, `A2AClient`, `AgentCardBuilder`, `SkillMapper`, `PartConverter`
- `A2AServerFactory`, `ApCoreAgentExecutor`
- `A2AJWTAuthenticator`, `createAuthMiddleware`, `authIdentityStore`, `getAuthIdentity`
- `A2ASchemaConverter`, `A2AErrorMapper`

**`apcore-kit/cli`:**
- `createCli`, `main`, `buildModuleCommand`, `applyToolkitIntegration`
- `LazyModuleGroup`, `GroupedModuleGroup`, `LazyGroup`, `ApcliGroup`, `ExposureFilter`
- `ConfigResolver`, `DEFAULTS`, `registerConfigNamespace`
- Discovery: `registerListCommand`, `registerDescribeCommand`, `registerExecCommand`, `registerValidateCommand`
- System: `registerHealthCommand`, `registerUsageCommand`, `registerEnableCommand`, `registerDisableCommand`, `registerReloadCommand`, `registerConfigCommand`, `registerPipelineCommand`, `registerInitCommand`, `registerCompletionCommand`, `configureManHelp`
- `setLogLevel`, `getLogLevel`, `resolveRefs`, `schemaToCliOptions`
- Security: `AuditLogger`, `setAuditLogger`, `getAuditLogger`, `AuthProvider`, `ConfigEncryptor`, `Sandbox`

**`apcore-kit/toolkit`:**
- `BaseScanner`, `filterModules`, `deduplicateIds`, `inferAnnotationsFromMethod`
- `createScannedModule`, `cloneModule`, `moduleToDict`, `modulesToDicts`, `annotationsToDict`
- Schema: `extractInputSchema`, `extractOutputSchema`, `resolveRef`, `resolveSchema`, `deepResolveRefs`, `enrichSchemaDescriptions`
- Formatting: `toMarkdown`, `formatSchema`, `formatModule`, `formatModules`, `formatCsv`, `formatJsonl`
- Writers: `YAMLWriter`, `TypeScriptWriter`, `RegistryWriter`, `HTTPProxyRegistryWriter`, `getWriter`
- Verifiers: `YAMLVerifier`, `SyntaxVerifier`, `RegistryVerifier`, `MagicBytesVerifier`, `JSONVerifier`, `runVerifierChain`
- HTTP utils: `SCANNER_VERB_MAP`, `resolveHttpVerb`, `hasPathParams`, `generateSuggestedAlias`, `extractPathParamNames`, `substitutePathParams`
- `BindingLoader`, `AIEnhancer`, `DisplayResolver`, `resolveTarget`

### Migrating from 0.7.x (split APCore packages)

- Replace `apcore-toolkit`, `apcore-mcp`, `apcore-cli`, and `apcore-a2a` with
  `apcore-kit` subpaths: `apcore-kit/toolkit`, `apcore-kit/mcp`,
  `apcore-kit/mcp/openai`, `apcore-kit/cli`, and `apcore-kit/a2a`.
- Core imports move from `apcore-js` to `apcore-kit/core` (the re-export shares
  Core identity); `Config`, `ACL`, `ACLRule`, and `ACLAuthorizer` move to
  `apcore-kit/config`; `registerSysModules`, metrics, logging, and usage
  exporters move to `apcore-kit/ops`; runtime helpers move to `apcore-kit/runtime`.
- `Middleware` / `*Middleware`, `setAcl`, `ExecutionStrategy`, `PipelineEngine`,
  `buildStrategyFromConfig`, `registerStepType`, and `CallbackApprovalHandler`
  are removed. Use `Authorizer` (e.g. `ACLAuthorizer`), the three-method
  `ApprovalHandler`, an `AuditSink`, and typed extensions (`admissionGuards`,
  `resourceFactories`, `unitOfWorkFactory`, `outcomeObservers`). Retired config
  keys `middleware`, `mcp.middleware`, `pipeline`, and `mcp.pipeline` fail
  startup with `CONFIG_INVALID`.
- `Executor` is always governed. `apcore-kit/a2a` and authenticated
  `apcore-kit/mcp` network serving require a governed `Registry` with
  governance (or a BoundEntry), not a bare Executor.

## Examples

The [`examples/demo/`](./examples/demo) directory contains a full working app with Todo and Weather services:

```bash
cd examples/demo
pnpm install
pnpm exec tsx src/main.ts
```

## Detailed Documentation

For in-depth documentation on each subsystem, see [`docs/features/`](./docs/features/):

- [Feature Overview](./docs/features/overview.md) — architecture and dependency graph
- [MCP Server Integration](./docs/features/mcp-server-integration.md) — module configuration, services API, dual-server architecture
- [@ApTool Decorator + Scanner](./docs/features/aptool-decorator-scanner.md) — decorators, ID generation, scan process
- [Schema Extraction](./docs/features/schema-extraction.md) — adapter chain, supported types, custom adapters
- [NestJS DI Bridge](./docs/features/di-bridge.md) — `registerMethod()`, `registerService()`, YAML bindings

## Scripts

| Command | Description |
|---|---|
| `npm run build` | Compile TypeScript |
| `npm run dev` | Watch mode compilation |
| `npm test` | Run tests (vitest) |
| `npm run test:watch` | Run tests in watch mode |
| `npm run test:coverage` | Run tests with coverage |
| `npm run typecheck` | Type-check without emitting |
| `npm run lint` | Lint source and tests |

## License

Apache-2.0
