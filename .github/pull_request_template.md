## Descripción del Cambio
Describe brevemente qué implementa, corrige o mejora este Pull Request.

## Trazabilidad WBS / Rúbrica
- **ID de Tarea / Hito:** (ej. `T-2.4`, `T-7.1`, `T-7.2`)
- **Tipo:** `feat` | `fix` | `test` | `docs` | `ci` | `refactor`

## Lista de Verificación (Checklist de Calidad)
- [ ] El código compila sin errores en `backend/` (`npm run build`) y `frontend/` (`npx tsc --noEmit && npm run build`).
- [ ] Las pruebas unitarias y de integración/seguridad pasan (`npm run test:cov` y `npm run test:e2e` en `backend/`, `npm test` en `frontend/`).
- [ ] No se incluyen archivos `.env`, credenciales reales, llaves privadas ni tokens en el diff.
- [ ] Se respetaron los roles RBAC (`ROLE_ADMIN`, `ROLE_SUPERVISOR`, `ROLE_CREW`, `ROLE_CITIZEN`) y el aislamiento por dependencia/cuadrilla.
- [ ] La documentación (`README.md`, `CHANGELOG.md` o `docs/`) fue actualizada si el cambio impacta contratos o flujos.

## Evidencia de Pruebas Ejecutadas
- Backend (`test:cov` / `test:e2e`):
- Frontend (`npm test` / `next build`):
