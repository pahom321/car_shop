import { useEffect, useState } from "react";
import { api } from "../api/axios";

export default function Reviews() {
  const [reviews, setReviews] = useState([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    api.get("/reviews", {
      params: { search: search.trim(), page, limit: 6 },
      signal: controller.signal
    })
      .then(({ data }) => {
        setReviews(data.reviews);
        setTotal(data.total);
        setTotalPages(data.totalPages);
        setPage(data.page);
        setError("");
      })
      .catch((requestError) => {
        if (requestError.code !== "ERR_CANCELED") {
          setError(requestError.response?.data?.error || "Не удалось загрузить отзывы.");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [search, page]);

  return (
    <section className="reviews-page">
      <div className="catalog-title">
        <div><p className="label">ОПЫТ ПОКУПАТЕЛЕЙ</p><h1>Отзывы<br /><span>клиентов</span></h1></div>
        <p>Публикуем отзывы только покупателей автомобилей MOTIVE после проверки модератором.</p>
      </div>
      <div className="reviews-toolbar">
        <input
          type="search"
          maxLength="100"
          value={search}
          onChange={(event) => { setSearch(event.target.value); setPage(1); }}
          placeholder="Покупатель, автомобиль или текст"
          aria-label="Поиск по отзывам"
        />
        <span>{total} отзывов</span>
      </div>
      {error && <p className="error-message">{error}</p>}
      {loading && reviews.length === 0 && <p className="empty-note">Загружаем отзывы...</p>}
      {!loading && !error && total === 0 && (
        <p className="empty-note">{search.trim() ? "По этому запросу отзывы не найдены." : "Одобренных отзывов пока нет. Они появятся здесь после покупки и модерации."}</p>
      )}
      <div className="reviews-grid">
        {reviews.map((review) => (
          <article className="review-card" key={review.id}>
            <div className="review-rating" aria-label={`Оценка ${review.rating} из 5`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</div>
            <h2>{review.title}</h2>
            <p>{review.body}</p>
            <footer><strong>{review.author_name}</strong><span>{review.brand_name} {review.car_name} · {new Date(review.created_at).toLocaleDateString("ru-RU")}</span></footer>
          </article>
        ))}
      </div>
      {!error && totalPages > 1 && (
        <nav className="catalog-pagination" aria-label="Страницы отзывов">
          <button type="button" disabled={page <= 1} onClick={() => setPage((current) => current - 1)}>← Назад</button>
          <span className="admin-page-summary">Страница {page} из {totalPages}</span>
          <button type="button" disabled={page >= totalPages} onClick={() => setPage((current) => current + 1)}>Дальше →</button>
        </nav>
      )}
    </section>
  );
}
