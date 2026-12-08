jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));
jest.mock('@nestjs/jwt', () => ({
  JwtService: class {},
}));
jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('resend', () => ({
  Resend: class {},
}));

import { type AuthenticatedUser } from '../common/decorators/current-user.decorator';
import { NotificationsController } from './notifications.controller';
import { NotificationsService } from './notifications.service';

describe('NotificationsController', () => {
  const mockService = {
    listForUser: jest.fn(),
    markAllAsRead: jest.fn(),
    clearAll: jest.fn(),
    markAsRead: jest.fn(),
    dismissOne: jest.fn(),
  } as unknown as NotificationsService;

  const controller = new NotificationsController(mockService);
  const user: AuthenticatedUser = {
    id: 'user-1',
    email: 'ciudadano@correo.com',
    role: 'ROLE_CITIZEN',
    departmentId: null,
  };

  beforeEach(() => jest.clearAllMocks());

  it('delegates list, markAllRead, clearAll, markRead and dismissOne', async () => {
    (mockService.listForUser as jest.Mock).mockResolvedValue([]);
    (mockService.markAllAsRead as jest.Mock).mockResolvedValue({ updated: 2 });
    (mockService.clearAll as jest.Mock).mockResolvedValue({ cleared: 2 });
    (mockService.markAsRead as jest.Mock).mockResolvedValue({ ok: true });
    (mockService.dismissOne as jest.Mock).mockResolvedValue({ ok: true });

    await expect(controller.list(user)).resolves.toEqual([]);
    await expect(controller.markAllRead(user)).resolves.toEqual({ updated: 2 });
    await expect(controller.clearAll(user)).resolves.toEqual({ cleared: 2 });
    await expect(controller.markRead('notif-1', user)).resolves.toEqual({
      ok: true,
    });
    await expect(controller.dismissOne('notif-1', user)).resolves.toEqual({
      ok: true,
    });
  });
});
