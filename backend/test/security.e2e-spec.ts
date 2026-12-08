import { createE2ETestContext } from './test-app.helper';
import request from 'supertest';
import { NotificationFactory } from '../src/notifications/notification.factory';

describe('S.I.U. OWASP Security & Access Control (e2e)', () => {
  let ctx: Awaited<ReturnType<typeof createE2ETestContext>>;
  let citizenToken: string;
  let supervisorToken: string;
  let crewToken: string;
  let createdReportId: string;
  let assignedWorkOrderId: string;

  beforeAll(async () => {
    ctx = await createE2ETestContext();
    const server = ctx.app.getHttpServer();

    const citRes = await request(server)
      .post('/auth/login')
      .send({ email: 'ciudadano@correo.com', password: 'Torreon2026!' });
    citizenToken = citRes.body.accessToken as string;

    const supRes = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@simas.com.mx', password: 'SimasAdmin2026!' });
    supervisorToken = supRes.body.accessToken as string;

    const crewRes = await request(server)
      .post('/auth/login')
      .send({
        email: 'operador@flotilla.simas.com.mx',
        password: 'SimasOper2026!',
      });
    crewToken = crewRes.body.accessToken as string;

    const repRes = await request(server)
      .post('/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        categoryId: ctx.state.categories[0].id,
        riskLevel: 'ALTO',
        lat: 25.5428,
        lng: -103.4068,
        addressReference: 'Calle Cepeda #110, Centro',
        description: 'Fuga en registro de banqueta',
        imageUrl: '/uploads/reportes/pendientes/demo.png',
      });
    createdReportId = repRes.body.id as string;

    const assignRes = await request(server)
      .post(`/reports/${createdReportId}/assign`)
      .set('Authorization', `Bearer ${supervisorToken}`)
      .send({ crewId: ctx.state.crews[0].id });
    assignedWorkOrderId = assignRes.body.workOrderId as string;
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  describe('OWASP A01 - Broken Access Control (Rutas Protegidas y RBAC)', () => {
    it('rechaza acceso sin token (401) en todos los endpoints privados', async () => {
      const server = ctx.app.getHttpServer();
      await request(server).get('/auth/me').expect(401);
      await request(server).get('/reports/my').expect(401);
      await request(server)
        .post(`/reports/${createdReportId}/assign`)
        .send({ crewId: ctx.state.crews[0].id })
        .expect(401);
      await request(server).get('/work-orders/my').expect(401);
      await request(server).get('/crews').expect(401);
      await request(server).get('/analytics/dashboard').expect(401);
      await request(server).get('/notifications').expect(401);
    });

    it('bloquea escalación horizontal/vertical entre roles (403 Forbidden)', async () => {
      const server = ctx.app.getHttpServer();

      // Ciudadano intentando endpoints administrativos y de cuadrilla
      await request(server)
        .get('/analytics/dashboard')
        .set('Authorization', `Bearer ${citizenToken}`)
        .expect(403);
      await request(server)
        .post(`/reports/${createdReportId}/assign`)
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({ crewId: ctx.state.crews[0].id })
        .expect(403);
      await request(server)
        .get('/work-orders/my')
        .set('Authorization', `Bearer ${citizenToken}`)
        .expect(403);
      await request(server)
        .get('/crews')
        .set('Authorization', `Bearer ${citizenToken}`)
        .expect(403);

      // Operador intentando rutas de supervisor/admin
      await request(server)
        .get('/analytics/dashboard')
        .set('Authorization', `Bearer ${crewToken}`)
        .expect(403);
      await request(server)
        .post(`/reports/${createdReportId}/reject`)
        .set('Authorization', `Bearer ${crewToken}`)
        .send({ reason: 'Intento no autorizado' })
        .expect(403);

      // Supervisor intentando endpoint exclusivo de operador
      await request(server)
        .get('/crews/my')
        .set('Authorization', `Bearer ${supervisorToken}`)
        .expect(403);
    });

    it.each([
      'hacker@simas.com.mx',
      'hacker@flotilla.simas.com.mx',
      'hacker@laola.com.mx',
      'hacker@flotilla.laola.com.mx',
      'hacker@obraspublicas.com.mx',
      'hacker@flotilla.obraspublicas.com.mx',
    ])(
      'bloquea registro público con dominio institucional (%s -> 403)',
      async (email) => {
        await request(ctx.app.getHttpServer())
          .post('/auth/register')
          .send({
            firstName: 'Test',
            lastName: 'User',
            email,
            password: 'Password2026!',
          })
          .expect(403);
      },
    );
  });

  describe('OWASP A07 - Identificación, Autenticación y Control de Sesiones', () => {
    it('rechaza tokens JWT manipulados, malformados o esquema distinto a Bearer (401)', async () => {
      const server = ctx.app.getHttpServer();

      await request(server)
        .get('/auth/me')
        .set('Authorization', 'Basic dXNlcjpwYXNz')
        .expect(401);

      await request(server)
        .get('/auth/me')
        .set('Authorization', `Bearer ${citizenToken.slice(0, -4)}XXXX`)
        .expect(401);
    });

    it('rechaza login de cuenta desactivada (403)', async () => {
      await request(ctx.app.getHttpServer())
        .post('/auth/login')
        .send({ email: 'inactivo@correo.com', password: 'Torreon2026!' })
        .expect(403);
    });

    it('aplica sesión única institucional invalidando la sesión anterior', async () => {
      const server = ctx.app.getHttpServer();

      const firstLogin = await request(server)
        .post('/auth/login')
        .send({ email: 'admin@simas.com.mx', password: 'SimasAdmin2026!' })
        .expect(200);
      const tokenDeviceA = firstLogin.body.accessToken as string;

      const secondLogin = await request(server)
        .post('/auth/login')
        .send({ email: 'admin@simas.com.mx', password: 'SimasAdmin2026!' })
        .expect(200);
      const tokenDeviceB = secondLogin.body.accessToken as string;

      // Token del dispositivo A queda invalidado (401)
      await request(server)
        .get('/auth/me')
        .set('Authorization', `Bearer ${tokenDeviceA}`)
        .expect(401);

      // Token del dispositivo B sigue activo (200)
      await request(server)
        .get('/auth/me')
        .set('Authorization', `Bearer ${tokenDeviceB}`)
        .expect(200);

      supervisorToken = tokenDeviceB;
    });

    it('previene enumeración de usuarios en forgot-password devolviendo 200 idéntico', async () => {
      const server = ctx.app.getHttpServer();
      const existing = await request(server)
        .post('/auth/forgot-password')
        .send({ email: 'ciudadano@correo.com' })
        .expect(200);
      const missing = await request(server)
        .post('/auth/forgot-password')
        .send({ email: 'no.existe.9999@correo.com' })
        .expect(200);

      expect(existing.body.message).toBe(missing.body.message);
    });
  });

  describe('OWASP A03/A04 - Validación de Entradas, Mass Assignment, SQLi, XSS y Cierre en Campo', () => {
    it('bloquea mass assignment de campos no permitidos (forbidNonWhitelisted -> 400)', async () => {
      const server = ctx.app.getHttpServer();

      await request(server)
        .post('/auth/register')
        .send({
          firstName: 'Atacante',
          lastName: 'Prueba',
          email: 'mass.assign@correo.com',
          password: 'Password2026!',
          role: 'ROLE_ADMIN',
          isActive: true,
        })
        .expect(400);

      await request(server)
        .post('/reports')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          categoryId: ctx.state.categories[0].id,
          lat: 25.5428,
          lng: -103.4068,
          addressReference: 'Av. Hidalgo #100',
          description: 'Intento de inyección de estatus',
          imageUrl: '/uploads/a.png',
          currentStatus: 'RESUELTO',
        })
        .expect(400);
    });

    it('rechaza payloads SQLi / formatos inválidos en login y reportes (400)', async () => {
      const server = ctx.app.getHttpServer();

      await request(server)
        .post('/auth/login')
        .send({ email: "' OR 1=1 --", password: 'Password2026!' })
        .expect(400);

      await request(server)
        .post('/reports')
        .set('Authorization', `Bearer ${citizenToken}`)
        .send({
          categoryId: 'not-a-uuid',
          lat: 25.5428,
          lng: -103.4068,
          addressReference: 'Av. Hidalgo',
          description: 'Fuga',
          imageUrl: '/uploads/a.png',
        })
        .expect(400);
    });

    it('escapa payloads XSS en plantillas HTML de notificaciones', () => {
      const email = NotificationFactory.buildEmail({
        eventType: 'REPORT_CREATED',
        recipientEmail: 'ciudadano@correo.com',
        recipientName: '<script>alert("XSS")</script>',
        folio: 'SIM-2026-1001',
        categoryName: '<img src=x onerror=alert(1)>',
        departmentName: 'SIMAS',
        address: 'Calle <svg onload=alert(1)>',
        frontendUrl: 'http://localhost:3001',
      });

      expect(email.html).not.toContain('<script>');
      expect(email.html).not.toContain('<img src=x');
      expect(email.html).toContain('&lt;script&gt;alert(&quot;XSS&quot;)&lt;/script&gt;');
    });

    it('rechaza archivos peligrosos (text/html, exe) en /uploads/evidence (400)', async () => {
      const server = ctx.app.getHttpServer();

      await request(server)
        .post('/uploads/evidence')
        .attach('file', Buffer.from('<script>alert(1)</script>'), {
          filename: 'payload.html',
          contentType: 'text/html',
        })
        .expect(400);
    });

    it('bloquea cierre de orden desde galería o fuera del perímetro GPS (>50m -> 400)', async () => {
      const server = ctx.app.getHttpServer();

      await request(server)
        .post(`/work-orders/${assignedWorkOrderId}/resolve`)
        .set('Authorization', `Bearer ${crewToken}`)
        .send({
          imageUrl: '/uploads/despues.webp',
          lat: 25.5428,
          lng: -103.4068,
          captureSource: 'GALLERY',
        })
        .expect(400);

      // Coordenadas a > 1 km del punto reportado
      const geoFail = await request(server)
        .post(`/work-orders/${assignedWorkOrderId}/resolve`)
        .set('Authorization', `Bearer ${crewToken}`)
        .send({
          imageUrl: '/uploads/despues.webp',
          lat: 25.56,
          lng: -103.42,
          captureSource: 'CAMERA',
        })
        .expect(400);
      expect(geoFail.body.message).toContain('Validación GPS perimetral fallida');
    });
  });
});
