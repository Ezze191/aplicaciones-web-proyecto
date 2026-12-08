import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AppRole } from '../decorators/roles.decorator';
import { RolesGuard } from './roles.guard';

describe('Common RolesGuard', () => {
  const makeContext = (role?: AppRole): ExecutionContext => {
    const request = {
      user: role
        ? { id: 'u-1', email: 'test@correo.com', role, departmentId: null }
        : undefined,
    };
    return {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
  };

  it('allows access when no @Roles metadata is set', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(undefined),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(makeContext())).toBe(true);
  });

  it('allows access when user role is included in @Roles', () => {
    const reflector = {
      getAllAndOverride: jest
        .fn()
        .mockReturnValue(['ROLE_ADMIN', 'ROLE_SUPERVISOR']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(guard.canActivate(makeContext('ROLE_SUPERVISOR'))).toBe(true);
  });

  it('throws ForbiddenException when user is missing or role is unauthorized', () => {
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(['ROLE_ADMIN']),
    } as unknown as Reflector;
    const guard = new RolesGuard(reflector);

    expect(() => guard.canActivate(makeContext())).toThrow(ForbiddenException);
    expect(() => guard.canActivate(makeContext('ROLE_CITIZEN'))).toThrow(
      ForbiddenException,
    );
  });
});
