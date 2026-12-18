require("dotenv").config();
const express = require("express");
const cors = require("cors");
const cars = require("./routes/cars");
const brands = require("./routes/brands");
const requests = require("./routes/requests");
const auth = require("./routes/auth");
const admin = require("./routes/admin");
const account = require("./routes/account");
const orders = require("./routes/orders");
const reviews = require("./routes/reviews");
const { router: uploads, uploadDirectory } = require("./routes/uploads");

const app = express();
const allowedOrigins = new Set([process.env.CLIENT_URL || "http://localhost:3000"]);
if (process.env.NODE_ENV !== "production") {
  allowedOrigins.add("http://localhost:3000");
  allowedOrigins.add("http://127.0.0.1:3000");
  allowedOrigins.add("http://localhost:5173");
  allowedOrigins.add("http://localhost:5174");
}
app.use(cors({
  origin: (origin, callback) => callback(null, !origin || allowedOrigins.has(origin)),
  credentials: true
}));
app.use(express.json());
app.use("/uploads", express.static(uploadDirectory, {
  index: false,
  setHeaders: (res) => res.setHeader("X-Content-Type-Options", "nosniff")
}));
app.use("/api/auth", auth);
app.use("/api/admin", admin);
app.use("/api/admin/uploads", uploads);
app.use("/api/account", account);
app.use("/api/orders", orders);
app.use("/api/reviews", reviews);
app.use("/api/cars", cars);
app.use("/api/brands", brands);
app.use("/api/requests", requests);

const port = process.env.PORT || 4200;
app.listen(port, (error) => {
  if (error) {
    console.error("Не удалось запустить сервер:", error);
    process.exitCode = 1;
    return;
  }
  console.log(`Сервер запущен на http://localhost:${port}`);
});
