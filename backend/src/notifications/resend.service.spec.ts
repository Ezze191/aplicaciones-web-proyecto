jest.mock('@nestjs/config', () => ({
  ConfigService: class ConfigService {},
}));
jest.mock('resend', () => ({
  Resend: class {},
}));

import { ResendService } from './resend.service';

describe('ResendService', () => {
  const makeService = (apiKey?: string) => {
    const configService = {
      get: jest.fn((key: string) => {
        if (key === 'RESEND_API_KEY') return apiKey;
        if (key === 'RESEND_FROM_EMAIL') return 'S.I.U <onboarding@resend.dev>';
        if (key === 'FRONTEND_URL') return 'http://localhost:3001';
        return undefined;
      }),
    };
    return new ResendService(configService as never);
  };

  it('runs in simulation mode when RESEND_API_KEY is missing or placeholder', async () => {
    const svc = makeService('re_placeholder');
    expect(svc.isConfigured()).toBe(false);
    expect(svc.getFrontendUrl()).toBe('http://localhost:3001');

    const res = await svc.sendEmail({
      to: 'ciudadano@correo.com',
      subject: 'Prueba',
      html: '<p>Hola</p>',
    });
    expect(res).toEqual({ sent: false });
  });

  it('returns { sent: false } when recipient is empty', async () => {
    const svc = makeService('');
    await expect(
      svc.sendEmail({ to: '', subject: 'Prueba', html: '<p>Hola</p>' }),
    ).resolves.toEqual({ sent: false });
  });
});
