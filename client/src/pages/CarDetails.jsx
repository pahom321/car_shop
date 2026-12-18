import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api/axios";
import { imageUrl } from "../api/imageUrl";
import { useAuth } from "../auth/AuthContext";

export default function CarDetails() {
  const { id } = useParams();
  const { user, loading: authLoading } = useAuth();
  const [car, setCar] = useState(null);
  const [error, setError] = useState("");
  const [orderPassword, setOrderPassword] = useState("");
  const [orderError, setOrderError] = useState("");
  const [orderMessage, setOrderMessage] = useState("");
  const [ordering, setOrdering] = useState(false);

  useEffect(() => {
    api.get(`/cars/${id}`)
      .then(({ data }) => setCar(data))
      .catch((requestError) => setError(requestError.response?.data?.error || "Не удалось загрузить автомобиль."));
  }, [id]);

  async function submitOrder(event) {
    event.preventDefault();
    setOrdering(true);
    setOrderError("");
    setOrderMessage("");
    try {
      await api.post("/orders", { car_id: Number(id), password: orderPassword });
      setOrderPassword("");
      setCar((current) => ({ ...current, is_available: false }));
      setOrderMessage("Заявка отправлена. Автомобиль зарезервирован до ответа менеджера.");
    } catch (requestError) {
      setOrderError(requestError.response?.data?.error || "Не удалось оформить заявку.");
    } finally {
      setOrdering(false);
    }
  }

  if (error) return <section className="catalog-page"><p className="error-message">{error}</p><Link className="text-link" to="/catalog">Вернуться в каталог</Link></section>;
  if (!car) return <section className="catalog-page"><p className="empty-note">Загружаем автомобиль...</p></section>;

  const specifications = [
    ["Год выпуска", car.year],
    ["Состояние", car.is_new ? "Новый автомобиль" : "С пробегом"],
    ["Пробег", car.is_new ? "Без пробега" : `${Number(car.mileage).toLocaleString("ru-RU")} км`],
    ["Тип кузова", car.body_type],
    ["Двигатель", `${car.engine_volume} л · ${car.engine_power} л.с.`],
    ["Топливо", car.fuel],
    ["Коробка передач", car.transmission],
    ["Привод", car.drive_type],
    ["Цвет", car.color],
    ["Владельцы", car.is_new ? "Не было" : car.owners_count]
  ];

  return (
    <section className="car-details-page">
      <Link className="text-link" to="/catalog">← Все автомобили</Link>
      <div className="car-details-layout">
        <img className="car-details-image" src={imageUrl(car.image_url)} alt={`${car.brand_name} ${car.name}`} />
        <div className="car-details-copy">
          <p className="label">{car.brand_name} · {car.year}</p>
          <h1>{car.name}</h1>
          <strong className="car-details-price">{Number(car.price).toLocaleString("ru-RU")} ₽</strong>
          <p className="car-description">{car.description || "Свяжитесь с нами, чтобы узнать подробности об автомобиле."}</p>
          {car.is_available ? (
            authLoading ? <p className="form-hint">Проверяем аккаунт...</p> : user ? (
              <form className="car-order-form" onSubmit={submitOrder}>
                <label>Для подтверждения заявки введите пароль от аккаунта
                  <input
                    required
                    type="password"
                    maxLength="128"
                    autoComplete="current-password"
                    value={orderPassword}
                    onChange={(event) => setOrderPassword(event.target.value)}
                  />
                </label>
                <button className="button button-blue" disabled={ordering}>
                  {ordering ? "Отправляем..." : "Оставить заявку на покупку"} <span>↗</span>
                </button>
                {orderError && <p className="error-message" role="alert">{orderError}</p>}
              </form>
            ) : (
              <p className="form-hint">Чтобы оставить заявку на этот автомобиль, <Link to="/account">войдите в аккаунт</Link>.</p>
            )
          ) : orderMessage ? (
            <p className="order-success" role="status">{orderMessage}</p>
          ) : (
            <span className="sold-label">Автомобиль уже зарезервирован или продан</span>
          )}
          {orderMessage && car.is_available && <p className="order-success" role="status">{orderMessage}</p>}
        </div>
      </div>
      <section className="car-specifications">
        <p className="label">ХАРАКТЕРИСТИКИ</p>
        <div className="specification-grid">
          {specifications.map(([label, value]) => (
            <div className="specification" key={label}><span>{label}</span><strong>{value || "—"}</strong></div>
          ))}
        </div>
      </section>
    </section>
  );
}
