import { WORLD_TRANSLATIONS } from "./worldLocales";

export type Locale = "en" | "ru" | "kz" | "es" | "zh" | "de" | "fr" | "tr";

export interface LocaleOption {
  code: Locale;
  shortCode: string;
  nativeName: string;
  englishName: string;
}

export const SUPPORTED_LOCALES: LocaleOption[] = [
  { code: "en", shortCode: "EN", nativeName: "English", englishName: "English" },
  { code: "ru", shortCode: "RU", nativeName: "Русский", englishName: "Russian" },
  { code: "kz", shortCode: "KZ", nativeName: "Қазақша", englishName: "Kazakh" },
  { code: "es", shortCode: "ES", nativeName: "Español", englishName: "Spanish" },
  { code: "zh", shortCode: "ZH", nativeName: "中文", englishName: "Chinese" },
  { code: "de", shortCode: "DE", nativeName: "Deutsch", englishName: "German" },
  { code: "fr", shortCode: "FR", nativeName: "Français", englishName: "French" },
  { code: "tr", shortCode: "TR", nativeName: "Türkçe", englishName: "Turkish" },
];

export function isSupportedLocale(value: unknown): value is Locale {
  return (
    value === "en" ||
    value === "ru" ||
    value === "kz" ||
    value === "es" ||
    value === "zh" ||
    value === "de" ||
    value === "fr" ||
    value === "tr"
  );
}

export function pickLocale<T>(
  map: Partial<Record<Locale, T>> & { en: T },
  locale: Locale
): T {
  return map[locale] ?? map.en;
}

export interface LocalizedService {
  title: string;
  tagline: string;
  placeholder: string;
  sample: string;
}

export interface FullTranslations {
  sidebar: {
    workspace: string;
    newChat: string;
    payQr: string;
    treasury: string;
    history: string;
    help: string;
    privacyPolicy: string;
    lightTheme: string;
    darkTheme: string;
  };
  chat: {
    greeting: string;
    subGreeting: string;
    inputPlaceholder: string;
    amazonPlugin: string;
    sessionLocked: string;
    sessionActive: string;
    unlockBtn: string;
    wipeBtn: string;
    unlockModalTitle: string;
    unlockModalDesc: string;
    confirmAndSend: string;
    sending: string;
    followUpHint: string;
    securityBadgesTitle: string;
    starters: Array<{
      title: string;
      desc: string;
      prompt: string;
      mode: string;
      enableAmazon: boolean;
    }>;
  };
  topbar: {
    creditsReady: string;
    sandboxMode: string;
    refresh: string;
  };
  welcome: {
    slides: Array<{
      tag: string;
      title: string;
      accent: string;
      body: string;
    }>;
    swipeHint: string;
    enterCta: string;
    skip: string;
    next: string;
  };
  workspace: {
    balanceLabel: string;
    liveLabel: string;
    sandboxLabel: string;
    primaryCta: string;
    secondaryCta: string;
    metricShielded: string;
    metricPrivacy: string;
    metricRate: string;
    shieldedValue: string;
    privacyValue: string;
    chooseService: string;
    yourRequest: string;
    useExample: string;
    attachFile: string;
    fileAttachedLabel: string;
    modelLabel: string;
    railTestnet: string;
    railLive: string;
    createInvoice: string;
    creatingInvoice: string;
    checkoutHeading: string;
    step1Short: string;
    step2Short: string;
    step3Short: string;
    amountDue: string;
    statusAwaiting: string;
    statusConfirmed: string;
    statusDelivered: string;
    openWallet: string;
    copyUri: string;
    copyAnswer: string;
    copied: string;
    optionalTxid: string;
    confirmTestnet: string;
    confirmOnchain: string;
    verifying: string;
    runAi: string;
    runningAi: string;
    resultHeadingLive: string;
    resultHeadingSandbox: string;
    downloadReceipt: string;
    verifyThisReceipt: string;
    agentTraceTitle: string;
    buyOnOverpay: string;
    invoiceCost: string;
    aiCost: string;
    surplus: string;
    newRequest: string;
  };
  payQr: {
    heading: string;
    subtitle: string;
    parseTab: string;
    buildTab: string;
    receiptTab: string;
    uriLabel: string;
    addressLabel: string;
    amountLabel: string;
    labelField: string;
    memoLabel: string;
    parseBtn: string;
    buildBtn: string;
    resultTitle: string;
    emptyHint: string;
    receiptJsonLabel: string;
    receiptUploadBtn: string;
    receiptAnswerLabel: string;
    receiptVerifyBtn: string;
    receiptValidTitle: string;
    receiptValidDesc: string;
    receiptInvalidTitle: string;
    receiptInvalidDesc: string;
    receiptExpectedHash: string;
    receiptActualHash: string;
  };
  treasury: {
    heading: string;
    subtitle: string;
    creditsCard: string;
    runwaySuffix: string;
    revenueCard: string;
    spendCard: string;
    surplusCard: string;
    allowanceTitle: string;
    allowanceDesc: string;
    confirmationsLabel: string;
    blocksWord: string;
    noKeyNotice: string;
    sessionTitle: string;
    sessionDesc: string;
    capLabel: string;
    openSession: string;
    openingSession: string;
    closeSession: string;
    activeSession: string;
  };
  history: {
    heading: string;
    subtitle: string;
    emptyTitle: string;
    emptyDesc: string;
    goWorkspace: string;
    colInvoice: string;
    colService: string;
    colMode: string;
    colPrice: string;
    colCost: string;
    colSurplus: string;
  };
  helpModal: {
    title: string;
    subtitle: string;
    steps: Array<{ title: string; desc: string }>;
    replayWelcome: string;
    close: string;
  };
  privacyModal: {
    title: string;
    subtitle: string;
    blocks: Array<{ title: string; body: string }>;
    kzTitle: string;
    kzBody: string;
    close: string;
  };
  services: Record<string, LocalizedService>;
}

