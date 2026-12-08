# CHANGELOG — S.I.U. Torreón Alerta

Todos los cambios relevantes del proyecto **Plataforma Municipal de Reportes Ciudadanos e Incidencias Urbanas (S.I.U.)** se documentan en este archivo siguiendo [Semantic Versioning](https://semver.org/).

## [v1.0.0] - 2026-12-07

### Agregado (QA, Pruebas y Automatización CI/CD)
- **Pipeline CI/CD en GitHub Actions (`.github/workflows/ci.yml`):** ejecución automática de `build`, `test:cov`, `test:e2e` y subida de artefactos de cobertura en `backend/`, junto con `tsc --noEmit`, `lint`, `npm test` y `next build` en `frontend/`.
- **Plantilla oficial de Pull Requests (`.github/pull_request_template.md`):** checklist obligatorio de calidad, seguridad RBAC, compilación y pruebas.
- **Pruebas unitarias de Frontend con Vitest + React Testing Library:** configuración en `frontend/vitest.config.mts` y suites `department-logo.test.tsx`, `registro-page.test.tsx` y `role-guard.test.tsx`, sumadas a `frontend-logic.spec.ts`.
- **Ampliación de pruebas unitarias, integración E2E y seguridad en Backend:**
  - Cobertura unitaria en `backend/` elevada por encima del 80% global (`crews.service.spec.ts`, `reports.service.spec.ts`, `storage.service.spec.ts`, `notifications.service.spec.ts`, controladores, guards y factories).
  - Suites HTTP E2E y OWASP (`backend/test/app.e2e-spec.ts`, `integration-flows.e2e-spec.ts` y `security.e2e-spec.ts`).
- **Documentación formal de Unidad 3 (`docs/entregables/` y `docs/MANUAL_DE_USUARIO.md`):** diagnósticos, plan de pruebas, casos de prueba, reporte de seguridad, registro de defectos, guía CI/CD y manual de usuario.

## [v0.9.0] - 2026-12-01

### Agregado y Mejorado
- **`060655d`:** Distinción visual de zonas de cobertura de flotillas por cuadrilla con paleta de colores única y leyenda interactiva (`crewColors.ts`, `InteractiveMap.tsx`, `CrewsManagementView.tsx`, `DispatchModal.tsx`).
- **`f6706c1`:** Migración uniforme del dominio institucional de operadores a `@flotilla.*` en backend, frontend, seeds y documentación.
- **`388bbf4`:** Aislamiento estricto del mapa BI en `/dashboard-admins` para supervisores mostrando únicamente los puntos de su dependencia con su color original.
- **`9edb965`:** Ocultamiento lógico de reportes resueltos (`is_hidden` / `hidden_at`) sin eliminar registros de base de datos ni analítica.
- **`2061321` / `219355f` / `0c9cc41`:** CRUD completo de flotillas y trabajadores, like inicial automático al crear reporte con bloqueo de segundo like propio, y estadísticas de colonias críticas por dependencia.

## [v0.8.0] - 2026-11-28

### Agregado
- **`7644524` (PR #17):** Correos transaccionales con Resend API, temporizador técnico de reparación con migración Prisma y captura móvil de evidencia fotográfica en vivo.
- **`1902a67` / `a334e97` / `dea540a` (PR #16):** `StorageController` con soporte Cloudinary/local, desduplicación geoespacial PostGIS (`ST_DWithin` a 50 m) y actualización de seguridad de Next.js.

## [v0.5.0] - 2026-11-24

### Agregado
- **`e4bceb4` / `cee7841` (PR #15):** Autenticación JWT, `JwtAuthGuard` + `RolesGuard` (RBAC), redirección automática por dominio institucional, catálogos de dependencias/categorías y paneles diferenciados por rol (`/dashboard-ciudadano`, `/dashboard-admins`, `/dashboard-tecnicos`).
