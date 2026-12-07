import { z } from 'zod';
import { CreateTargetSchema } from 'src/core/types';

/**
 * Minimal, per-target overrides for the targets Silent Sentry seeds on
 * startup. Everything else (interval, timeout, alerting, etc.) falls back
 * to the `CreateTargetSchema` defaults.
 *
 * Add more entries here as new services need default monitoring - the
 * seeding itself (see `TargetSeedService`) is idempotent and safe to run
 * every time the app boots.
 */
export type DefaultTargetSeed = Pick<
  z.input<typeof CreateTargetSchema>,
  'id' | 'name' | 'url' | 'type' | 'method' | 'expectedStatus' | 'bodyContains'
> & {
  id: string;
};

export const DEFAULT_TARGETS: DefaultTargetSeed[] = [
  {
    id: 'cora-brain',
    name: 'Cora Brain',
    type: 'HTTP',
    method: 'GET',
    url: 'https://cora-api.felipeicaza.dev/healthz',
    expectedStatus: 200,
    bodyContains: 'ok',
  },
  {
    id: 'cora-ui',
    name: 'Cora UI',
    type: 'HTTP',
    method: 'GET',
    url: 'https://cora.felipeicaza.dev/',
    expectedStatus: 200,
    bodyContains: 'Cora',
  },
];
