# Taller de Mundos (v0.2)

Juego familiar web/PWA (Next.js + Supabase): misiones reales de hogar y estudio → recursos, energía y puntos → construcción en grilla 2D.

## Modo demo (sin Supabase)
Si no hay `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` (o si `NEXT_PUBLIC_DEMO_MODE=true`), la app usa datos ficticios guardados en el navegador (`localStorage`). No hace falta nada más:

```bash
npm install
npm run dev
```
PIN parental de prueba: `1234`. En `/parent` hay un botón "Reiniciar demo". Al cargar las claves de Supabase la app pasa sola a la base real.

## Arranque con Supabase
1. Instalá Node.js 18+ (`node -v`).
2. En Supabase → SQL Editor ejecutá, en orden:
   - `supabase/01_schema_and_rls.sql`
   - `supabase/02_seed.sql` (antes reemplazá `v_owner_user_id` por tu UUID en Authentication > Users)
3. Copiá `.env.example` a `.env.local` y completá URL y anon key de Supabase.
4. `npm install`
5. `npm run dev` → http://localhost:3000
6. Compilar: `npm run build` y `npm start`.

## Rutas
- `/` selector de perfiles + PIN parental
- `/play` campamento y misiones
- `/parent` panel parental (requiere PIN)

## Importante
- Las políticas RLS dan acceso al dueño de la familia (`auth.uid()`). La app todavía no tiene pantalla de login: para que las consultas funcionen hay que agregar el inicio de sesión del padre con Supabase Auth (próximo paso).
- Los componentes `ProjectsDrawer`, `VisitBrotherModal` y `RewardsDrawer` (v0.2) existen pero aún no están conectados a `/play`.
- El PIN en `NEXT_PUBLIC_PARENT_PIN` es visible en el navegador: sirve para uso familiar, no como seguridad real.

## APK (después)
Publicar en HTTPS (Vercel/Netlify) y empaquetar con Bubblewrap (TWA) o Capacitor.
