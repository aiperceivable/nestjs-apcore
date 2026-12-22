import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Module } from '@nestjs/common';
import { InMemoryApprovalHandler } from 'apcore-kit/core';
import { ACL } from 'apcore-kit/config';
import { ApcoreModule } from 'nestjs-apcore';
import { OrdersModule } from './orders.module.js';

// Load the demo ACL explicitly by absolute path so enforcement does not depend
// on the process working directory (ACL.discover() reads apcore.yaml from CWD).
const here = dirname(fileURLToPath(import.meta.url));
const acl = ACL.load(join(here, 'acl.yaml'));

// APCore 0.35 gates `destructive` modules behind an ApprovalHandler. This
// ACL demo auto-approves so the example stays focused on role-based ACL; a
// production host must supply a real approval channel instead.
const approvalHandler = new InMemoryApprovalHandler('approved');

@Module({
  imports: [ApcoreModule.forRoot({ acl, approvalHandler }), OrdersModule],
})
export class AppModule {}
