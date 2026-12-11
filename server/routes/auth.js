const express = require("express");
const { createHash, randomBytes } = require("node:crypto");
const db = require("../config/db");
const { hashPassword, verifyPassword, getPasswordValidationError } = require("../auth/passwords");
const { requireAuth, optionalAuth } = require("../auth/middleware");

const router = express.Router();
const SESSION_DAYS = 30;

function setSessionCookie(res, token) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader(
    "Set-Cookie",
    `motive_session=${encodeURIComponent(token)}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${SESSION_DAYS * 24 * 60 * 60}${secure}`
  );
}

function clearSessionCookie(res) {
  const secure = process.env.NODE_ENV === "production" ? "; Secure" : "";
  res.setHeader("Set-Cookie", `motive_session=; HttpOnly; SameSite=Lax; Path=/; Max-Age=0${secure}`);
}

async function createSession(userId, res) {
  const token = randomBytes(32).toString("hex");
  const tokenHash = createHash("sha256").update(token).digest("hex");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db("sessions").insert({ token_hash: tokenHash, user_id: userId, expires_at: expiresAt });
  setSessionCookie(res, token);
}

router.post("/register", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (name.length < 2 || name.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: "Укажите имя и корректный адрес электронной почты" });
  }
  const passwordError = getPasswordValidationError(password);
  if (passwordError) return res.status(400).json({ error: passwordError });

  try {
    const passwordHash = await hashPassword(password);
    const [user] = await db("users")
      .insert({ name, email, password_hash: passwordHash })
      .returning(["id", "name", "email", "role"]);
    await createSession(user.id, res);
    res.status(201).json(user);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Этот адрес электронной почты уже зарегистрирован" });
    console.error("Ошибка регистрации:", error);
    res.status(500).json({ error: "Не удалось создать аккаунт" });
  }
});

router.post("/login", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!email || !password) return res.status(400).json({ error: "Введите электронную почту и пароль" });

  try {
    const user = await db("users")
      .select("id", "name", "email", "role", "password_hash")
      .where({ email })
      .first();
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: "Неверная электронная почта или пароль" });
    }

    await createSession(user.id, res);
    delete user.password_hash;
    res.json(user);
  } catch (error) {
    console.error("Ошибка входа:", error);
    res.status(500).json({ error: "Не удалось выполнить вход" });
  }
});

router.get("/me", optionalAuth, (req, res) => res.json(req.user));

router.post("/logout", async (req, res) => {
  const token = req.headers.cookie?.split(";")
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith("motive_session="))
    ?.slice("motive_session=".length);

  try {
    if (token) {
      const tokenHash = createHash("sha256").update(decodeURIComponent(token)).digest("hex");
      await db("sessions").where({ token_hash: tokenHash }).del();
    }
    clearSessionCookie(res);
    res.status(204).end();
  } catch (error) {
    console.error("Ошибка выхода:", error);
    res.status(500).json({ error: "Не удалось завершить сессию" });
  }
});

module.exports = router;
