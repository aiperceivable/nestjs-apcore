import { Global, Module } from '@nestjs/common';
import type { DynamicModule, InjectionToken } from '@nestjs/common';
import { InvalidInputError, Registry, Executor } from 'apcore-kit/core';
import type { Authorizer } from 'apcore-kit/core';
import { ACL, ACLAuthorizer } from 'apcore-kit/config';
import type { ACLOptions } from 'apcore-kit/config';
import { ApcoreRegistryService } from './apcore-registry.service.js';
import { ApcoreExecutorService } from './apcore-executor.service.js';
import { ApToolScannerService } from '../decorators/ap-tool-scanner.service.js';
import { ApcoreMcpModule } from '../mcp/apcore-mcp.module.js';
import { ApcoreCliModule } from '../cli/apcore-cli.module.js';
import { ApcoreA2aModule } from '../a2a/apcore-a2a.module.js';
import { APCORE_MODULE_OPTIONS } from '../constants.js';
import type {
  ApcoreModuleOptions,
  ApcoreModuleAsyncOptions,
} from '../types.js';

function isAuthorizer(value: unknown): value is Authorizer {
  return (
    value !== null &&
    typeof value === 'object' &&
    typeof (value as Authorizer).authorize === 'function' &&
    typeof (value as Authorizer).checkVisibility === 'function'
  );
}

/**
 * Reject the retired `middleware` option with an explicit migration error.
 */
function assertNoRetiredOptions(options: ApcoreModuleOptions): void {
  const legacy = options as unknown as Record<string, unknown>;
  if (legacy['middleware'] !== undefined) {
    throw new InvalidInputError(
      "The 'middleware' option was removed in APCore Kit 0.3. Use 'outcomeObservers', " +
        "'admissionGuards', 'resourceFactories', 'unitOfWorkFactory', or an Authorizer instead.",
    );
  }
}

function buildAuthorizer(
  acl: ACL | ACLOptions | null | undefined,
  authorizer: Authorizer | null | undefined,
): Authorizer | null {
  if (authorizer != null) return authorizer;
  if (acl == null) return null;
  if (isAuthorizer(acl)) return acl;
  if (acl instanceof ACL) return new ACLAuthorizer(acl);
  return new ACLAuthorizer(new ACL(acl));
}

function buildRegistry(options: ApcoreModuleOptions): Registry {
  if (options.registry) return options.registry;
  return new Registry();
}

function buildExecutor(
  registry: Registry,
  options: ApcoreModuleOptions,
): Executor {
  assertNoRetiredOptions(options);
  const authorizer = buildAuthorizer(options.acl, options.authorizer);
  const auditSink = options.auditSink ?? null;
  return new Executor({
    registry,
    authorizer,
    auditSink,
    auditFailurePolicy: options.auditFailurePolicy,
    approvalHandler: options.approvalHandler ?? null,
    clock: options.clock ?? null,
    admissionGuards: options.admissionGuards,
    resourceFactories: options.resourceFactories,
    unitOfWorkFactory: options.unitOfWorkFactory ?? null,
    outcomeObservers: options.outcomeObservers,
    localZeroConfig: options.localZeroConfig ?? authorizer === null,
    auditDisabled: options.auditDisabled ?? auditSink === null,
  });
}

/**
 * Main NestJS dynamic module for the apcore ecosystem.
 *
 * Marked `@Global()` so that {@link ApcoreRegistryService} and
 * {@link ApcoreExecutorService} are available application-wide without
 * importing this module into every feature module.
 *
 * Now also handles automatic tool discovery via {@link ApToolScannerService}
 * and optional MCP server integration.
 */
@Global()
@Module({})
export class ApcoreModule {
  /**
   * Synchronous configuration.
   *
   * Creates an upstream `Registry` and `Executor` from the supplied options,
   * wraps them in NestJS-injectable services, and exports them together with
   * the raw options token.
   */
  static forRoot(options: ApcoreModuleOptions = {}): DynamicModule {
    const registry = buildRegistry(options);
    const executor = buildExecutor(registry, options);

    const registryService = new ApcoreRegistryService(registry, {
      extensionsDir: options.extensionsDir ?? null,
    });
    const executorService = new ApcoreExecutorService(executor);

    const imports: any[] = [];
    if (options.mcp) {
      imports.push(ApcoreMcpModule.forRoot(options.mcp));
    }
    if (options.cli) {
      imports.push(ApcoreCliModule.forRoot(options.cli));
    }
    if (options.a2a) {
      imports.push(ApcoreA2aModule.forRoot(options.a2a));
    }

    return {
      module: ApcoreModule,
      imports,
      providers: [
        { provide: APCORE_MODULE_OPTIONS, useValue: options },
        { provide: ApcoreRegistryService, useValue: registryService },
        { provide: ApcoreExecutorService, useValue: executorService },
        ApToolScannerService,
      ],
      exports: [
        APCORE_MODULE_OPTIONS,
        ApcoreRegistryService,
        ApcoreExecutorService,
        ApToolScannerService,
      ],
    };
  }

  /**
   * Asynchronous configuration using the `useFactory` / `inject` pattern.
   *
   * Supports an `imports` array so that injected dependencies (e.g. a
   * ConfigService) are available to the factory function.
   */
  static forRootAsync(options: ApcoreModuleAsyncOptions): DynamicModule {
    const imports: any[] = [...(options.imports ?? [])];
    if (options.mcp) {
      imports.push(ApcoreMcpModule.forRoot(options.mcp));
    }
    if (options.cli) {
      imports.push(ApcoreCliModule.forRoot(options.cli));
    }
    if (options.a2a) {
      imports.push(ApcoreA2aModule.forRoot(options.a2a));
    }

    return {
      module: ApcoreModule,
      imports,
      providers: [
        {
          provide: APCORE_MODULE_OPTIONS,
          useFactory: options.useFactory,
          inject: (options.inject ?? []) as InjectionToken[],
        },
        {
          provide: ApcoreRegistryService,
          useFactory: (opts: ApcoreModuleOptions) => {
            const registry = buildRegistry(opts);
            return new ApcoreRegistryService(registry, {
              extensionsDir: opts.extensionsDir ?? null,
            });
          },
          inject: [APCORE_MODULE_OPTIONS],
        },
        {
          provide: ApcoreExecutorService,
          useFactory: (
            opts: ApcoreModuleOptions,
            registryService: ApcoreRegistryService,
          ) => {
            const executor = buildExecutor(registryService.raw, opts);
            return new ApcoreExecutorService(executor);
          },
          inject: [APCORE_MODULE_OPTIONS, ApcoreRegistryService],
        },
        ApToolScannerService,
      ],
      exports: [
        APCORE_MODULE_OPTIONS,
        ApcoreRegistryService,
        ApcoreExecutorService,
        ApToolScannerService,
      ],
    };
  }
}
