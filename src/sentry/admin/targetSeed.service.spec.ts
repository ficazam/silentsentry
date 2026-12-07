import { TargetSeedService } from './targetSeed.service';
import { FirestoreStorage } from '../storage/firestore.storage';
import { DEFAULT_TARGETS } from './defaultTargets';
import { MonitoredTarget } from 'src/core/types';

describe('TargetSeedService', () => {
  function makeStorage(existing: Record<string, MonitoredTarget> = {}) {
    const store = { ...existing };
    return {
      getTarget: jest.fn(async (id: string) => store[id] ?? null),
      createTarget: jest.fn(async (input: any) => {
        const target = { ...input, id: input.id } as MonitoredTarget;
        store[input.id] = target;
        return target;
      }),
    } as unknown as FirestoreStorage;
  }

  it('creates every default target when none exist yet', async () => {
    const storage = makeStorage();
    const service = new TargetSeedService(storage);

    await service.seedDefaultTargets();

    expect(storage.createTarget).toHaveBeenCalledTimes(DEFAULT_TARGETS.length);
    for (const seed of DEFAULT_TARGETS) {
      expect(storage.createTarget).toHaveBeenCalledWith(
        expect.objectContaining({ id: seed.id, name: seed.name, url: seed.url }),
      );
    }
  });

  it('leaves an existing target untouched, even if it was edited or disabled', async () => {
    const edited: MonitoredTarget = {
      id: 'cora-brain',
      name: 'Renamed by an operator',
      type: 'HTTP',
      url: 'https://cora-api.felipeicaza.dev/healthz',
      interval: 60,
      enabled: false,
    };
    const storage = makeStorage({ [edited.id]: edited });
    const service = new TargetSeedService(storage);

    await service.seedDefaultTargets();

    expect(storage.createTarget).not.toHaveBeenCalledWith(
      expect.objectContaining({ id: 'cora-brain' }),
    );
    expect(storage.createTarget).toHaveBeenCalledWith(
      expect.objectContaining({ id: 'cora-ui' }),
    );
  });

  it('is safe to run twice in a row', async () => {
    const storage = makeStorage();
    const service = new TargetSeedService(storage);

    await service.seedDefaultTargets();
    await service.seedDefaultTargets();

    expect(storage.createTarget).toHaveBeenCalledTimes(DEFAULT_TARGETS.length);
  });
});
