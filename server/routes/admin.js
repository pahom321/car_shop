const express = require("express");
const db = require("../config/db");
const { requireAuth, requireAdmin } = require("../auth/middleware");

const router = express.Router();
router.use(requireAuth, requireAdmin);

function validateCarBody(body) {
  const {
    brand_name, name, price, year, mileage, fuel, transmission, image_url, description,
    body_type, engine_volume, engine_power, drive_type, color, owners_count, is_new
  } = body;
  const numericPrice = Number(price);
  const numericYear = Number(year);
  const numericMileage = is_new === true ? 0 : Number(mileage);
  const numericEngineVolume = Number(engine_volume);
  const numericEnginePower = Number(engine_power);
  const numericOwnersCount = is_new === true ? 0 : Number(owners_count);
  const hasMileage = typeof mileage === "number" || (typeof mileage === "string" && mileage.trim() !== "");
  const hasOwnersCount = typeof owners_count === "number" || (typeof owners_count === "string" && owners_count.trim() !== "");

  if (
    typeof is_new !== "boolean" ||
    typeof brand_name !== "string" || !brand_name.trim() || brand_name.trim().length > 100 ||
    typeof name !== "string" || !name.trim() || name.trim().length > 150 ||
    !Number.isFinite(numericPrice) || numericPrice <= 0 || numericPrice > 1000000000 ||
    !Number.isInteger(numericYear) || numericYear < 1886 || numericYear > new Date().getFullYear() ||
    (is_new === false && !hasMileage) ||
    !Number.isInteger(numericMileage) || numericMileage < 0 || numericMileage > 2000000 ||
    typeof fuel !== "string" || !fuel.trim() || fuel.trim().length > 50 ||
    typeof transmission !== "string" || !transmission.trim() || transmission.trim().length > 50 ||
    typeof body_type !== "string" || !body_type.trim() || body_type.trim().length > 40 ||
    !Number.isFinite(numericEngineVolume) || numericEngineVolume <= 0 || numericEngineVolume > 20 ||
    !Number.isInteger(numericEnginePower) || numericEnginePower < 1 || numericEnginePower > 3000 ||
    typeof drive_type !== "string" || !drive_type.trim() || drive_type.trim().length > 30 ||
    typeof color !== "string" || !color.trim() || color.trim().length > 50 ||
    (is_new === false && !hasOwnersCount) ||
    !Number.isInteger(numericOwnersCount) || numericOwnersCount < (is_new ? 0 : 1) || numericOwnersCount > 50 ||
    (description !== undefined && (typeof description !== "string" || description.length > 3000))
  ) {
    return { error: "Проверьте марку, модель, цену, год, пробег и характеристики автомобиля" };
  }
  if (image_url && (
    typeof image_url !== "string" || image_url.length > 2048 ||
    (!image_url.startsWith("/uploads/") && !/^https?:\/\//i.test(image_url))
  )) {
    return { error: "Укажите ссылку на изображение по HTTP или HTTPS" };
  }

  return {
    data: {
      brand_name: brand_name.trim(),
      name: name.trim(),
      price: numericPrice,
      year: numericYear,
      mileage: numericMileage,
      fuel: fuel.trim(),
      transmission: transmission.trim(),
      image_url: typeof image_url === "string" ? image_url.trim() || null : null,
      description: typeof description === "string" ? description.trim() || null : null,
      body_type: body_type.trim(),
      engine_volume: numericEngineVolume,
      engine_power: numericEnginePower,
      drive_type: drive_type.trim(),
      color: color.trim(),
      owners_count: numericOwnersCount,
      is_new
    }
  };
}

router.get("/cars", async (_req, res) => {
  try {
    const cars = await db("cars")
      .join("brands", "cars.brand_id", "brands.id")
      .leftJoin("purchases", "cars.id", "purchases.car_id")
      .select(
        "cars.*",
        "brands.name as brand_name",
        db.raw("purchases.id is not null as is_sold"),
        db.raw(`exists (
          select 1 from car_orders
          where car_orders.car_id = cars.id and car_orders.status in ('new', 'confirmed')
        ) as is_reserved`)
      )
      .orderBy("cars.id", "desc");
    res.json(cars);
  } catch (error) {
    console.error("Ошибка загрузки автомобилей для админ-панели:", error);
    res.status(500).json({ error: "Не удалось загрузить автомобили" });
  }
});

router.post("/cars", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const parsed = validateCarBody(body);
  if (parsed.error) return res.status(400).json({ error: parsed.error });
  const carData = parsed.data;
  const { brand_name: brandName, ...carFields } = carData;

  try {
    const category = await db("vehicle_categories").select("id").where({ name: carData.body_type }).first();
    if (!category) return res.status(400).json({ error: "Добавьте тип кузова в справочник перед созданием автомобиля" });
    await db("brands").insert({ name: brandName }).onConflict("name").ignore();
    const brand = await db("brands").select("id").where({ name: brandName }).first();
    const [car] = await db("cars").insert({ ...carFields, brand_id: brand.id }).returning("*");
    res.status(201).json({ ...car, brand_name: brandName });
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Такой автомобиль уже есть в каталоге" });
    console.error("Ошибка добавления автомобиля:", error);
    res.status(500).json({ error: "Не удалось добавить автомобиль" });
  }
});

