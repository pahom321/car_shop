const { promisify } = require("node:util");
const { randomBytes, scrypt: scryptCallback, timingSafeEqual } = require("node:crypto");

const scrypt = promisify(scryptCallback);

function getPasswordValidationError(password) {
  if (typeof password !== "string" || password.length < 12 || password.length > 128) {
    return "Пароль должен содержать от 12 до 128 символов";
  }
  if (
    !/\p{Ll}/u.test(password) ||
    !/\p{Lu}/u.test(password) ||
    !/\p{N}/u.test(password) ||
    !/[^\p{L}\p{N}]/u.test(password)
  ) {
    return "Добавьте в пароль заглавную и строчную букву, цифру и специальный символ";
  }
  return null;
}

async function hashPassword(password) {
  const salt = randomBytes(16);
  const derivedKey = await scrypt(password, salt, 64);
  return `${salt.toString("hex")}:${derivedKey.toString("hex")}`;
}

async function verifyPassword(password, storedHash) {
  const [saltHex, keyHex] = storedHash.split(":");
  if (!saltHex || !keyHex) return false;

  const expectedKey = Buffer.from(keyHex, "hex");
  const actualKey = await scrypt(password, Buffer.from(saltHex, "hex"), expectedKey.length);
  return actualKey.length === expectedKey.length && timingSafeEqual(actualKey, expectedKey);
}

module.exports = { hashPassword, verifyPassword, getPasswordValidationError };
