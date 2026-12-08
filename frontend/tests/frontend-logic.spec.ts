import * as assert from 'node:assert/strict';
import type { CategoryItem, DepartmentItem } from '../app/lib/api';
import {
  CREW_ZONE_PALETTE,
  getCrewRangeColor,
  INACTIVE_CREW_COLOR,
} from '../app/lib/crewColors';
import {
  DURATION_OPTIONS,
  evaluateReportTriage,
  LOCATION_CONTEXT_BY_AREA,
  TRIAGE_ISSUES_BY_AREA,
} from '../app/lib/reportTriage';
import {
  decodeJwtPayload,
  getAllowedRolesForPath,
  getDashboardForRole,
  isJwtExpired,
  isPublicRoute,
} from '../app/lib/routes';

let passed = 0;
function test(name: string, fn: () => void) {
  fn();
  passed += 1;
  console.log(`PASS: ${name}`);
}

// 1. Pruebas de enrutamiento y JWT en frontend/app/lib/routes.ts
test('isPublicRoute identifica rutas públicas y privadas correctamente', () => {
  assert.equal(isPublicRoute('/'), true);
  assert.equal(isPublicRoute('/auth/login'), true);
  assert.equal(isPublicRoute('/auth/login/'), true);
  assert.equal(isPublicRoute('/registro'), true);
  assert.equal(isPublicRoute('/dashboard-admins'), false);
  assert.equal(isPublicRoute('/dashboard-tecnicos'), false);
  assert.equal(isPublicRoute('/dashboard-ciudadano'), false);
});

test('getAllowedRolesForPath resuelve permisos por prefijo y subrutas', () => {
  assert.deepEqual(getAllowedRolesForPath('/dashboard-admins'), [
    'ROLE_ADMIN',
    'ROLE_SUPERVISOR',
  ]);
  assert.deepEqual(getAllowedRolesForPath('/dashboard-tecnicos'), [
    'ROLE_CREW',
    'ROLE_ADMIN',
  ]);
  assert.deepEqual(getAllowedRolesForPath('/dashboard-ciudadano'), [
    'ROLE_CITIZEN',
    'ROLE_ADMIN',
  ]);
  assert.deepEqual(getAllowedRolesForPath('/reportar'), [
    'ROLE_CITIZEN',
    'ROLE_ADMIN',
  ]);
  assert.deepEqual(getAllowedRolesForPath('/mis-reportes/SIM-2026-1001'), [
    'ROLE_CITIZEN',
    'ROLE_ADMIN',
  ]);
  assert.equal(getAllowedRolesForPath('/ruta-inexistente'), null);
});

test('getDashboardForRole mapea los 4 roles y fallback a /auth/login', () => {
  assert.equal(getDashboardForRole('ROLE_ADMIN'), '/dashboard-admins');
  assert.equal(getDashboardForRole('ROLE_SUPERVISOR'), '/dashboard-admins');
  assert.equal(getDashboardForRole('ROLE_CREW'), '/dashboard-tecnicos');
  assert.equal(getDashboardForRole('ROLE_CITIZEN'), '/dashboard-ciudadano');
  assert.equal(getDashboardForRole(null), '/auth/login');
  assert.equal(getDashboardForRole('UNKNOWN'), '/auth/login');
});

test('decodeJwtPayload decodifica tokens válidos y rechaza tokens malformados', () => {
  const header = Buffer.from(
    JSON.stringify({ alg: 'HS256', typ: 'JWT' }),
  ).toString('base64url');
  const payloadObj = {
    sub: 'user-1',
    email: 'ciudadano@correo.com',
    role: 'ROLE_CITIZEN',
    exp: Math.floor(Date.now() / 1000) + 1800,
    iat: Math.floor(Date.now() / 1000),
  };
  const payload = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const token = `${header}.${payload}.fake-signature`;

  const decoded = decodeJwtPayload(token);
  assert.ok(decoded);
  assert.equal(decoded.sub, 'user-1');
  assert.equal(decoded.role, 'ROLE_CITIZEN');

  assert.equal(decodeJwtPayload('token-invalido'), null);
  assert.equal(decodeJwtPayload('a.!!!invalid-base64!!!.c'), null);
});

test('isJwtExpired valida expiración considerando margen skewMs', () => {
  const nowSec = Math.floor(Date.now() / 1000);
  assert.equal(isJwtExpired({ exp: nowSec + 120 }), false);
  assert.equal(isJwtExpired({ exp: nowSec - 10 }), true);
  assert.equal(isJwtExpired({ exp: nowSec + 1 }, 3000), true);
  assert.equal(isJwtExpired({ sub: 'no-exp' }), true);
  assert.equal(isJwtExpired(null), true);
});

// 2. Pruebas de triage de incidencias en frontend/app/lib/reportTriage.ts
const makeDepartment = (
  id: string,
  code: 'SIM' | 'OLA' | 'OBP',
  name: string,
): DepartmentItem => ({
  id,
  code,
  name,
  iconName: 'Icon',
  colorHex: '#000000',
  defaultSlaHours: 24,
});

