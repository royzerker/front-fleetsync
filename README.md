# front-fleetsync

Frontend de **FleetSync**, el sistema de alquiler de flotas vehiculares: catálogo y solicitudes de los clientes, contratos, monitoreo GPS en tiempo real, mantenimiento, SLA, facturación, alertas y dashboard de KPIs.

**Stack:** Angular 22 (standalone, zoneless, signals) · Angular Material 22 · Leaflet · Chart.js · STOMP sobre WebSocket · Vitest · Playwright.

El backend vive en el repositorio **`backend-fleetsync`**. Reglas del proyecto en [`CLAUDE.md`](CLAUDE.md) y sistema visual en [`docs/design-system.md`](docs/design-system.md). Los requisitos funcionales (PRDs) están en `backend-fleetsync/docs/prd/`.

---

## Cómo ejecutarlo, paso a paso

### 1. Requisitos (una sola vez)

- **Node 22+** y npm.
- El **backend corriendo** en `http://localhost:8080` (ver el README de `backend-fleetsync`).

### 2. Clonar e instalar

```bash
git clone <url>/front-fleetsync.git
cd front-fleetsync
npm ci
```

### 3. Arrancar

```bash
npm start
```

Abre `http://localhost:4200`. En desarrollo, `ng serve` reenvía `/api`, `/ws` y `/uploads` al backend en `http://localhost:8080` (`proxy.conf.json`), así que no hace falta configurar CORS.

### 4. Entrar

Usuarios de demostración que crea el backend en el perfil `dev`; la contraseña es la de `SEED_DEFAULT_PASSWORD` en el `.env` del backend:

| Email | Rol |
|---|---|
| `admin@fleetsync.com` | Administrador |
| `operador@fleetsync.com` | Operador |
| `finanzas@fleetsync.com` | Finanzas |
| `carlos@mail.com` | Cliente |

> Muchos logins seguidos pueden recibir 429: el backend limita `/auth/**` a `AUTH_RATE_LIMIT_PER_MINUTE` por IP.

---

## Comandos

```bash
npm start              # ng serve en http://localhost:4200
npm test               # pruebas unitarias con Vitest
npm run build          # build de producción en dist/
npm run e2e            # Playwright (e2e/) contra la app en marcha; requiere E2E_PASSWORD y usa Edge (E2E_CHANNEL)
```

## En Docker

El `Dockerfile` construye la app y la sirve con nginx, que hace de proxy a `/api`, `/ws` y `/uploads` hacia `BACKEND_URL`.

```bash
docker compose up -d --build                                   # http://localhost:8081, backend en el host :8080
BACKEND_URL=http://mi-backend:8080 docker compose up -d --build # otro backend
```

| Variable | Por defecto | Uso |
|---|---|---|
| `BACKEND_URL` | `http://host.docker.internal:8080` | Backend al que nginx reenvía las peticiones |
| `WEB_PORT` | `8081` | Puerto donde se publica el frontend |

## Estructura

```
src/app/
├── core/           # singletons: auth, config, guards, i18n, interceptors, models, navigation, services, testing
├── shared/         # componentes, directivas, formularios (validadores/errores) y pipes reutilizables
└── presentation/
    ├── layouts/shell/   # layout autenticado (personal y portal)
    └── views/           # vistas por módulo (auth, dashboard, portal, admin, reports, sla, errors…)
nginx/              # plantilla de nginx para la imagen Docker
```
