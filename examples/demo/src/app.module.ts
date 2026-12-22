import { Module, OnApplicationBootstrap, Inject } from '@nestjs/common';
import {
  ApcoreModule,
  JWTAuthenticator,
  ApcoreRegistryService,
} from 'nestjs-apcore';
import { ACL, ACLAuthorizer, Config } from 'apcore-kit/config';
import { InMemoryApprovalHandler, InMemoryAuditSink } from 'apcore-kit/core';
import { registerSysModules } from 'apcore-kit/ops';
import { TodoModule } from './todo/todo.module.js';
import { WeatherModule } from './weather/weather.module.js';

// --- Config + ACL ----------------------------------------------------------
// Config.discover() auto-finds apcore.yaml from the process CWD.
// ACL.discover(config) reads acl.root from the config and loads the ACL file.
// Both return null/undefined when the file is missing — no enforcement default.
const config = Config.discover();
const discoveredAcl = ACL.discover(config);
const acl =
  discoveredAcl ??
  new ACL({
    rules: [
      { callers: ['anonymous'], targets: ['todo.list', 'todo.get', 'weather.*'], effect: 'allow' },
      { callers: ['bearer'], targets: ['todo.*', 'weather.*'], effect: 'allow' },
    ],
    defaultEffect: 'deny',
  });
if (discoveredAcl) {
  console.log('[ACL] Loaded from apcore.yaml acl.root (default_effect=deny)');
} else {
  console.log('[ACL] Using built-in demo policy (anonymous=read-only / bearer=full)');
}

// --- Governance -------------------------------------------------------------
// APCore 0.35 governed network serving requires an explicit Authorizer, a real
// AuditSink, and an authenticated transport.
const auditSink = new InMemoryAuditSink();
const authorizer = new ACLAuthorizer(acl);

// --- JWT -------------------------------------------------------------------
// HTTP MCP requires an authenticator. A demo-only fallback secret keeps the
// quick start working; always set JWT_SECRET outside local demos.
const jwtSecret = process.env.JWT_SECRET ?? 'nestjs-apcore-demo-dev-secret';
const authenticator = new JWTAuthenticator({ secret: jwtSecret });

// --- App module ------------------------------------------------------------
@Module({
  imports: [
    ApcoreModule.forRoot({
      acl,
      auditSink,
      // Demo-only auto-approval for destructive tools such as todo.delete.
      approvalHandler: new InMemoryApprovalHandler('approved'),
      mcp: {
        transport: 'streamable-http',
        host: '0.0.0.0',
        port: 8000,
        explorer: true,
        allowExecute: true,
        name: 'nestjs-apcore-demo',
        version: '1.0.0',
        authenticator,
        requireAuth: true,
        governance: { authorizer, auditSink },
      },
    }),
    TodoModule,
    WeatherModule,
  ],
})
export class AppModule implements OnApplicationBootstrap {
  constructor(
    @Inject(ApcoreRegistryService)
    private readonly registry: ApcoreRegistryService,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    // Register system modules (health, usage, manifest, toggle_feature, reload).
    // Uses the same Config instance discovered at module load time so apcore.yaml
    // is only read once. sys_modules.enabled must be true (set in apcore.yaml).
    await registerSysModules(this.registry.raw, { config });
  }
}
