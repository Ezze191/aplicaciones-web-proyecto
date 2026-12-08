import { createE2ETestContext } from './test-app.helper';
import request from 'supertest';

describe('S.I.U. Integration & Functional E2E Flows', () => {
  let ctx: Awaited<ReturnType<typeof createE2ETestContext>>;

  beforeAll(async () => {
    ctx = await createE2ETestContext();
  });

  afterAll(async () => {
    await ctx.app.close();
  });

  it('Flujo 1: consulta pública de catálogos (dependencias, categorías y colonias)', async () => {
    const server = ctx.app.getHttpServer();

    const deptsRes = await request(server).get('/catalogs/departments').expect(200);
    expect(deptsRes.body).toHaveLength(3);
    expect(deptsRes.body.map((d: { code: string }) => d.code)).toEqual(
      expect.arrayContaining(['SIM', 'OLA', 'OBP']),
    );

    const catsRes = await request(server)
      .get(`/catalogs/categories?departmentId=${ctx.state.departments[0].id}`)
      .expect(200);
    expect(catsRes.body).toHaveLength(1);
    expect(catsRes.body[0].name).toBe('Fuga de Agua Potable');

    const colRes = await request(server).get('/catalogs/colonias').expect(200);
    expect(colRes.body).toContain('Centro');
  });

  it('Flujo 2: ciclo completo de autenticación ciudadana (register -> me -> profile -> login -> logout)', async () => {
    const server = ctx.app.getHttpServer();

    const regRes = await request(server)
      .post('/auth/register')
      .send({
        firstName: 'María',
        lastName: 'Gómez',
        email: 'maria.e2e@correo.com',
        phone: '8712223344',
        password: 'Password2026!',
      })
      .expect(201);

    expect(regRes.body.redirectTo).toBe('/dashboard-ciudadano');
    expect(regRes.body.accessToken).toBeTruthy();
    const token = regRes.body.accessToken as string;

    const meRes = await request(server)
      .get('/auth/me')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(meRes.body.email).toBe('maria.e2e@correo.com');

    const profileRes = await request(server)
      .get('/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .expect(200);
    expect(profileRes.body.redirectTo).toBe('/dashboard-ciudadano');

    const loginRes = await request(server)
      .post('/auth/login')
      .send({ email: 'maria.e2e@correo.com', password: 'Password2026!' })
      .expect(200);
    expect(loginRes.body.accessToken).toBeTruthy();

    await request(server)
      .post('/auth/logout')
      .set('Authorization', `Bearer ${loginRes.body.accessToken}`)
      .expect(200);
  });

  it('Flujo 3: enrutamiento institucional por dominio y verificación RBAC', async () => {
    const server = ctx.app.getHttpServer();

    const supLogin = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@simas.com.mx', password: 'SimasAdmin2026!' })
      .expect(200);
    expect(supLogin.body.redirectTo).toBe('/dashboard-admins');
    expect(supLogin.body.user.departmentCode).toBe('SIM');

    await request(server)
      .get('/auth/rbac/admin')
      .set('Authorization', `Bearer ${supLogin.body.accessToken}`)
      .expect(200);

    const crewLogin = await request(server)
      .post('/auth/login')
      .send({
        email: 'operador@flotilla.simas.com.mx',
        password: 'SimasOper2026!',
      })
      .expect(200);
    expect(crewLogin.body.redirectTo).toBe('/dashboard-tecnicos');

    await request(server)
      .get('/auth/rbac/cuadrilla')
      .set('Authorization', `Bearer ${crewLogin.body.accessToken}`)
      .expect(200);
  });

  it('Flujo 4: recuperación completa de contraseña con OTP (forgot-password -> reset-password -> nuevo login)', async () => {
    const server = ctx.app.getHttpServer();

    await request(server)
      .post('/auth/register')
      .send({
        firstName: 'Carlos',
        lastName: 'Vega',
        email: 'carlos.reset@correo.com',
        password: 'OldPassword2026!',
      })
      .expect(201);

    await request(server)
      .post('/auth/forgot-password')
      .send({ email: 'carlos.reset@correo.com' })
      .expect(200);

    const resetEmail = [...ctx.state.sentEmails]
      .reverse()
      .find(
        (e) =>
          e.eventType === 'PASSWORD_RESET' &&
          e.data.recipientEmail === 'carlos.reset@correo.com',
      );
    expect(resetEmail).toBeDefined();
    const otp = String(resetEmail!.data.resetCode);
    expect(otp).toMatch(/^\d{6}$/);

    await request(server)
      .post('/auth/reset-password')
      .send({
        email: 'carlos.reset@correo.com',
        code: otp,
        newPassword: 'NewPassword2026!',
      })
      .expect(200);

    await request(server)
      .post('/auth/login')
      .send({ email: 'carlos.reset@correo.com', password: 'OldPassword2026!' })
      .expect(401);

    await request(server)
      .post('/auth/login')
      .send({ email: 'carlos.reset@correo.com', password: 'NewPassword2026!' })
      .expect(200);
  });

  it('Flujo 5 y 6: ciclo de vida E2E completo de incidencia + trabajo en campo + BI + notificaciones', async () => {
    const server = ctx.app.getHttpServer();

    // Login ciudadano creador, vecino, supervisor SIMAS y operador SIMAS
    const citizenLogin = await request(server)
      .post('/auth/login')
      .send({ email: 'ciudadano@correo.com', password: 'Torreon2026!' })
      .expect(200);
    const citizenToken = citizenLogin.body.accessToken as string;

    const neighborReg = await request(server)
      .post('/auth/register')
      .send({
        firstName: 'Lucía',
        lastName: 'Vecina',
        email: 'vecina.e2e@correo.com',
        password: 'Password2026!',
      })
      .expect(201);
    const neighborToken = neighborReg.body.accessToken as string;

    const supLogin = await request(server)
      .post('/auth/login')
      .send({ email: 'admin@simas.com.mx', password: 'SimasAdmin2026!' })
      .expect(200);
    const supToken = supLogin.body.accessToken as string;

    const crewLogin = await request(server)
      .post('/auth/login')
      .send({
        email: 'operador@flotilla.simas.com.mx',
        password: 'SimasOper2026!',
      })
      .expect(200);
    const crewToken = crewLogin.body.accessToken as string;

    // 1. Subir evidencia inicial
    const uploadBefore = await request(server)
      .post('/uploads/evidence')
      .field('stage', 'antes')
      .attach('file', Buffer.from('png-bytes'), {
        filename: 'fuga.png',
        contentType: 'image/png',
      })
      .expect(201);
    expect(uploadBefore.body.url).toContain('/uploads/reportes/pendientes/');

    // 2. Verificar duplicados (sin duplicados inicialmente)
    const categoryId = ctx.state.categories[0].id;
    const dupRes = await request(server)
      .post('/reports/check-duplicates')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        categoryId,
        lat: 25.5428,
        lng: -103.4068,
        riskLevel: 'ALTO',
        description: 'Fuga fuerte en tubería principal frente al parque',
      })
      .expect(201);
    expect(dupRes.body.hasDuplicates).toBe(false);

    // 3. Crear reporte
    const createRes = await request(server)
      .post('/reports')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        categoryId,
        riskLevel: 'ALTO',
        lat: 25.5428,
        lng: -103.4068,
        addressReference: 'Av. Juárez #250, Centro',
        description: 'Fuga fuerte en tubería principal frente al parque',
        imageUrl: uploadBefore.body.url,
      })
      .expect(201);

    const reportId = createRes.body.id as string;
    const folio = createRes.body.folio as string;
    expect(folio).toMatch(/^SIM-\d{4}-1001$/);
    expect(createRes.body.upvotesCount).toBe(1);
    expect(createRes.body.currentStatus).toBe('REGISTRADO');

    // 4. Bloquear segundo like propio (409) y permitir confirmación de vecino (+1)
    await request(server)
      .post(`/reports/${reportId}/upvote`)
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({})
      .expect(409);

    const upvoteRes = await request(server)
      .post(`/reports/${reportId}/upvote`)
      .set('Authorization', `Bearer ${neighborToken}`)
      .send({})
      .expect(201);
    expect(upvoteRes.body.upvotesCount).toBe(2);

    // 5. Supervisor asigna cuadrilla SIMAS
    const crewId = ctx.state.crews[0].id;
    const assignRes = await request(server)
      .post(`/reports/${reportId}/assign`)
      .set('Authorization', `Bearer ${supToken}`)
      .send({ crewId, notes: 'Atender de inmediato con válvula de cierre' })
      .expect(201);
    expect(assignRes.body.currentStatus).toBe('ASIGNADO');
    const workOrderId = assignRes.body.workOrderId as string;

    // 6. Operador consulta su orden y la inicia en sitio
    const myOrdersRes = await request(server)
      .get('/work-orders/my?lat=25.5428&lng=-103.4068&sort=urgencia')
      .set('Authorization', `Bearer ${crewToken}`)
      .expect(200);
    expect(myOrdersRes.body).toHaveLength(1);
    expect(myOrdersRes.body[0].folio).toBe(folio);

    await request(server)
      .post(`/work-orders/${workOrderId}/start`)
      .set('Authorization', `Bearer ${crewToken}`)
      .send({ notes: 'Cuadrilla excavando toma' })
      .expect(201);

    // 7. Subir foto después y resolver dentro del radio permitido (<50m)
    const uploadAfter = await request(server)
      .post('/uploads/evidence')
      .field('folio', folio)
      .field('stage', 'despues')
      .attach('file', Buffer.from('webp-bytes'), {
        filename: 'reparacion.webp',
        contentType: 'image/webp',
      })
      .expect(201);

    const resolveRes = await request(server)
      .post(`/work-orders/${workOrderId}/resolve`)
      .set('Authorization', `Bearer ${crewToken}`)
      .send({
        imageUrl: uploadAfter.body.url,
        lat: 25.54285,
        lng: -103.40685,
        captureSource: 'CAMERA',
        fieldNotes: 'Fuga reparada y compactación lista',
      })
      .expect(201);
    expect(resolveRes.body.reportStatus).toBe('RESUELTO');
    expect(resolveRes.body.verifiedInSitu).toBe(true);

    // 8. Consulta pública por folio sin autenticación
    const publicTracking = await request(server)
      .get(`/reports/folio/${folio}`)
      .expect(200);
    expect(publicTracking.body.report.currentStatus).toBe('RESUELTO');
    expect(publicTracking.body.history.length).toBeGreaterThanOrEqual(4);
    expect(publicTracking.body.evidences.length).toBeGreaterThanOrEqual(2);

    // 9. Ocultamiento de reporte resuelto sin eliminarlo
    const hideRes = await request(server)
      .patch(`/reports/${reportId}/visibility`)
      .set('Authorization', `Bearer ${supToken}`)
      .send({ isHidden: true })
      .expect(200);
    expect(hideRes.body.isHidden).toBe(true);

    // 10. Notificaciones y Analítica BI
    const notifRes = await request(server)
      .get('/notifications')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(200);
    expect(notifRes.body.items.length).toBeGreaterThan(0);

    await request(server)
      .patch('/notifications/read-all')
      .set('Authorization', `Bearer ${citizenToken}`)
      .expect(200);

    const dashRes = await request(server)
      .get('/analytics/dashboard')
      .set('Authorization', `Bearer ${supToken}`)
      .expect(200);
    expect(dashRes.body.kpis.totalReports).toBe(1);
    expect(dashRes.body.kpis.resolvedReports).toBe(1);

    await request(server)
      .get('/analytics/colonias-by-department')
      .set('Authorization', `Bearer ${supToken}`)
      .expect(200);
  });
});
