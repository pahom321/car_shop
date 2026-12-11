const express = require("express");
const db = require("../config/db");

const router = express.Router();
const PAGE_SIZE_MAX = 6;

router.get("/", async (req, res) => {
  const rawPage = req.query.page ?? "1";
  const rawLimit = req.query.limit ?? String(PAGE_SIZE_MAX);
  const search = req.query.search ?? "";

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
    return res.status(400).json({ error: `На странице можно показывать от 1 до ${PAGE_SIZE_MAX} отзывов` });
  }
  if (typeof search !== "string" || search.trim().length > 100) {
    return res.status(400).json({ error: "Поисковый запрос не должен превышать 100 символов" });
  }

  const limit = Number(rawLimit);
  const requestedPage = Number(rawPage);
  const normalizedSearch = search.trim().replace(/[\\%_]/g, "\\$&");
  try {
    const matchingReviews = () => {
      const query = db("reviews")
        .join("purchases", "reviews.purchase_id", "purchases.id")
        .join("users", "purchases.user_id", "users.id")
        .join("cars", "purchases.car_id", "cars.id")
        .join("brands", "cars.brand_id", "brands.id")
        .where("reviews.status", "approved");
      if (normalizedSearch) {
        const searchPattern = `%${normalizedSearch}%`;
        query.where((builder) => {
          builder.whereILike("reviews.title", searchPattern)
            .orWhereILike("reviews.body", searchPattern)
            .orWhereILike("users.name", searchPattern)
            .orWhereILike("cars.name", searchPattern)
            .orWhereILike("brands.name", searchPattern);
        });
      }
      return query;
    };

    const countResult = await matchingReviews().count({ count: "reviews.id" }).first();
    const total = Number(countResult.count);
    const totalPages = Math.ceil(total / limit);
    const page = Math.min(requestedPage, Math.max(totalPages, 1));
    const reviews = await matchingReviews()
      .select(
        "reviews.id", "reviews.rating", "reviews.title", "reviews.body", "reviews.created_at",
        "users.name as author_name", "cars.name as car_name", "brands.name as brand_name"
      )
      .orderBy("reviews.created_at", "desc")
      .orderBy("reviews.id", "desc")
      .limit(limit)
      .offset((page - 1) * limit);
    res.json({ reviews, total, page, totalPages, limit });
  } catch (error) {
    console.error("Ошибка загрузки отзывов:", error);
    res.status(500).json({ error: "Не удалось загрузить отзывы" });
  }
});

module.exports = router;
