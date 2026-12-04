import { eq, lte } from "drizzle-orm";
import { Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import type { AppEnv } from "../app.ts";
import { createSession, FILLER_HASH, publicUser, requireSession, sessionCookie, SESSION_COOKIE } from "../auth.ts";
import { utcNow } from "../clock.ts";
import { sessions, users } from "../db/schema.ts";
import { fail, validate } from "../errors.ts";
import { loginBody } from "../schemas/auth.ts";

const MAX_FAILURES = 10;
const LOCKOUT_MS = 15 * 60 * 1000;

/** POST /api/auth/login, POST /api/auth/logout y GET /api/auth/me. */
export function authRoutes(): Hono<AppEnv> {
  const routes = new Hono<AppEnv>();
  // Los intentos fallidos por correo: 10 en 15 minutos bloquean hasta que pasen.
  // shortcut: vive en la memoria de este proceso, se pierde al reiniciar; pasarlo a la
  // base si algún día corre más de un proceso.
  const failures = new Map<string, { count: number; since: number }>();

  routes.post("/login", validate({ json: loginBody }), async (c) => {
    const { db, config, passwords } = c.var;
    const { email: rawEmail, password } = c.req.valid("json");
    const email = rawEmail.trim().toLowerCase();
    const now = Date.now();
    let tries = failures.get(email);
    if (tries && now - tries.since > LOCKOUT_MS) tries = undefined;
    if (tries && tries.count >= MAX_FAILURES) fail(429, "Demasiados intentos fallidos. Espere 15 minutos.");
    const user = db.select().from(users).where(eq(users.email, email)).get();
    // El mismo mensaje y el mismo trabajo si el correo no existe o el usuario está
    // inactivo: se verifica contra un hash de relleno, para que el tiempo de
    // respuesta no delate qué cuentas existen (plan §8.3).
    let ok = false;
    if (user?.active) ok = await passwords.verify(user.password_hash, password);
    else await passwords.verify(FILLER_HASH, password);
    if (!user || !ok) {
      failures.set(email, { count: (tries?.count ?? 0) + 1, since: tries?.since ?? now });
      fail(401, "Correo o contraseña incorrectos");
    }
    failures.delete(email);

    // Las sesiones vencidas no sirven para nada: se borran aquí, las de todos
    // (plan §8.5).
    db.delete(sessions).where(lte(sessions.expires_at, utcNow())).run();
    const session = createSession(db, user.id, config);
    setCookie(c, SESSION_COOKIE, session.token, sessionCookie(config));
    return c.json(publicUser(user));
  });

  // Sin sesión también responde 204: salir siempre funciona.
  routes.post("/logout", (c) => {
    const { db, config } = c.var;
    const token = getCookie(c, SESSION_COOKIE);
    if (token) db.delete(sessions).where(eq(sessions.token, token)).run();
    // Con los mismos atributos con que se creó (plan §8.26).
    deleteCookie(c, SESSION_COOKIE, sessionCookie(config));
    return c.body(null, 204);
  });

  routes.get("/me", requireSession, (c) => c.json(publicUser(c.var.user)));

  return routes;
}
