import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/axios";
import { imageUrl } from "../api/imageUrl";

const slides = [
  {
    image: "/images/cars/toyota-camry-2022.jpg",
    alt: "Toyota Camry в автосалоне MOTIVE",
    title: <>Ваш следующий<br /><span>автомобиль</span><br />уже здесь.</>,
    description: "Новые автомобили и автомобили с пробегом — с понятными характеристиками, состоянием и ценой.",
    note: "Проверенные автомобили в наличии"
  },
  {
    image: "/images/cars/hyundai-tucson-2022.jpg",
    alt: "Hyundai Tucson в автосалоне MOTIVE",
    title: <>Комфорт для<br /><span>каждой дороги</span><br />рядом.</>,
    description: "Сравните характеристики и выберите автомобиль для города, семьи и путешествий.",
    note: "Подбор под ваши задачи"
  },
  {
    image: "/images/cars/bmw-320i-2023.jpg",
    alt: "BMW 320i в автосалоне MOTIVE",
    title: <>Выбирайте<br /><span>уверенно</span><br />с MOTIVE.</>,
    description: "Проверенная информация, прозрачная цена и помощь менеджера на каждом этапе покупки.",
    note: "Понятная покупка без лишних вопросов"
  }
];

export default function Home() {
  const [cars, setCars] = useState([]);
  const [carsError, setCarsError] = useState("");
  const [activeSlide, setActiveSlide] = useState(0);

  useEffect(() => {
    api.get("/cars", { params: { page: 1, limit: 3 } })
      .then(({ data }) => setCars(data.cars))
      .catch((requestError) => {
        setCarsError(requestError.response?.data?.error || "Не удалось загрузить автомобили.");
      });
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 6000);
    return () => window.clearInterval(timer);
  }, []);

  const slide = slides[activeSlide];

  return (
    <>
      <section className="home-hero">
        <div className="hero-copy" aria-live="polite">
          <p className="label">MOTIVE · АВТОМОБИЛИ С ПРОБЕГОМ И БЕЗ</p>
          <h1>{slide.title}</h1>
          <p className="hero-description">{slide.description}</p>
          <Link className="button button-yellow" to="/catalog">Выбрать автомобиль <span>↗</span></Link>
          <div className="hero-note"><strong>{String(activeSlide + 1).padStart(2, "0")} / 03</strong><span>{slide.note}</span></div>
        </div>
        <div className="hero-picture" role="group" aria-label="Слайдер автомобилей">
          <img src={slide.image} alt={slide.alt} />
          <div className="hero-carousel-controls">
            <button type="button" aria-label="Предыдущий слайд" onClick={() => setActiveSlide((activeSlide + slides.length - 1) % slides.length)}>←</button>
            <div className="hero-carousel-dots" aria-label="Выбрать слайд">
              {slides.map((item, index) => (
                <button
                  type="button"
                  key={item.image}
                  className={index === activeSlide ? "active" : ""}
                  aria-label={`Слайд ${index + 1}`}
                  aria-pressed={index === activeSlide}
                  onClick={() => setActiveSlide(index)}
                />
              ))}
            </div>
            <button type="button" aria-label="Следующий слайд" onClick={() => setActiveSlide((activeSlide + 1) % slides.length)}>→</button>
          </div>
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
                <img src={imageUrl(car.image_url, slides[index % slides.length].image)} alt={`${car.brand_name} ${car.name}`} />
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
          {carsError && <p className="error-message" role="alert">{carsError}</p>}
          {cars.length === 0 && !carsError && <p className="empty-note">Автомобили появятся здесь после подключения базы данных.</p>}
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
