const { createHash } = require("node:crypto");
const db = require("../config/db");

function getSessionToken(req) {
  const cookies = req.headers.cookie?.split(";") || [];
  const sessionCookie = cookies.find((cookie) => cookie.trim().startsWith("motive_session="));
  if (!sessionCookie) return null;

  try {
    return decodeURIComponent(sessionCookie.trim().slice("motive_session=".length));
  } catch {
    return null;
  }
}

async function requireAuth(req, res, next) {
  const token = getSessionToken(req);
  if (!token) return res.status(401).json({ error: "Войдите в аккаунт" });

  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const session = await db("sessions")
      .join("users", "sessions.user_id", "users.id")
      .select("users.id", "users.name", "users.surname", "users.patronymic", "users.login", "users.email", "users.role")
      .where("sessions.token_hash", tokenHash)
      .andWhere("sessions.expires_at", ">", db.fn.now())
      .first();
    if (!session) return res.status(401).json({ error: "Сессия истекла. Войдите снова" });

    req.user = session;
    next();
  } catch (error) {
    console.error("Ошибка проверки сессии:", error);
    res.status(500).json({ error: "Не удалось проверить авторизацию" });
  }
}

async function optionalAuth(req, res, next) {
  const token = getSessionToken(req);
  if (!token) {
    req.user = null;
    return next();
  }

  try {
    const tokenHash = createHash("sha256").update(token).digest("hex");
    const session = await db("sessions")
      .join("users", "sessions.user_id", "users.id")
      .select("users.id", "users.name", "users.surname", "users.patronymic", "users.login", "users.email", "users.role")
      .where("sessions.token_hash", tokenHash)
      .andWhere("sessions.expires_at", ">", db.fn.now())
      .first();
    req.user = session || null;
    next();
  } catch (error) {
    console.error("Ошибка проверки сессии:", error);
    res.status(500).json({ error: "Не удалось проверить авторизацию" });
  }
}

function requireAdmin(req, res, next) {
  if (req.user?.role !== "admin") {
    return res.status(403).json({ error: "Доступно только администратору" });
  }
  next();
}

module.exports = { requireAuth, optionalAuth, requireAdmin };
