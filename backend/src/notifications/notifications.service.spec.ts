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

  it('lista notificaciones filtradas por rol, marca leídas, descarta y limpia todo', async () => {
    const adminUser = {
      id: 'admin-1',
      email: 'admin@torreon.gob.mx',
      firstName: 'Admin',
      lastName: 'General',
      phone: null,
      role: 'ROLE_ADMIN',
      roleLabel: 'Admin',
      permissions: ['*'],
      departmentId: null,
      departmentCode: null,
      departmentName: null,
      crewId: null,
      crewName: null,
    };

    const supervisorUser = {
      ...adminUser,
      id: 'sup-1',
      role: 'ROLE_SUPERVISOR',
      departmentId: 'dept-sim',
    };

    const citizenUser = {
      ...adminUser,
      id: 'cit-1',
      role: 'ROLE_CITIZEN',
    };

    const { service, dataSource } = makeService([
      {
        id: 'n-1',
        user_id: 'cit-1',
        department_id: null,
        report_id: 'rep-1',
        title: 'Folio creado',
        message: 'Recibido',
        type: 'REPORT_CREATED',
        is_read: false,
        created_at: new Date(),
      },
      {
        id: 'n-2',
        user_id: 'cit-1',
        department_id: null,
        report_id: 'rep-1',
        title: 'Folio asignado',
        message: 'Cuadrilla en camino',
        type: 'REPORT_ASSIGNED',
        is_read: true,
        created_at: new Date(),
      },
    ]);

    const resCitizen = await service.listForUser(citizenUser);
    expect(resCitizen.items).toHaveLength(2);
    expect(resCitizen.unreadCount).toBe(1);
    expect(dataSource.query.mock.calls[0][0]).toContain('n.user_id = $1');

    await service.listForUser(supervisorUser);
    expect(dataSource.query.mock.calls[1][0]).toContain('n.department_id = $2');

    await service.listForUser(adminUser);
    expect(dataSource.query.mock.calls[2][0]).toContain('n.department_id IS NOT NULL');

    expect(await service.markAsRead('n-1', citizenUser)).toEqual({ ok: true });
    expect(await service.markAllAsRead(supervisorUser)).toEqual({ ok: true });
    expect(await service.dismissOne('n-1', citizenUser)).toEqual({ ok: true });
    expect(await service.clearAll(adminUser)).toEqual({ ok: true });
  });

  it('maneja errores de consulta al verificar destinatarios sin interrumpir el flujo', async () => {
    const { service, dataSource, resendService } = makeService();
    dataSource.query.mockRejectedValue(new Error('DB timeout'));

    const saved = await service.createInApp({
      userId: 'user-err-1',
      title: 'Aviso',
      message: 'Mensaje',
    });
    expect(saved.title).toBe('Aviso');

    await service.sendEventEmail('REPORT_CREATED', {
      recipientEmail: 'alguien@correo.com',
      folio: 'SIM-1',
    });
    expect(resendService.sendEmail).not.toHaveBeenCalled();
  });
});
