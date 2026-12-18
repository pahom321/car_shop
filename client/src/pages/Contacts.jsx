import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api/axios";

const PHONE_MASK = "+7 (___) ___-__-__";
const RUSSIAN_PHONE_FORMAT = /^\+7 \([3489]\d{2}\) \d{3}-\d{2}-\d{2}$/;
const YANDEX_MAP_EMBED_URL = "https://yandex.ru/map-widget/v1/?um=constructor%3Aa6773a803257896de96c140a14235c5cd19d11532120d80ebed93e4884a72316&amp;source=constructor";

function formatPhone(digits) {
  let digitIndex = 0;
  return PHONE_MASK.replace(/_/g, () => digits[digitIndex++] || "_");
}

function parsePhoneDigits(value) {
  const digits = value.replace(/\D/g, "");
  if (value.startsWith("+7")) return digits.slice(1, 11);
  if (digits.length === 11 && /^[78]/.test(digits)) return digits.slice(1);
  return digits.slice(0, 10);
}

function phoneDigitIndexBeforeCursor(value, cursor) {
  const digitsBeforeCursor = value.slice(0, cursor).replace(/\D/g, "").length;
  const countryCodeBeforeCursor = value.startsWith("+7") && cursor >= 2 ? 1 : 0;
  return Math.max(0, digitsBeforeCursor - countryCodeBeforeCursor);
}

function phoneCaretPosition(digitIndex) {
  let currentDigit = 0;
  for (let index = 0; index < PHONE_MASK.length; index += 1) {
    if (PHONE_MASK[index] === "_") {
      if (currentDigit === digitIndex) return index;
      currentDigit += 1;
    }
  }
  return PHONE_MASK.length;
}