router.put("/cars/:id", async (req, res) => {
  const carId = Number(req.params.id);
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const parsed = validateCarBody(body);
  if (!Number.isSafeInteger(carId) || carId < 1) return res.status(400).json({ error: "Некорректный идентификатор автомобиля" });
  if (parsed.error) return res.status(400).json({ error: parsed.error });

  try {
    const result = await db.transaction(async (trx) => {
      const currentCar = await trx("cars").select("id").where({ id: carId }).forUpdate().first();
      if (!currentCar) return { error: "Автомобиль не найден", statusCode: 404 };
      const purchase = await trx("purchases").select("id").where({ car_id: carId }).first();
      const activeOrder = await trx("car_orders").select("id")
        .where({ car_id: carId }).whereIn("status", ["new", "confirmed"]).first();
      if (purchase || activeOrder) {
        return { error: "Нельзя редактировать проданный или зарезервированный автомобиль", statusCode: 409 };
      }

      const category = await trx("vehicle_categories").select("id").where({ name: parsed.data.body_type }).first();
      if (!category) return { error: "Выберите тип кузова из справочника", statusCode: 400 };
      const { brand_name: brandName, ...carFields } = parsed.data;
      await trx("brands").insert({ name: brandName }).onConflict("name").ignore();
      const brand = await trx("brands").select("id").where({ name: brandName }).first();
      const [car] = await trx("cars").where({ id: carId })
        .update({ ...carFields, brand_id: brand.id })
        .returning("*");
      return { car: { ...car, brand_name: brandName } };
    });

    if (result.error) return res.status(result.statusCode).json({ error: result.error });
    res.json(result.car);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Такой автомобиль уже есть в каталоге" });
    console.error("Ошибка редактирования автомобиля:", error);
    res.status(500).json({ error: "Не удалось обновить автомобиль" });
  }
});

router.delete("/cars/:id", async (req, res) => {
  const carId = Number(req.params.id);
  if (!Number.isSafeInteger(carId) || carId < 1) {
    return res.status(400).json({ error: "Некорректный идентификатор автомобиля" });
  }

  try {
    const result = await db.transaction(async (trx) => {
      const car = await trx("cars").select("id").where({ id: carId }).forUpdate().first();
      if (!car) return { error: "Автомобиль не найден", statusCode: 404 };
      const purchase = await trx("purchases").select("id").where({ car_id: carId }).first();
      const activeOrder = await trx("car_orders").select("id")
        .where({ car_id: carId }).whereIn("status", ["new", "confirmed"]).first();
      const customerRequest = await trx("requests").select("id").where({ car_id: carId }).first();
      if (purchase || activeOrder || customerRequest) {
        return { error: "Автомобиль связан с продажей или заявкой и не может быть удалён", statusCode: 409 };
      }
      await trx("cars").where({ id: carId }).del();
      return { deleted: true };
    });

    if (result.error) return res.status(result.statusCode).json({ error: result.error });
    res.status(204).end();
  } catch (error) {
    console.error("Ошибка удаления автомобиля:", error);
    res.status(500).json({ error: "Не удалось удалить автомобиль" });
  }
});

