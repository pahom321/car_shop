const express = require("express");
const db = require("../config/db");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const brands = await db("brands").select("id", "name").orderBy("name");
    res.json(brands);
  } catch (error) {
    console.error("Ошибка загрузки марок:", error);
    res.status(500).json({ error: "Не удалось загрузить марки" });
  }
});

module.exports = router;
