import { Test } from '@nestjs/testing';
import { Module, Injectable, Inject } from '@nestjs/common';
import { ApcoreModule } from '../../src/core/apcore.module.js';
import { ApcoreRegistryService } from '../../src/core/apcore-registry.service.js';
import { ApcoreExecutorService } from '../../src/core/apcore-executor.service.js';
import { ApcoreMcpService } from '../../src/mcp/apcore-mcp.service.js';
import { APCORE_MODULE_OPTIONS } from '../../src/constants.js';
import type { ApcoreModuleOptions } from '../../src/types.js';

// ---------------------------------------------------------------------------
// Mock apcore-js so no real file-system or runtime logic is needed.
// Because vi.mock is hoisted, the factory must be self-contained.
// We use vi.hoisted() to create references accessible both inside the
// mock factory and in test assertions.
// ---------------------------------------------------------------------------
const { mockRegistry, MockRegistry, MockExecutor } = vi.hoisted(
  () => {
    const _mockRegistry = {
      register: vi.fn(),
      unregister: vi.fn(),
      get: vi.fn(),
      has: vi.fn().mockReturnValue(false),
      list: vi.fn().mockReturnValue([]),
      getDefinition: vi.fn(),
      on: vi.fn(),
      count: 0,
      moduleIds: [],
    };

    const _mockExecutor = {
      registry: _mockRegistry,
      call: vi.fn().mockResolvedValue({}),
      callAsync: vi.fn().mockResolvedValue({}),
      stream: vi.fn(),
      validate: vi.fn().mockReturnValue({ valid: true, errors: [] }),
    };

    const _MockRegistry = vi.fn(function () { return _mockRegistry; });
    const _MockExecutor = vi.fn(function () { return _mockExecutor; });

    return {
      mockRegistry: _mockRegistry,
      mockExecutor: _mockExecutor,
      MockRegistry: _MockRegistry,
      MockExecutor: _MockExecutor,
    };
  },
);

