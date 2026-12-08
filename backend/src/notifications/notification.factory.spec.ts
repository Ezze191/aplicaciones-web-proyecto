import { NotificationFactory } from './notification.factory';

describe('NotificationFactory', () => {
  const baseInput = {
    recipientEmail: 'ciudadano@correo.com',
    recipientName: 'Ana Pérez',
    folio: 'SIM-2026-1001',
    categoryName: 'Fuga de Agua Potable',
    departmentName: 'SIMAS',
    address: 'Av. Juárez #200',
    slaHours: 24,
    crewName: 'Cuadrilla #1',
    notes: 'Revisión completada',
    afterPhotoUrl: 'https://cdn.example.com/despues.webp',
    resetCode: '654321',
    frontendUrl: 'http://localhost:3001',
  };

  it('builds templates for all 6 notification event types', () => {
    const created = NotificationFactory.buildEmail({
      ...baseInput,
      eventType: 'REPORT_CREATED',
    });
    expect(created.subject).toContain('SIM-2026-1001');
    expect(created.html).toContain('24 horas');

    const assigned = NotificationFactory.buildEmail({
      ...baseInput,
      eventType: 'REPORT_ASSIGNED',
    });
    expect(assigned.subject).toContain('Cuadrilla asignada');
    expect(assigned.html).toContain('Cuadrilla #1');

    const inProcess = NotificationFactory.buildEmail({
      ...baseInput,
      eventType: 'REPORT_IN_PROCESS',
    });
    expect(inProcess.subject).toContain('trabajando en sitio');

    const resolved = NotificationFactory.buildEmail({
      ...baseInput,
      eventType: 'REPORT_RESOLVED',
    });
    expect(resolved.subject).toContain('resuelta con evidencia');
    expect(resolved.html).toContain('https://cdn.example.com/despues.webp');

    const rejected = NotificationFactory.buildEmail({
      ...baseInput,
      eventType: 'REPORT_REJECTED',
    });
    expect(rejected.subject).toContain('Actualización');
    expect(rejected.html).toContain('No procedente');

    const reset = NotificationFactory.buildEmail({
      ...baseInput,
      eventType: 'PASSWORD_RESET',
    });
    expect(reset.subject).toContain('Recuperación de contraseña');
    expect(reset.html).toContain('654321');
  });

  it('builds generic email and escapes HTML/XSS payloads', () => {
    const payload = NotificationFactory.buildGenericEmail({
      recipientEmail: 'ciudadano@correo.com',
      recipientName: '<script>alert("xss")</script>',
      title: 'Aviso <b>Urgente</b>',
      message: 'Texto con "comillas" & <tags>',
      frontendUrl: 'http://localhost:3001',
    });

    expect(payload.to).toBe('ciudadano@correo.com');
    expect(payload.html).not.toContain('<script>');
    expect(payload.html).toContain('&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');
    expect(payload.html).toContain('Texto con &quot;comillas&quot; &amp; &lt;tags&gt;');
  });
});