router.patch("/cars/:id", async (req, res) => {
  if (typeof req.body.is_available !== "boolean") {
    return res.status(400).json({ error: "Укажите доступность автомобиля" });
  }

  try {
    if (req.body.is_available) {
      const purchase = await db("purchases").select("id").where({ car_id: req.params.id }).first();
      if (purchase) return res.status(409).json({ error: "Проданный автомобиль нельзя вернуть в каталог" });
      const activeOrder = await db("car_orders")
        .select("id")
        .where({ car_id: req.params.id })
        .whereIn("status", ["new", "confirmed"])
        .first();
      if (activeOrder) return res.status(409).json({ error: "Автомобиль зарезервирован по заявке и не может быть опубликован" });
    }

    const updated = await db("cars")
      .where({ id: req.params.id })
      .update({ is_available: req.body.is_available })
      .returning("id");
    if (!updated.length) return res.status(404).json({ error: "Автомобиль не найден" });
    res.json({ id: updated[0].id, is_available: req.body.is_available });
  } catch (error) {
    console.error("Ошибка обновления автомобиля:", error);
    res.status(500).json({ error: "Не удалось обновить автомобиль" });
  }
});

router.get("/purchases", async (_req, res) => {
  try {
    const purchases = await db("purchases")
      .join("users", "purchases.user_id", "users.id")
      .join("cars", "purchases.car_id", "cars.id")
      .join("brands", "cars.brand_id", "brands.id")
      .select(
        "purchases.id", "purchases.purchase_price", "purchases.sold_at",
        "purchases.car_id",
        "users.email", "users.name as customer_name",
        "cars.name as car_name", "brands.name as brand_name"
      )
      .orderBy("purchases.sold_at", "desc");
    res.json(purchases);
  } catch (error) {
    console.error("Ошибка загрузки продаж:", error);
    res.status(500).json({ error: "Не удалось загрузить список продаж" });
  }
});

router.post("/customers/verify", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: "Введите корректный email" });
  }

  try {
    const customer = await db("users").select("name").where({ email, role: "user" }).first();
    res.json({ verified: Boolean(customer), customer_name: customer?.name || null });
  } catch (error) {
    console.error("Ошибка проверки email покупателя:", error);
    res.status(500).json({ error: "Не удалось проверить email покупателя" });
  }
});

router.post("/purchases", async (req, res) => {
  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body) ? req.body : {};
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const carId = Number(body.car_id);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254 || !Number.isInteger(carId) || carId < 1) {
    return res.status(400).json({ error: "Укажите email зарегистрированного покупателя и автомобиль" });
  }

  try {
    const purchase = await db.transaction(async (trx) => {
      const customer = await trx("users").select("id", "name", "email")
        .where({ email, role: "user" }).first();
      if (!customer) return { error: "Пользователь с таким email не найден" };

      const car = await trx("cars").select("id", "price", "is_available")
        .where({ id: carId }).forUpdate().first();
      if (!car) return { error: "Автомобиль не найден" };
      if (!car.is_available) return { error: "Этот автомобиль уже снят с продажи" };
      const activeOrder = await trx("car_orders")
        .select("id")
        .where({ car_id: car.id })
        .whereIn("status", ["new", "confirmed"])
        .first();
      if (activeOrder) return { error: "Автомобиль зарезервирован по заявке покупателя" };

      const [sale] = await trx("purchases")
        .insert({ user_id: customer.id, car_id: car.id, purchase_price: car.price })
        .returning(["id", "user_id", "car_id", "purchase_price", "sold_at"]);
      await trx("cars").where({ id: car.id }).update({ is_available: false });
      return { ...sale, customer_name: customer.name, email: customer.email };
    });

    if (purchase.error) return res.status(400).json({ error: purchase.error });
    res.status(201).json(purchase);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Продажа этого автомобиля уже зарегистрирована" });
    console.error("Ошибка регистрации продажи:", error);
    res.status(500).json({ error: "Не удалось зарегистрировать продажу" });
  }
});

router.get("/reviews", async (_req, res) => {
  try {
    const reviews = await db("reviews")
      .join("purchases", "reviews.purchase_id", "purchases.id")
      .join("users", "purchases.user_id", "users.id")
      .join("cars", "purchases.car_id", "cars.id")
      .join("brands", "cars.brand_id", "brands.id")
      .select(
        "reviews.id", "reviews.rating", "reviews.title", "reviews.body", "reviews.created_at",
        "users.name as author_name", "users.email", "cars.name as car_name", "brands.name as brand_name"
      )
      .where("reviews.status", "pending")
      .orderBy("reviews.created_at", "asc");
    res.json(reviews);
  } catch (error) {
    console.error("Ошибка загрузки отзывов на модерацию:", error);
    res.status(500).json({ error: "Не удалось загрузить отзывы" });
  }
});

