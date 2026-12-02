# SmartDrop - Frontend Web Application

[![CI](https://github.com/smartdrop-w/smartdrop-front/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/smartdrop-w/smartdrop-front/actions/workflows/ci.yml)

Aplicación web oficial de **SmartDrop** para monitoreo IoT de líquidos (agua residencial/riego y cerveza artesanal), construida con **Angular 21** (Standalone Components) y **Angular Material**, desplegada en **Netlify** (`https://smartdrop-platform.netlify.app`) con Reverse Proxy hacia los microservicios en **Azure VM (Docker Compose)** y persistencia en **TiDB Cloud Serverless**.

> *UPC - Fundamentos de Arquitectura de Software (1ASI0657, 2026-20)*

---

## Tecnologías y Arquitectura de Despliegue

| Capa / Herramienta | Detalle |
| --- | --- |
| Framework | Angular 21 (`@angular/core ^21.2.0`), TypeScript `~5.9.2`, RxJS `~7.8.0` |
| UI & Estilos | Angular Material `^21.2.11` & SCSS Design System |
| Pruebas | Vitest `^4.0.8` vía Angular CLI (`npx ng test --watch=false`) |
| Internacionalización | Servicio propio `LanguageService` (`src/app/shared/language/language.service.ts`) con soporte ES / EN |
| Hosting & Edge Proxy | Netlify CDN + `netlify.toml` Reverse Proxy (CI/CD automático vinculado a `main`) |
| Backend Cloud | Azure VM (`20-122-175-85.sslip.io:8081-8085`) + TiDB Cloud Serverless |

## Enrutamiento vía Netlify Reverse Proxy (`netlify.toml`)

Todas las llamadas del cliente usan rutas relativas `/api/...`; en producción Netlify las reenvía internamente por servidor al microservicio correspondiente y en desarrollo local lo resuelve `proxy.conf.json`:

| Prefijo de Ruta | Microservicio Destino | Puerto |
| --- | --- | --- |
| `/api/iam/*`, `/api/v1/iam/*`, `/api/v1/profiles/*` | `smartdrop-iam-service` | `8081` |
| `/api/v1/inventory/*`, `/api/v1/administration/*` | `smartdrop-inventory-service` | `8082` |
| `/api/v1/analytics/*` | `smartdrop-analytics-service` | `8083` |
| `/api/v1/support/*` | `smartdrop-support-service` | `8084` |
| `/api/v1/finance/*`, `/api/v1/planning/*` | `smartdrop-finance-service` | `8085` |

## Módulos Implementados (`src/app/`)

1. **IAM y Autenticación (`iam/`, `profile/`):** registro, login, verificación 2FA (habilitar, verificar, reenviar, deshabilitar), recuperación/cambio de contraseña, perfil y guards/interceptores JWT.
2. **Administración (`admin/`, `admin-users/`):** resumen operativo (`admin-overview`), gestión de flota (`admin-fleet`), incidentes (`admin-incidents`), operaciones (`admin-operations`) y usuarios/roles.
3. **Operación IoT e Inventario (`dashboard/`, `business/`):** monitoreo de niveles de tanques, sensores, consumos y reglas de riego.
4. **Analítica y Alertas (`reports/`, `alerts/`):** reportes de eficiencia hídrica y alertas por fugas o excursiones térmicas.
5. **Soporte y Facturación (`support/`, `billing/`):** gestión de tickets, suscripciones SaaS, métodos de pago y billetera.

## Instalación, Pruebas y Compilación

```powershell
# 1. Instalar dependencias de forma reproducible
npm ci

# 2. Servidor de desarrollo local con proxy (http://localhost:4200)
npm start

# 3. Ejecutar pruebas unitarias (Vitest)
npx ng test --watch=false

# 4. Compilar bundle de producción
npm run build
```

## Decisiones Arquitectónicas y Desviaciones (v1.2)

- **Rutas relativas `/api/...` con Reverse Proxy en `netlify.toml`:** evita errores *Mixed Content* (`HTTPS -> HTTP`) contra los puertos de la VM en Azure y elimina IPs hardcodeadas dentro del código fuente compilado.
- **Resiliencia HTTP:** `microservice-routing.interceptor.ts` aplica `timeout(15000)` para impedir cargas colgadas si algún contenedor tarda o no responde, y se eliminaron fallbacks de token sandbox en el cliente.
- **CI/CD completo:** GitHub Actions valida `ng test --watch=false` y `npm run build` en `develop`/`main`, mientras Netlify despliega automáticamente cada actualización en `main` hacia `https://smartdrop-platform.netlify.app`.
