# Zcash Build Weekend 2026 — Полное ТЗ и Мастер-спецификация

> Собрано из официальной Telegram-группы **Zcash Kazakhstan** (`https://t.me/zcashkz`), презентации `Zcash-Build-Weekend-Intro.pdf`, портала `https://buildz.cash`, официального гайда `https://hackmd.io/@zec/zbwmd` и страницы челленджа `https://overpay.com/zcash-build`.
>
> **Оригиналы всех официальных документов упакованы локально:**
> - `docs/official/ZBW-AI-BUILDER-GUIDE.md` — полный гайд участника и ИИ-билдера (HackMD)
> - `docs/official/TECHNICAL-GUIDE.md` — технический гайд по паттернам Applied Zcash и ограничениям
> - `docs/official/PROJECT-README-TEMPLATE.md` — официальный шаблон `README.md`
> - `docs/official/intro-slides/slide-01.png` … `slide-08.png` — все 8 слайдов презентации открытия (`Zcash-Build-Weekend-Intro.pdf`)

---

## 1. Ключевые факты и обновлённое расписание (Время Астаны, UTC+5)

> **Важное обновление:** Изначально планировался однодневный офлайн *Zcash Build Day Astana* (19 дек, 11:00–19:00), но организаторы расширили и перевели хакатон в **полностью онлайн-формат (Zcash Build Weekend)** на **2 дня: 19–20 декабря 2026**!

| Этап | Дата и время (UTC+5, Астана) | Примечание |
| --- | --- | --- |
| Старт (Открытие) | **Суббота, 19 декабря 2026, 11:00** | Разрешено начинать/готовиться заранее |
| **Дедлайн сдачи проекта** | **Воскресенье, 20 декабря 2026, 23:59** (`18:59 UTC`) | После дедлайна коммиты и правки не принимаются |
| Оценка жюри | ~1 неделя после Build Weekend | **Живой питч НЕ требуется** — жюри смотрит код, README и видео |
| Выплата призов (ориентир) | 28–29 декабря 2026 | В ZEC на shielded-адрес через безопасную форму на `buildz.cash` |

---

## 2. Участие, команды и ключевые правила

- **Кто может участвовать:** студенты, выпускники, разработчики 16+ (организатор Zechariah в General также подтвердил, что участники младше 16 тоже допускаются). Бесплатно.
- **Команда:** от **1 до 4 человек** (можно соло). Один человек — только в одной команде.
- **Обязательная регистрация:** каждый участник (включая всех тиммейтов) обязан индивидуально зарегистрироваться на Luma: `https://luma.com/event/evt-be1RhNGinpKbPaJ` (реальное имя + личный email — этот же email указывается при сабмите).
- **Язык проекта:** любой (организаторы говорят на английском, часть волонтёров/участников на русском и казахском; для 11 международных судей **README и демо лучше делать на английском** — или двуязычными EN + RU/KZ!).
- **ИИ-инструменты (Claude, Codex, Gemini и др.):** **ОФИЦИАЛЬНО РАЗРЕШЕНЫ!** Обязательно честно указать в `README.md`, где использовался ИИ, какие библиотеки/наработки взяты, и полностью понимать свой код.
- **Запрещено:** сдавать только слайды/макеты без работающего кода, выдавать моки/симуляции за реальные транзакции, коммитить приватные ключи/сид-фразы/API-ключи, делать азартные игры на реальные деньги.

### ГЛАВНЫЙ СТРАТЕГИЧЕСКИЙ ЛАЙФХАК: «1 Категория + 1 Челлендж»
Организаторы (Alijan & Zechariah в Telegram + секция 14 HackMD) официально подтвердили:
> **Один проект может участвовать одновременно в 1 основной категории И в 1 спонсорском челлендже — и может выиграть призы В ОБОИХ!**
> Для этого нужно заполнить форму `https://buildz.cash/submit` **дважды** с тем же GitHub-репозиторием, тем же хэшем коммита и тем же видео в Telegram: один раз выбрать категорию, второй раз — челлендж.

---

## 3. Призовой фонд ($5,750 в ZEC + $1,000 кредитов Overpay)

