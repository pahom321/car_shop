const express = require("express");
const db = require("../config/db");

const router = express.Router();
const PHONE_FORMAT = /^\+7 \([3489]\d{2}\) \d{3}-\d{2}-\d{2}$/;

function isValidPhone(phone) {
  if (!PHONE_FORMAT.test(phone)) return false;
  const digits = phone.replace(/\D/g, "").slice(1);
  if (/^(\d)\1+$/.test(digits) || /^(\d{1,4})\1+$/.test(digits)) return false;

  const isSequential = (step) => digits.split("").every((digit, index) => (
    index === 0 || Number(digit) === (Number(digits[index - 1]) + step + 10) % 10
  ));
  if (isSequential(1) || isSequential(-1)) return false;

  return /^[3489]\d{9}$/.test(digits);
}

router.post("/", async (req, res) => {
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
    return res.status(400).json({ error: "Передайте данные заявки в формате JSON" });
  }
  const { customer_name, phone: rawPhone, car_id: rawCarId, comment: rawComment } = req.body;
  const customerName = typeof customer_name === "string" ? customer_name.trim() : "";
  const phone = typeof rawPhone === "string" ? rawPhone.trim() : "";
  const hasCarId = rawCarId !== "" && rawCarId !== null && rawCarId !== undefined;
  const carId = rawCarId === "" || rawCarId === null || rawCarId === undefined ? null : Number(rawCarId);
  const comment = typeof rawComment === "string" ? rawComment.trim() : "";

  if (customerName.length < 2 || customerName.length > 100) {
    return res.status(400).json({ error: "Имя должно содержать от 2 до 100 символов" });
  }
  if (!isValidPhone(phone)) {
    return res.status(400).json({ error: "Укажите российский номер в формате +7 (999) 123-45-67" });
  }
  if (hasCarId && (!Number.isInteger(carId) || carId < 1)) {
    return res.status(400).json({ error: "Некорректный идентификатор автомобиля" });
  }
  if (comment.length > 2000) {
    return res.status(400).json({ error: "Комментарий не должен превышать 2000 символов" });
  }
  if (rawComment !== undefined && typeof rawComment !== "string") {
    return res.status(400).json({ error: "Комментарий должен быть текстом" });
  }

  try {
    if (carId) {
      const car = await db("cars").select("id")
        .where({ id: carId, is_available: true }).first();
      if (!car) return res.status(400).json({ error: "Выбранный автомобиль больше не доступен" });
    }

    const [request] = await db("requests")
      .insert({
        customer_name: customerName,
        phone,
        car_id: carId,
        comment: comment || null
      })
      .returning(["id", "customer_name", "phone", "car_id", "created_at"]);
    res.status(201).json(request);
  } catch (error) {
    console.error("Ошибка сохранения заявки:", error);
    res.status(500).json({ error: "Не удалось отправить заявку" });
  }
});

module.exports = router;