export const TRANSLATIONS: Record<Locale, FullTranslations> = {
  en: {
    sidebar: {
      workspace: "Chat",
      newChat: "New chat",
      payQr: "Pay & QR",
      treasury: "Balance",
      history: "History",
      help: "Help",
      privacyPolicy: "Privacy & Security",
      lightTheme: "Light mode",
      darkTheme: "Dark mode",
    },
    chat: {
      greeting: "How can I help privately?",
      subGreeting: "Zero accounts · Zero chat logs · Paid via shielded Zcash & Overpay Spend Sessions",
      inputPlaceholder: "Ask anything privately, or toggle Amazon Search to shop with ZEC...",
      amazonPlugin: "Amazon Search ($0.03)",
      sessionLocked: "Session locked",
      sessionActive: "Private session active",
      unlockBtn: "Unlock with Zcash",
      wipeBtn: "Wipe & close",
      unlockModalTitle: "Unlock private chat with Zcash",
      unlockModalDesc:
        "One shielded Zcash payment unlocks a multi-turn Overpay Spend Session ($1.00 cap) so you can chat freely without scanning a QR on every reply.",
      confirmAndSend: "Confirm & start private chat",
      sending: "Thinking via Overpay...",
      followUpHint: "Session unlocked — ask follow-up questions freely in RAM.",
      securityBadgesTitle: "Active system security controls",
      starters: [
        {
          title: "Private Amazon Shopping",
          desc: "Live Amazon search ($0.03) + AI comparison + ZEC buy links",
          prompt: "Find the best YubiKey 5C NFC hardware security key and compare top 3 options",
          mode: "general",
          enableAmazon: true,
        },
        {
          title: "Code & Privacy Audit",
          desc: "Check code for security flaws and Zcash privacy leaks",
          prompt:
            "We built a checkout API that saves customer emails, IPs, and transparent t1-addresses in Postgres. What privacy and Zcash risks exist?",
          mode: "privacy-code-audit",
          enableAmazon: false,
        },
        {
          title: "Contract Risk Review",
          desc: "Spot red flags in freelance contracts or NDAs without logs",
          prompt:
            "Review this clause: Contractor transfers all IP including pre-existing tools forever without extra fee, and Client may cancel without paying milestones.",
          mode: "contract-redflag",
          enableAmazon: false,
        },
        {
          title: "Translate KZ / RU / EN",
          desc: "Private executive translation across three languages",
          prompt:
            "Translate naturally into English and Kazakh: ZPayAI — это приватный ИИ-чат с оплатой через Zcash без аккаунтов, банковских карт и сохранения истории.",
          mode: "kz-ru-en-translator",
          enableAmazon: false,
        },
      ],
    },
    topbar: {
      creditsReady: "Overpay",
      sandboxMode: "Sandbox",
      refresh: "Refresh balance & rate",
    },
    welcome: {
      slides: [
        {
          tag: "ZPayAI",
          title: "Private AI,",
          accent: "paid in Zcash.",
          body: "Ask AI to review contracts, audit code, or translate documents without creating an account, linking a card, or leaving chat history.",
        },
        {
          tag: "How it pays for itself",
          title: "Autonomous",
          accent: "AI credits.",
          body: "Each shielded Zcash payment covers real metered Overpay AI inference (~$0.002/call) and routes surplus back to reload credits automatically.",
        },
        {
          tag: "Private by design",
          title: "Zero logs,",
          accent: "verifiable proof.",
          body: "Your prompt stays in RAM only during the request and is never saved. Download a SHA-256 receipt when done.",
        },
      ],
      swipeHint: "Swipe or click to enter",
      enterCta: "Open ZPayAI",
      skip: "Skip",
      next: "Next",
    },
    workspace: {
      balanceLabel: "Available AI credits",
      liveLabel: "Overpay live",
      sandboxLabel: "Sandbox preview",
      primaryCta: "New request",
      secondaryCta: "Pay & QR",
      metricShielded: "Payment privacy",
      metricPrivacy: "Prompt storage",
      metricRate: "ZEC reference rate",
      shieldedValue: "Shielded ZIP-321",
      privacyValue: "Zero retention",
      chooseService: "Choose a task",
      yourRequest: "Your request",
      useExample: "Insert example",
      attachFile: "Attach file",
      fileAttachedLabel: "Loaded locally in browser",
      modelLabel: "AI model",
      railTestnet: "Testnet (TAZ)",
      railLive: "Live ZEC ($1+)",
      createInvoice: "Continue to payment",
      creatingInvoice: "Creating invoice...",
      checkoutHeading: "Zcash payment",
      step1Short: "Invoice",
      step2Short: "Paid",
      step3Short: "Answer",
      amountDue: "Amount",
      statusAwaiting: "Awaiting payment",
      statusConfirmed: "Confirmed",
      statusDelivered: "Completed",
      openWallet: "Open in Zcash wallet",
      copyUri: "Copy",
      copyAnswer: "Copy answer",
      copied: "Copied",
      optionalTxid: "Optional testnet txid",
      confirmTestnet: "Confirm test payment",
      confirmOnchain: "Check on-chain ZEC",
      verifying: "Checking...",
      runAi: "Run AI now",
      runningAi: "Running Overpay agent...",
      resultHeadingLive: "AI answer",
      resultHeadingSandbox: "Preview answer",
      downloadReceipt: "Receipt (.json)",
      verifyThisReceipt: "Verify SHA-256",
      agentTraceTitle: "Autonomous Overpay execution",
      buyOnOverpay: "Buy with ZEC on Overpay",
      invoiceCost: "Invoice",
      aiCost: "Overpay cost",
      surplus: "Net surplus",
      newRequest: "Start another",
    },
    payQr: {
      heading: "Pay & QR",
      subtitle: "Verify Zcash ZIP-321 payment links, build encrypted 512-byte memos, or verify SHA-256 receipts locally.",
      parseTab: "Verify URI",
      buildTab: "Create URI",
      receiptTab: "Verify receipt",
      uriLabel: "Zcash payment URI",
      addressLabel: "Shielded address (u1..., utest1..., zs1...)",
      amountLabel: "Amount (ZEC / TAZ)",
      labelField: "Label",
      memoLabel: "Encrypted memo (max 512 bytes)",
      parseBtn: "Verify & decode",
      buildBtn: "Generate URI & QR",
      resultTitle: "Verification result",
      emptyHint: "Paste any zcash: link on the left, or start a session in Chat to inspect its URI here.",
      receiptJsonLabel: "Receipt JSON (zpayai-receipt-*.json)",
      receiptUploadBtn: "Upload .json file",
      receiptAnswerLabel: "AI answer text to verify",
      receiptVerifyBtn: "Verify SHA-256 locally",
      receiptValidTitle: "Authentic — SHA-256 matches",
      receiptValidDesc: "This answer matches the cryptographic commitment in the receipt without sending anything to a server.",
      receiptInvalidTitle: "Mismatch — text was modified",
      receiptInvalidDesc: "The computed SHA-256 hash does not match the receipt commitment.",
      receiptExpectedHash: "Receipt SHA-256",
      receiptActualHash: "Computed SHA-256",
    },
    treasury: {
      heading: "Balance",
      subtitle: "Live Overpay balance, standing shielded ZEC reload address, and session spending caps.",
      creditsCard: "Overpay credits",
      runwaySuffix: "est. AI calls",
      revenueCard: "Session revenue",
      spendCard: "AI spend",
      surplusCard: "Net surplus",
      allowanceTitle: "Shielded reload address",
      allowanceDesc: "Send shielded ZEC to this permanent unified address to automatically top up Overpay AI credits.",
      confirmationsLabel: "Confirmations required",
      blocksWord: "blocks",
      noKeyNotice: "Add OVERPAY_API_KEY in .env.local to load your live Overpay balance and u1... reload address.",
      sessionTitle: "Spend limit session",
      sessionDesc: "Set a temporary server-side cap for consecutive AI requests via Overpay spend authorizations.",
      capLabel: "Session cap (USD cents)",
      openSession: "Open spend session",
      openingSession: "Opening...",
      closeSession: "Close session",
      activeSession: "Active session",
    },
    history: {
      heading: "Recent activity",
      subtitle: "Anonymous session summary — stores invoice totals only, never your prompts or answers.",
      emptyTitle: "No completed requests yet",
      emptyDesc: "Send a request in Chat to see its cost, savings, and receipt status here.",
      goWorkspace: "Open Chat",
      colInvoice: "Invoice",
      colService: "Service",
      colMode: "Network",
      colPrice: "Invoice",
      colCost: "AI cost",
      colSurplus: "Surplus",
    },
    helpModal: {
      title: "How ZPayAI works",
      subtitle: "Private pay-per-use AI in three simple steps.",
      steps: [
        {
          title: "1. Pick a task and type your request",
          desc: "Choose contract review, code security audit, translation, or product search — no account needed.",
        },
        {
          title: "2. Pay privately with Zcash",
          desc: "Scan the shielded ZIP-321 QR code with any Zcash wallet (Zillions, Unstoppable, Zodl, Zingo), or confirm in Testnet mode.",
        },
        {
          title: "3. Get your answer with zero history",
          desc: "ZPayAI calls Overpay AI API using its own credits (~$0.002/call), shows the answer, and deletes your prompt from memory.",
        },
      ],
      replayWelcome: "Show welcome screen",
      close: "Close",
    },
    privacyModal: {
      title: "Privacy policy",
      subtitle: "Clear separation between Zcash guarantees, ZPayAI software, and external services.",
      blocks: [
        {
          title: "What Zcash protects",
          body: "Shielded Unified (u1 / utest1) and Sapling addresses conceal sender, recipient, amount, and the encrypted 512-byte invoice memo on the blockchain.",
        },
        {
          title: "What ZPayAI collects",
          body: "No server accounts, emails, phone numbers, bank cards, or tracking cookies. Private chats stay strictly in volatile RAM; optional Saved chats remain only on your device and can be encrypted locally with AES-256-GCM.",
        },
        {
          title: "External inference processing",
          body: "When you run an AI request, the text is sent over HTTPS to Overpay's inference API to generate your response. Receipts save only SHA-256 hashes.",
        },
      ],
      kzTitle: "Kazakhstan non-commercial notice",
      kzBody:
        "Under the Law of the Republic of Kazakhstan \"On Digital Assets,\" KZT is the sole legal tender in Kazakhstan. ZPayAI is a non-commercial open-source prototype defaulting to Zcash Testnet (TAZ) and developer credits; KZT values are informational only.",
      close: "Got it",
    },
    services: {
      "private-shopping-agent": {
        title: "Private AI Shopping Agent",
        tagline: "2-step Overpay agent: searches live Amazon ($0.03), compares with AI, and creates private ZEC buy buttons.",
        placeholder: "What do you want to find & buy privately with ZEC? (e.g., YubiKey 5C NFC)...",
        sample: "YubiKey 5C NFC hardware security key",
      },
      "privacy-code-audit": {
        title: "Privacy & Code Audit",
        tagline: "Find security bugs, secret leaks, and Zcash privacy mistakes in your code.",
        placeholder: "Paste your code, API flow, or architecture notes...",
        sample:
          "We built a checkout API that saves every customer's email, IP address, and transparent t1-address in Postgres, and sends payment memos in plain text URL params. What privacy risks exist?",
      },
      "contract-redflag": {
        title: "Contract Review",
        tagline: "Spot risky clauses in freelance agreements, NDAs, and terms privately.",
        placeholder: "Paste a contract paragraph or NDA clause...",
        sample:
          "Clause 7: Contractor transfers all intellectual property including pre-existing personal tools worldwide forever without additional fee. Client may terminate immediately without paying for work in progress.",
      },
      "kz-ru-en-translator": {
        title: "KZ / RU / EN Translation",
        tagline: "Accurate private translation across Kazakh, Russian, and English.",
        placeholder: "Paste text and mention target language (EN, RU, or KZ)...",
        sample:
          "Translate into natural English and Kazakh: ZPayAI — это приватный ИИ-сервис с оплатой через Zcash без регистрации, карт и хранения переписки.",
      },
      "pitch-readme-polisher": {
        title: "Text & Pitch Editor",
        tagline: "Turn rough notes into clear resumes, pitches, or clean documentation.",
        placeholder: "Paste your rough draft, pitch, or resume bullets...",
        sample:
          "Our app lets people pay for single AI requests with Zcash QR codes instead of $20/month subscriptions, using Overpay API to cover its own AI costs.",
      },
      "private-amazon-concierge": {
        title: "Private Amazon Search",
        tagline: "Find products on Amazon via Overpay without an Amazon account.",
        placeholder: "Type a product name (e.g., YubiKey 5C NFC)...",
        sample: "YubiKey 5C NFC hardware security key",
      },
    },
  },

  ru: {
    sidebar: {
      workspace: "Чат",
      newChat: "Новый чат",
      payQr: "Оплата и QR",
      treasury: "Баланс",
      history: "История",
      help: "Помощь",
      privacyPolicy: "Безопасность",
      lightTheme: "Светлая тема",
      darkTheme: "Тёмная тема",
    },
    chat: {
      greeting: "Чем помочь приватно?",
      subGreeting: "Без аккаунта · Без логов переписки · Приватная оплата через Zcash и Overpay",
      inputPlaceholder: "Напишите любой вопрос или включите поиск Amazon для покупок за ZEC...",
      amazonPlugin: "Поиск Amazon ($0.03)",
      sessionLocked: "Сессия закрыта",
      sessionActive: "Приватная сессия активна",
      unlockBtn: "Открыть через Zcash",
      wipeBtn: "Стереть и закрыть",
      unlockModalTitle: "Открыть приватный чат через Zcash",
      unlockModalDesc:
        "Один платёж в Zcash открывает многоходовую сессию Overpay (лимит $1.00) — дальше можно общаться и задавать уточнения в 1 клик.",
      confirmAndSend: "Подтвердить и начать чат",
      sending: "Overpay готовит ответ...",
      followUpHint: "Сессия открыта — задавайте уточняющие вопросы (хранится только в RAM).",
      securityBadgesTitle: "Активные системные меры безопасности",
      starters: [
        {
          title: "Приватный поиск на Amazon",
          desc: "Живой поиск Amazon ($0.03) + сравнение ИИ + кнопки покупки за ZEC",
          prompt: "Найди лучший аппаратный ключ безопасности YubiKey 5C NFC и сравни 3 варианта",
          mode: "general",
          enableAmazon: true,
        },
        {
          title: "Аудит кода и приватности",
          desc: "Проверка кода на утечки ключей и ошибки приватности Zcash",
          prompt:
            "Мы сделали API оплаты, который хранит email, IP и прозрачный t1-адрес клиента в Postgres. Какие есть риски безопасности и приватности?",
          mode: "privacy-code-audit",
          enableAmazon: false,
        },
        {
          title: "Проверка договора",
          desc: "Поиск опасных пунктов в договорах и NDA без сохранения текста",
          prompt:
            "Проверь пункт договора: Исполнитель передаёт все права на ИС включая личные инструменты бессрочно, а Заказчик может расторгнуть договор без оплаты текущей работы.",
          mode: "contract-redflag",
          enableAmazon: false,
        },
        {
          title: "Перевод KZ / RU / EN",
          desc: "Приватный деловой перевод между тремя языками",
          prompt:
            "Переведи грамотно на английский и казахский: ZPayAI — это приватный ИИ-чат с оплатой через Zcash без аккаунтов, банковских карт и сохранения истории.",
          mode: "kz-ru-en-translator",
          enableAmazon: false,
        },
      ],
    },
    topbar: {
      creditsReady: "Overpay",
      sandboxMode: "Тестовый режим",
      refresh: "Обновить баланс и курс",
    },
    welcome: {
      slides: [
        {
          tag: "ZPayAI",
          title: "Приватный ИИ,",
          accent: "оплата в Zcash.",
          body: "Проверяйте договоры, код и переводите документы без регистрации, без привязки банковской карты и без сохранения переписки.",
        },
        {
          tag: "Самоокупаемость",
          title: "Автономный",
          accent: "баланс ИИ.",
          body: "Каждый платёж в Zcash покрывает реальную цену запроса Overpay (~$0.002), а остаток автоматически пополняет кредиты сервиса.",
        },
        {
          tag: "Приватность по умолчанию",
          title: "Без логов,",
          accent: "с честной квитанцией.",
          body: "Ваш текст живёт только в оперативной памяти во время ответа и сразу удаляется. После работы можно скачать SHA-256 квитанцию.",
        },
      ],
      swipeHint: "Свайпните или нажмите, чтобы войти",
      enterCta: "Открыть ZPayAI",
      skip: "Пропустить",
      next: "Далее",
    },
    workspace: {
      balanceLabel: "Доступные кредиты ИИ",
      liveLabel: "Overpay подключён",
      sandboxLabel: "Тестовый режим",
      primaryCta: "Новый запрос",
      secondaryCta: "Оплата и QR",
      metricShielded: "Приватность оплаты",
      metricPrivacy: "Хранение текстов",
      metricRate: "Курс ZEC",
      shieldedValue: "Приватный ZIP-321",
      privacyValue: "Не сохраняются",
      chooseService: "Выберите задачу",
      yourRequest: "Ваш запрос",
      useExample: "Вставить пример",
      attachFile: "Прикрепить файл",
      fileAttachedLabel: "Прочитано локально в браузере",
      modelLabel: "Модель ИИ",
      railTestnet: "Тестнет (TAZ)",
      railLive: "Живой ZEC (от $1)",
      createInvoice: "Перейти к оплате",
      creatingInvoice: "Создаём счёт...",
      checkoutHeading: "Оплата в Zcash",
      step1Short: "Счёт",
      step2Short: "Оплата",
      step3Short: "Ответ",
      amountDue: "К оплате",
      statusAwaiting: "Ожидает оплаты",
      statusConfirmed: "Оплата подтверждена",
      statusDelivered: "Готово",
      openWallet: "Открыть в кошельке Zcash",
      copyUri: "Копировать",
      copyAnswer: "Копировать ответ",
      copied: "Скопировано",
      optionalTxid: "Необязательно: хэш тестовой транзакции",
      confirmTestnet: "Подтвердить тестовую оплату",
      confirmOnchain: "Проверить оплату в сети ZEC",
      verifying: "Проверяем...",
      runAi: "Запустить агента ИИ",
      runningAi: "Агент Overpay работает...",
      resultHeadingLive: "Ответ ИИ",
      resultHeadingSandbox: "Предпросмотр ответа",
      downloadReceipt: "Квитанция (.json)",
      verifyThisReceipt: "Проверить SHA-256",
      agentTraceTitle: "Шаги автономного агента Overpay",
      buyOnOverpay: "Купить за ZEC на Overpay",
      invoiceCost: "Счёт",
      aiCost: "Расход Overpay",
      surplus: "Остаток",
      newRequest: "Новый запрос",
    },
    payQr: {
      heading: "Оплата и QR",
      subtitle: "Проверка ссылок Zcash ZIP-321, создание зашифрованных memo и локальная проверка SHA-256 квитанций.",
      parseTab: "Проверить URI",
      buildTab: "Создать URI",
      receiptTab: "Проверить квитанцию",
      uriLabel: "Платёжная ссылка Zcash",
      addressLabel: "Приватный адрес (u1..., utest1..., zs1...)",
      amountLabel: "Сумма (ZEC / TAZ)",
      labelField: "Название",
      memoLabel: "Зашифрованное memo (до 512 байт)",
      parseBtn: "Проверить и расшифровать",
      buildBtn: "Создать URI и QR",
      resultTitle: "Результат проверки",
      emptyHint: "Вставьте любую ссылку zcash: слева или создайте счёт в Чате — он появится здесь автоматически.",
      receiptJsonLabel: "JSON-квитанция (zpayai-receipt-*.json)",
      receiptUploadBtn: "Загрузить .json файл",
      receiptAnswerLabel: "Текст ответа ИИ для проверки",
      receiptVerifyBtn: "Проверить SHA-256 в браузере",
      receiptValidTitle: "Подлинность подтверждена — SHA-256 совпал",
      receiptValidDesc: "Текст ответа точно совпадает с криптографическим хэшем в квитанции. Проверка выполнена локально без сервера.",
      receiptInvalidTitle: "Несовпадение — текст был изменён",
      receiptInvalidDesc: "Вычисленный SHA-256 хэш не совпадает с хэшем из квитанции.",
      receiptExpectedHash: "Хэш в квитанции",
      receiptActualHash: "Вычисленный хэш",
    },
    treasury: {
      heading: "Баланс",
      subtitle: "Живой баланс Overpay, постоянный приватный адрес пополнения ZEC и лимиты на сессию.",
      creditsCard: "Кредиты Overpay",
      runwaySuffix: "запросов в запасе",
      revenueCard: "Выручка за сессию",
      spendCard: "Расход на ИИ",
      surplusCard: "Чистый остаток",
      allowanceTitle: "Приватный адрес пополнения",
      allowanceDesc: "Любой перевод ZEC на этот постоянный unified-адрес автоматически зачисляется в кредиты Overpay после подтверждения.",
      confirmationsLabel: "Нужно подтверждений",
      blocksWord: "блока",
      noKeyNotice: "Добавьте OVERPAY_API_KEY в файл .env.local, чтобы видеть реальный баланс Overpay и адрес пополнения u1...",
      sessionTitle: "Лимит расходов на сессию",
      sessionDesc: "Установите серверный лимит Overpay, чтобы серия запросов никогда не потратила лишнего.",
      capLabel: "Лимит сессии (в центах USD)",
      openSession: "Открыть лимит-сессию",
      openingSession: "Открываем...",
      closeSession: "Закрыть сессию",
      activeSession: "Активная сессия",
    },
    history: {
      heading: "Последние операции",
      subtitle: "Анонимная сводка за текущую сессию — сохраняются только суммы и расходы, без текстов ваших запросов.",
      emptyTitle: "Операций пока нет",
      emptyDesc: "Отправьте любой запрос в Чате — здесь появится отчёт по расходам и экономии.",
      goWorkspace: "Перейти в Чат",
      colInvoice: "Счёт",
      colService: "Услуга",
      colMode: "Сеть",
      colPrice: "Сумма",
      colCost: "Расход ИИ",
      colSurplus: "Остаток",
    },
    helpModal: {
      title: "Как работает ZPayAI",
      subtitle: "Приватный доступ к ИИ за три простых шага.",
      steps: [
        {
          title: "1. Выберите задачу и введите текст",
          desc: "Проверка договора, аудит кода, перевод или поиск товара — аккаунт и регистрация не нужны.",
        },
        {
          title: "2. Оплатите приватно через Zcash",
          desc: "Отсканируйте ZIP-321 QR-код в любом Zcash-кошельке (Zillions, Unstoppable, Zodl, Zingo) или подтвердите в тестнете.",
        },
        {
          title: "3. Получите ответ без следов",
          desc: "Сервис вызывает ИИ через Overpay (~$0.002 за запрос), показывает ответ и сразу очищает ваш текст из памяти.",
        },
      ],
      replayWelcome: "Показать приветствие снова",
      close: "Закрыть",
    },
    privacyModal: {
      title: "Политика конфиденциальности",
      subtitle: "Честное разделение: что защищает Zcash, что делает ZPayAI и что видит внешний API.",
      blocks: [
        {
          title: "Что скрывает протокол Zcash",
          body: "Приватные адреса Unified (u1 / utest1) и Sapling скрывают отправителя, получателя, сумму и зашифрованное 512-байтное memo в блокчейне.",
        },
        {
          title: "Что собирает ZPayAI",
          body: "Никаких серверных аккаунтов, почты, телефонов, банковских карт и рекламных cookie. Приватные чаты живут только в RAM; сохранённые чаты хранятся исключительно на вашем устройстве и могут шифроваться локальным паролем AES-256-GCM.",
        },
        {
          title: "Обработка запроса моделью ИИ",
          body: "Во время генерации ответа текст передаётся по HTTPS в API Overpay. Скачиваемая квитанция содержит только криптографические хэши SHA-256.",
        },
      ],
      kzTitle: "Уведомление по законодательству РК",
      kzBody:
        "Согласно Закону РК «О цифровых активах», единственным законным платёжным средством в Казахстане является тенге (KZT). ZPayAI является некоммерческим open-source прототипом на тестовой сети Zcash Testnet (TAZ) и кредитах разработчика; суммы в тенге носят справочный характер.",
      close: "Понятно",
    },
    services: {
      "private-shopping-agent": {
        title: "Приватный ИИ-байер (Amazon + ZEC)",
        tagline: "2-шаговый агент Overpay: ищет реальные товары на Amazon ($0.03), сравнивает через ИИ и даёт кнопки покупки за ZEC.",
        placeholder: "Что найти и сравнить для приватной покупки за ZEC? (например, YubiKey 5C NFC)...",
        sample: "YubiKey 5C NFC hardware security key",
      },
      "privacy-code-audit": {
        title: "Аудит кода и приватности",
        tagline: "Находит уязвимости, утечки ключей и ошибки приватности Zcash в коде.",
        placeholder: "Вставьте фрагмент кода или описание вашей архитектуры...",
        sample:
          "Мы сделали API оплаты, который сохраняет email, IP-адрес и прозрачный t1-адрес клиента в Postgres, а memo передаёт открытым текстом в URL. Какие есть риски приватности?",
      },
      "contract-redflag": {
        title: "Проверка договора",
        tagline: "Находит опасные пункты в договорах, NDA и офертах без сохранения текста.",
        placeholder: "Вставьте пункт договора или текст соглашения...",
        sample:
          "Пункт 7: Исполнитель передаёт все права на интеллектуальную собственность, включая ранее созданные личные инструменты, бессрочно и без доплаты. Заказчик может расторгнуть договор без оплаты текущей работы.",
      },
      "kz-ru-en-translator": {
        title: "Перевод KZ / RU / EN",
        tagline: "Точный приватный перевод между казахским, русским и английским языками.",
        placeholder: "Вставьте текст и укажите нужный язык перевода (EN, RU или KZ)...",
        sample:
          "Переведи грамотно на английский и казахский: ZPayAI — это приватный ИИ-сервис с оплатой через Zcash без регистрации, карт и хранения переписки.",
      },
      "pitch-readme-polisher": {
        title: "Редактор питча и текстов",
        tagline: "Превращает черновые заметки в сильное резюме, питч или документацию.",
        placeholder: "Вставьте черновик описания проекта, резюме или питча...",
        sample:
          "Наше приложение позволяет оплачивать разовые запросы к ИИ через QR-код Zcash вместо подписок за $20 в месяц, а расходы на ИИ автоматически покрываются через Overpay.",
      },
      "private-amazon-concierge": {
        title: "Приватный поиск на Amazon",
        tagline: "Ищет товары на Amazon через Overpay без вашего аккаунта Amazon.",
        placeholder: "Введите название товара (например, YubiKey 5C NFC)...",
        sample: "YubiKey 5C NFC hardware security key",
      },
    },
  },

  kz: {
    sidebar: {
      workspace: "Чат",
      newChat: "Жаңа чат",
      payQr: "Төлем және QR",
      treasury: "Баланс",
      history: "Тарих",
      help: "Көмек",
      privacyPolicy: "Қауіпсіздік",
      lightTheme: "Ашық тақырып",
      darkTheme: "Қараңғы тақырып",
    },
    chat: {
      greeting: "Құпия түрде немен көмектесейін?",
      subGreeting: "Аккаунтсыз · Тарихсыз · Zcash және Overpay арқылы төлем",
      inputPlaceholder: "Кез келген сұрақ жазыңыз немесе ZEC-пен сатып алу үшін Amazon іздеуді қосыңыз...",
      amazonPlugin: "Amazon іздеу ($0.03)",
      sessionLocked: "Сессия жабық",
      sessionActive: "Құпия сессия белсенді",
      unlockBtn: "Zcash арқылы ашу",
      wipeBtn: "Өшіру және жабу",
      unlockModalTitle: "Zcash арқылы құпия чатты ашу",
      unlockModalDesc:
        "Бір реттік Zcash төлемі көп сұрақты Overpay сессиясын ($1.00 шегі) ашады — әрі қарай QR сканерлемей-ақ еркін сөйлесе аласыз.",
      confirmAndSend: "Растау және чатты бастау",
      sending: "Overpay жауап дайындауда...",
      followUpHint: "Сессия ашық — нақтылау сұрақтарын еркін қойыңыз (тек RAM жадында).",
      securityBadgesTitle: "Белсенді жүйелік қауіпсіздік шаралары",
      starters: [
        {
          title: "Amazon құпия іздеу",
          desc: "Нақты Amazon іздеу ($0.03) + ЖИ салыстыру + ZEC батырмасы",
          prompt: "Ең жақсы YubiKey 5C NFC қауіпсіздік кілтін тауып, 3 нұсқаны салыстыр",
          mode: "general",
          enableAmazon: true,
        },
        {
          title: "Код және құпиялық аудиті",
          desc: "Кодтағы қауіпсіздік пен Zcash құпиялық қателерін табу",
          prompt:
            "Біз клиенттің email, IP және ашық t1-мекенжайын Postgres базасына сақтайтын төлем API жасадық. Қандай қауіпсіздік тәуекелдері бар?",
          mode: "privacy-code-audit",
          enableAmazon: false,
        },
        {
          title: "Шартты тексеру",
          desc: "Келісімшарт пен NDA-дағы қауіпті тармақтарды анықтау",
          prompt:
            "Мына тармақты тексер: Орындаушы барлық зияткерлік меншік құқықтарын бұрынғы құралдарымен бірге мәңгілікке ақысыз береді.",
          mode: "contract-redflag",
          enableAmazon: false,
        },
        {
          title: "KZ / RU / EN аударма",
          desc: "Үш тіл арасындағы сапалы құпия аударма",
          prompt:
            "Ағылшын және орыс тілдеріне табиғи түрде аудар: ZPayAI — тіркеусіз, картасыз және тарих сақтамай Zcash арқылы жұмыс істейтін құпия ЖИ чаты.",
          mode: "kz-ru-en-translator",
          enableAmazon: false,
        },
      ],
    },
    topbar: {
      creditsReady: "Overpay",
      sandboxMode: "Сынақ режимі",
      refresh: "Баланс пен бағамды жаңарту",
    },
    welcome: {
      slides: [
        {
          tag: "ZPayAI",
          title: "Құпия ЖИ,",
          accent: "Zcash арқылы.",
          body: "Тіркелмей, банк картасын байламай және сұрау тарихын сақтамай-ақ шарттарды тексеріңіз, кодты аудиттеңіз немесе мәтін аударыңыз.",
        },
        {
          tag: "Өзін-өзі ақтау",
          title: "Автономды",
          accent: "ЖИ балансы.",
          body: "Әрбір Zcash төлемі Overpay ЖИ шығынын (~$0.002) толық жабады, ал қалдығы жүйе балансын автоматты толықтырады.",
        },
        {
          tag: "Толық құпиялық",
          title: "Логсыз,",
          accent: "нақты түбіртекпен.",
          body: "Мәтініңіз тек жауап дайындау кезінде жедел жадта болады да, бірден өшіріледі. Соңында SHA-256 түбіртегін жүктей аласыз.",
        },
      ],
      swipeHint: "Кіру үшін сырғытыңыз немесе басыңыз",
      enterCta: "ZPayAI ашу",
      skip: "Өткізу",
      next: "Келесі",
    },
    workspace: {
      balanceLabel: "Қолжетімді ЖИ кредиті",
      liveLabel: "Overpay қосылған",
      sandboxLabel: "Сынақ режимі",
      primaryCta: "Жаңа сұрау",
      secondaryCta: "Төлем және QR",
      metricShielded: "Төлем құпиялығы",
      metricPrivacy: "Мәтін сақтау",
      metricRate: "ZEC бағамы",
      shieldedValue: "Құпия ZIP-321",
      privacyValue: "Сақталмайды",
      chooseService: "Қызметті таңдаңыз",
      yourRequest: "Сіздің сұрауыңыз",
      useExample: "Үлгіні қою",
      attachFile: "Файл тіркеу",
      fileAttachedLabel: "Браузерде жергілікті оқылды",
      modelLabel: "ЖИ моделі",
      railTestnet: "Тестнет (TAZ)",
      railLive: "Тікелей ZEC ($1+)",
      createInvoice: "Төлемге өту",
      creatingInvoice: "Шот жасалуда...",
      checkoutHeading: "Zcash төлемі",
      step1Short: "Шот",
      step2Short: "Төлем",
      step3Short: "Жауап",
      amountDue: "Төленетін сома",
      statusAwaiting: "Төлем күтілуде",
      statusConfirmed: "Расталды",
      statusDelivered: "Дайын",
      openWallet: "Zcash әмиянында ашу",
      copyUri: "Көшіру",
      copyAnswer: "Жауапты көшіру",
      copied: "Көшірілді",
      optionalTxid: "Қалауыңызша: тестнет txid",
      confirmTestnet: "Сынақ төлемін растау",
      confirmOnchain: "ZEC желісінде тексеру",
      verifying: "Тексерілуде...",
      runAi: "ЖИ агентін іске қосу",
      runningAi: "Overpay агенті жұмыс істеуде...",
      resultHeadingLive: "ЖИ жауабы",
      resultHeadingSandbox: "Алдын ала жауап",
      downloadReceipt: "Түбіртек (.json)",
      verifyThisReceipt: "SHA-256 тексеру",
      agentTraceTitle: "Автономды Overpay агент қадамдары",
      buyOnOverpay: "Overpay-де ZEC-пен сатып алу",
      invoiceCost: "Шот",
      aiCost: "Overpay шығыны",
      surplus: "Қалдық",
      newRequest: "Жаңа сұрау",
    },
    payQr: {
      heading: "Төлем және QR",
      subtitle: "Zcash ZIP-321 сілтемелерін тексеру, шифрланған memo жасау және SHA-256 түбіртектерін браузерде тексеру.",
      parseTab: "URI тексеру",
      buildTab: "URI жасау",
      receiptTab: "Түбіртекті тексеру",
      uriLabel: "Zcash төлем сілтемесі",
      addressLabel: "Құпия мекенжай (u1..., utest1..., zs1...)",
      amountLabel: "Сома (ZEC / TAZ)",
      labelField: "Атауы",
      memoLabel: "Шифрланған memo (ең көбі 512 байт)",
      parseBtn: "Тексеру және оқу",
      buildBtn: "URI мен QR жасау",
      resultTitle: "Тексеру нәтижесі",
      emptyHint: "Сол жаққа кез келген zcash: сілтемесін қойыңыз немесе Чатта шот жасаңыз — ол осында автоматты түрде ашылады.",
      receiptJsonLabel: "Түбіртек JSON (zpayai-receipt-*.json)",
      receiptUploadBtn: ".json файл жүктеу",
      receiptAnswerLabel: "Тексерілетін ЖИ жауабының мәтіні",
      receiptVerifyBtn: "SHA-256 жергілікті тексеру",
      receiptValidTitle: "Түпнұсқалығы расталды — SHA-256 сәйкес",
      receiptValidDesc: "Жауап мәтіні түбіртектегі криптографиялық хэшпен дәл сәйкес келеді. Тексеру серверсіз орындалды.",
      receiptInvalidTitle: "Сәйкес келмейді — мәтін өзгертілген",
      receiptInvalidDesc: "Есептелген SHA-256 хэші түбіртектегі мәнге сәйкес емес.",
      receiptExpectedHash: "Түбіртектегі SHA-256",
      receiptActualHash: "Есептелген SHA-256",
    },
    treasury: {
      heading: "Баланс",
      subtitle: "Overpay балансы, ZEC арқылы автоматты толықтыру мекенжайы және сессия шектеулері.",
      creditsCard: "Overpay кредиті",
      runwaySuffix: "сұрауға жетеді",
      revenueCard: "Сессия кірісі",
      spendCard: "ЖИ шығыны",
      surplusCard: "Таза қалдық",
      allowanceTitle: "Құпия толықтыру мекенжайы",
      allowanceDesc: "Осы тұрақты unified-мекенжайға жіберілген ZEC расталған соң Overpay балансына автоматты түседі.",
      confirmationsLabel: "Қажетті растау",
      blocksWord: "блок",
      noKeyNotice: "Нақты Overpay балансын және u1... мекенжайын көру үшін .env.local файлына OVERPAY_API_KEY қосыңыз.",
      sessionTitle: "Сессия шығын шектеуі",
      sessionDesc: "Бірнеше ЖИ сұрауы артық қаражат жұмсамауы үшін серверлік лимит орнатыңыз.",
      capLabel: "Сессия шегі (USD цент)",
      openSession: "Лимит сессиясын ашу",
      openingSession: "Ашылуда...",
      closeSession: "Сессияны жабу",
      activeSession: "Белсенді сессия",
    },
    history: {
      heading: "Соңғы операциялар",
      subtitle: "Анонимді сессия есебі — тек сомалар мен шығын сақталады, сұрау мәтіндері сақталмайды.",
      emptyTitle: "Әзірге операциялар жоқ",
      emptyDesc: "Чатта кез келген сұрау жіберіңіз — шығын мен үнем есебі осында көрінеді.",
      goWorkspace: "Чатқа өту",
      colInvoice: "Шот",
      colService: "Қызмет",
      colMode: "Желі",
      colPrice: "Сома",
      colCost: "ЖИ шығыны",
      colSurplus: "Қалдық",
    },
    helpModal: {
      title: "ZPayAI қалай жұмыс істейді",
      subtitle: "Үш қарапайым қадаммен құпия ЖИ қызметі.",
      steps: [
        {
          title: "1. Қызметті таңдап, мәтін енгізіңіз",
          desc: "Шарт тексеру, код аудиті, аударма немесе тауар іздеу — тіркелу қажет емес.",
        },
        {
          title: "2. Zcash арқылы құпия төлеңіз",
          desc: "ZIP-321 QR-кодын Zcash әмиянымен (Zillions, Unstoppable, Zodl, Zingo) сканерлеңіз немесе тестнетте растаңыз.",
        },
        {
          title: "3. Із қалдырмай жауап алыңыз",
          desc: "Жүйе Overpay арқылы ЖИ іске қосады (~$0.002), жауапты көрсетеді және мәтініңізді жадтан бірден өшіреді.",
        },
      ],
      replayWelcome: "Сәлемдесу экранын көрсету",
      close: "Жабу",
    },
    privacyModal: {
      title: "Құпиялық саясаты",
      subtitle: "Zcash протоколы, ZPayAI қосымшасы және сыртқы API арасындағы нақты шекара.",
      blocks: [
        {
          title: "Zcash нені қорғайды",
          body: "Unified (u1 / utest1) және Sapling құпия мекенжайлары блокчейнде жіберушіні, алушыны, соманы және 512 байттық шифрланған memo-ны жасырады.",
        },
        {
          title: "ZPayAI не жинайды",
          body: "Серверлік аккаунт, email, телефон нөмірі, банк картасы және бақылау cookie-лері жоқ. Құпия чаттар тек жедел жадта (RAM) сақталады, ал сақталған чаттар тек өз құрылғыңызда жатыр және AES-256-GCM құпия сөзімен шифрлана алады.",
        },
        {
          title: "Сыртқы ЖИ өңдеуі",
          body: "Жауап алу үшін мәтін HTTPS арқылы Overpay API-ға уақытша жіберіледі. Жүктелетін түбіртекте тек SHA-256 хэштері сақталады.",
        },
      ],
      kzTitle: "Қазақстан заңнамасы бойынша ескерту",
      kzBody:
        "ҚР «Цифрлық активтер туралы» заңына сәйкес Қазақстандағы жалғыз заңды төлем құралы — теңге (KZT). ZPayAI — Zcash Testnet (TAZ) және әзірлеуші кредиттерінде жұмыс істейтін коммерциялық емес open-source прототип; теңгедегі бағалар тек анықтамалық.",
      close: "Түсінікті",
    },
    services: {
      "private-shopping-agent": {
        title: "Құпия ЖИ сатып алушы (Amazon + ZEC)",
        tagline: "2-қадамды Overpay агенті: Amazon-нан нақты тауар іздейді ($0.03), ЖИ салыстырады және ZEC сатып алу батырмасын береді.",
        placeholder: "ZEC арқылы құпия іздеп сатып алғыңыз келетін тауарды жазыңыз (мысалы, YubiKey 5C NFC)...",
        sample: "YubiKey 5C NFC hardware security key",
      },
      "privacy-code-audit": {
        title: "Код және құпиялық аудиті",
        tagline: "Кодтағы осалдықтарды, кілт ағуын және Zcash қателерін табады.",
        placeholder: "Код үзіндісін немесе жүйе сипаттамасын қойыңыз...",
        sample:
          "Біз клиенттің email, IP мекенжайы және ашық t1-мекенжайын Postgres базасына сақтайтын төлем API жасадық. Қандай құпиялық тәуекелдері бар?",
      },
      "contract-redflag": {
        title: "Шартты тексеру",
        tagline: "Келісімшарт пен NDA-дағы қауіпті тармақтарды құпия түрде анықтайды.",
        placeholder: "Шарт тармағын немесе келісім мәтінін қойыңыз...",
        sample:
          "7-тармақ: Орындаушы барлық зияткерлік меншік құқықтарын, оның ішінде бұрынғы жеке құралдарын қосымша ақысыз мәңгілікке береді.",
      },
      "kz-ru-en-translator": {
        title: "KZ / RU / EN аударма",
        tagline: "Қазақша, орысша және ағылшынша арасындағы сапалы құпия аударма.",
        placeholder: "Мәтінді қойып, қай тілге аудару керегін жазыңыз (EN, RU немесе KZ)...",
        sample:
          "Ағылшын және орыс тілдеріне табиғи түрде аудар: ZPayAI — тіркеусіз, картасыз және сұрау тарихын сақтамай Zcash арқылы жұмыс істейтін құпия ЖИ сервисі.",
      },
      "pitch-readme-polisher": {
        title: "Мәтін және питч редакторы",
        tagline: "Шикі жазбаларды нақты түйіндемеге, питчке немесе құжаттамаға айналдырады.",
        placeholder: "Жоба сипаттамасын, питч немесе түйіндеме жобасын қойыңыз...",
        sample:
          "Біздің қосымша айына $20 жазылым орнына Zcash QR-коды арқылы бір реттік ЖИ сұрауына төлеуге мүмкіндік береді.",
      },
      "private-amazon-concierge": {
        title: "Amazon құпия іздеу",
        tagline: "Amazon аккаунтынсыз Overpay арқылы тауарларды құпия іздейді.",
        placeholder: "Тауар атауын жазыңыз (мысалы, YubiKey 5C NFC)...",
        sample: "YubiKey 5C NFC hardware security key",
      },
    },
  },
  ...WORLD_TRANSLATIONS,
};