### 6 основных категорий

| # | Категория | 1 место | 2 место | 3 место | Пул |
| --- | --- | ---: | ---: | ---: | ---: |
| I | **Payments, Finance & Commerce** | $400 | $200 | $100 | $700 |
| II | **Identity, Access & Communication** | $350 | $200 | $100 | $650 |
| III | **Records & Verification** | $350 | $200 | $100 | $650 |
| IV | **Governance & Coordination** | $350 | $200 | $100 | $650 |
| V | **Games & Entertainment** | $350 | $200 | $100 | $650 |
| VI | **Developer Tools & Infrastructure** | $400 | $200 | $100 | $700 |

### 3 спонсорских челленджа

| Челлендж | Призы | Суть | Стек / требования |
| --- | --- | --- | --- |
| **Overpay.com: Open for Business** *(добавлен 19 дек!)* | **1-е: $400 ZEC + $500 кредитов**<br>2-е: $200 ZEC + $300 кредитов<br>3-е: $100 ZEC + $200 кредитов | Полезный **AI-продукт/сервис**, принимающий оплату в **Zcash** и использующий **Overpay Inference API**. Бонус: если сервис сам окупает свой AI-инференс за счёт ZEC! Подходит любая из 6 категорий. | TypeScript / Python / Ruby / Rust SDK или Norman CLI. **Идеально под наш локальный стек (Node.js / Python)!** |
| **Zingo Labs × Zcash Names (ZNS)** | 1-е: $400, 2-е: $200, 3-е: $100 ($700) | Расширить Zingo Wallet (`zingo-pc`, `zingo-mobile`, `zingolib`) интеграцией Zcash Name Service (Nym POST lookup, reverse lookup, Zcash.me верификация, регистрация имён, петиции). | Rust (`zingolib`) / React Native (`zingo-mobile`) |
| **Unstoppable Open-Source Challenge** | 1-е: $200, 2-е: $100, 3-е: $50 ($350) | Добавить фичи в open-source кошелёк Unstoppable (казахская локализация/KZT, claim-ссылки, ZIP-321 инвойсы, приватность, голосование) или форкнуть его. | Swift (iOS) / Kotlin (Android) |

### Бонусы участникам (забрать прямо сейчас!)
1. **Overpay $50 кредитов бесплатно:** `https://overpay.com/zcash-build` → приватный код доступа из Telegram: **`rocks50`** (подключить GitHub + подтвердить email; доступно до конца воскресенья 20 дек UTC, кредиты не сгорают!).
2. **Zillions Airdrop:** письмо разослано первым 500 зарегистрированным на Luma (24 часа на клейм; поддержка в Telegram: `@awasunyin`).

---

## 4. Критерии оценки и состав жюри

### Веса критериев (каждый от 0 до 5, итог из 100 баллов)
Формула: `сумма((балл / 5) * вес)`

| Критерий | Вес | На что смотрят судьи |
| --- | ---: | --- |
| **Functionality** | **30%** | Работает ли главный сценарий от начала до конца? |
| **Use of Zcash** | **25%** | Насколько осмысленно проект использует или улучшает Zcash? |
| **Usefulness & Creativity** | **20%** | Кому это нужно, какую реальную проблему решает, что нового? |
| **Privacy & Security** | **15%** | Что остаётся приватным, честная модель доверия, защита от утечек? |
| **Code Quality & Documentation** | **10%** | Сможет ли судья поднять и протестировать код по README без вопросов? |

- **Минимальные пороги баллов:** 1-е место ≥ **80/100**, 2-е ≥ **70/100**, 3-е ≥ **60/100**.
- **При равенстве баллов:** сначала побеждает более высокий балл за **Use of Zcash**, затем за **Functionality**.
- **11 судей:** Adrian Brink (Anoma), **Blake Benthall (Overpay.com)**, Edickson González (Zingo Labs), iBek Esengulov (Unstoppable Wallet), Jack Gilcrest (Mach 34), Julian Abraham (ZcashMe), Mark Henderson (Shielded Labs), Miguel Saldana (justshield.me), Samuel Akinosho (Project Tachyon), Tom Zarebczan (Odysee / CyphZec / Coffer), Tommi Niemi (Rotko Networks).

