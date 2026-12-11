import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/axios";
import { imageUrl } from "../api/imageUrl";
import { useAuth } from "../auth/AuthContext";

function getPasswordValidationError(password) {
  if (password.length < 12 || password.length > 128) {
    return "Пароль должен содержать от 12 до 128 символов";
  }
  if (
    !/\p{Ll}/u.test(password) ||
    !/\p{Lu}/u.test(password) ||
    !/\p{N}/u.test(password) ||
    !/[^\p{L}\p{N}]/u.test(password)
  ) {
    return "Добавьте в пароль заглавную и строчную букву, цифру и специальный символ";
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
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [purchases, setPurchases] = useState([]);
  const [purchasesTotal, setPurchasesTotal] = useState(0);
  const [purchasesPage, setPurchasesPage] = useState(1);
  const [purchasesTotalPages, setPurchasesTotalPages] = useState(0);
  const [purchasesLoading, setPurchasesLoading] = useState(false);
  const [purchasesError, setPurchasesError] = useState("");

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

  async function submit(event) {
    event.preventDefault();
    if (mode === "register") {
      const passwordError = getPasswordValidationError(form.password);
      if (passwordError) {
        setMessage(passwordError);
        return;
      }
    }
    setBusy(true);
    setMessage("");
    try {
      if (mode === "register") await register(form);
      else await login({ email: form.email, password: form.password });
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

  if (loading) return <section className="account-page"><p className="empty-note">Загружаем аккаунт...</p></section>;

  if (user) {
    return (
      <section className="account-page account-page-profile">
        <div className="account-profile">
          <div className="account-card">
            <p className="label">ЛИЧНЫЙ КАБИНЕТ</p>
            <h1>Здравствуйте, <span>{user.name}</span></h1>
            <p className="account-email">{user.email}</p>
            <p>{user.role === "admin" ? "Аккаунт администратора" : "История покупок и отзывы на приобретённые автомобили."}</p>
            {user.role === "admin" && <Link className="button button-blue" to="/admin">Открыть админ-панель <span>↗</span></Link>}
            <button className="button account-logout" type="button" onClick={signOut}>Выйти из аккаунта</button>
            {message && <p className="form-message" role="status">{message}</p>}
          </div>
          <section className="purchase-history">
            <div className="section-head">
              <div><p className="label">МОЙ ГАРАЖ</p><h2>История покупок</h2></div>
              <span className="admin-list-count">{purchasesTotal} всего</span>
            </div>
            {purchasesLoading && <p className="empty-note">Загружаем историю покупок...</p>}
            {purchasesError && <p className="error-message">{purchasesError}</p>}
            {!purchasesLoading && !purchasesError && purchasesTotal === 0 && (
              <p className="empty-note">Пока покупок нет. После оформления продажи администратор добавит автомобиль в вашу историю, и вы сможете оставить отзыв.</p>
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
          <label>Ваше имя
            <input required minLength="2" maxLength="100" autoComplete="name" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} />
          </label>
        )}
        <label>Электронная почта
          <input required type="email" maxLength="254" autoComplete="email" value={form.email} onChange={(event) => setForm({ ...form, email: event.target.value })} />
        </label>
        <label>Пароль
          <input required type="password" minLength={mode === "register" ? 12 : 8} maxLength="128" autoComplete={mode === "login" ? "current-password" : "new-password"} value={form.password} onChange={(event) => setForm({ ...form, password: event.target.value })} />
        </label>
        {mode === "register" && <p className="form-hint password-guidance">Не менее 12 символов: заглавная и строчная буквы, цифра и специальный символ.</p>}
        <button className="button button-blue" disabled={busy}>
          {busy ? "Подождите..." : mode === "login" ? "Войти" : "Зарегистрироваться"} <span>↗</span>
        </button>
        <button className="account-switch" type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setMessage(""); }}>
          {mode === "login" ? "Ещё нет аккаунта? Зарегистрироваться" : "Уже есть аккаунт? Войти"}
        </button>
        {(message || authError) && <p className="form-message" role="status">{message || authError}</p>}
      </form>
    </section>
  );
}