const simDept = makeDepartment('dept-sim', 'SIM', 'SIMAS');
const olaDept = makeDepartment('dept-ola', 'OLA', 'La OLA');
const obpDept = makeDepartment('dept-obp', 'OBP', 'Obras Públicas');

const sampleCategories: CategoryItem[] = [
  {
    id: 'cat-sim-1',
    departmentId: simDept.id,
    department: simDept,
    name: 'Fuga de Agua Potable',
    description: 'Fuga',
    priorityWeight: 4,
  },
  {
    id: 'cat-ola-1',
    departmentId: olaDept.id,
    department: olaDept,
    name: 'Acumulación de Basura / Tiradero Clandestino',
    description: 'Basura',
    priorityWeight: 2,
  },
  {
    id: 'cat-obp-1',
    departmentId: obpDept.id,
    department: obpDept,
    name: 'Bache Profundo en Vialidad',
    description: 'Bache',
    priorityWeight: 3,
  },
];

test('evaluateReportTriage enruta AGUA_DRENAJE -> SIM, LIMPIEZA_ESPACIOS -> OLA y VIALIDAD_OBRAS -> OBP', () => {
  const simResult = evaluateReportTriage({
    areaKey: 'AGUA_DRENAJE',
    issueId: 'sim_fuga_agua',
    locationContext: LOCATION_CONTEXT_BY_AREA.AGUA_DRENAJE.options[0],
    impactLevel: 'MEDIO',
    duration: DURATION_OPTIONS[0],
    categories: sampleCategories,
  });
  assert.equal(simResult.departmentCode, 'SIM');
  assert.equal(simResult.matchedCategory?.id, 'cat-sim-1');
  assert.equal(simResult.computedRiskLevel, 'ALTO'); // baseRisk ALTO > MEDIO

  const olaResult = evaluateReportTriage({
    areaKey: 'LIMPIEZA_ESPACIOS',
    issueId: 'ola_basura',
    locationContext: LOCATION_CONTEXT_BY_AREA.LIMPIEZA_ESPACIOS.options[1],
    impactLevel: 'CRITICO',
    duration: DURATION_OPTIONS[2],
    categories: sampleCategories,
  });
  assert.equal(olaResult.departmentCode, 'OLA');
  assert.equal(olaResult.matchedCategory?.id, 'cat-ola-1');
  assert.equal(olaResult.computedRiskLevel, 'CRITICO'); // impact CRITICO > base MEDIO

  const obpResult = evaluateReportTriage({
    areaKey: 'VIALIDAD_OBRAS',
    issueId: 'obp_bache',
    locationContext: LOCATION_CONTEXT_BY_AREA.VIALIDAD_OBRAS.options[0],
    impactLevel: 'BAJO',
    duration: DURATION_OPTIONS[3],
    categories: sampleCategories,
  });
  assert.equal(obpResult.departmentCode, 'OBP');
  assert.equal(obpResult.matchedCategory?.id, 'cat-obp-1');
  assert.equal(obpResult.computedRiskLevel, 'MEDIO');
});

test('evaluateReportTriage aplica fallback por departamento y genera descripción estructurada', () => {
  const fallback = evaluateReportTriage({
    areaKey: 'AGUA_DRENAJE',
    issueId: TRIAGE_ISSUES_BY_AREA.AGUA_DRENAJE[1].id, // Brote de aguas negras (CRITICO)
    locationContext: 'En medio de la calle o carril vehicular',
    impactLevel: 'BAJO',
    duration: DURATION_OPTIONS[1],
    categories: sampleCategories,
  });

  assert.equal(fallback.matchedCategory?.department?.code, 'SIM');
  assert.equal(fallback.computedRiskLevel, 'CRITICO');
  assert.ok(fallback.generatedDescription.includes('Incidencia:'));
  assert.ok(fallback.generatedDescription.includes('Ubicación en sitio:'));
  assert.ok(fallback.generatedDescription.includes('Afectación reportada:'));
  assert.ok(fallback.generatedDescription.includes('Antigüedad:'));
});

// 3. Pruebas de colores por rango de cuadrilla en frontend/app/lib/crewColors.ts
test('getCrewRangeColor asigna colores por índice, hash determinista y gris para inactivas', () => {
  assert.equal(getCrewRangeColor('crew-1', 0, false), INACTIVE_CREW_COLOR);
  assert.equal(getCrewRangeColor('crew-1', 0, true), CREW_ZONE_PALETTE[0]);
  assert.equal(
    getCrewRangeColor('crew-1', CREW_ZONE_PALETTE.length + 1, true),
    CREW_ZONE_PALETTE[1],
  );
  const hashColorA = getCrewRangeColor('crew-simas-centro');
  const hashColorB = getCrewRangeColor('crew-simas-centro');
  assert.equal(hashColorA, hashColorB);
  assert.ok((CREW_ZONE_PALETTE as readonly string[]).includes(hashColorA));
});

console.log(`\nFrontend logic suite: ${passed} passed, 0 failed.`);
