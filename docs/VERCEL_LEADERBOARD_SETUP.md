# Configuración de Tabla de Puntajes y Cuentas en Vercel (Google Sheets + Apps Script)

Guía paso a paso para conectar el juego **GOOP** con tu única planilla de Google Sheets sin exponer **ninguna** clave ni URL sensible en el navegador.

---

## Paso 1: Generar los 2 secretos locales

Ejecuta este comando dos veces en tu terminal (no guardes los valores en ningún archivo del repositorio):

```powershell
# Token 1 -> APPS_SCRIPT_SECRET (Vercel) y SHARED_API_SECRET (Apps Script)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# Token 2 -> SESSION_SECRET (solo Vercel)
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## Paso 2: Crear la Google Sheet y configurar Google Apps Script

1. Crea una nueva **Google Sheet** (p. ej. `GOOP Scores`).
2. Copia el **`SPREADSHEET_ID`** desde la URL del navegador:
   `https://docs.google.com/spreadsheets/d/<SPREADSHEET_ID>/edit`
3. (Opcional) Renombra la primera pestaña a **`Users`**. Si no lo haces, el script creará la pestaña `Users` y sus encabezados automáticamente en el primer uso.
4. En la planilla, ve a **Extensiones → Apps Script**.
5. Reemplaza el contenido de `Code.gs` por el código de [docs/apps-script/Code.gs](apps-script/Code.gs).
6. Ve a **Configuración del proyecto (ícono de engranaje) → Propiedades de la secuencia de comandos → Agregar propiedad de secuencia de comandos** y agrega:
   - `SPREADSHEET_ID`: el ID copiado en el punto 2.
   - `SHARED_API_SECRET`: el **Token 1** generado en el Paso 1.
7. Ve a **Implementar → Nueva implementación**:
   - Tipo: **Aplicación web**.
   - Descripción: `GOOP API v1`.
   - Ejecutar como: **Yo**.
   - Quién tiene acceso: **Cualquier persona**.
8. Autoriza los permisos solicitados y copia la **URL de la aplicación web** (termina en `/exec`). Ese valor será `APPS_SCRIPT_WEBAPP_URL`.

> **Nota:** cada vez que modifiques `Code.gs` en el futuro, recuerda crear una **Nueva versión** en *Implementar → Gestionar implementaciones* para que el cambio se publique en la URL `/exec`.

---

## Paso 3: Cargar las 3 variables secretas en Vercel

> **Regla crítica de seguridad:** NUNCA agregues el prefijo `VITE_` a ninguna de estas variables. Todo lo que lleva `VITE_` se incrusta en el JavaScript público del navegador.

1. Abre tu proyecto en el dashboard de **Vercel → Settings → Environment Variables**.
2. Agrega exactamente estas 3 variables, marcando **Sensitive** en todas y seleccionando los entornos **`Production`**, **`Preview`** y **`Development`** (al usar una sola planilla por ahora):

| Key | Value | Sensitive |
| :--- | :--- | :---: |
| `APPS_SCRIPT_WEBAPP_URL` | URL `/exec` copiada en el Paso 2 | Sí |
| `APPS_SCRIPT_SECRET` | **Token 1** (igual que `SHARED_API_SECRET` en Apps Script) | Sí |
| `SESSION_SECRET` | **Token 2** (exclusivo de Vercel para firmar cookies `goop_session`) | Sí |

3. **Redeploy obligatorio:** ve a **Deployments → `...` → Redeploy** (o haz un push a `main`) para que las Serverless Functions `/api/auth` y `/api/scores` reciban las variables nuevas.

### Alternativa con Vercel CLI
```powershell
npx vercel login
npx vercel link
npx vercel env add APPS_SCRIPT_WEBAPP_URL production --sensitive
npx vercel env add APPS_SCRIPT_SECRET production --sensitive
npx vercel env add SESSION_SECRET production --sensitive
```

---

## Paso 4: Pruebas en local (opcional)

1. Copia `.env.example` a `.env.local` (`.env.local` y `.env.*` están ignorados por Git).
2. Rellena las 3 variables en `.env.local`.
3. Ejecuta:
   ```powershell
   npx vercel dev
   ```
   *(En `http://localhost`, las cookies omiten automáticamente el flag `Secure`; en Vercel `https://` siempre usan `Secure; HttpOnly; SameSite=Lax`.)*
   Si usas `npm run dev` normal (solo Vite), el juego funciona en modo offline / invitado sin romperse.

---

## Paso 5: Verificación rápida tras desplegar

1. Abre la URL de producción en Vercel.
2. Verifica que aparece el modal de **Acceso de Jugador** y crea una cuenta en **Crear cuenta**.
3. Recarga la página (`F5`): debes entrar directo al menú principal con tu nick y récord sin volver a escribir la contraseña (cookie `HttpOnly` de 30 días).
4. Juega una partida hasta terminar (`gameover` o `victory`), verifica el mensaje de récord en el banner final y abre **Tabla de puntajes** desde la pantalla de inicio.
5. Revisa la Google Sheet: la columna `passwordHash` debe mostrar `scrypt$<salt>$<hash>` (nunca tu contraseña en texto plano) y una sola fila por usuario.

---

## Rotación de secretos

- **Si cambia `APPS_SCRIPT_SECRET`:** genera un nuevo Token 1, actualízalo en *Apps Script → Script Properties (`SHARED_API_SECRET`)* y en *Vercel → Environment Variables (`APPS_SCRIPT_SECRET`)*, y haz **Redeploy**.
- **Si cambia `SESSION_SECRET`:** genera un nuevo Token 2, actualízalo en Vercel y haz **Redeploy** (invalidará las sesiones activas y pedirá iniciar sesión otra vez).
- **Si se filtra la URL `/exec`:** crea una nueva implementación web en Apps Script, archiva la anterior, actualiza `APPS_SCRIPT_WEBAPP_URL` en Vercel y haz **Redeploy**.
