import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/axios";
import { imageUrl } from "../api/imageUrl";

const photos = [
  "/images/cars/toyota-camry-2022.jpg",
  "/images/cars/hyundai-tucson-2022.jpg",
  "/images/cars/bmw-320i-2023.jpg"
];

export default function Home() {
  const [cars, setCars] = useState([]);

  useEffect(() => {
    api.get("/cars", { params: { page: 1, limit: 3 } })
      .then(({ data }) => setCars(data.cars))
      .catch(() => setCars([]));
  }, []);

  return (
    <>
      <section className="home-hero">
        <div className="hero-copy">
          <p className="label">MOTIVE · АВТОМОБИЛИ С ПРОБЕГОМ И БЕЗ</p>
          <h1>Ваш следующий<br /><span>автомобиль</span><br />уже здесь.</h1>
          <p className="hero-description">Новые автомобили и автомобили с пробегом — с понятными характеристиками, состоянием и ценой.</p>
          <Link className="button button-yellow" to="/catalog">Выбрать автомобиль <span>↗</span></Link>
          <div className="hero-note"><strong>01 / 03</strong><span>Проверенные автомобили в наличии</span></div>
        </div>
        <div className="hero-picture">
          <img src={photos[0]} alt="Автомобиль в автосалоне MOTIVE" />
        </div>
      </section>

      <section className="home-stock">
        <div className="section-head">
          <div><p className="label">НАШ ВЫБОР</p><h2>Автомобили в наличии</h2></div>
          <Link className="text-link" to="/catalog">Весь каталог <span>→</span></Link>
        </div>
        <div className="home-cars">
          {cars.map((car, index) => (
            <Link className="home-car" to={`/catalog/${car.id}`} key={car.id}>
              <div className="home-car-photo">
                <img src={imageUrl(car.image_url, photos[index])} alt={`${car.brand_name} ${car.name}`} />
              </div>
              <div className="home-car-info">
                <small>{car.brand_name} · {car.year} · {car.is_new ? "Новый" : car.body_type}</small>
                <h3>{car.name}</h3>
                <div className="home-car-bottom">
                  <strong>{Number(car.price).toLocaleString("ru-RU")} ₽</strong>
                  <span>{car.is_new ? "Без пробега" : `${Number(car.mileage).toLocaleString("ru-RU")} км`}</span>
                </div>
              </div>
            </Link>
          ))}
          {cars.length === 0 && <p className="empty-note">Автомобили появятся здесь после подключения базы данных.</p>}
        </div>
      </section>

      <section className="promise">
        <p className="label">ПОКУПКА БЕЗ ЛИШНИХ ВОПРОСОВ</p>
        <div className="promise-grid">
          <article><span>01</span><h3>Чистая история</h3><p>Проверяем документы и историю каждого автомобиля.</p></article>
          <article><span>02</span><h3>Честный осмотр</h3><p>Показываем состояние автомобиля до покупки.</p></article>
          <article><span>03</span><h3>Связь с менеджером</h3><p>Помогаем выбрать автомобиль под ваш запрос.</p></article>
        </div>
      </section>
    </>
  );
}
