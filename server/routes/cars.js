const express = require("express");
const db = require("../config/db");

const router = express.Router();
const PAGE_SIZE_MAX = 6;

router.get("/", async (req, res) => {
  const rawPage = req.query.page ?? "1";
  const rawLimit = req.query.limit ?? String(PAGE_SIZE_MAX);
  const search = req.query.search ?? "";
  const brand = req.query.brand ?? "";
  const rawMinPrice = req.query.minPrice ?? "";
  const rawMaxPrice = req.query.maxPrice ?? "";
  const rawMinYear = req.query.minYear ?? "";
  const rawMaxYear = req.query.maxYear ?? "";
  const condition = req.query.condition ?? "";
  const bodyType = req.query.bodyType ?? "";
  const fuel = req.query.fuel ?? "";
  const transmission = req.query.transmission ?? "";
  const sort = req.query.sort ?? "newest";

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
    return res.status(400).json({ error: `На странице можно показывать от 1 до ${PAGE_SIZE_MAX} автомобилей` });
  }
  if (typeof search !== "string" || search.trim().length > 100) {
    return res.status(400).json({ error: "Поисковый запрос не должен превышать 100 символов" });
  }
  if (typeof brand !== "string" || brand.length > 100) {
    return res.status(400).json({ error: "Некорректный фильтр марки автомобиля" });
  }

  const parseOptionalInteger = (value, min, max) => {
    if (value === "") return null;
    if (typeof value !== "string" || !/^\d+$/.test(value)) return NaN;
    const parsed = Number(value);
    return parsed >= min && parsed <= max ? parsed : NaN;
  };
  const minPrice = parseOptionalInteger(rawMinPrice, 1, 1000000000);
  const maxPrice = parseOptionalInteger(rawMaxPrice, 1, 1000000000);
  const minYear = parseOptionalInteger(rawMinYear, 1886, new Date().getFullYear());
  const maxYear = parseOptionalInteger(rawMaxYear, 1886, new Date().getFullYear());
  if (
    Number.isNaN(minPrice) || Number.isNaN(maxPrice) ||
    Number.isNaN(minYear) || Number.isNaN(maxYear) ||
    (minPrice !== null && maxPrice !== null && minPrice > maxPrice) ||
    (minYear !== null && maxYear !== null && minYear > maxYear) ||
    (condition !== "" && condition !== "new" && condition !== "used") ||
    (typeof sort !== "string" || !["newest", "year_desc", "name_asc", "price_asc", "price_desc"].includes(sort)) ||
    typeof bodyType !== "string" || bodyType.length > 40 ||
    typeof fuel !== "string" || fuel.length > 50 ||
    typeof transmission !== "string" || transmission.length > 50
  ) {
    return res.status(400).json({ error: "Проверьте диапазоны цены и года и значения фильтров" });
  }

  const limit = Number(rawLimit);
  const requestedPage = Number(rawPage);
  const normalizedSearch = search.trim().replace(/[\\%_]/g, "\\$&");
  const normalizedBrand = brand.trim().replace(/[\\%_]/g, "\\$&");
  const normalizedBodyType = bodyType.trim();
  const normalizedFuel = fuel.trim();
  const normalizedTransmission = transmission.trim();

  try {
    const filteredCars = () => {
      const query = db("cars")
        .join("brands", "cars.brand_id", "brands.id")
        .where("cars.is_available", true);
      if (normalizedSearch) {
        const searchPattern = `%${normalizedSearch}%`;
        query.where((builder) => {
          builder.whereILike("cars.name", searchPattern).orWhereILike("brands.name", searchPattern);
        });
      }
      if (normalizedBrand) query.whereILike("brands.name", `%${normalizedBrand}%`);
      if (minPrice !== null) query.where("cars.price", ">=", minPrice);
      if (maxPrice !== null) query.where("cars.price", "<=", maxPrice);
      if (minYear !== null) query.where("cars.year", ">=", minYear);
      if (maxYear !== null) query.where("cars.year", "<=", maxYear);
      if (condition === "new") query.where("cars.is_new", true);
      if (condition === "used") query.where("cars.is_new", false);
      if (normalizedBodyType) query.where("cars.body_type", normalizedBodyType);
      if (normalizedFuel) query.where("cars.fuel", normalizedFuel);
      if (normalizedTransmission) query.where("cars.transmission", normalizedTransmission);
      return query;
    };

    const countResult = await filteredCars().count({ count: "cars.id" }).first();
    const total = Number(countResult.count);
    const totalPages = Math.ceil(total / limit);
    const page = Math.min(requestedPage, Math.max(totalPages, 1));
    const carsQuery = filteredCars().select("cars.*", "brands.name as brand_name");
    if (sort === "year_desc") carsQuery.orderBy("cars.year", "desc");
    if (sort === "name_asc") carsQuery.orderBy("brands.name", "asc").orderBy("cars.name", "asc");
    if (sort === "price_asc") carsQuery.orderBy("cars.price", "asc");
    if (sort === "price_desc") carsQuery.orderBy("cars.price", "desc");
    if (sort === "newest") carsQuery.orderBy("cars.created_at", "desc");
    const cars = await carsQuery
      .orderBy("cars.id", "desc")
      .limit(limit)
      .offset((page - 1) * limit);
    res.json({ cars, total, page, totalPages, limit });
  } catch (error) {
    console.error("Ошибка загрузки автомобилей:", error);
    res.status(500).json({ error: "Не удалось загрузить автомобили" });
  }
});

router.get("/filters", async (_req, res) => {
  try {
    const [bodyTypes, fuels, transmissions] = await Promise.all([
      db("cars").where("is_available", true).distinct("body_type").orderBy("body_type").pluck("body_type"),
      db("cars").where("is_available", true).distinct("fuel").orderBy("fuel").pluck("fuel"),
      db("cars").where("is_available", true).distinct("transmission").orderBy("transmission").pluck("transmission")
    ]);
    res.json({ bodyTypes, fuels, transmissions });
  } catch (error) {
    console.error("Ошибка загрузки фильтров каталога:", error);
    res.status(500).json({ error: "Не удалось загрузить фильтры каталога" });
  }
});

router.get("/options", async (_req, res) => {
  try {
    const cars = await db("cars")
      .join("brands", "cars.brand_id", "brands.id")
      .select("cars.id", "cars.name", "cars.year", "brands.name as brand_name")
      .where("cars.is_available", true)
      .orderBy("brands.name")
      .orderBy("cars.name");
    res.json(cars);
  } catch (error) {
    console.error("Ошибка загрузки списка автомобилей:", error);
    res.status(500).json({ error: "Не удалось загрузить список автомобилей" });
  }
});

router.get("/:id", async (req, res) => {
  const carId = Number(req.params.id);
  if (!Number.isInteger(carId) || carId < 1) {
    return res.status(400).json({ error: "Некорректный идентификатор автомобиля" });
  }

  try {
    const car = await db("cars")
      .join("brands", "cars.brand_id", "brands.id")
      .select("cars.*", "brands.name as brand_name")
      .where("cars.id", carId)
      .first();
    if (!car) return res.status(404).json({ error: "Автомобиль не найден" });
    res.json(car);
  } catch (error) {
    console.error("Ошибка загрузки автомобиля:", error);
    res.status(500).json({ error: "Не удалось загрузить автомобиль" });
  }
});

module.exports = router;