router.patch("/reviews/:id", async (req, res) => {
  if (req.body.status !== "approved") {
    return res.status(400).json({ error: "Для публикации установите статус «одобрен»" });
  }
  try {
    const updated = await db("reviews")
      .where({ id: req.params.id, status: "pending" })
      .update({ status: "approved", moderated_at: db.fn.now() })
      .returning("id");
    if (!updated.length) return res.status(404).json({ error: "Ожидающий модерации отзыв не найден" });
    res.json({ id: updated[0].id, status: "approved" });
  } catch (error) {
    console.error("Ошибка публикации отзыва:", error);
    res.status(500).json({ error: "Не удалось опубликовать отзыв" });
  }
});

router.delete("/reviews/:id", async (req, res) => {
  try {
    const deleted = await db("reviews").where({ id: req.params.id, status: "pending" }).del();
    if (!deleted) return res.status(404).json({ error: "Ожидающий модерации отзыв не найден" });
    res.status(204).end();
  } catch (error) {
    console.error("Ошибка удаления отзыва:", error);
    res.status(500).json({ error: "Не удалось удалить отзыв" });
  }
});

router.get("/requests", async (_req, res) => {
  try {
    const requests = await db("requests")
      .leftJoin("cars", "requests.car_id", "cars.id")
      .leftJoin("brands", "cars.brand_id", "brands.id")
      .select(
        "requests.id", "requests.customer_name", "requests.phone", "requests.comment",
        "requests.status", "requests.created_at", "cars.name as car_name", "brands.name as brand_name"
      )
      .orderBy("requests.created_at", "desc");
    res.json(requests);
  } catch (error) {
    console.error("Ошибка загрузки заявок:", error);
    res.status(500).json({ error: "Не удалось загрузить заявки" });
  }
});

router.patch("/requests/:id", async (req, res) => {
  const allowedStatuses = ["new", "contacted", "completed"];
  if (!allowedStatuses.includes(req.body.status)) {
    return res.status(400).json({ error: "Недопустимый статус заявки" });
  }

  try {
    const updated = await db("requests")
      .where({ id: req.params.id })
      .update({ status: req.body.status })
      .returning("id");
    if (!updated.length) return res.status(404).json({ error: "Заявка не найдена" });
    res.json({ id: updated[0].id, status: req.body.status });
  } catch (error) {
    console.error("Ошибка обновления заявки:", error);
    res.status(500).json({ error: "Не удалось обновить заявку" });
  }
});

router.get("/categories", async (_req, res) => {
  try {
    const categories = await db("vehicle_categories").select("id", "name").orderBy("name");
    res.json(categories);
  } catch (error) {
    console.error("Ошибка загрузки типов кузова:", error);
    res.status(500).json({ error: "Не удалось загрузить типы кузова" });
  }
});

router.post("/categories", async (req, res) => {
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (name.length < 2 || name.length > 40 || !/^[\p{L}\d][\p{L}\d -]*$/u.test(name)) {
    return res.status(400).json({ error: "Название типа кузова должно содержать 2–40 букв, цифр, пробелов или дефисов" });
  }
  try {
    const [category] = await db("vehicle_categories").insert({ name }).returning(["id", "name"]);
    res.status(201).json(category);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Такой тип кузова уже существует" });
    console.error("Ошибка создания типа кузова:", error);
    res.status(500).json({ error: "Не удалось создать тип кузова" });
  }
});

router.patch("/categories/:id", async (req, res) => {
  const categoryId = Number(req.params.id);
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  if (!Number.isSafeInteger(categoryId) || categoryId < 1 ||
    name.length < 2 || name.length > 40 || !/^[\p{L}\d][\p{L}\d -]*$/u.test(name)) {
    return res.status(400).json({ error: "Укажите корректный тип кузова" });
  }
  try {
    const result = await db.transaction(async (trx) => {
      const current = await trx("vehicle_categories").select("id", "name")
        .where({ id: categoryId }).forUpdate().first();
      if (!current) return { error: "Тип кузова не найден", statusCode: 404 };
      await trx("cars").where({ body_type: current.name }).update({ body_type: name });
      await trx("vehicle_categories").where({ id: categoryId }).update({ name });
      return { id: categoryId, name };
    });
    if (result.error) return res.status(result.statusCode).json({ error: result.error });
    res.json(result);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Такой тип кузова уже существует" });
    console.error("Ошибка изменения типа кузова:", error);
    res.status(500).json({ error: "Не удалось изменить тип кузова" });
  }
});

