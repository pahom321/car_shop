import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api/axios";
import { imageUrl } from "../api/imageUrl";
import { useAuth } from "../auth/AuthContext";

const ACCOUNT_ORDERS_PAGE_SIZE = 6;

function getPasswordValidationError(password) {
  if (password.length < 6 || password.length > 128) {
    return "Пароль должен содержать от 6 до 128 символов";
  }
  return "";
}

function PurchaseCard({ purchase, onReviewSubmitted }) {
  const [form, setForm] = useState({ rating: "5", title: "", body: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);

  async function submitReview(event) {
    event.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const { data } = await api.post("/account/reviews", {
        purchase_id: purchase.id,
        ...form,
        rating: Number(form.rating)
      });
      onReviewSubmitted(purchase.id, data);
    } catch (requestError) {
      setMessage(requestError.response?.data?.error || "Не удалось отправить отзыв.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className="purchase-card">
      {purchase.image_url && <img src={imageUrl(purchase.image_url)} alt={`${purchase.brand_name} ${purchase.car_name}`} />}
      <div className="purchase-info">
        <p className="label">ПОКУПКА ОТ {new Date(purchase.sold_at).toLocaleDateString("ru-RU")}</p>
        <h3>{purchase.brand_name} {purchase.car_name}</h3>
        <p>{Number(purchase.purchase_price).toLocaleString("ru-RU")} ₽</p>
        {purchase.review_id ? (
          <p className="review-state">{purchase.review_status === "approved" ? "Ваш отзыв опубликован" : "Ваш отзыв ожидает модерации"}</p>
        ) : (
          <form className="purchase-review-form" onSubmit={submitReview}>
            <label>Оценка
              <select value={form.rating} onChange={(event) => setForm({ ...form, rating: event.target.value })}>
                {[5, 4, 3, 2, 1].map((rating) => <option value={rating} key={rating}>{rating} из 5</option>)}
              </select>
            </label>
            <label>Заголовок
              <input required maxLength="120" value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} />
            </label>
            <label>Ваш отзыв
              <textarea required minLength="20" maxLength="3000" rows="4" value={form.body} onChange={(event) => setForm({ ...form, body: event.target.value })} placeholder="Расскажите о покупке и автомобиле" />
            </label>
            <button className="button button-blue" disabled={busy}>{busy ? "Отправляем..." : "Отправить на модерацию"} <span>↗</span></button>
            {message && <p className="form-message" role="status">{message}</p>}
          </form>
        )}
      </div>
    </article>
  );
}

export default function Account() {
  const { user, loading, error: authError, login, register, logout } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const [mode, setMode] = useState(searchParams.get("mode") === "register" ? "register" : "login");
  const [form, setForm] = useState({
    name: "", surname: "", patronymic: "", login: "", email: "",
    password: "", password_repeat: "", rulesAccepted: false
  });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [purchases, setPurchases] = useState([]);
  const [purchasesTotal, setPurchasesTotal] = useState(0);
  const [purchasesPage, setPurchasesPage] = useState(1);
  const [purchasesTotalPages, setPurchasesTotalPages] = useState(0);
  const [purchasesLoading, setPurchasesLoading] = useState(false);
  const [purchasesError, setPurchasesError] = useState("");
  const [orders, setOrders] = useState([]);
  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState("");
  const [cancellingOrderId, setCancellingOrderId] = useState(null);

  useEffect(() => {
    if (searchParams.get("mode") === "register") setMode("register");
  }, [searchParams]);

  useEffect(() => {
    if (!user) {
      setPurchases([]);
      setPurchasesTotal(0);
      setPurchasesTotalPages(0);
      setPurchasesPage(1);
      return;
    }
    const controller = new AbortController();
    setPurchasesLoading(true);
    api.get("/account/purchases", {
      params: { page: purchasesPage, limit: 6 },
      signal: controller.signal
    })
      .then(({ data }) => {
        setPurchases(data.purchases);
        setPurchasesTotal(data.total);
        setPurchasesTotalPages(data.totalPages);
        setPurchasesPage(data.page);
        setPurchasesError("");
      })
      .catch((requestError) => {
        if (requestError.code !== "ERR_CANCELED") {
          setPurchasesError(requestError.response?.data?.error || "Не удалось загрузить историю покупок.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setPurchasesLoading(false);
      });

    return () => controller.abort();
  }, [user?.id, purchasesPage]);

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setOrdersPage(1);
      setOrdersError("");
      return;
    }

    const controller = new AbortController();
    setOrdersLoading(true);
    api.get("/orders", { signal: controller.signal })
      .then(({ data }) => {
        setOrders(data);
        setOrdersPage(1);
        setOrdersError("");
      })
      .catch((requestError) => {
        if (requestError.code !== "ERR_CANCELED") {
          setOrdersError(requestError.response?.data?.error || "Не удалось загрузить заявки на покупку.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setOrdersLoading(false);
      });

    return () => controller.abort();
  }, [user?.id]);

  async function submit(event) {
    event.preventDefault();
    if (mode === "register") {
      const passwordError = getPasswordValidationError(form.password);
      if (passwordError) {
        setMessage(passwordError);
        return;
      }
      if (form.password !== form.password_repeat) {
        setMessage("Пароли не совпадают.");
        return;
      }
      if (!form.rulesAccepted) {
        setMessage("Подтвердите согласие с правилами регистрации.");
        return;
      }
    }
    setBusy(true);
    setMessage("");
    try {
      if (mode === "register") await register(form);
      else await login({ login: form.login, password: form.password });
    } catch (requestError) {
      setMessage(requestError.response?.data?.error || "Не удалось выполнить запрос. Проверьте соединение с сервером.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setMessage("");
    try {
      await logout();
    } catch (requestError) {
      setMessage(requestError.response?.data?.error || "Не удалось выйти из аккаунта.");
    }
  }

  async function cancelOrder(orderId) {
    setCancellingOrderId(orderId);
    setMessage("");
    try {
      await api.post(`/orders/${orderId}/cancel`);
      setOrders((current) => current.map((order) => order.id === orderId
        ? { ...order, status: "cancelled", cancellation_reason: "Отменено покупателем" }
        : order));
    } catch (requestError) {
      setOrdersError(requestError.response?.data?.error || "Не удалось отменить заявку.");
    } finally {
      setCancellingOrderId(null);
    }
  }

  if (loading) return <section className="account-page"><p className="empty-note">Загружаем аккаунт...</p></section>;

  const ordersTotalPages = Math.ceil(orders.length / ACCOUNT_ORDERS_PAGE_SIZE);
  const safeOrdersPage = Math.min(ordersPage, Math.max(ordersTotalPages, 1));
  const visibleOrders = orders.slice(
    (safeOrdersPage - 1) * ACCOUNT_ORDERS_PAGE_SIZE,
    safeOrdersPage * ACCOUNT_ORDERS_PAGE_SIZE
  );

  if (user) {
    return (
      <section className="account-page account-page-profile">
        <div className="account-profile">
          <div className="account-card">
            <p className="label">ЛИЧНЫЙ КАБИНЕТ</p>
            <h1>Здравствуйте, <span>{user.name}</span></h1>
            <p className="account-email">{user.email}</p>
            <p>{user.role === "admin" ? "Аккаунт администратора" : "Заявки на покупку, история приобретений и отзывы."}</p>
            {user.role === "admin" && <Link className="button button-blue" to="/admin">Открыть админ-панель <span>↗</span></Link>}
            <button className="button account-logout" type="button" onClick={signOut}>Выйти из аккаунта</button>
            {message && <p className="form-message" role="status">{message}</p>}
          </div>
          <section className="purchase-history">
            <div className="section-head">
              <div><p className="label">МОИ ОБРАЩЕНИЯ</p><h2>Заявки на покупку</h2></div>
              <span className="admin-list-count">{orders.length} всего</span>
            </div>
            {ordersLoading && <p className="empty-note">Загружаем заявки...</p>}
            {ordersError && <p className="error-message" role="alert">{ordersError}</p>}
            {!ordersLoading && !ordersError && orders.length === 0 && (
              <p className="empty-note">У вас пока нет заявок на покупку автомобиля.</p>
            )}
            <div className="account-orders">
              {visibleOrders.map((order) => (
                <article className="account-order" key={order.id}>
                  <div>
                    <strong>{order.brand_name} {order.car_name} · {order.car_year}</strong>
                    <p>{Number(order.purchase_price).toLocaleString("ru-RU")} ₽ · {new Date(order.created_at).toLocaleDateString("ru-RU")}</p>
                    {order.cancellation_reason && <small>Причина отмены: {order.cancellation_reason}</small>}
                  </div>
                  <div className="account-order-actions">
                    <span className={`order-status order-status-${order.status}`}>
                      {{ new: "Новая", confirmed: "Подтверждена", cancelled: "Отменена" }[order.status] || order.status}
                    </span>
                    {order.status === "new" && (
                      <button
                        className="admin-action"
                        type="button"
                        disabled={cancellingOrderId === order.id}
                        onClick={() => cancelOrder(order.id)}
                      >
                        {cancellingOrderId === order.id ? "Отменяем..." : "Отменить"}
                      </button>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {ordersTotalPages > 1 && (
              <nav className="catalog-pagination" aria-label="Страницы заявок на покупку">
                <button type="button" disabled={safeOrdersPage <= 1} onClick={() => setOrdersPage(safeOrdersPage - 1)}>← Назад</button>
                <span className="admin-page-summary">Страница {safeOrdersPage} из {ordersTotalPages}</span>
                <button type="button" disabled={safeOrdersPage >= ordersTotalPages} onClick={() => setOrdersPage(safeOrdersPage + 1)}>Дальше →</button>
              </nav>
            )}
          </section>
          <section className="purchase-history">
            <div className="section-head">
              <div><p className="label">МОЙ ГАРАЖ</p><h2>История покупок</h2></div>
              <span className="admin-list-count">{purchasesTotal} всего</span>
            </div>
            {purchasesLoading && <p className="empty-note">Загружаем историю покупок...</p>}
            {purchasesError && <p className="error-message">{purchasesError}</p>}
            {!purchasesLoading && !purchasesError && purchasesTotal === 0 && (
              <p className="empty-note">Пока покупок нет. После подтверждения заявки автомобиль появится в истории, и вы сможете оставить отзыв.</p>
            )}
            {purchases.map((purchase) => (
              <PurchaseCard
                key={purchase.id}
                purchase={purchase}
                onReviewSubmitted={(purchaseId, review) => setPurchases((current) => current.map((item) => (
                  item.id === purchaseId ? { ...item, review_id: review.id, review_status: review.status } : item
                )))}
              />
            ))}
            {!purchasesError && purchasesTotalPages > 1 && (
              <nav className="catalog-pagination" aria-label="Страницы истории покупок">
                <button type="button" disabled={purchasesPage <= 1} onClick={() => setPurchasesPage((page) => page - 1)}>← Назад</button>
                <span className="admin-page-summary">Страница {purchasesPage} из {purchasesTotalPages}</span>
                <button type="button" disabled={purchasesPage >= purchasesTotalPages} onClick={() => setPurchasesPage((page) => page + 1)}>Дальше →</button>
              </nav>
            )}
          </section>
        </div>
      </section>
    );
  }

  return (
    <section className="account-page">
      <form className="account-card" onSubmit={submit}>
        <p className="label">АККАУНТ MOTIVE</p>
        <h1>{mode === "login" ? "С возвращением." : "Создать аккаунт."}</h1>
        {mode === "register" && (
          <>
            <label>Имя
              <input required minLength="2" maxLength="30" pattern="[А-Яа-яЁё -]+" title="Используйте кириллицу, пробелы или дефисы" autoComplete="given-name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
            </label>
            <label>Фамилия
              <input required minLength="2" maxLength="30" pattern="[А-Яа-яЁё -]+" title="Используйте кириллицу, пробелы или дефисы" autoComplete="family-name" value={form.surname} onChange={(event) => setForm({ ...form, surname: event.target.value })} />
            </label>
            <label>Отчество <span>(необязательно)</span>
              <input maxLength="30" pattern="[А-Яа-яЁё -]*" title="Используйте кириллицу, пробелы или дефисы" autoComplete="additional-name" value={form.patronymic} onChange={(event) => setForm({ ...form, patronymic: event.target.value })} />
            </label>
            <label>Логин
              <input required minLength="3" maxLength="30" pattern="[A-Za-z0-9-]+" title="Латинские буквы, цифры и дефис; от 3 до 30 символов" autoComplete="username" value={form.login} onChange={(event) => setForm({ ...form, login: event.target.value })} />
            </label>
          </>
        )}
        <label>{mode === "register" ? "Электронная почта" : "Логин или email"}
          <input
            required
            type={mode === "register" ? "email" : "text"}
            maxLength="254"
            autoComplete={mode === "register" ? "email" : "username"}
            value={mode === "register" ? form.email : form.login}
            onChange={(event) => setForm(mode === "register"
              ? { ...form, email: event.target.value }
              : { ...form, login: event.target.value })}
          />
        </label>
        <label>Пароль
          <input required type="password" minLength={mode === "register" ? 6 : undefined} maxLength="128" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        </label>
        {mode === "register" && (
          <>
            <label>Повторите пароль
              <input required type="password" minLength="6" maxLength="128" autoComplete="new-password" value={form.password_repeat} onChange={(event) => setForm({ ...form, password_repeat: event.target.value })} />
            </label>
            <label className="rules-consent">
              <input required type="checkbox" checked={form.rulesAccepted} onChange={(event) => setForm({ ...form, rulesAccepted: event.target.checked })} />
              Согласен с правилами регистрации
            </label>
          </>
        )}
        <button className="button button-blue" disabled={busy}>
          {busy ? "Подождите..." : mode === "login" ? "Войти" : "Зарегистрироваться"} <span>↗</span>
        </button>
        <button className="account-switch" type="button" onClick={() => {
          const nextMode = mode === "login" ? "register" : "login";
          setMode(nextMode);
          setSearchParams(nextMode === "register" ? { mode: "register" } : {});
          setMessage("");
        }}>
          {mode === "login" ? "Ещё нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти"}
        </button>
        {(message || authError) && <p className="form-message" role="status">{message || authError}</p>}
      </form>
    </section>
  );
}
