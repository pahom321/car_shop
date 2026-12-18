import { useEffect, useState } from "react";
import { api } from "../api/axios";
import { imageUrl } from "../api/imageUrl";

const emptyCar = {
  brand_name: "", name: "", price: "", year: "", mileage: "", is_new: false,
  fuel: "Бензин", transmission: "Автомат", image_url: "", description: "",
  body_type: "Седан", engine_volume: "2.0", engine_power: "150",
  drive_type: "Передний", color: "Серый", owners_count: ""
};

const statusLabels = { new: "Новая", contacted: "Связались", completed: "Завершена" };
const ADMIN_CARS_PER_PAGE = 6;
const ADMIN_PURCHASES_PER_PAGE = 6;
const ADMIN_QUEUE_PAGE_SIZE = 6;
const SALE_CAR_RESULTS_LIMIT = 6;
const vehicleOptions = {
  fuel: ["Бензин", "Дизель", "Гибрид", "Электро", "Газ", "Водород"],
  transmission: ["Автомат", "Механика", "Робот", "Вариатор"],
  drive_type: ["Передний", "Задний", "Полный"],
  color: ["Белый", "Черный", "Серый", "Серебристый", "Синий", "Красный", "Коричневый", "Зеленый", "Бежевый", "Желтый"]
};

function ChoiceField({ label, name, options, value, onChange, allowCustom = true }) {
  const isCustom = allowCustom && !options.includes(value);
  return (
    <div className="admin-choice-field">
      <label htmlFor={`car-${name}`}>{label}</label>
      <select
        id={`car-${name}`}
        value={isCustom ? "__custom" : value}
        onChange={(event) => onChange(name, event.target.value === "__custom" ? "" : event.target.value)}
      >
        {options.map((option) => <option value={option} key={option}>{option}</option>)}
        {allowCustom && <option value="__custom">Другое…</option>}
      </select>
      {isCustom && (
        <input
          required
          maxLength={name === "body_type" ? 40 : name === "drive_type" ? 30 : 50}
          aria-label={`Укажите ${label.toLowerCase()}`}
          placeholder={`Укажите ${label.toLowerCase()}`}
          value={value}
          onChange={(event) => onChange(name, event.target.value)}
        />
      )}
    </div>
  );
}