---

## 5. Технические правила и важные ограничения Zcash

1. **Zcash не запускает произвольные смарт-контракты on-chain.** В `README.md` и архитектуре ОБЯЗАТЕЛЬНО чётко разделять:
   - что гарантирует сам протокол Zcash (shielded-приватность, криптография, неизменяемость транзакции, viewing key);
   - что обеспечивает наше приложение/бэкенд (логика, база, оркестрация, AI-запросы);
   - какие есть допущения доверия (trust assumptions) и ограничения.
2. **Testnet (TAZ) vs Mainnet:** Принимаются оба, но для экспериментального/неаудированного кода с переводом средств **обязательно использовать testnet (TAZ)** или симулированные средства (с явной маркировкой).
   - Краны Testnet TAZ: `https://fauzec.com/`, `https://faucet.testnet.valargroup.dev/`
3. **Заметка от судьи Julian Abraham:** `localhost` нельзя добавить как callback URI в ZcashMe Auth — лучше задеплоить рабочее приложение на реальный домен (например, **Vercel**!), а локальный запуск тоже сделать идеальным по `README.md`.
4. **Безопасность:** Никогда не коммитить `.env`, приватные ключи, seed-фразы, API-ключи; не светить секреты на видео; не публиковать личный телефон/email в `README.md` (только имя + роль в README, контакты — только в форме сдачи).

---

## 6. Требования к сдаче проекта (Submission)

1. **GitHub-репозиторий** (публичный) с полным исходным кодом и корневым `README.md` по официальному чек-листу.
2. **Точный полный Git commit hash** (`git rev-parse HEAD` — 40 символов; ветки и короткие хэши отклоняются).
3. **Демо-видео ≤ 3 минут и < 15 MB**, опубликованное в Telegram-топике **Submit your project**: `https://t.me/zcashkz/595`.
   - Показать: живую работу главного сценария от начала до конца, реальную интеграцию Zcash, итоговый результат + понятное голосовое/текстовое объяснение.
4. **Форма на сайте:** `https://buildz.cash/submit` (заполнить **1 раз** для категории и **2-й раз** для челленджа, если участвуем в обоих!).
   - Потребуется: ссылка на сообщение с видео в `https://t.me/zcashkz/...`, полное имя, email из Luma, телефон KZ (`+7...`), ВУЗ/организация (или `None`), email тиммейтов (если есть), категория/челлендж, URL GitHub, полный commit hash.

---

## 7. Все ключевые официальные ссылки

- Портал хакатона: `https://buildz.cash/` | Форма сдачи: `https://buildz.cash/submit`
- Регистрация Luma: `https://luma.com/event/evt-be1RhNGinpKbPaJ`
- Telegram-группа: `https://t.me/zcashkz` | Топик для видео: `https://t.me/zcashkz/595`
- HackMD-гайд: `https://hackmd.io/@zec/zbwmd`
- Overpay Challenge и $50 кредитов (код `rocks50`): `https://overpay.com/zcash-build`
- Overpay Docs & Self-Funding Agent Guide:
  - `https://overpay.com/docs`
  - `https://overpay.com/docs/services/inference`
  - `https://overpay.com/docs/sdks`
  - `https://overpay.com/docs/guides/self-funding-agent`
  - `https://overpay.com/docs/protocol/spend-sessions`
- Zcash Docs & Standards:
  - ZIP-321 (Payment Requests / URIs): `https://zips.z.cash/zip-0321`
  - ZIP-311 (Payment Disclosure / Receipts): `https://zips.z.cash/zip-0311`
  - Applied Zcash Patterns: `https://appliedzcash.com/`
  - CipherPay Docs: `https://www.cipherpay.app/en/docs`
  - Zcash Names (ZNS): `https://www.zcashnames.com/docs/zns-developer-guide` | Testnet: `https://testnet.zcashnames.com/`
  - Testnet Faucets: `https://fauzec.com/` | `https://faucet.testnet.valargroup.dev/`
