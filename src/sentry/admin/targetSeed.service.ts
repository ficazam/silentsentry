import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { FirestoreStorage } from '../storage/firestore.storage';
import { CreateTargetSchema } from 'src/core/types';
import { DEFAULT_TARGETS } from './defaultTargets';

@Injectable()
export class TargetSeedService implements OnModuleInit {
  private readonly logger = new Logger(TargetSeedService.name);

  constructor(private readonly storage: FirestoreStorage) {}

  async onModuleInit(): Promise<void> {
    try {
      await this.seedDefaultTargets();
    } catch (e: any) {
      this.logger.error(`Seeding default targets failed: ${e?.message ?? e}`);
    }
  }

  /**
   * Creates each default target only if no target with that `id` already
   * exists. Never touches a target that someone has already created,
   * edited, or disabled - safe to call on every boot.
   */
  async seedDefaultTargets(): Promise<void> {
    for (const seed of DEFAULT_TARGETS) {
      const existing = await this.storage.getTarget(seed.id);
      if (existing) continue;

      const parsed = CreateTargetSchema.parse(seed);
      await this.storage.createTarget(parsed);
      this.logger.log(`Seeded default target "${seed.id}"`);
    }
  }
}
