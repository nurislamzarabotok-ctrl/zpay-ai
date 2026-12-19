# План действий — Zcash Build Weekend (19–20 декабря 2026)

**Текущее время старта плана:** Суббота, 19 декабря 2026, ~14:00 (UTC+5, Астана)  
**Жёсткий дедлайн:** Воскресенье, 20 декабря 2026, **23:59 (UTC+5)** (~34 часа в запасе)  
**Цель:** Завершить работающий прототип, задеплоить live-демо, пройти автотесты и подготовить сильный сабмит **уже сегодня вечером / завтра днём** с запасом минимум 4–6 часов до дедлайна!

---

## Шаг 0. Выбор выигрышной концепции (РЕШЕНИЕ ПРЯМО СЕЙЧАС)

У нас локально стоят **Node.js + npm + Python + Git**, плюс подключён **Vercel** для мгновенного деплоя. Нет Rust/Xcode/Android Studio — поэтому нативные кошельки (Unstoppable / Zingo Rust) будут тратить драгоценные часы на сборку окружения.

**Оптимальная стратегия максимального выигрыша (Double Prize: до $800 ZEC + $500 Overpay Credits):**  
Идти в **1 основную категорию + челлендж Overpay.com: Open for Business**, используя **Next.js / TypeScript + Zcash (ZIP-321 shielded payment requests, viewing-key / testnet payment verification, Zcash Names lookup, encrypted memo protocol) + Overpay Inference API**!

### 3 готовых варианта концепции на выбор

#### Вариант A (РЕКОМЕНДУЕМЫЙ №1): **ZPayAI / Shielded AI Micro-Services (Self-Funding Private AI Storefront)**
- **Куда подаёмся (2 приза!):**
  - **Категория I — Payments, Finance & Commerce** ($400 / $200 / $100)
  - **Челлендж Overpay.com: Open for Business** ($400 ZEC + $500 credits / $200 + $300 / $100 + $200)
- **Суть:** Приватная AI-витрина / pay-per-use сервис без аккаунтов, без привязки карт и без KYC. Пользователь (или студент/фрилансер в Казахстане) выбирает AI-услугу (например: приватный аудит/перевод/анализ документов, резюме, код-ревью, генерация бизнес-доков с ценой в **KZT и ZEC**), получает **ZIP-321 shielded payment link + QR-код** с уникальным memo/invoice ID, оплачивает (или тестирует через TAZ testnet / Overpay spend session), сервис подтверждает оплату, вызывает **Overpay Inference API** и в реальном времени показывает **Self-Funding Treasury Dashboard** (доход в ZEC vs расходы на AI-инференс в Overpay — доказательство самоокупаемости!).
- **Почему это 85–95/100:**
  - **Functionality (30%):** Полный end-to-end флоу: выбор услуги → расчёт KZT/ZEC → генерация валидного ZIP-321 URI + QR → подтверждение оплаты (real testnet/watch-only + верифицируемый демо-режим с честной маркировкой) → реальный вызов Overpay Inference API → выдача результата + приватная квитанция!
  - **Use of Zcash (25%):** ZIP-321 payment requests, shielded addresses, encrypted memo binding, watch-only/viewing-key payment reconciliation, KZT↔ZEC pricing, self-funding ZEC treasury.
  - **Usefulness & Creativity (20%):** Реальная экономическая модель (бонус от Overpay: self-funding business!), приватный доступ к AI без утечки платёжного следа и без банковских ограничений.
  - **Privacy & Security (15%):** Ноль аккаунтов/паролей/PII, эфемерная обработка документов (in-memory, без хранения промптов на диске), прозрачная таблица trust assumptions.
  - **Code Quality & Docs (10%):** TypeScript + unit/integration tests + live Vercel URL + безупречный README по шаблону.

#### Вариант B (Double Prize через Категорию III): **ZProof — Private Document Timestamping & AI Compliance Verifier**
- **Куда подаёмся (2 приза!):**
  - **Категория III — Records & Verification** ($350 / $200 / $100)
  - **Челлендж Overpay.com: Open for Business** ($400 ZEC + $500 credits)
- **Суть:** Клиентское хэширование документа (`SHA-256` в браузере — файл никогда не утекает в открытом виде), фиксация commitment в **Zcash shielded memo** (через ZIP-321 + testnet/watch-only verification), выдача проверяемого **Selective Disclosure Receipt** (JSON + PDF) + платный (за ZEC) **AI Privacy/Contract Redactor & Summarizer** через Overpay Inference API.
- **Плюс:** Очень высокая оценка по **Privacy & Security** и **Use of Zcash**, меньше конкуренции в Категории III.

#### Вариант C (Double Prize через Категорию VI): **Zcash DevKit & Self-Funding AI Assistant for Zcash Builders**
- **Куда подаёмся (2 приза!):**
  - **Категория VI — Developer Tools & Infrastructure** ($400 / $200 / $100)
  - **Челлендж Overpay.com: Open for Business** ($400 ZEC + $500 credits)
- **Суть:** Интерактивный веб-инструментарий и NPM-библиотека для разработчиков Zcash: валидатор и генератор **ZIP-321 URI / QR**, декодер и валидатор **512-byte shielded memo**, резолвер **Zcash Names (ZNS)** (mainnet + testnet), **Privacy Leakage Analyzer** + встроенный **Pay-per-Audit AI Security & Privacy Reviewer** на базе Overpay Inference API (оплачивается в ZEC, проверяет архитектуру/PR/конфиги на утечки приватности Zcash).
- **Плюс:** Огромная практическая ценность для всех 11 судей-разработчиков Zcash, куча проверяемых автотестов, минимальный риск сломаться на демо.

