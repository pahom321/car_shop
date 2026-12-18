const express = require("express");
const db = require("../config/db");
const { requireAuth } = require("../auth/middleware");
const { verifyPassword } = require("../auth/passwords");

const router = express.Router();
router.use(requireAuth);

function parseId(value) {
  if ((typeof value !== "string" && typeof value !== "number") || !/^\d+$/.test(String(value))) return null;
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

router.get("/", async (req, res) => {
  try {
    const orders = await db("car_orders")
      .select(
        "id", "car_id", "brand_name", "car_name", "car_year",
        "purchase_price", "status", "cancellation_reason", "created_at", "updated_at"
      )
      .where({ user_id: req.user.id })
      .orderBy("created_at", "desc")
      .orderBy("id", "desc");
    res.json(orders);
  } catch (error) {
    console.error("Ошибка загрузки заявок на покупку:", error);
    res.status(500).json({ error: "Не удалось загрузить заявки на покупку" });
  }
});

router.post("/", async (req, res) => {
  const carId = parseId(req.body?.car_id);
  const password = typeof req.body?.password === "string" ? req.body.password : "";
  if (!carId || !password) {
    return res.status(400).json({ error: "Укажите автомобиль и подтвердите заявку паролем" });
  }

  try {
    const user = await db("users").select("password_hash").where({ id: req.user.id }).first();
    if (!user || !(await verifyPassword(password, user.password_hash))) {
      return res.status(401).json({ error: "Неверный пароль" });
    }

    const result = await db.transaction(async (trx) => {
      const car = await trx("cars")
        .join("brands", "cars.brand_id", "brands.id")
        .select(
          "cars.id", "cars.name", "cars.year", "cars.price", "cars.is_available",
          "brands.name as brand_name"
        )
        .where("cars.id", carId)
        .forUpdate("cars")
        .first();
      if (!car) return { error: "Автомобиль не найден", status: 404 };
      if (!car.is_available) return { error: "Автомобиль уже зарезервирован или продан", status: 409 };

      const [order] = await trx("car_orders")
        .insert({
          user_id: req.user.id,
          car_id: car.id,
          brand_name: car.brand_name,
          car_name: car.name,
          car_year: car.year,
          purchase_price: car.price
        })
        .returning([
          "id", "car_id", "brand_name", "car_name", "car_year",
          "purchase_price", "status", "cancellation_reason", "created_at", "updated_at"
        ]);
      await trx("cars").where({ id: car.id }).update({ is_available: false });
      return { order };
    });

    if (result.error) return res.status(result.status).json({ error: result.error });
    res.status(201).json(result.order);
  } catch (error) {
    if (error.code === "23505" && error.constraint === "car_orders_active_car_unique") {
      return res.status(409).json({ error: "На этот автомобиль уже оформлена заявка" });
    }
    console.error("Ошибка создания заявки на покупку:", error);
    res.status(500).json({ error: "Не удалось оформить заявку на покупку" });
  }
});

router.post("/:id/cancel", async (req, res) => {
  const orderId = parseId(req.params.id);
  if (!orderId) return res.status(400).json({ error: "Некорректный номер заявки" });

  try {
    const result = await db.transaction(async (trx) => {
      const order = await trx("car_orders")
        .select("id", "car_id", "status")
        .where({ id: orderId, user_id: req.user.id })
        .forUpdate()
        .first();
      if (!order) return { error: "Заявка не найдена", status: 404 };
      if (order.status !== "new") {
        return { error: "Отменить можно только новую заявку. Свяжитесь с автосалоном, если нужна помощь.", status: 409 };
      }

      await trx("car_orders")
        .where({ id: order.id })
        .update({ status: "cancelled", cancellation_reason: "Отменено покупателем", updated_at: trx.fn.now() });
      if (order.car_id) {
        const sale = await trx("purchases").select("id").where({ car_id: order.car_id }).first();
        if (!sale) await trx("cars").where({ id: order.car_id }).update({ is_available: true });
      }
      return { cancelled: true };
    });

    if (result.error) return res.status(result.status).json({ error: result.error });
    res.json({ id: orderId, status: "cancelled" });
  } catch (error) {
    console.error("Ошибка отмены заявки на покупку:", error);
    res.status(500).json({ error: "Не удалось отменить заявку" });
  }
});

module.exports = router;
