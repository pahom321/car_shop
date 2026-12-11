const express = require("express");
const fs = require("node:fs");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const multer = require("multer");
const { requireAuth, requireAdmin } = require("../auth/middleware");

const router = express.Router();
const uploadDirectory = path.resolve(__dirname, "..", "uploads");
const imageTypes = {
  "image/jpeg": { extension: ".jpg", signature: (bytes) => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff },
  "image/png": { extension: ".png", signature: (bytes) => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) },
  "image/webp": { extension: ".webp", signature: (bytes) => bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP" }
};

fs.mkdirSync(uploadDirectory, { recursive: true });

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadDirectory,
    filename: (_req, file, callback) => callback(null, `${randomUUID()}${imageTypes[file.mimetype]?.extension || ".upload"}`)
  }),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!imageTypes[file.mimetype]) return callback(new Error("Поддерживаются только изображения JPEG, PNG и WebP"));
    callback(null, true);
  }
});

router.post("/", requireAuth, requireAdmin, (req, res, next) => {
  upload.single("image")(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      const message = error.code === "LIMIT_FILE_SIZE"
        ? "Размер изображения не должен превышать 8 МБ"
        : "Не удалось загрузить изображение";
      return res.status(400).json({ error: message });
    }
    return res.status(400).json({ error: error.message });
  });
}, async (req, res) => {
  if (!req.file) return res.status(400).json({ error: "Выберите файл изображения" });

  try {
    const file = await fs.promises.open(req.file.path, "r");
    const header = Buffer.alloc(12);
    try {
      await file.read(header, 0, header.length, 0);
    } finally {
      await file.close();
    }

    if (!imageTypes[req.file.mimetype].signature(header)) {
      await fs.promises.unlink(req.file.path);
      return res.status(400).json({ error: "Содержимое файла не соответствует формату изображения" });
    }

    res.status(201).json({ url: `/uploads/${req.file.filename}` });
  } catch (error) {
    try {
      await fs.promises.unlink(req.file.path);
    } catch (cleanupError) {
      if (cleanupError.code !== "ENOENT") console.error("Ошибка очистки загруженного файла:", cleanupError);
    }
    console.error("Ошибка сохранения изображения:", error);
    res.status(500).json({ error: "Не удалось сохранить изображение" });
  }
});

module.exports = { router, uploadDirectory };
