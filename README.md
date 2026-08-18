# Maryos POS

Aplicación de punto de venta construida con React, Vite y Supabase.

## Desarrollo local

1. Copia `.env.example` como `.env.local`.
2. Completa la URL del proyecto y su clave **publishable** de Supabase.
3. Instala dependencias con `npm install` y ejecuta `npm run dev`.

Las credenciales se leen desde variables de Vite y no se incluyen en Git. La aplicación también conserva un modo demo local cuando no hay credenciales configuradas.

## Supabase

Los scripts de base de datos están en [`supabase/`](supabase/):

- `schema.sql`: estructura y datos iniciales.
- `migration_pos_improvements.sql`: mejoras para instalaciones existentes.
- `auth_profile_setup.sql`: perfiles y políticas para Supabase Auth.

Ejecuta el esquema y las migraciones correspondientes en el SQL Editor del proyecto correcto. Mantén habilitada la seguridad por filas (RLS) en tablas expuestas y usa únicamente claves publicables en el navegador.

## Preparación para Netlify

El archivo `netlify.toml` ya define el comando de compilación, la carpeta publicada y el redireccionamiento para las rutas de la aplicación.

Al conectar este repositorio en Netlify, agrega estas variables de entorno en **Site configuration → Environment variables**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Después, usa `npm run build` como comando de compilación y `dist` como directorio publicado; ambos ya están configurados en `netlify.toml`.
