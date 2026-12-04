# MANUAL DE USUARIO — S.I.U. · TORREÓN ALERTA
## Sistema de Gestión de Incidencias Urbanas en Tiempo Real

| Campo | Detalle |
| :--- | :--- |
| **Sistema** | S.I.U. · Torreón Alerta — Plataforma Municipal de Reportes Ciudadanos e Incidencias Urbanas |
| **Institución** | Universidad Tecnológica de Torreón (UTT) — División de Tecnologías de la Información y Comunicación |
| **Carrera / Asignatura** | Ingeniería en Desarrollo y Gestión de Software · Desarrollo Web Profesional |
| **Dependencias Soportadas** | SIMAS (`SIM`), La OLA (`OLA`) y Obras Públicas (`OBP`) — Torreón, Coahuila |
| **Versión de la Plataforma** | Next.js 16.4.6 (PWA) + NestJS 11 + PostgreSQL 16 / PostGIS 3.4 |
| **Tipo de Documento** | Manual Completo de Usuario Final (Ciudadano, Administrador/Supervisor y Cuadrilla) |

---

## Tabla de Contenido

1. [Introducción y Propósito del Sistema](#1-introducción-y-propósito-del-sistema)
2. [Requisitos de Uso, Acceso e Instalación PWA](#2-requisitos-de-uso-acceso-e-instalación-pwa)
3. [Roles de Usuario, Dominios y Credenciales de Prueba](#3-roles-de-usuario-dominios-y-credenciales-de-prueba)
   - [3.1. Perfiles del Sistema](#31-perfiles-del-sistema)
   - [3.2. Tabla Completa de Credenciales de Prueba](#32-tabla-completa-de-credenciales-de-prueba)
   - [3.3. Enrutamiento Automático por Dominio Institucional](#33-enrutamiento-automático-por-dominio-institucional)
   - [3.4. Políticas de Sesión JWT y Protección de Rutas](#34-políticas-de-sesión-jwt-y-protección-de-rutas)
4. [Acceso al Sistema: Portada, Inicio de Sesión, Registro y Recuperación](#4-acceso-al-sistema-portada-inicio-de-sesión-registro-y-recuperación)
   - [4.1. Inicio de Sesión (`/auth/login`)](#41-inicio-de-sesión-authlogin)
   - [4.2. Consulta Rápida de Folio y Mapa en Portada](#42-consulta-rápida-de-folio-y-mapa-en-portada)
   - [4.3. Recuperación de Contraseña en 2 Pasos](#43-recuperación-de-contraseña-en-2-pasos)
   - [4.4. Registro de Nuevos Ciudadanos (`/registro`)](#44-registro-de-nuevos-ciudadanos-registro)
5. [Guía del Portal Ciudadano (`ROLE_CITIZEN`)](#5-guía-del-portal-ciudadano-role_citizen)
   - [5.1. Navegación y Panel Principal (`/dashboard-ciudadano`)](#51-navegación-y-panel-principal-dashboard-ciudadano)
   - [5.2. Mapa Interactivo, Mapa de Calor y Confirmación Vecinal (`+1 voto`)](#52-mapa-interactivo-mapa-de-calor-y-confirmación-vecinal-1-voto)
   - [5.3. Asistente para Levantar un Nuevo Reporte (`/reportar`)](#53-asistente-para-levantar-un-nuevo-reporte-reportar)
   - [5.4. Catálogo de Preguntas Guiadas y Clasificación Automática](#54-catálogo-de-preguntas-guiadas-y-clasificación-automática)
   - [5.5. Deduplicación Geográfica (`50 m`) y Bloqueo de Duplicados Exactos](#55-deduplicación-geográfica-50-m-y-bloqueo-de-duplicados-exactos)
   - [5.6. Modo Sin Conexión (PWA / IndexedDB)](#56-modo-sin-conexión-pwa--indexeddb)
   - [5.7. Mis Reportes (`/mis-reportes`) y Trazabilidad de Folio (`/mis-reportes/[folio]`)](#57-mis-reportes-mis-reportes-y-trazabilidad-de-folio-mis-reportesfolio)
6. [Guía del Panel de Administración y Supervisión (`ROLE_ADMIN` / `ROLE_SUPERVISOR`)](#6-guía-del-panel-de-administración-y-supervisión-role_admin--role_supervisor)
   - [6.1. Diferencia entre Administrador General y Supervisor de Dependencia](#61-diferencia-entre-administrador-general-y-supervisor-de-dependencia)
   - [6.2. Tablero Kanban Operativo (`/dashboard-admins`)](#62-tablero-kanban-operativo-dashboard-admins)
   - [6.3. Filtros Multicriterio, Semáforo SLA y Exportación CSV](#63-filtros-multicriterio-semáforo-sla-y-exportación-csv)
   - [6.4. Despacho de Reportes a Cuadrillas (`Nuevos` → `Asignados`)](#64-despacho-de-reportes-a-cuadrillas-nuevos--asignados)
   - [6.5. Regla de Integridad del Flujo Operativo (Sin Alteración Manual)](#65-regla-de-integridad-del-flujo-operativo-sin-alteración-manual)
   - [6.6. Modal de Detalle y Rechazo Formal con Justificación](#66-modal-de-detalle-y-rechazo-formal-con-justificación)
   - [6.7. Gestión de Flotillas / Cuadrillas y Zonas de Cobertura](#67-gestión-de-flotillas--cuadrillas-y-zonas-de-cobertura)
   - [6.8. Módulo de Analítica BI e Indicadores Ejecutivos](#68-módulo-de-analítica-bi-e-indicadores-ejecutivos)
7. [Guía del Portal de Cuadrillas / Operadores en Campo (`ROLE_CREW`)](#7-guía-del-portal-de-cuadrillas--operadores-en-campo-role_crew)
   - [7.1. Navegación y Pestañas (`/dashboard-tecnicos`)](#71-navegación-y-pestañas-dashboard-tecnicos)
   - [7.2. Ordenamiento por Cercanía GPS y Urgencia SLA](#72-ordenamiento-por-cercanía-gps-y-urgencia-sla)
   - [7.3. Flujo de Atención en Sitio (3 Pasos con Evidencia y Cronómetro)](#73-flujo-de-atención-en-sitio-3-pasos-con-evidencia-y-cronómetro)
   - [7.4. Consulta de Reportes Resueltos y Datos de Mi Cuadrilla](#74-consulta-de-reportes-resueltos-y-datos-de-mi-cuadrilla)
8. [Sistema de Notificaciones en Tiempo Real](#8-sistema-de-notificaciones-en-tiempo-real)
9. [Ciclo de Vida Completo de un Reporte (Resumen End-to-End)](#9-ciclo-de-vida-completo-de-un-reporte-resumen-end-to-end)
10. [Preguntas Frecuentes y Solución de Problemas](#10-preguntas-frecuentes-y-solución-de-problemas)
11. [Glosario de Términos](#11-glosario-de-términos)

---

## 1. Introducción y Propósito del Sistema

**S.I.U. · Torreón Alerta** es una Plataforma Web Progresiva (PWA) diseñada para centralizar el reporte, validación geográfica, canalización multi-dependencia, despacho operativo y resolución auditada de incidencias urbanas en Torreón, Coahuila.

El sistema conecta en un mismo flujo a tres actores clave:

1. **Ciudadanía:** reporta fallas urbanas (agua potable, drenaje, basura, baches, socavones, alumbrado/espacios públicos) con evidencia fotográfica y ubicación GPS, respalda reportes existentes con votos vecinales y consulta el avance de cada folio en tiempo real.
2. **Administración y Supervisión Municipal:** concentra los reportes de cada organismo (**SIMAS**, **La OLA** y **Obras Públicas**), monitorea tiempos límite de atención (**SLA**), asigna cuadrillas óptimas según cobertura geográfica y consulta indicadores de negocio (**Analítica BI**).
3. **Cuadrillas / Operadores en Campo:** reciben sus órdenes de trabajo en su dispositivo móvil, validan llegada al sitio con fotografía de inicio ("Antes"), registran tiempo real de reparación y cierran el folio con evidencia fotográfica de solución ("Después").

---

## 2. Requisitos de Uso, Acceso e Instalación PWA

### 2.1. Requisitos Técnicos del Dispositivo
- **Navegadores compatibles:** Google Chrome, Microsoft Edge, Mozilla Firefox o Safari (versiones recientes).
- **Dispositivos:** Computadora de escritorio, laptop, tableta o teléfono móvil (diseño 100% responsivo).
- **Permisos recomendados:**
  - **Ubicación (GPS):** necesaria para ubicar reportes con precisión, calcular distancias y validar atención en sitio.
  - **Cámara / Almacenamiento:** necesaria para capturar o adjuntar fotografías de evidencia ("Antes" y "Después").

### 2.2. URLs de Acceso en Entorno Local
- **Aplicación Web (Frontend):** `http://localhost:3001` (o el puerto configurado en `frontend/.env`).
- **Servidor API REST (Backend):** `http://localhost:3000`.
- **Documentación interactiva de API (Swagger):** `http://localhost:3000/api/docs`.

### 2.3. Instalación como Aplicación Móvil (PWA)
Al abrir la plataforma desde Chrome o Edge en móvil o escritorio:
1. Presiona el ícono **Instalar aplicación** en la barra de direcciones (o en el menú del navegador selecciona **Agregar a la pantalla principal**).
2. Confirma la instalación. La aplicación aparecerá con el ícono de **S.I.U. Torreón Alerta** y permitirá guardar reportes en cola offline cuando no haya internet.

---

## 3. Roles de Usuario, Dominios y Credenciales de Prueba

### 3.1. Perfiles del Sistema

| Rol Técnico | Nombre Visible | Responsabilidades Principales |
| :--- | :--- | :--- |
| `ROLE_CITIZEN` | **Ciudadano** | Consultar el mapa público de incidencias, confirmar reportes cercanos (`+1 voto`), crear nuevos reportes con foto y GPS, y seguir el historial de sus folios. |
| `ROLE_SUPERVISOR` | **Supervisor de Dependencia** | Administrar exclusivamente los reportes, cuadrillas/flotillas y métricas BI de su dependencia asignada (`SIMAS`, `La OLA` u `Obras Públicas`). |
| `ROLE_ADMIN` | **Administrador General** | Supervisión global de **todas** las dependencias municipales, gestión de flotillas, analítica ejecutiva comparativa y acceso multi-panel. |
| `ROLE_CREW` | **Cuadrilla / Operador** | Recibir órdenes despachadas, ordenarlas por cercanía o urgencia, iniciar reparación con foto "Antes" y finalizarlas con foto "Después". |

### 3.2. Tabla Completa de Credenciales de Prueba

> **Importante:** Las cuentas institucionales se cargan directamente en PostgreSQL mediante los scripts de `infra/db/` y **no** pueden crearse desde el formulario público `/registro`.

| Perfil / Uso | Dependencia | Correo Electrónico | Contraseña | Rol | Panel Inicial |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Administrador General** | Todas (`SIM`, `OLA`, `OBP`) | `admin@torreon.gob.mx` | `Torreon2026!` | `ROLE_ADMIN` | `/dashboard-admins` |
| **Supervisor SIMAS** | SIMAS (`SIM`) | `admin@simas.com.mx` | `SimasAdmin2026!` | `ROLE_SUPERVISOR` | `/dashboard-admins` |
| **Supervisor La OLA** | La OLA (`OLA`) | `admin@laola.com.mx` | `LaOlaAdmin2026!` | `ROLE_SUPERVISOR` | `/dashboard-admins` |
| **Supervisor Obras Públicas** | Obras Públicas (`OBP`) | `admin@obraspublicas.com.mx` | `ObrasAdmin2026!` | `ROLE_SUPERVISOR` | `/dashboard-admins` |
| **Operador SIMAS** | SIMAS (`SIM`) | `operador@flotilla.simas.com.mx` | `SimasOper2026!` | `ROLE_CREW` | `/dashboard-tecnicos` |
| **Operador La OLA** | La OLA (`OLA`) | `operador@flotilla.laola.com.mx` | `LaOlaOper2026!` | `ROLE_CREW` | `/dashboard-tecnicos` |
| **Operador Obras Públicas** | Obras Públicas (`OBP`) | `operador@flotilla.obraspublicas.com.mx` | `ObrasOper2026!` | `ROLE_CREW` | `/dashboard-tecnicos` |
| **Ciudadano de Prueba** | N/A | `ciudadano@correo.com` | `Torreon2026!` | `ROLE_CITIZEN` | `/dashboard-ciudadano` |

### 3.3. Enrutamiento Automático por Dominio Institucional
El backend identifica automáticamente la dependencia y el panel destino según el dominio del correo electrónico registrado:

| Dominio del Correo | Dependencia | Rol Asignado | Panel Destino |
| :--- | :--- | :--- | :--- |
| `@simas.com.mx` | SIMAS (`SIM`) | Supervisor | `/dashboard-admins` |
| `@flotilla.simas.com.mx` | SIMAS (`SIM`) | Cuadrilla | `/dashboard-tecnicos` |
| `@laola.com.mx` | La OLA (`OLA`) | Supervisor | `/dashboard-admins` |
| `@flotilla.laola.com.mx` | La OLA (`OLA`) | Cuadrilla | `/dashboard-tecnicos` |
| `@obraspublicas.com.mx` | Obras Públicas (`OBP`) | Supervisor | `/dashboard-admins` |
| `@flotilla.obraspublicas.com.mx` | Obras Públicas (`OBP`) | Cuadrilla | `/dashboard-tecnicos` |
| Cualquier otro dominio (ej. `@gmail.com`, `@correo.com`) | Ninguna | Ciudadano | `/dashboard-ciudadano` |

### 3.4. Políticas de Sesión JWT y Protección de Rutas
Para garantizar la seguridad de la plataforma, el sistema aplica doble protección (en servidor mediante `frontend/proxy.ts` y en cliente mediante `useRequireAuth`):

1. **Bloqueo total sin sesión:** Intentar abrir manualmente cualquier pantalla interna (`/dashboard-admins`, `/dashboard-tecnicos`, `/dashboard-ciudadano`, `/reportar`, `/mis-reportes`, `/mis-reportes/[folio]`) o una URL inexistente (por ejemplo `/admin-screen`) sin haber iniciado sesión redirige de inmediato a `/auth/login`.
2. **Aislamiento estricto por rol:**
   - Un **Ciudadano** no puede acceder a `/dashboard-admins` ni a `/dashboard-tecnicos`; si modifica la URL, es devuelto a `/dashboard-ciudadano`.
   - Un **Supervisor** no puede acceder a `/dashboard-tecnicos` ni a las vistas ciudadanas; siempre permanece en `/dashboard-admins` filtrado a su dependencia.
   - Una **Cuadrilla (`ROLE_CREW`)** solo puede acceder a `/dashboard-tecnicos`.
   - Un **Administrador General (`ROLE_ADMIN`)** tiene acceso a `/dashboard-admins` y puede inspeccionar vistas técnicas o ciudadanas si lo requiere.
3. **Expiración de 30 minutos y sincronización entre pestañas:**
   - La sesión expira automáticamente a los 30 minutos (`JWT_EXPIRES_IN=30m`).
   - Si ya iniciaste sesión y abres `/`, `/auth/login` o `/registro` en otra pestaña del mismo navegador, el sistema te lleva automáticamente a tu panel activo.
   - Si cierras sesión en una pestaña, todas las demás pestañas abiertas cierran sesión de forma sincronizada.
4. **Sesión única para cuentas institucionales:**
   - Si se inicia sesión con la misma cuenta institucional (`ROLE_ADMIN`, `ROLE_SUPERVISOR`, `ROLE_CREW`) en otro dispositivo o navegador, la sesión anterior se invalida automáticamente y muestra el aviso *"Tu sesión expiró o se inició sesión con esta cuenta institucional desde otro dispositivo"*.

---

## 4. Acceso al Sistema: Portada, Inicio de Sesión, Registro y Recuperación

### 4.1. Inicio de Sesión (`/auth/login`)
1. Abre la URL principal (`/` o `/auth/login`).
2. Ingresa tu **Correo electrónico** y tu **Contraseña** (puedes alternar el ícono de ojo para verificar lo que escribiste).
3. Haz clic en **Iniciar sesión**.
4. El sistema validará tus credenciales contra la API (`POST /auth/login`) y te dirigirá automáticamente al panel que corresponde a tu rol.

### 4.2. Consulta Rápida de Folio y Mapa en Portada
En la pantalla de acceso también dispones de herramientas informativas sin requerir sesión:
- **Mapa ilustrativo de incidencias activas:** muestra reportes reales recientes registrados en Torreón.
- **Buscador rápido de folio:** escribe un código de folio (por ejemplo `SIM-2026-1003`) y presiona buscar para consultar su estatus actual e historial básico.

### 4.3. Recuperación de Contraseña en 2 Pasos
Si olvidaste tu contraseña:
1. En `/auth/login`, haz clic en **¿Olvidaste tu contraseña?**.
2. **Paso 1:** Escribe el correo electrónico registrado y solicita el código de verificación.
3. **Paso 2:** Ingresa el código recibido y define tu **Nueva contraseña** (mínimo 8 caracteres). Al confirmar, podrás iniciar sesión con tu nueva clave.

### 4.4. Registro de Nuevos Ciudadanos (`/registro`)
Para crear una cuenta ciudadana nueva:
1. Desde `/auth/login`, selecciona el enlace **Crear cuenta** (o navega a `/registro`).
2. Completa los campos del formulario:
   - **Nombre(s)** *(obligatorio)*
   - **Apellido paterno** y **Apellido materno** *(obligatorios)*
   - **Correo electrónico personal** *(obligatorio; los 6 dominios institucionales están restringidos y devuelven error `403` si se intentan registrar aquí)*
   - **Teléfono** *(opcional)*
   - **Contraseña** *(mínimo 8 caracteres)* y **Confirmar contraseña** *(deben coincidir exactamente)*
3. Marca la casilla de aceptación del **Aviso de Privacidad y términos del servicio S.I.U.**.
4. Haz clic en **Registrarme**. El sistema creará la cuenta con rol `ROLE_CITIZEN`, iniciará tu sesión automáticamente y te llevará a `/dashboard-ciudadano`.

---

## 5. Guía del Portal Ciudadano (`ROLE_CITIZEN`)

### 5.1. Navegación y Panel Principal (`/dashboard-ciudadano`)
Al ingresar como ciudadano verás:
- **Barra superior (`CiudadanoHeader`):**
  - Enlaces de navegación: **Mapa**, **Mis reportes** y **Nuevo reporte**.
  - **Campana de notificaciones:** muestra el contador de avisos sin leer.
  - **Menú de usuario / Cerrar sesión:** muestra tu nombre y permite cerrar sesión de forma segura.
- **Barra de navegación inferior (en teléfonos móviles):** acceso rápido con un toque a Mapa, Mis reportes y Reportar falla.
- **Encabezado de contexto:** muestra tu estado de ubicación (`TORREÓN · GPS ACTIVO` o `ZONA CENTRO`), la barra de búsqueda global (`Buscar folio, calle o falla...`), el botón **Actualizar** y el botón principal **Reportar Falla**.

### 5.2. Mapa Interactivo, Mapa de Calor y Confirmación Vecinal (`+1 voto`)
En la pestaña principal del mapa puedes:
1. **Activar o desactivar el Mapa de Calor:** presiona el botón **Mapa de calor** (ícono de flama) para visualizar zonas de mayor concentración de reportes (*hotspots*).
2. **Filtrar por organismo:** selecciona las cápsulas de filtro (**Todas**, **SIMAS**, **La OLA**, **Obras Públicas**).
3. **Buscar por texto:** escribe un folio, nombre de calle, colonia o falla para acotar los marcadores y el listado lateral.
4. **Inspeccionar un reporte en el mapa:**
   - Haz clic en cualquier pin del mapa o en una tarjeta del panel lateral para abrir el modal del reporte (`ReportMapModal`).
   - Puedes alternar entre **vista compacta** y **vista expandida** para ver la fotografía inicial, descripción, estatus y distancia.
5. **Confirmar incidencia vecinal (`+1 voto`):**
   - Si el problema también te afecta, presiona el botón de confirmación/voto.
   - Cada usuario/dispositivo puede votar **una sola vez** por reporte; los votos incrementan la prioridad del folio para las dependencias municipales.

### 5.3. Asistente para Levantar un Nuevo Reporte (`/reportar`)
Haz clic en **Reportar Falla** (o **Nuevo reporte**) para iniciar el asistente guiado de **3 pasos**:

#### Paso 1 de 3 — *"¿Qué está pasando?"* (Fotografía + Cuestionario Guiado)
1. **Fotografía del problema *(obligatoria)*:**
   - Presiona para **tomar fotografía con cámara en vivo** o **seleccionar desde tu dispositivo**.
   - El sistema comprime automáticamente la imagen a formato optimizado **WebP** y, si la foto incluye coordenadas GPS (metadatos EXIF), puede aprovechar la ubicación.
2. **Cuestionario guiado paso a paso (cero texto libre):**
   - Responde secuencialmente las preguntas seleccionando las tarjetas de opción:
     1. **Área del problema** (Agua/drenaje, Limpieza/espacios o Vialidad/obras).
     2. **Tipo específico de falla** (dependiente del área elegida).
     3. **Contexto exacto de ubicación** (calle, banqueta, esquina, parque, frente a escuela, etc.).
     4. **Nivel de impacto / riesgo** (`BAJO`, `MEDIO`, `ALTO`, `CRITICO`).
     5. **Tiempo de duración** del problema.
     6. **Resumen automático:** el sistema calcula la **categoría oficial**, el **nivel de riesgo**, la **dependencia responsable** (`SIMAS`, `La OLA` u `Obras Públicas`) y redacta la descripción estructurada.
3. Presiona **Continuar** para avanzar al Paso 2.

#### Paso 2 de 3 — Ubicación Geográfica y Validación de Duplicados
1. Verifica el marcador en el **mapa interactivo**:
   - Puedes presionar el botón de geolocalización GPS para centrar en tu posición actual.
   - También puedes tocar o arrastrar el pin en el mapa para ajustar el punto exacto.
2. El sistema realiza **geocodificación inversa** (OpenStreetMap/Nominatim) para sugerir automáticamente calle, número y colonia, y permite seleccionar una **referencia visual** (frente a domicilio, esquina, comercio, etc.).
3. Verifica que el punto esté dentro de la jurisdicción de **Torreón / Zona Metropolitana de La Laguna** (el servidor rechaza coordenadas fuera de jurisdicción).
4. Presiona **Confirmar y enviar reporte**.
   - *Regla antispam:* cada usuario puede registrar un máximo de **5 reportes por hora**.

#### Paso 3 de 3 — Confirmación y Folio Oficial
- Si no existe un duplicado que bloquee el registro, el reporte se guarda y se genera un **folio único** según la dependencia (ej. `SIM-2026-1003`, `OLA-2026-0412`, `OBP-2026-0215`).
- Desde esta pantalla puedes ir directamente a **Ver trazabilidad del folio** o regresar al mapa.

### 5.4. Catálogo de Preguntas Guiadas y Clasificación Automática

| Área Seleccionada | Dependencia Destino | Categorías Disponibles | Riesgo Base |
| :--- | :--- | :--- | :---: |
| **Agua potable, fugas, drenaje o alcantarillado** | **SIMAS (`SIM`)** | Fuga de Agua Potable | `ALTO` |
| | | Brote de Aguas Negras / Drenaje Colapsado | `CRITICO` |
| | | Alcantarilla sin Tapa | `CRITICO` |
| | | Falta de Agua o Baja Presión | `ALTO` |
| | | Azolve o Encharcamiento en Colector / Cárcamo | `ALTO` |
| **Basura, escombro, maleza o limpieza** | **La OLA (`OLA`)** | Acumulación de Basura / Tiradero Clandestino | `MEDIO` |
| | | Escombro o Maleza Invadiendo Vialidad | `ALTO` |
| | | Falta de Barrido en Vialidad o Camellón | `BAJO` |
| | | Limpieza de Plaza, Parque o Contenedor | `MEDIO` |
| **Baches, pavimento, banquetas u obra pública** | **Obras Públicas (`OBP`)** | Bache Profundo en Vialidad | `MEDIO` |
| | | Hundimiento / Socavón en Pavimento | `CRITICO` |
| | | Daño en Banqueta, Guarnición o Paso Vial | `MEDIO` |
| | | Deterioro en Parque, Techumbre o Espacio Comunitario | `MEDIO` |

### 5.5. Deduplicación Geográfica (`50 m`) y Bloqueo de Duplicados Exactos
Al confirmar la ubicación en el Paso 2, el sistema consulta automáticamente mediante **PostGIS (`ST_DWithin`)** si existen reportes activos (no resueltos ni rechazados) dentro de un radio de **50 metros**:

1. **Caso A — Reporte idéntico ya existente (mismas preguntas/respuestas, misma categoría y mismo riesgo en 50 m):**
   - Aparece la ventana **REPORTE YA EXISTENTE — "Este reporte ya existe en tu zona"** mostrando la fotografía, folio, dirección, distancia en metros y votos actuales del reporte existente.
   - **No se permite crear un nuevo reporte** (el botón de reportar diferente se oculta en interfaz y el servidor bloquea cualquier intento con `409 Conflict`).
   - La única acción operativa disponible es presionar **"Sí, sigue ahí (+1 voto)"**, lo cual suma tu respaldo al folio existente y te redirige a su pantalla de trazabilidad.
2. **Caso B — Reporte cercano de la misma categoría pero con respuestas diferentes:**
   - Aparece la ventana **DEDUPLICACIÓN GEOGRÁFICA — "Alguien ya reportó una falla cerca"**.
   - Puedes elegir **"Sí, sigue ahí (+1 voto)"** si se trata de la misma falla, o **"No, es un problema totalmente diferente"** para continuar creando tu propio folio.

### 5.6. Modo Sin Conexión (PWA / IndexedDB)
Si intentas enviar un reporte cuando tu dispositivo no tiene acceso a internet:
1. La aplicación detecta la pérdida de conectividad y guarda tu reporte (incluyendo fotografía y coordenadas) de forma segura en **IndexedDB**.
2. Se muestra un aviso informativo: *"Guardado sin conexión (PWA)"*.
3. Al recuperar la conexión a internet, la aplicación sincroniza automáticamente los reportes pendientes en segundo plano.

### 5.7. Mis Reportes (`/mis-reportes`) y Trazabilidad de Folio (`/mis-reportes/[folio]`)
- En **Mis reportes** (`/mis-reportes`):
  - Visualizas los contadores totales y puedes filtrar por **Todos**, **Activos** o **Resueltos**.
  - Haz clic en cualquier tarjeta para abrir el expediente completo.
- En **Trazabilidad del folio** (`/mis-reportes/[folio]`):
  - Botón **Actualizar** para consultar el estado más reciente.
  - Botón **Compartir** para copiar el enlace del folio al portapapeles.
  - Mapa interactivo con el punto exacto de la incidencia.
  - Comparativa fotográfica **Evidencia inicial (Antes)** y **Evidencia de cierre (Después)** cuando esté resuelto.
  - **Línea de tiempo de 4 etapas:**
    1. `Recibido` — Reporte registrado y geo-validado.
    2. `Asignado` — Orden de trabajo despachada a cuadrilla.
    3. `En proceso` — Cuadrilla trabajando en sitio.
    4. `Resuelto` — Cierre técnico con evidencia fotográfica.

---

## 6. Guía del Panel de Administración y Supervisión (`ROLE_ADMIN` / `ROLE_SUPERVISOR`)

### 6.1. Diferencia entre Administrador General y Supervisor de Dependencia
- **Administrador General (`ROLE_ADMIN`):** puede cambiar entre **Todas las dependencias** o filtrar individualmente por `SIMAS`, `La OLA` u `Obras Públicas` desde el selector en la barra superior.
- **Supervisor (`ROLE_SUPERVISOR`):** su vista está bloqueada automáticamente a su dependencia (`SIMAS`, `La OLA` u `Obras Públicas`) en el Tablero Kanban, en Flotillas y en Analítica BI.

### 6.2. Tablero Kanban Operativo (`/dashboard-admins`)
Desde la barra superior (`Header`), la pestaña principal es **Tablero Kanban**, organizada en 4 columnas de izquierda a derecha:

1. **Nuevos:** reportes recién ingresados por la ciudadanía pendientes de validación y despacho.
2. **Asignados:** reportes ya despachados a una cuadrilla que están a la espera de que el operador inicie el trabajo en campo.
3. **En Reparación:** reportes cuya cuadrilla ya registró inicio en sitio y se encuentra ejecutando la reparación.
4. **Resueltos:** reportes finalizados por la cuadrilla con evidencia fotográfica de cierre ("Después").

*(En dispositivos móviles, aparece una barra superior rápida para ver todas las columnas o enfocarse en una sola columna con su contador.)*

### 6.3. Filtros Multicriterio, Semáforo SLA y Exportación CSV
Encima del tablero dispones de la barra **FilterBar** con los siguientes controles combinables:
- **Búsqueda de texto:** busca simultáneamente por folio, calle, descripción o categoría.
- **Colonia:** lista desplegable de colonias con incidencias registradas.
- **Cuadrilla:** filtra por `Todas las cuadrillas`, `Sin asignar` o una cuadrilla específica.
- **Nivel de riesgo:** `Todo riesgo`, `Riesgo Crítico`, `Riesgo Alto`, `Riesgo Medio`, `Riesgo Bajo`.
- **Respaldo vecinal:** `Cualquier voto`, `>= 5 votos`, `>= 10 votos`, `>= 25 votos`.
- **Rango temporal:** `Todas las fechas`, `Hoy`, `Última semana`, `Este mes`.
- **Semáforo SLA (tiempo límite de atención):** botones interactivos con contador en tiempo real:
  - 🔴 **Crítico:** SLA vencido o próximo a vencer de forma crítica.
  - 🟡 **En riesgo:** consumo elevado del tiempo SLA.
  - 🟢 **A tiempo:** dentro del rango normal de atención.
- **Reportes rechazados:** interruptor para mostrar/ocultar la bandeja de folios rechazados formalmente.
- **Exportar CSV:** descarga un archivo `.csv` con todos los reportes visibles tras aplicar tus filtros actuales (folio, dependencia, categoría, riesgo, dirección, estado, semáforo SLA, horas transcurridas, SLA, confirmaciones y cuadrilla).

### 6.4. Despacho de Reportes a Cuadrillas (`Nuevos` → `Asignados`)
Para atender un reporte de la columna **Nuevos**:
1. Haz clic en el botón azul **Despachar** de la tarjeta (o arrastra la tarjeta desde **Nuevos** hacia **Asignados**).
2. Se abrirá el modal **Despachar cuadrilla** (`DispatchModal`), que muestra:
   - Folio, categoría, evidencia fotográfica inicial y mapa con la ubicación de la falla y las zonas de cobertura de las cuadrillas.
   - Lista de cuadrillas activas de esa dependencia, destacando automáticamente la **cuadrilla recomendada** por cercanía/cobertura.
   - Campo opcional de **notas o instrucciones operativas** para el operador.
3. Selecciona la cuadrilla deseada y presiona **Confirmar despacho**.
4. El reporte pasará automáticamente a la columna **Asignados** y aparecerá inmediatamente en el portal `/dashboard-tecnicos` del operador asignado.

### 6.5. Regla de Integridad del Flujo Operativo (Sin Alteración Manual)
Para evitar alteraciones administrativas antes de que el personal de campo intervenga:
- Una vez que un reporte llega a **Asignados**, **no es posible arrastrar la tarjeta** hacia **En Reparación** ni hacia **Resueltos**, ni avanzar su estado manualmente desde el modal de detalle.
- El backend bloquea también cualquier petición manual a `PATCH /reports/:id/status` sobre reportes asignados, en proceso o resueltos.
- **Actualización automática en tiempo real:** el Tablero Kanban sincroniza automáticamente cada **15 segundos** (cuando la pestaña está visible), moviendo las tarjetas a **En Reparación** y **Resueltos** en cuanto el operador de la cuadrilla presiona **Iniciar atención** y **Finalizar atención** en campo.

### 6.6. Modal de Detalle y Rechazo Formal con Justificación
Al hacer clic en el título de una tarjeta, en el botón `...` o en **Ver detalle del reporte →** / **Ver evidencia de cierre →**:
- Visualizas la información completa, ubicación en mapa, fotos **Antes** y **Después**, número de confirmaciones vecinales y cuadrilla asignada.
- Si el reporte está en **Nuevos**, incluye el botón **Aceptar y despachar**.
- Si el reporte está en **Asignados** o **En Reparación**, muestra el indicador informativo del estado operativo en espera/atención de cuadrilla.
- **Rechazar un reporte improcedente:** en reportes que no estén resueltos ni rechazados, haz clic en **Rechazar**, escribe obligatoriamente el **Motivo formal de rechazo** (ej. *"Corresponde a instalación domiciliaria interna fuera de medidor"*) y confirma. El ciudadano recibirá notificación con la justificación.

### 6.7. Gestión de Flotillas / Cuadrillas y Zonas de Cobertura
Selecciona la pestaña **Flotillas** en la barra superior para administrar las cuadrillas de campo:
- Consulta las cuadrillas existentes, su líder/operador, personal asignado del padrón de trabajadores de la dependencia y si se encuentran activas o inactivas.
- **Crear / Editar flotilla:**
  - Define nombre de la cuadrilla, dependencia e integrantes del padrón.
  - Delimita la **zona de cobertura en el mapa** (mediante radio circular o polígono manual) para que el sistema recomiende automáticamente esa cuadrilla ante reportes dentro de su sector.
  - Genera o administra las credenciales del operador líder con dominio institucional bloqueado (`@flotilla.simas.com.mx`, `@flotilla.laola.com.mx` o `@flotilla.obraspublicas.com.mx`) y contraseña segura.
- Permite activar/desactivar flotillas o eliminar cuadrillas sin órdenes activas.

### 6.8. Módulo de Analítica BI e Indicadores Ejecutivos
Selecciona la pestaña **Analítica BI** en la barra superior para consultar:
- **KPIs generales:** total de incidencias, tasa de resolución, tiempos promedio de respuesta y cumplimiento de SLA.
- **Desglose por dependencia:** comparativa entre `SIMAS`, `La OLA` y `Obras Públicas` (para `ROLE_ADMIN`) o desglose exclusivo de la dependencia (para `ROLE_SUPERVISOR`).
- **Distribución por estado y nivel de riesgo:** gráficas de carga operativa (`CRITICO`, `ALTO`, `MEDIO`, `BAJO`).
- **Top de colonias con más incidencias:** ranking geográfico para priorizar mantenimiento preventivo.
- **Mapa interactivo de hotspots:** visualización espacial de puntos críticos en Torreón.

---

## 7. Guía del Portal de Cuadrillas / Operadores en Campo (`ROLE_CREW`)

### 7.1. Navegación y Pestañas (`/dashboard-tecnicos`)
Al iniciar sesión con una cuenta `@flotilla.*.com.mx`, el operador accede a un portal optimizado para uso en campo desde teléfono móvil o tableta, con 3 pestañas:
1. **Asignados:** lista de órdenes de trabajo pendientes (`ASIGNADO` y `EN_PROCESO`). Si existe una orden en estado SLA crítico, aparece destacada en la parte superior.
2. **Resueltos:** historial de órdenes concluidas por la cuadrilla y contador de resueltos en la semana.
3. **Mi cuadrilla:** información de la flotilla asignada, dependencia e integrantes.

### 7.2. Ordenamiento por Cercanía GPS y Urgencia SLA
En la pestaña **Asignados**, el operador puede alternar el criterio de ordenamiento con un botón:
- **Por cercanía:** usa la ubicación GPS actual del operador para mostrar primero los reportes más cercanos en metros/kilómetros.
- **Por urgencia:** ordena primero los reportes con mayor criticidad de SLA y nivel de riesgo.

### 7.3. Flujo de Atención en Sitio (3 Pasos con Evidencia y Cronómetro)
Al seleccionar una orden de trabajo asignada se abre su panel operativo guiado en **3 pasos**:

#### Paso 1 de 3 — Iniciar Atención (Fotografía del "Antes")
1. Al llegar físicamente al punto del reporte, presiona **Iniciar atención**.
2. Captura o sube una **fotografía inicial ("Antes")** del estado en que encontraste la falla.
3. El sistema captura tus coordenadas GPS actuales, sube la evidencia y llama a `POST /work-orders/:id/start`.
4. **Efecto inmediato en el sistema:**
   - La orden pasa a estado `EN_SITIO` y el reporte cambia automáticamente a `EN_PROCESO` (**En Reparación** en el Kanban del administrador).
   - Se inicia automáticamente el **cronómetro de atención en vivo**.

#### Paso 2 de 3 — Reparación en Curso (Cronómetro en Vivo)
- Mientras la cuadrilla realiza los trabajos físicos, la pantalla muestra el cronómetro en marcha y los detalles de la orden.
- Si el operador cierra y vuelve a abrir la orden mientras sigue `EN_PROCESO`, retoma automáticamente la vista del cronómetro.

#### Paso 3 de 3 — Finalizar Atención (Fotografía del "Después" y Validación GPS)
1. Al terminar la reparación, presiona **Finalizar atención** (o **Finalizar**).
2. Captura o sube obligatoriamente la **fotografía de cierre ("Después")** que evidencie la solución del problema y agrega notas técnicas de cierre si aplica.
3. Presiona **Finalizar**. El sistema valida las coordenadas GPS del perímetro en PostGIS (`verified_in_situ`), guarda la evidencia de cierre y cambia el reporte a **`RESUELTO`**.
4. **Efecto inmediato en el sistema:**
   - El folio pasa automáticamente a la columna **Resueltos** del panel de administración.
   - Se genera una notificación al ciudadano y al supervisor de la dependencia.
   - La orden pasa a la pestaña **Resueltos** del operador.

### 7.4. Consulta de Reportes Resueltos y Datos de Mi Cuadrilla
- En **Resueltos** puedes revisar los folios cerrados, fechas de conclusión y evidencia fotográfica cargada.
- En **Mi cuadrilla** puedes consultar el nombre oficial de tu flotilla, dependencia y compañeros registrados.

---

## 8. Sistema de Notificaciones en Tiempo Real

Todos los usuarios autenticados cuentan con la **campana de notificaciones** en la barra superior:
- Muestra un indicador numérico rojo cuando hay notificaciones sin leer.
- Al hacer clic se despliega la bandeja con eventos relevantes según el rol:
  - **Ciudadano:** confirmación de registro, cambio a *Asignado*, *En Reparación*, *Resuelto* o *Rechazado* con motivo.
  - **Administrador / Supervisor:** nuevos tickets, avisos de cuadrillas y tickets resueltos.
  - **Cuadrilla:** nuevas órdenes despachadas a su flotilla.
- Puedes marcar cada notificación como leída individualmente o usar **Marcar todas como leídas**.

---

## 9. Ciclo de Vida Completo de un Reporte (Resumen End-to-End)

```text
[1. CIUDADANO (/reportar)]
   Toma foto "Antes" + contesta cuestionario + confirma GPS (sin duplicado exacto en 50 m)
          │
          ▼  Estado: REGISTRADO  (Columna Kanban: "Nuevos")
[2. ADMIN / SUPERVISOR (/dashboard-admins)]
   Revisa ticket → Presiona "Despachar" → Selecciona cuadrilla recomendada
   (Opcional: puede "Rechazar" con justificación formal -> Estado: RECHAZADO)
          │
          ▼  Estado: ASIGNADO    (Columna Kanban: "Asignados" — bloqueado a movimiento manual)
[3. CUADRILLA / OPERADOR (/dashboard-tecnicos)]
   Llega al sitio → Presiona "Iniciar atención" + sube foto "Antes" → Cronómetro activo
          │
          ▼  Estado: EN_PROCESO  (Columna Kanban: "En Reparación" — avance automático)
[4. CUADRILLA / OPERADOR (/dashboard-tecnicos)]
   Termina trabajo → Presiona "Finalizar" + sube foto "Después" (validación GPS in situ)
          │
          ▼  Estado: RESUELTO    (Columna Kanban: "Resueltos" — evidencia pública para ciudadano)
```

---

## 10. Preguntas Frecuentes y Solución de Problemas

| Situación / Mensaje | Causa | Cómo Solucionarlo |
| :--- | :--- | :--- |
| **Al cambiar la URL manualmente me devuelve a `/auth/login`** | Protección de rutas por sesión y rol (`proxy.ts` + `useRequireAuth`). | Inicia sesión con una cuenta que tenga permisos para esa pantalla. |
| **El sistema dice *"Este reporte ya existe en tu zona"* y no me deja crear otro** | Existe un reporte activo dentro de 50 m con exactamente las mismas respuestas, categoría y riesgo. | Presiona **"Sí, sigue ahí (+1 voto)"** para sumar prioridad al folio existente. |
| **No puedo arrastrar una tarjeta de *Asignados* a *En Reparación* en el panel Admin** | Regla de integridad operativa: solo el operador asignado puede iniciar y cerrar la orden de trabajo. | El operador de la cuadrilla debe iniciar sesión en `/dashboard-tecnicos` y presionar **Iniciar atención** / **Finalizar**. El Kanban se actualizará automáticamente. |
| **Aparece *"Tu sesión expiró o se inició sesión con esta cuenta institucional desde otro dispositivo"*** | Pasaron 30 minutos desde el inicio de sesión o alguien inició sesión con la misma cuenta institucional en otro equipo. | Vuelve a iniciar sesión en `/auth/login`. |
| **Error `403` al intentar registrarme en `/registro`** | Intentaste registrarte usando un dominio institucional (`@simas.com.mx`, `@laola.com.mx`, `@obraspublicas.com.mx` o `@flotilla.*`). | Usa un correo personal para registro ciudadano; las cuentas institucionales las crea el administrador. |
| **Error *"Las coordenadas seleccionadas están fuera de la jurisdicción de Torreón / La Laguna"*** | El pin del mapa se ubicó fuera del polígono permitido de la región. | Mueve el pin dentro de Torreón / La Laguna o activa el GPS del dispositivo. |
| **Error *"Límite antispam alcanzado: máximo 5 reportes por hora"*** | Un mismo usuario registró 5 reportes en los últimos 60 minutos. | Espera a que transcurra la ventana de 1 hora o respalda reportes existentes con votos. |
| **No veo reportes en `/dashboard-tecnicos`** | El supervisor aún no ha despachado reportes a tu cuadrilla o tu usuario operador no está vinculado como líder en `field_crews`. | Verifica que el supervisor haya despachado una orden hacia tu flotilla en `/dashboard-admins`. |

---

## 11. Glosario de Términos

- **Folio:** Identificador alfanumérico único de cada reporte ciudadano (ej. `SIM-2026-1003`).
- **SLA (Service Level Agreement):** Tiempo objetivo (en horas) establecido por cada dependencia para atender y resolver una falla según su prioridad.
- **Deduplicación Geográfica (`ST_DWithin`):** Consulta espacial en PostGIS que detecta reportes activos cercanos en un radio de `50 m` para evitar folios repetidos.
- **Upvoting / Confirmación Vecinal (`+1 voto`):** Respaldo de otros ciudadanos a un reporte existente para elevar su puntaje de prioridad sin duplicar trabajo operativo.
- **PWA (Progressive Web App):** Aplicación web instalable en móvil/escritorio con soporte de cola sin conexión mediante IndexedDB.
- **RBAC (Control de Acceso Basado en Roles):** Restricción estricta de rutas y acciones según el rol (`ROLE_ADMIN`, `ROLE_SUPERVISOR`, `ROLE_CREW`, `ROLE_CITIZEN`).
- **Evidencia In Situ:** Fotografía georreferenciada capturada en el lugar físico de la incidencia ("Antes" y "Después").
