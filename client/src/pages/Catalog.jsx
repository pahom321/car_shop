import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/axios";
import { imageUrl } from "../api/imageUrl";

const PAGE_SIZE = 6;

function getPageItems(page, totalPages) {
  if (totalPages <= 5) return Array.from({ length: totalPages }, (_, index) => index + 1);
  const start = Math.max(2, page - 1);
  const end = Math.min(totalPages - 1, page + 1);
  return [
    1,
    ...(start > 2 ? ["start-gap"] : []),
    ...Array.from({ length: end - start + 1 }, (_, index) => start + index),
    ...(end < totalPages - 1 ? ["end-gap"] : []),
    totalPages
  ];
}

export default function Catalog() {
  const [cars, setCars] = useState([]);
  const [brands, setBrands] = useState([]);
  const [filterOptions, setFilterOptions] = useState({ bodyTypes: [], fuels: [], transmissions: [] });
  const [search, setSearch] = useState("");
  const [brand, setBrand] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [minYear, setMinYear] = useState("");
  const [maxYear, setMaxYear] = useState("");
  const [condition, setCondition] = useState("");
  const [bodyType, setBodyType] = useState("");
  const [fuel, setFuel] = useState("");
  const [transmission, setTransmission] = useState("");
  const [sort, setSort] = useState("newest");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filtersError, setFiltersError] = useState("");

  useEffect(() => {
    Promise.all([api.get("/brands"), api.get("/cars/filters")])
      .then(([{ data: brandData }, { data: filterData }]) => {
        setBrands(brandData);
        setFilterOptions(filterData);
      })
      .catch((requestError) => {
        setFiltersError(requestError.response?.data?.error || "Не удалось загрузить фильтры каталога.");
      });
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api.get("/cars", {
      params: {
        search: search.trim(),
        brand,
        page,
        limit: PAGE_SIZE,
        ...(minPrice ? { minPrice } : {}),
        ...(maxPrice ? { maxPrice } : {}),
        ...(minYear ? { minYear } : {}),
        ...(maxYear ? { maxYear } : {}),
        ...(condition ? { condition } : {}),
        ...(bodyType ? { bodyType } : {}),
        ...(fuel ? { fuel } : {}),
        ...(transmission ? { transmission } : {}),
        sort
      },
      signal: controller.signal
    })
      .then(({ data }) => {
        setCars(data.cars);
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setPage(data.page);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.code !== "ERR_CANCELED") {
          setError(requestError.response?.data?.error || "Не удалось подключиться к серверу. Проверьте, что сервер запущен.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [search, brand, minPrice, maxPrice, minYear, maxYear, condition, bodyType, fuel, transmission, sort, page]);

  const hasFilters = Boolean(search.trim() || brand || minPrice || maxPrice || minYear || maxYear || condition || bodyType || fuel || transmission || sort !== "newest");
  function resetFilters() {
    setSearch("");
    setBrand("");
    setMinPrice("");
    setMaxPrice("");
    setMinYear("");
    setMaxYear("");
    setCondition("");
    setBodyType("");
    setFuel("");
    setTransmission("");
    setSort("newest");
    setPage(1);
  }

  return (
    <section className="catalog-page">
      <div className="catalog-title">
        <div><p className="label">MOTIVE SELECT</p><h1>Автомобили<br /><span>в наличии</span></h1></div>
        <p>Выберите автомобиль из проверенных вариантов или свяжитесь с нами для консультации.</p>
      </div>
      <div className="catalog-filters">
        <input maxLength="100" value={search} onChange={(event) => { setSearch(event.target.value); setPage(1); }} placeholder="Марка или модель" aria-label="Поиск по марке или модели" />
        <input
          list="catalog-brands"
          maxLength="100"
          value={brand}
          onChange={(event) => { setBrand(event.target.value); setPage(1); }}
          placeholder="Фильтр по марке"
          aria-label="Фильтр по марке"
        />
        <datalist id="catalog-brands">
          {brands.map((item) => <option value={item.name} key={item.id} />)}
        </datalist>
        <select aria-label="Сортировка автомобилей" value={sort} onChange={(event) => { setSort(event.target.value); setPage(1); }}>
          <option value="newest">Сначала новые</option>
          <option value="year_desc">По году выпуска</option>
          <option value="name_asc">По названию</option>
          <option value="price_asc">Сначала дешевле</option>
          <option value="price_desc">Сначала дороже</option>
        </select>
        <span>{total} автомобилей</span>
      </div>
      <div className="catalog-advanced-filters">
        <label>Цена от, ₽
          <input type="number" min="1" max="1000000000" step="1" value={minPrice} onChange={(event) => { setMinPrice(event.target.value); setPage(1); }} />
        </label>
        <label>Цена до, ₽
          <input type="number" min="1" max="1000000000" step="1" value={maxPrice} onChange={(event) => { setMaxPrice(event.target.value); setPage(1); }} />
        </label>
        <label>Год от
          <input type="number" min="1886" max={new Date().getFullYear()} step="1" value={minYear} onChange={(event) => { setMinYear(event.target.value); setPage(1); }} />
        </label>
        <label>Год до
          <input type="number" min="1886" max={new Date().getFullYear()} step="1" value={maxYear} onChange={(event) => { setMaxYear(event.target.value); setPage(1); }} />
        </label>
        <label>Состояние
          <select value={condition} onChange={(event) => { setCondition(event.target.value); setPage(1); }}>
            <option value="">Любое</option>
            <option value="new">Новый</option>
            <option value="used">С пробегом</option>
          </select>
        </label>
        <label>Кузов
          <select value={bodyType} onChange={(event) => { setBodyType(event.target.value); setPage(1); }}>
            <option value="">Любой</option>
            {filterOptions.bodyTypes.map((option) => <option value={option} key={option}>{option}</option>)}
          </select>
        </label>
        <label>Топливо
          <select value={fuel} onChange={(event) => { setFuel(event.target.value); setPage(1); }}>
            <option value="">Любое</option>
            {filterOptions.fuels.map((option) => <option value={option} key={option}>{option}</option>)}
          </select>
        </label>
        <label>Коробка передач
          <select value={transmission} onChange={(event) => { setTransmission(event.target.value); setPage(1); }}>
            <option value="">Любая</option>
            {filterOptions.transmissions.map((option) => <option value={option} key={option}>{option}</option>)}
          </select>
        </label>
        {hasFilters && <button className="catalog-filter-reset" type="button" onClick={resetFilters}>Сбросить фильтры</button>}
      </div>
      {error && <p className="error-message">{error}</p>}
      {filtersError && <p className="error-message">{filtersError}</p>}
      {loading && cars.length === 0 && <p className="empty-note">Загружаем автомобили...</p>}
      <div className="catalog-grid">
        {cars.map((car) => (
          <article className="catalog-card" key={car.id}>
            <Link className="catalog-card-main" to={`/catalog/${car.id}`}>
              <div className="catalog-photo">
                <img src={imageUrl(car.image_url)} alt={`${car.brand_name} ${car.name}`} />
                <span>{car.year}</span>
              </div>
              <div className="catalog-card-info">
                <p>{car.brand_name} · {car.body_type} · {car.is_new ? "Новый" : "С пробегом"}</p>
                <h2>{car.name}</h2>
                <p className="catalog-summary">{car.description}</p>
                <div className="car-details">
                  <span>{car.is_new ? "Без пробега" : `${Number(car.mileage).toLocaleString("ru-RU")} км`}</span>
                  <span>{car.engine_volume} л · {car.engine_power} л.с.</span>
                  <span>{car.transmission}</span>
                </div>
              </div>
            </Link>
            <div className="catalog-card-bottom">
              <strong>{Number(car.price).toLocaleString("ru-RU")} ₽</strong>
              <Link to={`/contacts?car=${car.id}`}>Оставить заявку <span>↗</span></Link>
            </div>
          </article>
        ))}
      </div>
      {!loading && !error && total === 0 && <p className="empty-note">Подходящих автомобилей нет.</p>}
      {!error && totalPages > 1 && (
        <nav className="catalog-pagination" aria-label="Страницы каталога">
          <button type="button" disabled={page <= 1} onClick={() => setPage(page - 1)}>← Назад</button>
          {getPageItems(page, totalPages).map((item) => typeof item === "number"
            ? <button type="button" key={item} className={item === page ? "active" : ""} aria-current={item === page ? "page" : undefined} aria-label={`Страница ${item}`} onClick={() => setPage(item)}>{item}</button>
            : <span className="pagination-gap" key={item}>…</span>)}
          <button type="button" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>Вперёд →</button>
        </nav>
      )}
    </section>
  );
}