export default function Admin() {
  const [cars, setCars] = useState([]);
  const [categories, setCategories] = useState([]);
  const [categoryPage, setCategoryPage] = useState(1);
  const [categoryName, setCategoryName] = useState("");
  const [requests, setRequests] = useState([]);
  const [orders, setOrders] = useState([]);
  const [purchases, setPurchases] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [form, setForm] = useState(emptyCar);
  const [editingCarId, setEditingCarId] = useState(null);
  const [saleForm, setSaleForm] = useState({ email: "", car_id: "" });
  const [carSearch, setCarSearch] = useState("");
  const [carPage, setCarPage] = useState(1);
  const [saleCarSearch, setSaleCarSearch] = useState("");
  const [purchaseSearch, setPurchaseSearch] = useState("");
  const [purchasePage, setPurchasePage] = useState(1);
  const [reviewSearch, setReviewSearch] = useState("");
  const [reviewPage, setReviewPage] = useState(1);
  const [requestSearch, setRequestSearch] = useState("");
  const [requestPage, setRequestPage] = useState(1);
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [orderPage, setOrderPage] = useState(1);
  const [cancellingOrderId, setCancellingOrderId] = useState(null);
  const [cancellationReason, setCancellationReason] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");
  const [verificationMessage, setVerificationMessage] = useState(null);
  const [imageMode, setImageMode] = useState("url");
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [verifying, setVerifying] = useState(false);

  async function loadDashboard() {
    const [carsResponse, categoriesResponse, requestsResponse, ordersResponse, purchasesResponse, reviewsResponse] = await Promise.all([
      api.get("/admin/cars"),
      api.get("/admin/categories"),
      api.get("/admin/requests"),
      api.get("/admin/orders"),
      api.get("/admin/purchases"),
      api.get("/admin/reviews")
    ]);
    setCars(carsResponse.data);
    setCategories(categoriesResponse.data);
    setRequests(requestsResponse.data);
    setOrders(ordersResponse.data);
    setPurchases(purchasesResponse.data);
    setReviews(reviewsResponse.data);
  }

  useEffect(() => {
    loadDashboard().catch((requestError) => {
      setError(requestError.response?.data?.error || "Не удалось загрузить данные админ-панели.");
    });
  }, []);

  async function addCar(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    try {
      if (editingCarId) await api.put(`/admin/cars/${editingCarId}`, form);
      else await api.post("/admin/cars", form);
      setForm(emptyCar);
      setEditingCarId(null);
      setImageMode("url");
      setMessage(editingCarId ? "Изменения автомобиля сохранены." : "Автомобиль добавлен в каталог.");
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось добавить автомобиль.");
    } finally {
      setBusy(false);
    }
  }

  async function toggleAvailability(car) {
    setError("");
    try {
      await api.patch(`/admin/cars/${car.id}`, { is_available: !car.is_available });
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось обновить автомобиль.");
    }
  }

  function editCar(car) {
    setError("");
    setMessage("");
    setEditingCarId(car.id);
    setForm({
      brand_name: car.brand_name,
      name: car.name,
      price: String(car.price),
      year: String(car.year),
      mileage: String(car.mileage),
      is_new: car.is_new,
      fuel: car.fuel,
      transmission: car.transmission,
      image_url: car.image_url || "",
      description: car.description || "",
      body_type: car.body_type,
      engine_volume: String(car.engine_volume),
      engine_power: String(car.engine_power),
      drive_type: car.drive_type,
      color: car.color,
      owners_count: String(car.owners_count)
    });
    setImageMode(car.image_url?.startsWith("/uploads/") ? "file" : "url");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  async function saveCategory(event) {
    event.preventDefault();
    setError("");
    try {
      await api.post("/admin/categories", { name: categoryName });
      setCategoryName("");
      setCategoryPage(1);
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось добавить тип кузова.");
    }
  }

  async function updateCategory(category) {
    setError("");
    try {
      await api.patch(`/admin/categories/${category.id}`, { name: category.name });
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось изменить тип кузова.");
    }
  }

  async function deleteCategory(category) {
    setError("");
    try {
      await api.delete(`/admin/categories/${category.id}`);
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось удалить тип кузова.");
    }
  }

  async function deleteCar(car) {
    if (!window.confirm(`Удалить ${car.brand_name} ${car.name} из каталога?`)) return;
    setError("");
    try {
      await api.delete(`/admin/cars/${car.id}`);
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось удалить автомобиль.");
    }
  }

  async function updateRequestStatus(id, status) {
    setError("");
    try {
      await api.patch(`/admin/requests/${id}`, { status });
      setRequests((current) => current.map((request) => request.id === id ? { ...request, status } : request));
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось обновить заявку.");
    }
  }

  async function updateOrderStatus(order, status, reason = "") {
    setError("");
    try {
      await api.patch(`/admin/orders/${order.id}`, { status, reason });
      setCancellingOrderId(null);
      setCancellationReason("");
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось обновить заявку на покупку.");
    }
  }

  async function uploadImage(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      setError("Размер изображения не должен превышать 8 МБ.");
      event.target.value = "";
      return;
    }
    setUploading(true);
    setError("");
    const data = new FormData();
    data.append("image", file);
    try {
      const { data: uploaded } = await api.post("/admin/uploads", data);
      setForm((current) => ({ ...current, image_url: uploaded.url }));
      setMessage("Фото загружено.");
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось загрузить фото.");
    } finally {
      setUploading(false);
      event.target.value = "";
    }
  }

  async function recordPurchase(event) {
    event.preventDefault();
    if (!saleForm.car_id) {
      setError("Сначала найдите и выберите автомобиль для оформления продажи.");
      return;
    }
    if (verifiedEmail !== saleForm.email.trim().toLowerCase()) {
      setVerificationMessage({ type: "error", text: "Сначала проверьте email покупателя." });
      return;
    }
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await api.post("/admin/purchases", saleForm);
      setSaleForm({ email: "", car_id: "" });
      setSaleCarSearch("");
      setPurchaseSearch("");
      setPurchasePage(1);
      setVerifiedEmail("");
      setVerificationMessage(null);
      setMessage("Продажа добавлена в историю покупателя.");
      await loadDashboard();
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось зарегистрировать продажу.");
    } finally {
      setBusy(false);
    }
  }

  async function verifyCustomer() {
    const email = saleForm.email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      setVerifiedEmail("");
      setVerificationMessage({ type: "error", text: "Введите корректный email покупателя." });
      return;
    }

    setVerifying(true);
    setVerifiedEmail("");
    setVerificationMessage(null);
    try {
      const { data } = await api.post("/admin/customers/verify", { email });
      if (!data.verified) {
        setVerificationMessage({ type: "error", text: "Аккаунт с таким email не найден. Проверьте адрес у покупателя." });
        return;
      }
      setVerifiedEmail(email);
      setVerificationMessage({
        type: "success",
        text: `Аккаунт найден: ${data.customer_name}. Убедитесь, что имя совпадает с покупателем.`
      });
    } catch (requestError) {
      setVerificationMessage({ type: "error", text: requestError.response?.data?.error || "Не удалось проверить email." });
    } finally {
      setVerifying(false);
    }
  }

  async function approveReview(id) {
    setError("");
    try {
      await api.patch(`/admin/reviews/${id}`, { status: "approved" });
      setReviews((current) => current.filter((review) => review.id !== id));
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось опубликовать отзыв.");
    }
  }

  async function deleteReview(id) {
    setError("");
    try {
      await api.delete(`/admin/reviews/${id}`);
      setReviews((current) => current.filter((review) => review.id !== id));
    } catch (requestError) {
      setError(requestError.response?.data?.error || "Не удалось удалить отзыв.");
    }
  }

  function updateField(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  function updateCarValue(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  const availableCars = cars.filter((car) => car.is_available);
  const categoryTotalPages = Math.ceil(categories.length / ADMIN_QUEUE_PAGE_SIZE);
  const safeCategoryPage = Math.min(categoryPage, Math.max(categoryTotalPages, 1));
  const visibleCategories = categories.slice(
    (safeCategoryPage - 1) * ADMIN_QUEUE_PAGE_SIZE,
    safeCategoryPage * ADMIN_QUEUE_PAGE_SIZE
  );
  const normalizedCarSearch = carSearch.trim().toLocaleLowerCase("ru-RU");
  const filteredCars = normalizedCarSearch
    ? cars.filter((car) => `${car.brand_name} ${car.name} ${car.year} ${car.body_type}`.toLocaleLowerCase("ru-RU").includes(normalizedCarSearch))
    : cars;
  const carTotalPages = Math.ceil(filteredCars.length / ADMIN_CARS_PER_PAGE);
  const visibleCars = filteredCars.slice((carPage - 1) * ADMIN_CARS_PER_PAGE, carPage * ADMIN_CARS_PER_PAGE);
  const normalizedSaleCarSearch = saleCarSearch.trim().toLocaleLowerCase("ru-RU");
  const saleCarMatches = normalizedSaleCarSearch
    ? availableCars.filter((car) => `${car.brand_name} ${car.name} ${car.year}`.toLocaleLowerCase("ru-RU").includes(normalizedSaleCarSearch))
    : [];
  const selectedSaleCar = availableCars.find((car) => String(car.id) === saleForm.car_id);
  const normalizedPurchaseSearch = purchaseSearch.trim().toLocaleLowerCase("ru-RU");
  const filteredPurchases = normalizedPurchaseSearch
    ? purchases.filter((purchase) => {
      const soldDate = new Date(purchase.sold_at).toLocaleDateString("ru-RU");
      return `${purchase.customer_name} ${purchase.email} ${purchase.brand_name} ${purchase.car_name} ${purchase.purchase_price} ${soldDate}`
        .toLocaleLowerCase("ru-RU")
        .includes(normalizedPurchaseSearch);
    })
    : purchases;
  const purchaseTotalPages = Math.ceil(filteredPurchases.length / ADMIN_PURCHASES_PER_PAGE);
  const visiblePurchases = filteredPurchases.slice(
    (purchasePage - 1) * ADMIN_PURCHASES_PER_PAGE,
    purchasePage * ADMIN_PURCHASES_PER_PAGE
  );
  const normalizedReviewSearch = reviewSearch.trim().toLocaleLowerCase("ru-RU");
  const filteredReviews = normalizedReviewSearch
    ? reviews.filter((review) => `${review.title} ${review.body} ${review.author_name} ${review.email} ${review.brand_name} ${review.car_name}`
      .toLocaleLowerCase("ru-RU")
      .includes(normalizedReviewSearch))
    : reviews;
  const reviewTotalPages = Math.ceil(filteredReviews.length / ADMIN_QUEUE_PAGE_SIZE);
  const safeReviewPage = Math.min(reviewPage, Math.max(reviewTotalPages, 1));
  const visibleReviews = filteredReviews.slice(
    (safeReviewPage - 1) * ADMIN_QUEUE_PAGE_SIZE,
    safeReviewPage * ADMIN_QUEUE_PAGE_SIZE
  );
  const normalizedRequestSearch = requestSearch.trim().toLocaleLowerCase("ru-RU");
  const filteredRequests = normalizedRequestSearch
    ? requests.filter((request) => `${request.customer_name} ${request.phone} ${request.brand_name || ""} ${request.car_name || ""} ${request.comment || ""}`
      .toLocaleLowerCase("ru-RU")
      .includes(normalizedRequestSearch))
    : requests;
  const requestTotalPages = Math.ceil(filteredRequests.length / ADMIN_QUEUE_PAGE_SIZE);
  const safeRequestPage = Math.min(requestPage, Math.max(requestTotalPages, 1));
  const visibleRequests = filteredRequests.slice(
    (safeRequestPage - 1) * ADMIN_QUEUE_PAGE_SIZE,
    safeRequestPage * ADMIN_QUEUE_PAGE_SIZE
  );
  const filteredOrders = orderStatusFilter === "all"
    ? orders
    : orders.filter((order) => order.status === orderStatusFilter);
  const orderTotalPages = Math.ceil(filteredOrders.length / ADMIN_QUEUE_PAGE_SIZE);
  const safeOrderPage = Math.min(orderPage, Math.max(orderTotalPages, 1));
  const visibleOrders = filteredOrders.slice(
    (safeOrderPage - 1) * ADMIN_QUEUE_PAGE_SIZE,
    safeOrderPage * ADMIN_QUEUE_PAGE_SIZE
  );

  return (
    <section className="admin-page">
      <div className="admin-heading">
        <div><p className="label">УПРАВЛЕНИЕ MOTIVE</p><h1>Админ-панель</h1></div>
        <div className="admin-stats">
          <span><strong>{availableCars.length}</strong> в наличии</span>
          <span><strong>{requests.filter((request) => request.status === "new").length}</strong> новых заявок</span>
          <span><strong>{orders.filter((order) => order.status === "new").length}</strong> заявок на покупку</span>
          <span><strong>{reviews.length}</strong> отзывов на проверке</span>
        </div>
      </div>
      {error && <p className="error-message" role="alert">{error}</p>}
      <div className="admin-layout">
        <form className="contact-form admin-form" onSubmit={addCar}>
          <p className="label">КАТАЛОГ</p>
          <h2>{editingCarId ? "Редактировать автомобиль" : "Добавить автомобиль"}</h2>
          <label>Марка<input required name="brand_name" maxLength="100" value={form.brand_name} onChange={updateField} /></label>
          <label>Модель<input required name="name" maxLength="150" value={form.name} onChange={updateField} /></label>
          <div className="admin-form-row">
            <label>Цена, ₽<input required type="number" min="1" step="1" name="price" value={form.price} onChange={updateField} /></label>
            <label>Год<input required type="number" min="1886" max={new Date().getFullYear()} name="year" value={form.year} onChange={updateField} /></label>
          </div>
          <label>Состояние
            <select
              value={form.is_new ? "new" : "used"}
              onChange={(event) => {
                const isNew = event.target.value === "new";
                setForm((current) => ({
                  ...current,
                  is_new: isNew,
                  mileage: isNew ? "0" : "",
                  owners_count: isNew ? "0" : ""
                }));
              }}
            >
              <option value="used">С пробегом</option>
              <option value="new">Новый автомобиль</option>
            </select>
          </label>
          {form.is_new
            ? <p className="form-hint">Для нового автомобиля пробег и количество владельцев будут указаны как 0.</p>
            : <div className="admin-form-row">
              <label>Пробег, км<input required type="number" min="0" max="2000000" step="1" name="mileage" value={form.mileage} onChange={updateField} /></label>
              <label>Владельцев<input required type="number" min="1" max="50" step="1" name="owners_count" value={form.owners_count} onChange={updateField} /></label>
            </div>}
          <div className="admin-form-row">
            <ChoiceField label="Тип кузова" name="body_type" options={categories.map((category) => category.name)} value={form.body_type} onChange={updateCarValue} allowCustom={false} />
            <label>Объём двигателя, л<input required type="number" min="0.1" max="20" step="0.1" name="engine_volume" value={form.engine_volume} onChange={updateField} /></label>
          </div>
          <div className="admin-form-row">
            <label>Мощность, л.с.<input required type="number" min="1" max="3000" name="engine_power" value={form.engine_power} onChange={updateField} /></label>
            <ChoiceField label="Привод" name="drive_type" options={vehicleOptions.drive_type} value={form.drive_type} onChange={updateCarValue} />
          </div>
          <div className="admin-form-row">
            <ChoiceField label="Цвет" name="color" options={vehicleOptions.color} value={form.color} onChange={updateCarValue} />
            <ChoiceField label="Топливо" name="fuel" options={vehicleOptions.fuel} value={form.fuel} onChange={updateCarValue} />
          </div>
          <ChoiceField label="Коробка передач" name="transmission" options={vehicleOptions.transmission} value={form.transmission} onChange={updateCarValue} />
          <div className="image-mode-switch" role="group" aria-label="Способ добавления фото">
            <button type="button" className={imageMode === "url" ? "selected" : ""} onClick={() => setImageMode("url")}>Ссылка</button>
            <button type="button" className={imageMode === "file" ? "selected" : ""} onClick={() => setImageMode("file")}>Файл</button>
          </div>
          {imageMode === "url"
            ? <label>Ссылка на фото<input type="url" name="image_url" value={form.image_url.startsWith("/uploads/") ? "" : form.image_url} onChange={updateField} placeholder="https://..." /></label>
            : <label>Файл изображения (JPEG, PNG, WebP · до 8 МБ)
              <input type="file" accept="image/jpeg,image/png,image/webp" disabled={uploading} onChange={uploadImage} />
            </label>}
          {form.image_url && <img className="admin-image-preview" src={imageUrl(form.image_url)} alt="Предпросмотр фото автомобиля" />}
          <label>Описание<textarea rows="3" name="description" value={form.description} onChange={updateField} /></label>
          <button className="button button-blue" disabled={busy || uploading}>{busy ? "Сохраняем..." : editingCarId ? "Сохранить изменения" : "Добавить в каталог"} <span>↗</span></button>
          {editingCarId && <button className="admin-action" type="button" onClick={() => { setEditingCarId(null); setForm(emptyCar); setImageMode("url"); }}>Отменить редактирование</button>}
          {message && <p className="form-message" role="status">{message}</p>}
        </form>
        <div className="admin-content">
          <section className="admin-section">
            <div className="section-head">
              <div><p className="label">АВТОМОБИЛИ</p><h2>Каталог</h2></div>
              <span className="admin-list-count">{filteredCars.length} из {cars.length}</span>
            </div>
            <label className="admin-search-label">
              Поиск по марке, модели или году
              <input
                className="admin-list-search"
                type="search"
                maxLength="100"
                value={carSearch}
                onChange={(event) => { setCarSearch(event.target.value); setCarPage(1); }}
                placeholder="Например, Toyota Camry"
              />
            </label>
            {cars.length === 0 ? <p className="empty-note">Автомобилей пока нет.</p> : (
              filteredCars.length === 0
                ? <p className="empty-note">По этому запросу автомобили не найдены.</p>
                : <>
                  <div className="admin-list">
                    {visibleCars.map((car) => (
                      <article className="admin-list-item" key={car.id}>
                        <div>
                          <strong>{car.brand_name} {car.name}</strong>
                          <small>{Number(car.price).toLocaleString("ru-RU")} ₽ · {car.year} · {car.is_new ? "Новый" : `${Number(car.mileage).toLocaleString("ru-RU")} км`} · {car.body_type}</small>
                        </div>
                        {car.is_sold ? <span className="sold-label">Продан</span> : car.is_reserved ? (
                          <span className="order-status">Зарезервирован</span>
                        ) : (
                          <div className="car-admin-actions">
                            <button className="admin-action" type="button" onClick={() => editCar(car)}>Изменить</button>
                            <button className="admin-action" type="button" onClick={() => toggleAvailability(car)}>
                              {car.is_available ? "Снять с публикации" : "Опубликовать"}
                            </button>
                            <button className="admin-action order-cancel-button" type="button" onClick={() => deleteCar(car)}>Удалить</button>
                          </div>
                        )}
                      </article>
                    ))}
                  </div>
                  {carTotalPages > 1 && (
                    <nav className="catalog-pagination admin-list-pagination" aria-label="Страницы списка автомобилей">
                      <button type="button" disabled={carPage <= 1} onClick={() => setCarPage((page) => page - 1)}>← Назад</button>
                      <span className="admin-page-summary">Страница {carPage} из {carTotalPages}</span>
                      <button type="button" disabled={carPage >= carTotalPages} onClick={() => setCarPage((page) => page + 1)}>Дальше →</button>
                    </nav>
                  )}
                </>
            )}
          </section>
          <section className="admin-section">
            <div className="section-head">
              <div><p className="label">СПРАВОЧНИК</p><h2>Типы кузова</h2></div>
              <span className="admin-list-count">{categories.length} категорий</span>
            </div>
            <form className="category-add-form" onSubmit={saveCategory}>
              <label>Новый тип кузова
                <input required minLength="2" maxLength="40" value={categoryName} onChange={(event) => setCategoryName(event.target.value)} />
              </label>
              <button className="admin-action" type="submit">Добавить</button>
            </form>
            <div className="admin-list">
              {visibleCategories.map((category) => (
                <form className="category-edit-row" key={category.id} onSubmit={(event) => {
                  event.preventDefault();
                  updateCategory(category);
                }}>
                  <input
                    required
                    minLength="2"
                    maxLength="40"
                    aria-label={`Название типа кузова ${category.name}`}
                    value={category.name}
                    onChange={(event) => setCategories((current) => current.map((item) => item.id === category.id
                      ? { ...item, name: event.target.value }
                      : item))}
                  />
                  <button className="admin-action" type="submit">Сохранить</button>
                  <button className="admin-action order-cancel-button" type="button" onClick={() => deleteCategory(category)}>Удалить</button>
                </form>
              ))}
            </div>
            {categoryTotalPages > 1 && (
              <nav className="catalog-pagination admin-list-pagination" aria-label="Страницы типов кузова">
                <button type="button" disabled={safeCategoryPage <= 1} onClick={() => setCategoryPage(safeCategoryPage - 1)}>← Назад</button>
                <span className="admin-page-summary">Страница {safeCategoryPage} из {categoryTotalPages}</span>
                <button type="button" disabled={safeCategoryPage >= categoryTotalPages} onClick={() => setCategoryPage(safeCategoryPage + 1)}>Дальше →</button>
              </nav>
            )}
          </section>
          <section className="admin-section">
            <div className="section-head">
              <div><p className="label">ПОКУПКА АВТОМОБИЛЕЙ</p><h2>Заявки покупателей</h2></div>
              <label className="order-filter">Статус
                <select value={orderStatusFilter} onChange={(event) => {
                  setOrderStatusFilter(event.target.value);
                  setOrderPage(1);
                }}>
                  <option value="all">Все</option>
                  <option value="new">Новые</option>
                  <option value="confirmed">Подтверждённые</option>
                  <option value="cancelled">Отменённые</option>
                </select>
              </label>
            </div>
            {filteredOrders.length === 0 ? <p className="empty-note">Заявок с таким статусом пока нет.</p> : (
              <>
                <div className="admin-list">
                  {visibleOrders.map((order) => (
                    <article className="admin-list-item order-admin-item" key={order.id}>
                      <div>
                        <strong>{order.customer_name} · {order.email}</strong>
                        <small>{order.brand_name} {order.car_name} · {order.car_year} · {Number(order.purchase_price).toLocaleString("ru-RU")} ₽</small>
                        <small>Создана {new Date(order.created_at).toLocaleString("ru-RU")}</small>
                        {order.cancellation_reason && <small>Причина отмены: {order.cancellation_reason}</small>}
                      </div>
                      <div className="order-admin-actions">
                        <span className={`order-status order-status-${order.status}`}>
                          {{ new: "Новая", confirmed: "Подтверждена", cancelled: "Отменена" }[order.status] || order.status}
                        </span>
                        {order.status === "new" && (
                          cancellingOrderId === order.id ? (
                            <form className="order-cancel-form" onSubmit={(event) => {
                              event.preventDefault();
                              updateOrderStatus(order, "cancelled", cancellationReason);
                            }}>
                              <label>Причина отмены
                                <textarea required minLength="5" maxLength="500" rows="2" value={cancellationReason} onChange={(event) => setCancellationReason(event.target.value)} />
                              </label>
                              <button className="admin-action" type="submit">Подтвердить отмену</button>
                              <button className="admin-action" type="button" onClick={() => { setCancellingOrderId(null); setCancellationReason(""); }}>Назад</button>
                            </form>
                          ) : (
                            <div className="order-action-buttons">
                              <button className="admin-action" type="button" onClick={() => updateOrderStatus(order, "confirmed")}>Подтвердить продажу</button>
                              <button className="admin-action order-cancel-button" type="button" onClick={() => {
                                setCancellingOrderId(order.id);
                                setCancellationReason("");
                              }}>Отменить с причиной</button>
                            </div>
                          )
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                {orderTotalPages > 1 && (
                  <nav className="catalog-pagination admin-list-pagination" aria-label="Страницы заявок покупателей">
                    <button type="button" disabled={safeOrderPage <= 1} onClick={() => setOrderPage(safeOrderPage - 1)}>← Назад</button>
                    <span className="admin-page-summary">Страница {safeOrderPage} из {orderTotalPages}</span>
                    <button type="button" disabled={safeOrderPage >= orderTotalPages} onClick={() => setOrderPage(safeOrderPage + 1)}>Дальше →</button>
                  </nav>
                )}
              </>
            )}
          </section>
          <section className="admin-section">
            <div className="section-head"><div><p className="label">ПРОДАЖИ</p><h2>Оформить покупку</h2></div></div>
            <form className="contact-form sale-form" onSubmit={recordPurchase}>
              <label>Email зарегистрированного покупателя<input required type="email" maxLength="254" autoComplete="email" value={saleForm.email} onChange={(event) => {
                setSaleForm({ ...saleForm, email: event.target.value });
                setVerifiedEmail("");
                setVerificationMessage(null);
              }} /></label>
              <button className="admin-action" type="button" disabled={verifying || !saleForm.email} onClick={verifyCustomer}>
                {verifying ? "Проверяем..." : "Проверить email"}
              </button>
              {verificationMessage && <p className={`form-message ${verificationMessage.type}`} role="status">{verificationMessage.text}</p>}
              <label>Поиск автомобиля
                <input
                  type="search"
                  maxLength="100"
                  value={saleCarSearch}
                  onChange={(event) => {
                    setSaleCarSearch(event.target.value);
                    setSaleForm((current) => ({ ...current, car_id: "" }));
                  }}
                  placeholder="Марка, модель или год"
                  aria-label="Поиск автомобиля для оформления продажи"
                  autoComplete="off"
                />
              </label>
              {selectedSaleCar ? (
                <div className="sale-car-selection">
                  <div>
                    <strong>{selectedSaleCar.brand_name} {selectedSaleCar.name}</strong>
                    <small>{selectedSaleCar.year} · {Number(selectedSaleCar.price).toLocaleString("ru-RU")} ₽</small>
                  </div>
                  <button className="admin-action" type="button" onClick={() => setSaleForm((current) => ({ ...current, car_id: "" }))}>Выбрать другой</button>
                </div>
              ) : normalizedSaleCarSearch && saleCarMatches.length > 0 ? (
                <>
                  <div className="sale-car-results" aria-label="Результаты поиска автомобилей">
                    {saleCarMatches.slice(0, SALE_CAR_RESULTS_LIMIT).map((car) => (
                      <button
                        type="button"
                        className="sale-car-option"
                        key={car.id}
                        onClick={() => {
                          setSaleForm((current) => ({ ...current, car_id: String(car.id) }));
                          setSaleCarSearch("");
                        }}
                      >
                        <span>{car.brand_name} {car.name} · {car.year}</span>
                        <strong>{Number(car.price).toLocaleString("ru-RU")} ₽</strong>
                      </button>
                    ))}
                  </div>
                  {saleCarMatches.length > SALE_CAR_RESULTS_LIMIT && <p className="admin-search-hint">Показаны первые {SALE_CAR_RESULTS_LIMIT} совпадений — уточните запрос.</p>}
                </>
              ) : (
                <p className="admin-search-hint">
                  {!availableCars.length
                    ? "Нет доступных автомобилей для оформления продажи."
                    : normalizedSaleCarSearch
                      ? "Автомобили не найдены. Проверьте запрос."
                      : "Введите марку, модель или год, чтобы найти автомобиль."}
                </p>
              )}
              <button className="button button-blue" disabled={busy || availableCars.length === 0 || !saleForm.car_id || !verifiedEmail || verifiedEmail !== saleForm.email.trim().toLowerCase()}>{busy ? "Сохраняем..." : "Зарегистрировать продажу"} <span>↗</span></button>
            </form>
            <div className="sale-history-header">
              <h3>Оформленные продажи</h3>
              <span className="admin-list-count">{filteredPurchases.length} из {purchases.length}</span>
            </div>
            {purchases.length > 0 && (
              <label className="admin-search-label">
                Поиск по покупателю, автомобилю или дате
                <input
                  className="admin-list-search"
                  type="search"
                  maxLength="100"
                  value={purchaseSearch}
                  onChange={(event) => { setPurchaseSearch(event.target.value); setPurchasePage(1); }}
                  placeholder="Имя, email, модель или дата"
                />
              </label>
            )}
            {purchases.length === 0 ? <p className="empty-note">Оформленных продаж пока нет.</p> : filteredPurchases.length === 0 ? (
              <p className="empty-note">По этому запросу продажи не найдены.</p>
            ) : (
              <>
                <div className="admin-list sale-list">
                  {visiblePurchases.map((purchase) => (
                    <article className="admin-list-item" key={purchase.id}>
                      <div>
                        <strong>{purchase.customer_name} · {purchase.email}</strong>
                        <small>{purchase.brand_name} {purchase.car_name} · {Number(purchase.purchase_price).toLocaleString("ru-RU")} ₽</small>
                      </div>
                      <small>{new Date(purchase.sold_at).toLocaleDateString("ru-RU")}</small>
                    </article>
                  ))}
                </div>
                {purchaseTotalPages > 1 && (
                  <nav className="catalog-pagination admin-list-pagination" aria-label="Страницы списка продаж">
                    <button type="button" disabled={purchasePage <= 1} onClick={() => setPurchasePage((page) => page - 1)}>← Назад</button>
                    <span className="admin-page-summary">Страница {purchasePage} из {purchaseTotalPages}</span>
                    <button type="button" disabled={purchasePage >= purchaseTotalPages} onClick={() => setPurchasePage((page) => page + 1)}>Дальше →</button>
                  </nav>
                )}
              </>
            )}
          </section>
          <section className="admin-section">
            <div className="section-head">
              <div><p className="label">МОДЕРАЦИЯ</p><h2>Отзывы покупателей</h2></div>
              <span className="admin-list-count">{filteredReviews.length} из {reviews.length}</span>
            </div>
            {reviews.length > 0 && (
              <label className="admin-search-label">
                Поиск по автору, автомобилю или тексту
                <input
                  className="admin-list-search"
                  type="search"
                  maxLength="100"
                  value={reviewSearch}
                  onChange={(event) => { setReviewSearch(event.target.value); setReviewPage(1); }}
                  placeholder="Имя, email, модель или ключевое слово"
                />
              </label>
            )}
            {reviews.length === 0 ? <p className="empty-note">Новых отзывов на модерацию нет.</p> : filteredReviews.length === 0 ? (
              <p className="empty-note">По этому запросу отзывы не найдены.</p>
            ) : (
              <>
                <div className="admin-list">
                  {visibleReviews.map((review) => (
                    <article className="admin-list-item moderation-item" key={review.id}>
                      <div>
                        <strong>{review.title} · {"★".repeat(review.rating)}</strong>
                        <small>{review.author_name} · {review.email} · {review.brand_name} {review.car_name}</small>
                        <p>{review.body}</p>
                      </div>
                      <div className="moderation-actions">
                        <button className="admin-action" type="button" onClick={() => approveReview(review.id)}>Опубликовать</button>
                        <button className="admin-action admin-action-danger" type="button" onClick={() => deleteReview(review.id)}>Удалить</button>
                      </div>
                    </article>
                  ))}
                </div>
                {reviewTotalPages > 1 && (
                  <nav className="catalog-pagination admin-list-pagination" aria-label="Страницы отзывов на модерации">
                    <button type="button" disabled={safeReviewPage <= 1} onClick={() => setReviewPage(safeReviewPage - 1)}>← Назад</button>
                    <span className="admin-page-summary">Страница {safeReviewPage} из {reviewTotalPages}</span>
                    <button type="button" disabled={safeReviewPage >= reviewTotalPages} onClick={() => setReviewPage(safeReviewPage + 1)}>Дальше →</button>
                  </nav>
                )}
              </>
            )}
          </section>
          <section className="admin-section">
            <div className="section-head">
              <div><p className="label">ОБРАЩЕНИЯ</p><h2>Заявки</h2></div>
              <span className="admin-list-count">{filteredRequests.length} из {requests.length}</span>
            </div>
            {requests.length > 0 && (
              <label className="admin-search-label">
                Поиск по клиенту, телефону или автомобилю
                <input
                  className="admin-list-search"
                  type="search"
                  maxLength="100"
                  value={requestSearch}
                  onChange={(event) => { setRequestSearch(event.target.value); setRequestPage(1); }}
                  placeholder="Имя, телефон, модель или комментарий"
                />
              </label>
            )}
            {requests.length === 0 ? <p className="empty-note">Заявок пока нет.</p> : filteredRequests.length === 0 ? (
              <p className="empty-note">По этому запросу заявки не найдены.</p>
            ) : (
              <>
                <div className="admin-list">
                  {visibleRequests.map((request) => (
                    <article className="admin-list-item request-item" key={request.id}>
                      <div>
                        <strong>{request.customer_name} · {request.phone}</strong>
                        <small>{request.brand_name ? `${request.brand_name} ${request.car_name}` : "Подбор автомобиля"} · {new Date(request.created_at).toLocaleDateString("ru-RU")}</small>
                        {request.comment && <small>{request.comment}</small>}
                      </div>
                      <select aria-label={`Статус заявки ${request.id}`} value={request.status} onChange={(event) => updateRequestStatus(request.id, event.target.value)}>
                        {Object.entries(statusLabels).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                      </select>
                    </article>
                  ))}
                </div>
                {requestTotalPages > 1 && (
                  <nav className="catalog-pagination admin-list-pagination" aria-label="Страницы заявок">
                    <button type="button" disabled={safeRequestPage <= 1} onClick={() => setRequestPage(safeRequestPage - 1)}>← Назад</button>
                    <span className="admin-page-summary">Страница {safeRequestPage} из {requestTotalPages}</span>
                    <button type="button" disabled={safeRequestPage >= requestTotalPages} onClick={() => setRequestPage(safeRequestPage + 1)}>Дальше →</button>
                  </nav>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </section>
  );
}
