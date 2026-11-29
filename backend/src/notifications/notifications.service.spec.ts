jest.mock('@nestjs/typeorm', () => ({
  InjectRepository: () => () => undefined,
}));

jest.mock('typeorm', () => ({
  DataSource: class {},
  Repository: class {},
  Entity: () => () => undefined,
  PrimaryGeneratedColumn: () => () => undefined,
  Column: () => () => undefined,
  CreateDateColumn: () => () => undefined,
}));

jest.mock('@nestjs/config', () => ({
  ConfigService: class {},
}));

jest.mock('resend', () => ({
  Resend: class {},
}));

import { NotificationsService } from './notifications.service';
import { ResendService } from './resend.service';

describe('NotificationsService', () => {
  const makeService = (userRows: unknown[] = []) => {
    const dataSource = {
      query: jest.fn().mockResolvedValue(userRows),
    };
    const notificationsRepo = {
      create: jest.fn((dto) => ({ id: 'notif-1', ...dto })),
      save: jest.fn((entity) => Promise.resolve(entity)),
    };
    const resendService = {
      getFrontendUrl: jest.fn().mockReturnValue('http://localhost:3001'),
      sendEmail: jest.fn().mockResolvedValue({ sent: true, id: 'email-1' }),
    } as unknown as ResendService;

    const service = new NotificationsService(
      dataSource as never,
      notificationsRepo as never,
      resendService,
    );

    return { service, dataSource, notificationsRepo, resendService };
  };

  it('envía correo por Resend además de la notificación in-app cuando el usuario es ROLE_CITIZEN', async () => {
    const { service, notificationsRepo, resendService } = makeService([
      {
        email: 'ciudadano@gmail.com',
        first_name: 'Ana',
        last_name: 'López',
        is_active: true,
        role_name: 'ROLE_CITIZEN',
      },
    ]);

    const saved = await service.createInApp({
      userId: 'user-citizen-1',
      reportId: 'rep-1',
      title: 'Respaldo vecinal · FOL-1',
      message: 'Un vecino confirmó tu reporte.',
      type: 'REPORT_UPVOTE',
    });

    expect(notificationsRepo.save).toHaveBeenCalledTimes(1);
    expect(saved.title).toBe('Respaldo vecinal · FOL-1');
    expect(resendService.sendEmail).toHaveBeenCalledTimes(1);
    expect(resendService.sendEmail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'ciudadano@gmail.com',
        subject: '[S.I.U Torreón] Respaldo vecinal · FOL-1',
      }),
    );
  });

  it.each(['ROLE_ADMIN', 'ROLE_SUPERVISOR', 'ROLE_CREW'])(
    'no envía correo cuando el destinatario tiene rol institucional (%s)',
    async (roleName) => {
      const { service, notificationsRepo, resendService } = makeService([
        {
          email: 'staff@torreon.gob.mx',
          first_name: 'Operador',
          last_name: 'Sistema',
          is_active: true,
          role_name: roleName,
        },
      ]);

      await service.createInApp({
        userId: 'user-staff-1',
        title: 'Nueva orden',
        message: 'Folio asignado.',
        type: 'WORK_ORDER_ASSIGNED',
      });

      expect(notificationsRepo.save).toHaveBeenCalledTimes(1);
      expect(resendService.sendEmail).not.toHaveBeenCalled();
    },
  );

  it('no envía correo en createInApp cuando es notificación de departamento o skipEmail=true', async () => {
    const { service, resendService } = makeService();

    await service.createInApp({
      departmentId: 'dept-1',
      title: 'Nuevo reporte',
      message: 'Reporte en dependencia',
    });

    await service.createInApp({
      userId: 'user-citizen-1',
      title: 'Folio registrado',
      message: 'Ya se envió con plantilla específica',
      skipEmail: true,
    });

    expect(resendService.sendEmail).not.toHaveBeenCalled();
  });

  it('sendEventEmail respeta el filtro de rol ciudadano y omite roles institucionales', async () => {
    const { service, resendService } = makeService([
      { is_active: true, role_name: 'ROLE_SUPERVISOR' },
    ]);

    await service.sendEventEmail('REPORT_CREATED', {
      recipientEmail: 'supervisor@simas.com.mx',
      folio: 'FOL-99',
    });
    expect(resendService.sendEmail).not.toHaveBeenCalled();

    await service.sendEventEmail('REPORT_CREATED', {
      recipientEmail: 'ciudadano@gmail.com',
      recipientRole: 'ROLE_CITIZEN',
      folio: 'FOL-100',
    });
    expect(resendService.sendEmail).toHaveBeenCalledTimes(1);
  });
});
