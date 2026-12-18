const express = require("express");
const { createHash, randomBytes } = require("node:crypto");
const db = require("../config/db");
const { hashPassword, verifyPassword, getPasswordValidationError } = require("../auth/passwords");
const { requireAuth, optionalAuth } = require("../auth/middleware");

const router = express.Router();
const SESSION_DAYS = 30;
const PERSON_NAME_PATTERN = /^[\p{Script=Cyrillic} -]+$/u;
const LOGIN_PATTERN = /^[a-z0-9-]{3,30}$/;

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
  const firstName = typeof body.name === "string" ? body.name.trim() : "";
  const surname = typeof body.surname === "string" ? body.surname.trim() : "";
  const patronymic = typeof body.patronymic === "string" ? body.patronymic.trim() : "";
  const login = typeof body.login === "string" ? body.login.trim().toLowerCase() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  const passwordRepeat = typeof body.password_repeat === "string" ? body.password_repeat : "";

  if (
    firstName.length < 2 || firstName.length > 30 || !PERSON_NAME_PATTERN.test(firstName) || !/\p{L}/u.test(firstName) ||
    surname.length < 2 || surname.length > 30 || !PERSON_NAME_PATTERN.test(surname) || !/\p{L}/u.test(surname) ||
    (patronymic && (patronymic.length > 30 || !PERSON_NAME_PATTERN.test(patronymic) || !/\p{L}/u.test(patronymic)))
  ) {
    return res.status(400).json({ error: "Имя и фамилия должны содержать кириллицу, пробелы или дефисы" });
  }
  if (!LOGIN_PATTERN.test(login)) {
    return res.status(400).json({ error: "Логин: от 3 до 30 символов — латинские буквы, цифры и дефис" });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: "Введите корректный адрес электронной почты" });
  }
  if (body.rulesAccepted !== true) {
    return res.status(400).json({ error: "Подтвердите согласие с правилами регистрации" });
  }
  if (password !== passwordRepeat) {
    return res.status(400).json({ error: "Пароли не совпадают" });
  }
  const passwordError = getPasswordValidationError(password);
  if (passwordError) return res.status(400).json({ error: passwordError });

  try {
    const passwordHash = await hashPassword(password);
    const name = [firstName, surname, patronymic].filter(Boolean).join(" ");
    const [user] = await db("users")
      .insert({ name, surname, patronymic, login, email, password_hash: passwordHash })
      .returning(["id", "name", "surname", "patronymic", "login", "email", "role"]);
    await createSession(user.id, res);
    res.status(201).json(user);
  } catch (error) {
    if (error.code === "23505" && error.constraint === "users_login_unique") {
      return res.status(409).json({ error: "Этот логин уже занят" });
    }
    if (error.code === "23505") return res.status(409).json({ error: "Этот адрес электронной почты уже зарегистрирован" });
    console.error("Ошибка регистрации:", error);
    res.status(500).json({ error: "Не удалось создать аккаунт" });
  }
});

router.post("/login", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const login = typeof body.login === "string"
    ? body.login.trim().toLowerCase()
    : typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body.password === "string" ? body.password : "";
  if (!login || !password) return res.status(400).json({ error: "Введите логин или email и пароль" });

  try {
    const user = await db("users")
      .select("id", "name", "surname", "patronymic", "login", "email", "role", "password_hash")
      .where({ login })
      .orWhere({ email: login })
      .first();
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: "Неверный логин/email или пароль" });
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
