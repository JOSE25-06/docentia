# Docentia (SKULL) — Plataforma de Inteligencia Artificial para Docentes del Perú

Plataforma SaaS pedagógica impulsada por Inteligencia Artificial diseñada específicamente para docentes de Educación Básica Regular (Primaria y Secundaria) del Perú. Permite planificar sesiones de aprendizaje oficiales alineadas al Currículo Nacional (CNEB / RVM 094-2020), gestionar carpetas pedagógicas por aula, bimester y trimestre, y generar documentos oficiales en Word (.docx) y PDF con membrete institucional personalizado (I.E., UGEL, DRE).

---

## Arquitectura de Despliegue en Producción

```text
┌────────────────────────┐         ┌────────────────────────┐         ┌────────────────────────┐
│     VERCEL (SPA)       │ ──────► │     RENDER (API)       │ ──────► │    NEON (POSTGRESQL)   │
│  React 18 + Vite + TS  │  HTTPS  │  Node.js + Express +   │  TCP/   │  Serverless Postgres   │
│  Tailwind + Framer     │         │  Drizzle ORM + WAF     │  HTTPS  │  + pgvector CNEB RAG   │
└────────────────────────┘         └────────────────────────┘         └────────────────────────┘
```

---

## Guía de Despliegue en 3 Pasos (Neon + Render + Vercel)

### 1. Base de Datos en Neon (PostgreSQL Serverless)
1. Inicia sesión en [neon.tech](https://neon.tech) y crea un nuevo proyecto (ej. `docentia-db`).
2. En la consola de Neon, copia la cadena de conexión (**Connection String**):
   ```text
   postgresql://neondb_owner:tu_password@ep-ejemplo.us-east-2.aws.neon.tech/neondb?sslmode=require
   ```
3. **Migraciones automáticas**: El backend ejecuta `CREATE TABLE IF NOT EXISTS` en su arranque (`initNewTables()`), por lo que creará las 10 tablas, índices y soporte para `pgvector` de forma 100% autónoma sin necesidad de scripts manuales.

---

### 2. Backend en Render
1. Inicia sesión en [render.com](https://render.com).
2. Haz clic en **New +** y selecciona **Web Service** (o Blueprint si usas `render.yaml`).
3. Conecta tu repositorio de GitHub `SKULL`.
4. Configura los parámetros del servicio:
   - **Root Directory**: `backend`
   - **Environment**: `Node`
   - **Build Command**: `npm install && npm run build`
   - **Start Command**: `npm start`
   - **Health Check Path**: `/health`
5. En la sección **Environment Variables**, añade:
   - `NODE_ENV`: `production`
   - `PORT`: `3001`
   - `DATABASE_URL`: *(Tu connection string de Neon obtenido en el Paso 1)*
   - `JWT_SECRET`: *(Un string secreto largo de 64 caracteres)*
   - `OPENROUTER_API_KEY`: *(Tu API key de OpenRouter para los modelos de IA)*
   - `FRONTEND_URL`: *(La URL de tu frontend en Vercel, ej: `https://mi-proyecto.vercel.app`)*
6. Haz clic en **Deploy Web Service** y copia la URL generada (ej. `https://docentia-backend.onrender.com`).

---

### 3. Frontend en Vercel
1. Inicia sesión en [vercel.com](https://vercel.com) y haz clic en **Add New Project**.
2. Importa tu repositorio `SKULL`.
3. En **Project Settings**:
   - **Framework Preset**: `Vite`
   - **Root Directory**: Haz clic en **Edit** y selecciona `frontend`.
4. En **Environment Variables**, añade:
   - `VITE_API_URL`: *(La URL de tu backend en Render sin slash final, ej: `https://docentia-backend.onrender.com`)*
5. Haz clic en **Deploy**.
6. ¡Listo! El archivo `vercel.json` incluido en el proyecto se encarga automáticamente de las redirecciones SPA (`index.html`), garantizando que recargar rutas como `/chat`, `/login` o `/admin` funcione con código 200 sin errores 404.

---

## Variables de Entorno de Referencia

### Backend (`backend/.env`)
| Variable | Descripción | Obligatoria |
|---|---|---|
| `DATABASE_URL` | Conexión PostgreSQL Neon (`?sslmode=require`) | Sí |
| `JWT_SECRET` | Clave criptográfica para firmas JWT | Sí |
| `OPENROUTER_API_KEY` | API Key para generación con IA | Sí |
| `FRONTEND_URL` | Orígenes autorizados para CORS (Vercel) | Sí |
| `PORT` | Puerto de escucha (Render usa variable interna) | No (Default: 3001) |
| `GEMINI_API_KEY` | Clave Google AI Studio (multimodal / fallback) | Opcional |
| `ALLOW_DEMO_LOGIN` | Activar/desactivar bypass de prueba | Opcional (Default: false) |

### Frontend (`frontend/.env`)
| Variable | Descripción | Obligatoria |
|---|---|---|
| `VITE_API_URL` | URL pública del backend de Render | Sí en producción |

---

## Verificación de Salud (Health Checks)

- **Backend Health**: `GET https://tu-backend.onrender.com/health`
  - Retorna `status: "ok"`, timestamp, consumo de memoria y estado del Keep-Alive activo.
