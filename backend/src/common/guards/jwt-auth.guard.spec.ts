jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('@nestjs/jwt', () => ({
  JwtService: class {},
}));

import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthenticatedUser } from '../decorators/current-user.decorator';
import { JwtAuthGuard } from './jwt-auth.guard';

describe('Common JwtAuthGuard', () => {
  const makeContext = (
    authorization?: string,
  ): {
    context: ExecutionContext;
    request: { headers: Record<string, string | undefined>; user?: AuthenticatedUser };
  } => {
    const request: {
      headers: Record<string, string | undefined>;
      user?: AuthenticatedUser;
    } = {
      headers: authorization ? { authorization } : {},
    };
    const context = {
      getHandler: jest.fn(),
      getClass: jest.fn(),
      switchToHttp: () => ({
        getRequest: () => request,
      }),
    } as unknown as ExecutionContext;
    return { context, request };
  };

  const makeGuard = (options?: {
    isPublic?: boolean;
    verifyImpl?: jest.Mock;
    userRecord?: unknown;
  }) => {
    const jwtService = {
      verifyAsync:
        options?.verifyImpl ??
        jest.fn().mockResolvedValue({
          sub: 'user-1',
          email: 'ciudadano@correo.com',
          role: 'ROLE_CITIZEN',
          departmentId: null,
          sessionId: null,
        }),
    };
    const reflector = {
      getAllAndOverride: jest.fn().mockReturnValue(options?.isPublic ?? false),
    } as unknown as Reflector;
    const usersRepository = {
      findOne: jest.fn().mockResolvedValue(options?.userRecord ?? null),
    };

    const guard = new JwtAuthGuard(
      jwtService as never,
      reflector,
      usersRepository as never,
    );
    return { guard, jwtService, usersRepository };
  };

  it('allows @Public() routes without Authorization header or with invalid token', async () => {
    const { guard } = makeGuard({
      isPublic: true,
      verifyImpl: jest.fn().mockRejectedValue(new Error('expired')),
    });

    await expect(guard.canActivate(makeContext().context)).resolves.toBe(true);
    await expect(
      guard.canActivate(makeContext('Bearer ').context),
    ).resolves.toBe(true);
    await expect(
      guard.canActivate(makeContext('Bearer bad.token').context),
    ).resolves.toBe(true);
  });

  it('rejects private routes with missing, empty, or invalid Bearer tokens', async () => {
    const { guard } = makeGuard({
      isPublic: false,
      verifyImpl: jest.fn().mockRejectedValue(new Error('invalid')),
    });

    await expect(guard.canActivate(makeContext().context)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    await expect(
      guard.canActivate(makeContext('Basic abc').context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      guard.canActivate(makeContext('Bearer   ').context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(
      guard.canActivate(makeContext('Bearer bad.token').context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects inactive or nonexistent user', async () => {
    const { guard: missingGuard } = makeGuard({ userRecord: null });
    await expect(
      missingGuard.canActivate(makeContext('Bearer valid.token').context),
    ).rejects.toBeInstanceOf(UnauthorizedException);

    const { guard: inactiveGuard } = makeGuard({
      userRecord: { id: 'u1', email: 'a@correo.com', isActive: false },
    });
    await expect(
      inactiveGuard.canActivate(makeContext('Bearer valid.token').context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects institutional session when activeSessionId does not match token sessionId', async () => {
    const { guard } = makeGuard({
      verifyImpl: jest.fn().mockResolvedValue({
        sub: 'sup-1',
        email: 'admin@simas.com.mx',
        role: 'ROLE_SUPERVISOR',
        departmentId: 'dept-sim',
        sessionId: 'old-session-id',
      }),
      userRecord: {
        id: 'sup-1',
        email: 'admin@simas.com.mx',
        firstName: 'Admin',
        lastName: 'SIMAS',
        isActive: true,
        departmentId: 'dept-sim',
        activeSessionId: 'newer-session-id',
        role: { name: 'ROLE_SUPERVISOR' },
      },
    });

    await expect(
      guard.canActivate(makeContext('Bearer valid.token').context),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('attaches AuthenticatedUser to request for valid citizen and institutional users', async () => {
    const { guard } = makeGuard({
      verifyImpl: jest.fn().mockResolvedValue({
        sub: 'sup-1',
        email: 'admin@simas.com.mx',
        role: 'ROLE_SUPERVISOR',
        departmentId: 'dept-sim',
        sessionId: 'sess-ok',
      }),
      userRecord: {
        id: 'sup-1',
        email: 'admin@simas.com.mx',
        firstName: 'Admin',
        lastName: 'SIMAS',
        isActive: true,
        departmentId: 'dept-sim',
        activeSessionId: 'sess-ok',
        role: { name: 'ROLE_SUPERVISOR' },
      },
    });

    const { context, request } = makeContext('Bearer valid.token');
    await expect(guard.canActivate(context)).resolves.toBe(true);
    expect(request.user).toEqual({
      id: 'sup-1',
      email: 'admin@simas.com.mx',
      firstName: 'Admin',
      lastName: 'SIMAS',
      role: 'ROLE_SUPERVISOR',
      departmentId: 'dept-sim',
      sessionId: 'sess-ok',
    });
  });
});
