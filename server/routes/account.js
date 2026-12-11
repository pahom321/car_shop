const express = require("express");
const db = require("../config/db");
const { requireAuth } = require("../auth/middleware");

const router = express.Router();
const PAGE_SIZE_MAX = 6;
router.use(requireAuth);

router.get("/purchases", async (req, res) => {
  const rawPage = req.query.page ?? "1";
  const rawLimit = req.query.limit ?? String(PAGE_SIZE_MAX);
  if (
    typeof rawPage !== "string" || !/^\d+$/.test(rawPage) ||
    Number(rawPage) < 1 || Number(rawPage) > 100000
  ) {
    return res.status(400).json({ error: "Номер страницы должен быть положительным целым числом" });
  }
  if (
    typeof rawLimit !== "string" || !/^\d+$/.test(rawLimit) ||
    Number(rawLimit) < 1 || Number(rawLimit) > PAGE_SIZE_MAX
  ) {
    return res.status(400).json({ error: `На странице можно показывать от 1 до ${PAGE_SIZE_MAX} покупок` });
  }

  const limit = Number(rawLimit);
  const requestedPage = Number(rawPage);
  try {
    const userPurchases = () => db("purchases")
      .join("cars", "purchases.car_id", "cars.id")
      .join("brands", "cars.brand_id", "brands.id")
      .leftJoin("reviews", "reviews.purchase_id", "purchases.id")
      .where("purchases.user_id", req.user.id);
    const countResult = await userPurchases().count({ count: "purchases.id" }).first();
    const total = Number(countResult.count);
    const totalPages = Math.ceil(total / limit);
    const page = Math.min(requestedPage, Math.max(totalPages, 1));
    const purchases = await userPurchases()
      .select(
        "purchases.id", "purchases.purchase_price", "purchases.sold_at",
        "cars.id as car_id", "cars.name as car_name", "cars.year", "cars.image_url",
        "brands.name as brand_name", "reviews.id as review_id", "reviews.status as review_status"
      )
      .orderBy("purchases.sold_at", "desc")
      .orderBy("purchases.id", "desc")
      .limit(limit)
      .offset((page - 1) * limit);
    res.json({ purchases, total, page, totalPages, limit });
  } catch (error) {
    console.error("Ошибка загрузки истории покупок:", error);
    res.status(500).json({ error: "Не удалось загрузить историю покупок" });
  }
});

router.post("/reviews", async (req, res) => {
  const purchaseId = Number(req.body.purchase_id);
  const rating = Number(req.body.rating);
  const title = typeof req.body.title === "string" ? req.body.title.trim() : "";
  const body = typeof req.body.body === "string" ? req.body.body.trim() : "";

  if (!Number.isInteger(purchaseId) || purchaseId < 1) {
    return res.status(400).json({ error: "Выберите покупку для отзыва" });
  }
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return res.status(400).json({ error: "Оценка должна быть от 1 до 5" });
  }
  if (!title || title.length > 120 || body.length < 20 || body.length > 3000) {
    return res.status(400).json({ error: "Укажите заголовок и текст от 20 до 3000 символов" });
  }

  try {
    const purchase = await db("purchases")
      .select("id")
      .where({ id: purchaseId, user_id: req.user.id })
      .first();
    if (!purchase) return res.status(404).json({ error: "Покупка не найдена в вашей истории" });

    const [review] = await db("reviews")
      .insert({ purchase_id: purchaseId, rating, title, body })
      .returning(["id", "purchase_id", "rating", "title", "body", "status", "created_at"]);
    res.status(201).json(review);
  } catch (error) {
    if (error.code === "23505") return res.status(409).json({ error: "Для этой покупки отзыв уже отправлен" });
    console.error("Ошибка отправки отзыва:", error);
    res.status(500).json({ error: "Не удалось отправить отзыв" });
  }
});

module.exports = router;