vi.mock('apcore-kit/core', async (importOriginal) => {
  const actual = await importOriginal<typeof import('apcore-kit/core')>();
  return {
    ...actual,
    Registry: MockRegistry,
    Executor: MockExecutor,
  };
});

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('ApcoreModule', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // -----------------------------------------------------------------------
  // forRoot
  // -----------------------------------------------------------------------
  describe('forRoot()', () => {
    it('creates a module with ApcoreRegistryService and ApcoreExecutorService available', async () => {
      const module = await Test.createTestingModule({
        imports: [ApcoreModule.forRoot({ extensionsDir: '/tmp/extensions' })],
      }).compile();

      const registry = module.get(ApcoreRegistryService);
      const executor = module.get(ApcoreExecutorService);

      expect(registry).toBeDefined();
      expect(executor).toBeDefined();
    });

    it('provides the APCORE_MODULE_OPTIONS token', async () => {
      const opts: ApcoreModuleOptions = {
        extensionsDir: '/tmp/ext',
        acl: null,
      };

      const module = await Test.createTestingModule({
        imports: [ApcoreModule.forRoot(opts)],
      }).compile();

      const injectedOpts = module.get(APCORE_MODULE_OPTIONS);
      expect(injectedOpts).toEqual(opts);
    });

    it('creates upstream Registry', async () => {
      await Test.createTestingModule({
        imports: [ApcoreModule.forRoot({ extensionsDir: '/my/dir' })],
      }).compile();

      expect(MockRegistry).toHaveBeenCalledWith();
    });

    it('creates governed Executor with registry, authorizer, and audit options', async () => {
      const authorizer = {
        authorize: vi.fn(),
        checkVisibility: vi.fn(),
      };
      const auditSink = { record: vi.fn() };
      const observer = { observe: vi.fn() };

      await Test.createTestingModule({
        imports: [
          ApcoreModule.forRoot({
            extensionsDir: '/tmp',
            authorizer,
            auditSink,
            outcomeObservers: [observer],
          }),
        ],
      }).compile();

      expect(MockExecutor).toHaveBeenCalledWith(
        expect.objectContaining({
          registry: mockRegistry,
          authorizer,
          auditSink,
          outcomeObservers: [observer],
          localZeroConfig: false,
          auditDisabled: false,
        }),
      );
    });

    it('wraps a Kit ACL in ACLAuthorizer', async () => {
      const { ACL, ACLAuthorizer } = await import('apcore-kit/config');
      const acl = new ACL({ rules: [], defaultEffect: 'allow' });

      await Test.createTestingModule({
        imports: [ApcoreModule.forRoot({ acl })],
      }).compile();

      const options = (MockExecutor as unknown as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[0];
      expect(options.authorizer).toBeInstanceOf(ACLAuthorizer);
      expect(options.authorizer.acl).toBe(acl);
    });

    it('rejects the retired middleware option', async () => {
      expect(() =>
        ApcoreModule.forRoot({ middleware: [] } as unknown as ApcoreModuleOptions),
      ).toThrow(/middleware.*removed/i);
    });

    it('returns instances of ApcoreRegistryService and ApcoreExecutorService', async () => {
      const module = await Test.createTestingModule({
        imports: [ApcoreModule.forRoot({})],
      }).compile();

      const registry = module.get(ApcoreRegistryService);
      const executor = module.get(ApcoreExecutorService);

      expect(registry).toBeInstanceOf(ApcoreRegistryService);
      expect(executor).toBeInstanceOf(ApcoreExecutorService);
    });

    it('is global (services available in other modules without importing)', async () => {
      @Injectable()
      class ConsumerService {
        constructor(
          @Inject(ApcoreRegistryService)
          public readonly registry: ApcoreRegistryService,
          @Inject(ApcoreExecutorService)
          public readonly executor: ApcoreExecutorService,
        ) {}
      }

      @Module({
        providers: [ConsumerService],
        exports: [ConsumerService],
      })
      class ConsumerModule {}

      const module = await Test.createTestingModule({
        imports: [ApcoreModule.forRoot({}), ConsumerModule],
      }).compile();

      const consumer = module.get(ConsumerService);
      expect(consumer.registry).toBeInstanceOf(ApcoreRegistryService);
      expect(consumer.executor).toBeInstanceOf(ApcoreExecutorService);
    });

    it('integrates ApcoreMcpModule when mcp options are provided', async () => {
      const module = await Test.createTestingModule({
        imports: [
          ApcoreModule.forRoot({
            mcp: { transport: 'stdio', name: 'test-mcp' },
          }),
        ],
      }).compile();

      const mcpService = module.get(ApcoreMcpService);
      expect(mcpService).toBeDefined();
    });
  });

  // -----------------------------------------------------------------------
  // forRootAsync
  // -----------------------------------------------------------------------
  describe('forRootAsync()', () => {
    it('creates a module with async factory', async () => {
      const module = await Test.createTestingModule({
        imports: [
          ApcoreModule.forRootAsync({
            useFactory: async () => ({
              extensionsDir: '/async/dir',
            }),
          }),
        ],
      }).compile();

      const registry = module.get(ApcoreRegistryService);
      const executor = module.get(ApcoreExecutorService);

      expect(registry).toBeDefined();
      expect(executor).toBeDefined();
      expect(registry).toBeInstanceOf(ApcoreRegistryService);
      expect(executor).toBeInstanceOf(ApcoreExecutorService);
    });

    it('provides the APCORE_MODULE_OPTIONS token from async factory', async () => {
      const opts: ApcoreModuleOptions = {
        extensionsDir: '/async/ext',
        acl: null,
      };

      const module = await Test.createTestingModule({
        imports: [
          ApcoreModule.forRootAsync({
            useFactory: async () => opts,
          }),
        ],
      }).compile();

      const injectedOpts = module.get(APCORE_MODULE_OPTIONS);
      expect(injectedOpts).toEqual(opts);
    });

    it('supports inject array for factory dependencies', async () => {
      const CONFIG_TOKEN = 'CONFIG_TOKEN';

      @Module({
        providers: [
          { provide: CONFIG_TOKEN, useValue: { dir: '/injected/path' } },
        ],
        exports: [CONFIG_TOKEN],
      })
      class ConfigModule {}

      const module = await Test.createTestingModule({
        imports: [
          ApcoreModule.forRootAsync({
            imports: [ConfigModule],
            useFactory: (async (config: { dir: string }) => ({
              extensionsDir: config.dir,
            })) as any,
            inject: [CONFIG_TOKEN],
          }),
        ],
      }).compile();

      const opts = module.get(APCORE_MODULE_OPTIONS);
      expect(opts).toEqual({ extensionsDir: '/injected/path' });

      expect(MockRegistry).toHaveBeenCalledWith();
    });

    it('creates upstream Registry and Executor with resolved async options', async () => {
      const authorizer = {
        authorize: vi.fn(),
        checkVisibility: vi.fn(),
      };
      const auditSink = { record: vi.fn() };

      await Test.createTestingModule({
        imports: [
          ApcoreModule.forRootAsync({
            useFactory: async () => ({
              extensionsDir: '/async/dir',
              authorizer,
              auditSink,
            }),
          }),
        ],
      }).compile();

      expect(MockRegistry).toHaveBeenCalledWith();
      expect(MockExecutor).toHaveBeenCalledWith(
        expect.objectContaining({
          registry: mockRegistry,
          authorizer,
          auditSink,
        }),
      );
    });

    it('is global (services available in other modules without importing)', async () => {
      @Injectable()
      class AsyncConsumerService {
        constructor(
          @Inject(ApcoreRegistryService)
          public readonly registry: ApcoreRegistryService,
          @Inject(ApcoreExecutorService)
          public readonly executor: ApcoreExecutorService,
        ) {}
      }

      @Module({
        providers: [AsyncConsumerService],
        exports: [AsyncConsumerService],
      })
      class AsyncConsumerModule {}

      const module = await Test.createTestingModule({
        imports: [
          ApcoreModule.forRootAsync({
            useFactory: async () => ({ extensionsDir: '/global/test' }),
          }),
          AsyncConsumerModule,
        ],
      }).compile();

      const consumer = module.get(AsyncConsumerService);
      expect(consumer.registry).toBeInstanceOf(ApcoreRegistryService);
      expect(consumer.executor).toBeInstanceOf(ApcoreExecutorService);
    });

    it('integrates ApcoreMcpModule when mcp options are provided', async () => {
      const module = await Test.createTestingModule({
        imports: [
          ApcoreModule.forRootAsync({
            useFactory: async () => ({ extensionsDir: null }),
            mcp: { transport: 'stdio', name: 'test-mcp-async' },
          }),
        ],
      }).compile();

      const mcpService = module.get(ApcoreMcpService);
      expect(mcpService).toBeDefined();
    });
  });
});