router.delete("/categories/:id", async (req, res) => {
  const categoryId = Number(req.params.id);
  if (!Number.isSafeInteger(categoryId) || categoryId < 1) {
    return res.status(400).json({ error: "Некорректный идентификатор типа кузова" });
  }
  try {
    const result = await db.transaction(async (trx) => {
      const category = await trx("vehicle_categories").select("id", "name")
        .where({ id: categoryId }).forUpdate().first();
      if (!category) return { error: "Тип кузова не найден", statusCode: 404 };
      const usedByCar = await trx("cars").select("id").where({ body_type: category.name }).first();
      if (usedByCar) return { error: "Нельзя удалить тип кузова, который используется в каталоге", statusCode: 409 };
      await trx("vehicle_categories").where({ id: categoryId }).del();
      return { deleted: true };
    });
    if (result.error) return res.status(result.statusCode).json({ error: result.error });
    res.status(204).end();
  } catch (error) {
    console.error("Ошибка удаления типа кузова:", error);
    res.status(500).json({ error: "Не удалось удалить тип кузова" });
  }
});

router.get("/orders", async (req, res) => {
  const status = req.query.status ?? "all";
  if (typeof status !== "string" || !["all", "new", "confirmed", "cancelled"].includes(status)) {
    return res.status(400).json({ error: "Недопустимый фильтр статуса заявок" });
  }

  try {
    const query = db("car_orders")
      .join("users", "car_orders.user_id", "users.id")
      .select(
        "car_orders.id", "car_orders.car_id", "car_orders.brand_name", "car_orders.car_name",
        "car_orders.car_year", "car_orders.purchase_price", "car_orders.status",
        "car_orders.cancellation_reason", "car_orders.created_at", "car_orders.updated_at",
        "users.name as customer_name", "users.login", "users.email"
      )
      .orderBy("car_orders.created_at", "desc")
      .orderBy("car_orders.id", "desc");
    if (status !== "all") query.where("car_orders.status", status);
    res.json(await query);
  } catch (error) {
    console.error("Ошибка загрузки заявок на покупку:", error);
    res.status(500).json({ error: "Не удалось загрузить заявки на покупку" });
  }
});

router.patch("/orders/:id", async (req, res) => {
  const orderId = Number(req.params.id);
  const status = req.body?.status;
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  if (!Number.isSafeInteger(orderId) || orderId < 1 || !["confirmed", "cancelled"].includes(status)) {
    return res.status(400).json({ error: "Укажите корректную заявку и новый статус" });
  }
  if (status === "cancelled" && (reason.length < 5 || reason.length > 500)) {
    return res.status(400).json({ error: "Укажите причину отмены от 5 до 500 символов" });
  }

  try {
    const result = await db.transaction(async (trx) => {
      const order = await trx("car_orders")
        .select("id", "user_id", "car_id", "purchase_price", "status")
        .where({ id: orderId })
        .forUpdate()
        .first();
      if (!order) return { error: "Заявка не найдена", statusCode: 404 };
      if (order.status !== "new") {
        return { error: "Изменить можно только новую заявку", statusCode: 409 };
      }

      if (status === "confirmed") {
        if (!order.car_id) return { error: "Автомобиль больше недоступен для оформления продажи", statusCode: 409 };
        const car = await trx("cars").select("id", "is_available")
          .where({ id: order.car_id }).forUpdate().first();
        if (!car) return { error: "Автомобиль не найден", statusCode: 409 };
        const existingPurchase = await trx("purchases").select("id").where({ car_id: order.car_id }).first();
        if (existingPurchase) return { error: "Для автомобиля уже зарегистрирована продажа", statusCode: 409 };

        await trx("purchases").insert({
          user_id: order.user_id,
          car_id: order.car_id,
          purchase_price: order.purchase_price
        });
        await trx("cars").where({ id: order.car_id }).update({ is_available: false });
        await trx("car_orders").where({ id: order.id }).update({ status: "confirmed", updated_at: trx.fn.now() });
        return { id: order.id, status };
      }

      await trx("car_orders").where({ id: order.id }).update({
        status: "cancelled",
        cancellation_reason: reason,
        updated_at: trx.fn.now()
      });
      if (order.car_id) {
        const sale = await trx("purchases").select("id").where({ car_id: order.car_id }).first();
        if (!sale) await trx("cars").where({ id: order.car_id }).update({ is_available: true });
      }
      return { id: order.id, status, cancellation_reason: reason };
    });

    if (result.error) return res.status(result.statusCode).json({ error: result.error });
    res.json(result);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Продажа этого автомобиля уже зарегистрирована" });
    console.error("Ошибка изменения заявки на покупку:", error);
    res.status(500).json({ error: "Не удалось изменить заявку на покупку" });
  }
});

module.exports = router;
