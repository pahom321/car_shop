const { hashPassword, getPasswordValidationError } = require("../auth/passwords");

const cars = [
  { brand: "Toyota", name: "Camry 2.5", price: 3250000, year: 2022, mileage: 28400, fuel: "Бензин", transmission: "Автомат", image_url: "/images/cars/toyota-camry-2022.jpg", description: "Комфортный седан с проверенной историей и полным комплектом документов.", body_type: "Седан", engine_volume: 2.5, engine_power: 200, drive_type: "Передний", color: "Черный", owners_count: 2 },
  { brand: "BMW", name: "320i", price: 4190000, year: 2023, mileage: 15300, fuel: "Бензин", transmission: "Автомат", image_url: "/images/cars/bmw-320i-2023.jpg", description: "Динамичный седан в отличном техническом состоянии.", body_type: "Седан", engine_volume: 2, engine_power: 184, drive_type: "Задний", color: "Белый", owners_count: 1 },
  { brand: "Audi", name: "Q5 45 TFSI", price: 5680000, year: 2023, mileage: 19200, fuel: "Бензин", transmission: "Робот", image_url: "/images/cars/audi-q5-2023.jpg", description: "Практичный городской кроссовер с полным приводом.", body_type: "Кроссовер", engine_volume: 2, engine_power: 249, drive_type: "Полный", color: "Синий", owners_count: 1 },
  { brand: "Mercedes-Benz", name: "E 200", price: 6450000, year: 2022, mileage: 25100, fuel: "Бензин", transmission: "Автомат", image_url: "/images/cars/mercedes-e200-2022.jpg", description: "Бизнес-седан с прозрачной сервисной историей.", body_type: "Седан", engine_volume: 2, engine_power: 197, drive_type: "Задний", color: "Черный", owners_count: 2 },
  { brand: "Volkswagen", name: "Tiguan 2.0", price: 3780000, year: 2022, mileage: 31700, fuel: "Бензин", transmission: "Робот", image_url: "/images/cars/volkswagen-tiguan-2022.jpg", description: "Вместительный кроссовер для города и путешествий.", body_type: "Кроссовер", engine_volume: 2, engine_power: 220, drive_type: "Полный", color: "Серый", owners_count: 1 },
  { brand: "Lexus", name: "RX 350", price: 7290000, year: 2023, mileage: 12600, fuel: "Бензин", transmission: "Автомат", image_url: "/images/cars/lexus-rx-350-2023.jpg", description: "Комфортный премиальный кроссовер после диагностики.", body_type: "Кроссовер", engine_volume: 3.5, engine_power: 300, drive_type: "Полный", color: "Белый", owners_count: 1 },
  { brand: "Kia", name: "K5 2.5", price: 2940000, year: 2022, mileage: 22100, fuel: "Бензин", transmission: "Автомат", image_url: "/images/cars/kia-k5-2022.jpg", description: "Просторный седан с выразительным дизайном и комфортным салоном.", body_type: "Седан", engine_volume: 2.5, engine_power: 194, drive_type: "Передний", color: "Серебристый", owners_count: 1 },
  { brand: "Hyundai", name: "Tucson 2.0", price: 3190000, year: 2022, mileage: 26800, fuel: "Бензин", transmission: "Автомат", image_url: "/images/cars/hyundai-tucson-2022.jpg", description: "Универсальный кроссовер с удобной посадкой и полным приводом.", body_type: "Кроссовер", engine_volume: 2, engine_power: 150, drive_type: "Полный", color: "Зеленый", owners_count: 2 },
  { brand: "Mazda", name: "CX-5 2.5", price: 3560000, year: 2021, mileage: 34700, fuel: "Бензин", transmission: "Автомат", image_url: "/images/cars/mazda-cx-5-2021.jpg", description: "Маневренный кроссовер с атмосферным двигателем и полным приводом.", body_type: "Кроссовер", engine_volume: 2.5, engine_power: 194, drive_type: "Полный", color: "Красный", owners_count: 2 },
  { brand: "Skoda", name: "Octavia 1.4", price: 2470000, year: 2022, mileage: 30200, fuel: "Бензин", transmission: "Робот", image_url: "/images/cars/skoda-octavia-2022.jpg", description: "Практичный лифтбек с вместительным багажником и экономичным двигателем.", body_type: "Лифтбек", engine_volume: 1.4, engine_power: 150, drive_type: "Передний", color: "Серый", owners_count: 1 },
  { brand: "Volvo", name: "XC60 B5", price: 6150000, year: 2022, mileage: 24600, fuel: "Бензин", transmission: "Автомат", image_url: "/images/cars/volvo-xc60-2022.jpg", description: "Комфортный семейный кроссовер с полным приводом и современными системами безопасности.", body_type: "Кроссовер", engine_volume: 2, engine_power: 249, drive_type: "Полный", color: "Черный", owners_count: 1 },
  { brand: "Subaru", name: "Forester 2.5", price: 3890000, year: 2022, mileage: 19300, fuel: "Бензин", transmission: "Вариатор", image_url: "/images/cars/subaru-forester-2022.jpg", description: "Практичный кроссовер с оппозитным двигателем и постоянным полным приводом.", body_type: "Кроссовер", engine_volume: 2.5, engine_power: 185, drive_type: "Полный", color: "Синий", owners_count: 1 }
];

exports.seed = async (knex) => {
  if (process.env.ADMIN_EMAIL || process.env.ADMIN_PASSWORD) {
    const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const password = process.env.ADMIN_PASSWORD;
    if (!email) throw new Error("Для создания администратора задайте ADMIN_EMAIL.");
    const passwordError = getPasswordValidationError(password);
    if (passwordError) throw new Error(`Ненадёжный ADMIN_PASSWORD: ${passwordError}.`);

    const passwordHash = await hashPassword(password);
    await knex("users")
      .insert({ name: "Администратор", login: "admin", email, password_hash: passwordHash, role: "admin" })
      .onConflict("email")
      .merge({ password_hash: passwordHash, role: "admin" });
    console.log(`Создан/обновлён аккаунт администратора: ${email}`);
  } else {
    console.log("Администратор пропущен: задайте ADMIN_EMAIL и ADMIN_PASSWORD в server/.env и повторите seed.");
  }

  for (const car of cars) {
    await knex("vehicle_categories")
      .insert({ name: car.body_type })
      .onConflict("name")
      .ignore();
    const [brand] = await knex("brands")
      .insert({ name: car.brand })
      .onConflict("name")
      .merge()
      .returning("id");
    const brandId = brand.id || brand;
    await knex("cars")
      .insert({
        brand_id: brandId,
        name: car.name,
        price: car.price,
        year: car.year,
        mileage: car.mileage,
        fuel: car.fuel,
        transmission: car.transmission,
        image_url: car.image_url,
        description: car.description,
        body_type: car.body_type,
        engine_volume: car.engine_volume,
        engine_power: car.engine_power,
        drive_type: car.drive_type,
        color: car.color,
        owners_count: car.owners_count
      })
      .onConflict(["brand_id", "name", "year"])
      .merge();
  }
};