---

## Пошаговый график исполнения (Сегодня 19 дек → Завтра 20 дек)

### Фаза 1: Подготовка и доступы (30–45 мин, сегодня 14:00–14:45)
- [ ] **Подтвердить выбор концепции** (Вариант A, B или C — либо твоя идея).
- [ ] **Проверить регистрацию на Luma:** `https://luma.com/event/evt-be1RhNGinpKbPaJ` (реальное имя + личный email).
- [ ] **Забрать $50 кредитов Overpay** на `https://overpay.com/zcash-build` по коду **`rocks50`**, создать API-ключ на `https://overpay.com/account/api_keys` (добавить ТОЛЬКО в локальный `.env.local` — никогда не коммитить!).
- [ ] **Получить тестовые TAZ** (опционально для живой транзакции в демо): `https://fauzec.com/` или `https://faucet.testnet.valargroup.dev/` + установить тестовый кошелёк (Zodl / Zingo / Zkool / Unstoppable).
- [ ] **Создать публичный репозиторий на GitHub** (подготовить URL для привязки).

### Фаза 2: Архитектура и ядро Zcash + Overpay (3–4 часа, сегодня 14:45–19:00)
- [ ] Поднять чистый проект (**Next.js App Router + TypeScript + Tailwind** или **Node/Express + React**).
- [ ] Реализовать реальный модуль **Zcash Core**:
  - строгий генератор и парсер **ZIP-321 Payment URI** (`zcash:<addr>?amount=...&memo=...&label=...`) с валидацией адресов (`u1...`, `utest1...`, `zs1...`, `ztestsapling...`) и кодированием **Base64URL** для 512-байтового shielded memo;
  - генерация QR-кодов, совместимых с реальными Zcash-кошельками (Zingo, Zodl, Unstoppable, Cake, Ywallet/Zkool);
  - интеграция **Zcash Names (ZNS)** / **Zcash.me** резолвинга и курса **ZEC ↔ USD ↔ KZT**;
  - слой верификации платежа: реальная проверка через testnet/lightwalletd/explorer/Overpay spend-session + честный тестовый/симуляционный режим для судей без TAZ.
- [ ] Реализовать реальный модуль **Overpay Inference API**:
  - подключение официального SDK/REST Overpay (`https://overpay.com/docs/services/inference`);
  - учёт реальной стоимости инференса в USD/ZEC и расчёт маржи / самоокупаемости (Self-Funding Economics).
- [ ] Написать **автотесты** (Vitest/Jest): тесты ZIP-321 энкодера/декодера, проверки лимита 512 байт memo, валидации адресов, расчёта экономики и API-роутов.

### Фаза 3: Полированный UI, деплой и безопасность (2–3 часа, сегодня 19:00–22:00)
- [ ] Сделать чистый, быстрый, визуально сильный UI (тёмная тема в стиле Zcash Gold `#F4B728` + Graphite, понятный пошаговый флоу, переключатель языка EN / RU / KZ при желании).
- [ ] Провести **Security & Privacy Audit**:
  - проверить, что нет утечек ключей/токенов в коде и `git log`;
  - задокументировать точную границу «Zcash Guarantees vs App Guarantees».
- [ ] **Задеплоить на Vercel** (получить живой HTTPS-URL, проверить end-to-end в браузере через Chrome DevTools).

### Фаза 4: Документация, чистовой прогон и демо-видео (утро/день 20 дек, либо вечер 19 дек)
- [ ] Заполнить корневой `README.md` строго по всем пунктам Секции 15 официального гайда (команда, проблема, Zcash-интеграция, приватность, установка, запуск, тесты, ограничения, раскрытие использования ИИ, ссылки).
- [ ] Протестировать установку и запуск с чистого клона (`npm ci && npm test && npm run build`).
- [ ] Записать **демо-видео ≤ 2:45 (< 15 MB, MP4)** по чёткому сценарию:
  - `0:00–0:25` — Проблема и суть решения (1 фраза)
  - `0:25–1:45` — Живой end-to-end сценарий: создание заказа/запроса → ZIP-321 URI + QR → оплата/верификация → реальный AI-результат через Overpay → Self-Funding баланс
  - `1:45–2:20` — Архитектура Zcash и модель приватности (что скрыто, что проверяемо)
  - `2:20–2:45` — Автотесты, репозиторий, итог
- [ ] Сделать финальный коммит, запушить в GitHub, снять полный хэш: `git rev-parse HEAD`.

### Фаза 5: Официальная сдача (минимум за 3–4 часа до дедлайна 20 дек 23:59 UTC+5!)
- [ ] Загрузить видео (<15 MB) в Telegram-топик `https://t.me/zcashkz/595` и скопировать прямую ссылку на сообщение.
- [ ] Заполнить форму `https://buildz.cash/submit` **1-й раз** (выбрав нашу **Основную категорию**).
- [ ] Заполнить форму `https://buildz.cash/submit` **2-й раз** с теми же GitHub URL, commit hash и ссылкой на видео (выбрав **Overpay.com Challenge**).
- [ ] Сохранить подтверждения обеих отправок!