export default function Contacts() {
  const [searchParams] = useSearchParams();
  const [cars, setCars] = useState([]);
  const [form, setForm] = useState({ customer_name: "", phone: PHONE_MASK, car_id: searchParams.get("car") || "", comment: "" });
  const [carSearch, setCarSearch] = useState("");
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const phoneInputRef = useRef(null);
  const phoneCaretRef = useRef(null);

  useLayoutEffect(() => {
    if (phoneCaretRef.current === null || !phoneInputRef.current) return;
    const position = phoneCaretPosition(phoneCaretRef.current);
    phoneInputRef.current.setSelectionRange(position, position);
    phoneCaretRef.current = null;
  });

  useEffect(() => {
    api.get("/cars/options").then(({ data }) => {
      setCars(data);
      setForm((current) => current.car_id && !data.some((car) => String(car.id) === current.car_id)
        ? { ...current, car_id: "" }
        : current);
    }).catch(() => setMessage("Не удалось загрузить список автомобилей."));
  }, []);

  const selectedCar = cars.find((car) => String(car.id) === form.car_id);
  const normalizedCarSearch = carSearch.trim().toLocaleLowerCase("ru-RU");
  const carMatches = normalizedCarSearch
    ? cars.filter((car) => `${car.brand_name} ${car.name} ${car.year}`.toLocaleLowerCase("ru-RU").includes(normalizedCarSearch))
    : [];

  async function submit(event) {
    event.preventDefault();
    if (!RUSSIAN_PHONE_FORMAT.test(form.phone)) {
      setMessage("Заполните российский номер телефона полностью.");
      return;
    }
    setSending(true);
    setMessage("");
    try {
      await api.post("/requests", form);
      setMessage("Заявка отправлена. Мы скоро свяжемся с вами.");
      setForm({ customer_name: "", phone: PHONE_MASK, car_id: "", comment: "" });
    } catch (error) {
      setMessage(error.response?.data?.error || "Не удалось отправить заявку. Проверьте соединение с сервером.");
    } finally {
      setSending(false);
    }
  }

  function updatePhone(event) {
    const { value, selectionStart } = event.currentTarget;
    const digits = parsePhoneDigits(value);
    phoneCaretRef.current = Math.min(phoneDigitIndexBeforeCursor(value, selectionStart), digits.length);
    setForm((current) => ({ ...current, phone: formatPhone(digits) }));
  }

  function movePhoneCaret(event) {
    const input = event.currentTarget;
    const digitIndex = phoneDigitIndexBeforeCursor(input.value, input.selectionStart);
    const position = phoneCaretPosition(digitIndex);
    input.setSelectionRange(position, position);
  }

  return (
    <section className="contact-page">
      <div className="contact-intro">
        <p className="label">МЫ НА СВЯЗИ</p>
        <h1>Давайте<br /><span>подберём</span><br />ваш автомобиль.</h1>
        <p>Оставьте контакты — менеджер ответит на вопросы и поможет с выбором.</p>
        <a href="tel:+78005553535">8 800 555-35-35</a>
        <small>Ежедневно, 09:00 — 21:00</small>
        <div className="contact-details">
          <p><strong>Адрес</strong><span>г. Владимир, Большая Московская улица, д. 45</span></p>
          <p><strong>Email</strong><a href="mailto:info@motive-auto.ru">info@motive-auto.ru</a></p>
        </div>
        {YANDEX_MAP_EMBED_URL ? (
          <iframe
            className="contact-map-embed"
            src={YANDEX_MAP_EMBED_URL}
            title="Карта автосалона MOTIVE во Владимире"
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
          />
        ) : (
          <div className="contact-map-placeholder" aria-label="Место для карты автосалона">
          <span>Владимир</span>
          <small>Большая Московская улица, 45</small>
          </div>
        )}
      </div>
      <form className="contact-form" onSubmit={submit}>
        <p className="label">ЗАЯВКА В MOTIVE</p>
        <h2>Свяжитесь со мной</h2>
        <label>Ваше имя<input required minLength="2" maxLength="100" autoComplete="name" value={form.customer_name} onChange={(event) => setForm({ ...form, customer_name: event.target.value })} placeholder="Как к вам обращаться?" /></label>
        <label>Телефон<input ref={phoneInputRef} required type="tel" inputMode="numeric" pattern="\+7 \([3489][0-9]{2}\) [0-9]{3}-[0-9]{2}-[0-9]{2}" title="Введите российский номер полностью, например +7 (999) 123-45-67" autoComplete="tel" value={form.phone} onChange={updatePhone} onFocus={movePhoneCaret} onClick={movePhoneCaret} onKeyDown={(event) => {
          if ((event.key === "Backspace" || event.key === "Delete") && event.currentTarget.selectionStart === event.currentTarget.selectionEnd && event.currentTarget.selectionStart < 3) {
            event.preventDefault();
            event.currentTarget.setSelectionRange(4, 4);
          }
        }} /></label>
        <p className="form-hint phone-guidance">Только российский номер: +7 (___) ___-__-__. Проверить, что он принадлежит вам, можно только кодом из SMS.</p>
        <label>Поиск автомобиля (необязательно)
          <input
            type="search"
            maxLength="100"
            value={carSearch}
            onChange={(event) => {
              setCarSearch(event.target.value);
              setForm((current) => ({ ...current, car_id: "" }));
            }}
            placeholder="Марка, модель или год"
            aria-label="Поиск автомобиля для заявки"
            autoComplete="off"
          />
        </label>
        {selectedCar ? (
          <div className="contact-car-selection">
            <div>
              <strong>{selectedCar.brand_name} {selectedCar.name}</strong>
              <small>{selectedCar.year}</small>
            </div>
            <button type="button" className="contact-car-clear" onClick={() => setForm((current) => ({ ...current, car_id: "" }))}>Снять выбор</button>
          </div>
        ) : normalizedCarSearch && carMatches.length > 0 ? (
          <>
            <div className="contact-car-results" aria-label="Результаты поиска автомобилей">
              {carMatches.slice(0, 6).map((car) => (
                <button
                  type="button"
                  className="contact-car-option"
                  key={car.id}
                  onClick={() => {
                    setForm((current) => ({ ...current, car_id: String(car.id) }));
                    setCarSearch("");
                  }}
                >
                  {car.brand_name} {car.name} · {car.year}
                </button>
              ))}
            </div>
            {carMatches.length > 6 && <p className="contact-car-hint">Показаны первые 6 совпадений — уточните запрос.</p>}
          </>
        ) : (
          <p className="contact-car-hint">
            {normalizedCarSearch
              ? "Автомобили не найдены. Проверьте запрос."
              : "Можно не выбирать автомобиль, если нужна общая консультация."}
          </p>
        )}
        <label>Комментарий<textarea maxLength="2000" value={form.comment} onChange={(event) => setForm({ ...form, comment: event.target.value })} placeholder="Ваш вопрос или пожелания" rows="3" /></label>
        <button className="button button-blue" disabled={sending}>{sending ? "Отправляем..." : "Отправить заявку"} <span>↗</span></button>
        {message && <p className="form-message" role="status">{message}</p>}
      </form>
    </section>
  );
}
