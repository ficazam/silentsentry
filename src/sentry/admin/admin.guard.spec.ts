import 'reflect-metadata';
import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AdminGuard } from './admin.guard';

const buildContext = (headers: Record<string, string> = {}): ExecutionContext =>
  ({
    switchToHttp: () => ({
      getRequest: () => ({ headers }),
    }),
  }) as unknown as ExecutionContext;

const buildConfig = (adminApiKey: string | undefined): ConfigService =>
  ({
    get: jest.fn((key: string) =>
      key === 'ADMIN_API_KEY' ? adminApiKey : undefined,
    ),
  }) as unknown as ConfigService;

describe('AdminGuard', () => {
  it('rejects when ADMIN_API_KEY is not configured at all', () => {
    const guard = new AdminGuard(buildConfig(undefined));
    const ctx = buildContext({ 'x-admin-key': 'whatever' });

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(ctx)).toThrow('Admin key not configured');
  });

  it('rejects a request with no x-admin-key header', () => {
    const guard = new AdminGuard(buildConfig('secret'));
    const ctx = buildContext({});

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(ctx)).toThrow('Invalid admin key');
  });

  it('rejects a request with the wrong x-admin-key', () => {
    const guard = new AdminGuard(buildConfig('secret'));
    const ctx = buildContext({ 'x-admin-key': 'not-the-secret' });

    expect(() => guard.canActivate(ctx)).toThrow(UnauthorizedException);
    expect(() => guard.canActivate(ctx)).toThrow('Invalid admin key');
  });

  it('rejects a non-string x-admin-key (e.g. a duplicated header)', () => {
    const guard = new AdminGuard(buildConfig('secret'));
    const req = { headers: { 'x-admin-key': ['secret', 'secret'] } };
    const ctxWithArrayHeader = {
      switchToHttp: () => ({ getRequest: () => req }),
    } as unknown as ExecutionContext;

    expect(() => guard.canActivate(ctxWithArrayHeader)).toThrow(
      UnauthorizedException,
    );
  });

  it('accepts a request with the correct x-admin-key', () => {
    const guard = new AdminGuard(buildConfig('secret'));
    const ctx = buildContext({ 'x-admin-key': 'secret' });

    expect(guard.canActivate(ctx)).toBe(true);
  });
});
