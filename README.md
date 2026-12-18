# Car shop

Учебный сайт автосалона: React-клиент, Express API и PostgreSQL.

## Запуск

Требуются Node.js 20+ и PostgreSQL.

1. Создайте базу данных PostgreSQL. Например, в `psql`:

   ```sql
   CREATE DATABASE car_shop;
   ```

   Либо в Windows PowerShell, если PostgreSQL добавлен в `PATH`:

   ```powershell
   createdb -U postgres car_shop
   ```

2. Скопируйте `server/.env.example` в `server/.env` и укажите свои параметры. В `DATABASE_URL` задайте пользователя, пароль, адрес, порт и имя базы данных. Заполните `ADMIN_EMAIL` и задайте уникальный `ADMIN_PASSWORD` длиной не менее 12 символов, с заглавной и строчной буквами, цифрой и специальным символом. Не публикуйте `.env`.
3. Установите зависимости из корня проекта:

   ```powershell
   npm install
   npm install --prefix server
   npm install --prefix client
   ```

4. Создайте таблицы и демонстрационные автомобили; команда также создаст аккаунт администратора из переменных окружения:

   ```powershell
   npm run migrate --prefix server
   npm run seed --prefix server
   ```

   Если база уже содержит таблицы, достаточно выполнить миграцию и seed: существующие таблицы сохранятся, а новые добавятся.

5. Запустите API и сайт:

   ```powershell
   npm run dev
   ```

Клиент: http://127.0.0.1:3000  
API: http://localhost:4000/api

В режиме разработки API разрешает запросы с `localhost:3000` и `127.0.0.1:3000`. В production укажите единственный разрешённый адрес клиента в `CLIENT_URL`.

Регистрация и вход доступны по ссылке «Войти». Для регистрации нужен пароль от 12 символов с заглавной и строчной буквами, цифрой и специальным символом. В личном кабинете отображается история покупок; оставить отзыв можно только на автомобиль, оформленный за аккаунтом администратором. Отзывы сначала попадают на модерацию, а в публичном разделе появляются только после одобрения.

Каталог разделён на страницы по 6 автомобилей. Кроме поиска по марке и модели, доступны фильтры по диапазонам цены и года, состоянию, кузову, топливу и коробке передач; фильтры можно сочетать и сбросить одной кнопкой. Страница модели показывает описание и технические характеристики.

Админ-панель находится по адресу http://127.0.0.1:3000/admin и доступна только аккаунтам с ролью `admin`. Списки автомобилей, продаж, заявок и отзывов на модерации показывают не более 6 записей на страницу и поддерживают поиск. При добавлении автомобиля год не может быть позже текущего. В панели можно добавлять автомобили (ссылкой или загрузкой JPEG/PNG/WebP до 8 МБ), выбирать состояние «новый/с пробегом» и характеристики из списков; редкие варианты можно ввести вручную. Перед оформлением продажи email покупателя проверяется отдельно, список аккаунтов не показывается. Одобренные отзывы и история покупок также разбиты на страницы; автомобиль для заявки можно найти поиском. Для заявки принимается только российский номер по маске `+7 (___) ___-__-__`; принадлежность номера можно проверить только кодом из SMS. Загруженные изображения хранятся в `server/uploads`; папка исключена из Git. Демонстрационные фотографии каталога хранятся в `client/public/images/cars`. Сессии хранятся на сервере и используют HttpOnly cookie.

## Фото каталога

Локальные уменьшенные копии хранятся в `client/public/images/cars`. Все фотографии ниже, кроме BMW (CC0 1.0), опубликованы по [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/); копии распространяются на тех же условиях.

- `toyota-camry-2022.jpg` — EurovisionNim, [исходное фото](<https://commons.wikimedia.org/wiki/File:2018_Toyota_Camry_(ASV70R)_Ascent_sedan_(2018-08-27)_01.jpg>).
- `bmw-320i-2023.jpg` — Charles from Port Chester, New York, [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), [исходное фото](<https://commons.wikimedia.org/wiki/File:BMW_320i_(G20,_2023)_(54846254626).jpg>).
- `audi-q5-2023.jpg` — Vauxford, [исходное фото](<https://commons.wikimedia.org/wiki/File:2021_Audi_Q5_S_Line_45_TFSi_MHEV_Quattro_facelift_2.0_Front.jpg>).
- `mercedes-e200-2022.jpg` — Vauxford, [исходное фото](<https://commons.wikimedia.org/wiki/File:2019_Mercedes-Benz_E220d_SE_Automatic_2.0_Front.jpg>).
- `volkswagen-tiguan-2022.jpg` — Dinkun Chen, [исходное фото](<https://commons.wikimedia.org/wiki/File:VOLKSWAGEN_TIGUAN_(AD,BW)_China.jpg>).
- `lexus-rx-350-2023.jpg` — Ethan Llamas, [исходное фото](<https://commons.wikimedia.org/wiki/File:2023_Lexus_RX_350h_Premier_AWD_in_Sonic_Quartz,_06-24-2024.jpg>).
- `kia-k5-2022.jpg` — Damian B Oh, [исходное фото](<https://commons.wikimedia.org/wiki/File:Kia_K5_1.6T_DL3_Yacht_Blue_(2).jpg>).
- `hyundai-tucson-2022.jpg` — Alexander-93, [исходное фото](<https://commons.wikimedia.org/wiki/File:Hyundai_Tucson_(NX4,_SWB)_PHEV_1X7A1858.jpg>).
- `mazda-cx-5-2021.jpg` — ShangTW, [исходное фото](<https://commons.wikimedia.org/wiki/File:2022_Mazda_CX-5_2.0_front.jpg>).
- `skoda-octavia-2022.jpg` — Alexander Migl, [исходное фото](<https://commons.wikimedia.org/wiki/File:Skoda_Octavia_IV_1X7A6024.jpg>).
- `volvo-xc60-2022.jpg` — Vauxford, [исходное фото](<https://commons.wikimedia.org/wiki/File:2018_Volvo_XC60_R-Design_D5_P-Pulse_2.0_Front.jpg>).
- `subaru-forester-2022.jpg` — Calreyn88, [исходное фото](<https://commons.wikimedia.org/wiki/File:2023_Subaru_Forester_XE_Premium_E-Boxer_AWD_CVT.jpg>).
