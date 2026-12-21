"use client";

import React, { useMemo, useState } from "react";
import {
  Briefcase,
  Check,
  Download,
  Globe,
  Keyboard,
  Lock,
  Palette,
  RotateCcw,
  Search,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  Trash2,
  Unlock,
  Wrench,
  X,
} from "lucide-react";
import { Locale, pickLocale, SUPPORTED_LOCALES } from "@/lib/i18n/translations";
import {
  ConversationStepsMode,
  DefaultChatPrivacy,
  InterfaceLayout,
  SearchEnginePreference,
  SendShortcutMode,
  ZPaySettings,
} from "@/lib/settings/store";

type SettingsSection = "general" | "models" | "privacy" | "browser" | "shortcuts";

interface ModelOption {
  id: string;
  label: string;
  provider: string;
  approxCostCents: number;
}

interface SettingsModalProps {
  open: boolean;
  locale: Locale;
  settings: ZPaySettings;
  models: ModelOption[];
  coreBalanceCents: number;
  overpayConnected: boolean;
  vaultEnabled: boolean;
  savedChatCount: number;
  onUpdateSettings: (patch: Partial<ZPaySettings>) => void;
  onChangeLocale: (loc: Locale) => void;
  onResetSettings: () => void;
  onOpenStyling: () => void;
  onSetVaultPassword: (password: string) => Promise<void>;
  onDisableVaultPassword: () => void;
  onLockNow: () => void;
  onExportChats: () => void;
  onClearAllData: () => void;
  onClose: () => void;
}

interface SettingsCopy {
  title: string;
  searchPlaceholder: string;
  groupPrefs: string;
  groupAgent: string;
  navGeneral: string;
  navStyling: string;
  navShortcuts: string;
  navModels: string;
  navPrivacy: string;
  navBrowser: string;
  resetAll: string;

  // General
  generalTitle: string;
  generalDesc: string;
  layoutHeading: string;
  layoutStandardTitle: string;
  layoutStandardDesc: string;
  layoutProTitle: string;
  layoutProDesc: string;
  inputBoxHeading: string;
  sendKeyLabel: string;
  sendKeyDesc: string;
  autoFocusLabel: string;
  autoFocusDesc: string;
  chatHeading: string;
  stepsLabel: string;
  stepsDesc: string;
  stepsDefault: string;
  stepsVerbose: string;
  defaultPrivacyLabel: string;
  defaultPrivacyDesc: string;
  privacyRam: string;
  privacySaved: string;

  // Models & Usage
  modelsTitle: string;
  modelsDesc: string;
  balanceCardLabel: string;
  defaultModelLabel: string;
  defaultModelDesc: string;
  sessionCapLabel: string;
  sessionCapDesc: string;
  defaultRailLabel: string;
  defaultRailDesc: string;
  railTestnet: string;
  railLive: string;
  autoAmazonLabel: string;
  autoAmazonDesc: string;

  // Privacy & Vault
  privacyTitle: string;
  privacyDesc: string;
  vaultCardTitle: string;
  vaultCardDesc: string;
  vaultActive: string;
  vaultOff: string;
  newPassPlaceholder: string;
  confirmPassPlaceholder: string;
  passMinErr: string;
  passMismatchErr: string;
  enableLock: string;
  lockNow: string;
  disableLock: string;
  dataHeading: string;
  exportChats: string;
  eraseAll: string;
  eraseDone: string;

  // Browser
  browserTitle: string;
  browserDesc: string;
  searchEngineLabel: string;
  searchEngineDesc: string;
  defaultViewLabel: string;
  defaultViewDesc: string;
  viewReader: string;
  viewFrame: string;
  sidebarWidthLabel: string;
  browserWidthLabel: string;
  resetWidths: string;

  // Shortcuts
  shortcutsTitle: string;
  shortcutsDesc: string;
  enableShortcutsLabel: string;
  enableShortcutsDesc: string;
  shortcutsList: Array<{ keys: string; action: string }>;
}

const SETTINGS_COPY: Record<Locale, SettingsCopy> = {
  en: {
    title: "Settings",
    searchPlaceholder: "Search settings...",
    groupPrefs: "PREFERENCES",
    groupAgent: "AGENT & PRIVACY",
    navGeneral: "General",
    navStyling: "Styling Studio",
    navShortcuts: "Keyboard Shortcuts",
    navModels: "Models & Usage",
    navPrivacy: "Privacy & Vault",
    navBrowser: "Private Browser",
    resetAll: "Reset all",

    generalTitle: "General",
    generalDesc: "Configure interface layout, chat input behavior, and workspace defaults.",
    layoutHeading: "Interface Layout",
    layoutStandardTitle: "Standard Workspace",
    layoutStandardDesc: "Clean interface for private chat, research, and everyday tasks.",
    layoutProTitle: "Pro & Zcash Tools",
    layoutProDesc: "Full developer view with detailed agent traces, ZIP-321 metadata, and live metrics.",
    inputBoxHeading: "Input Box",
    sendKeyLabel: "Send message",
    sendKeyDesc: "Choose which key sends a message in the chat composer.",
    autoFocusLabel: "Auto-focus composer",
    autoFocusDesc: "Focus the chat input automatically when starting a new conversation.",
    chatHeading: "Conversation",
    stepsLabel: "Conversation steps",
    stepsDesc: "Choose how much execution detail is shown for AI replies.",
    stepsDefault: "Default",
    stepsVerbose: "Verbose",
    defaultPrivacyLabel: "Default new chat mode",
    defaultPrivacyDesc: "Start new chats strictly in RAM or save them locally in the sidebar.",
    privacyRam: "Private (RAM)",
    privacySaved: "Saved locally",

    modelsTitle: "Models & Usage",
    modelsDesc: "Select your default Overpay AI model, session spend caps, and Zcash settlement rail.",
    balanceCardLabel: "Overpay Core balance",
    defaultModelLabel: "Default AI model",
    defaultModelDesc: "Preselected model when opening a new chat.",
    sessionCapLabel: "Auto Spend Session cap",
    sessionCapDesc: "Server-side Overpay spending ceiling per unlocked Zcash session.",
    defaultRailLabel: "Default Zcash network",
    defaultRailDesc: "Use safe Testnet TAZ sandbox or live Overpay ZEC credit loads.",
    railTestnet: "Testnet (TAZ)",
    railLive: "Live ZEC ($1+)",
    autoAmazonLabel: "Enable Amazon Search by default",
    autoAmazonDesc: "Start new chats with the $0.03 Overpay Amazon product search pipeline enabled.",

    privacyTitle: "Privacy & Local Vault",
    privacyDesc: "Zero server accounts. Protect saved local chats with browser-only AES-256-GCM encryption.",
    vaultCardTitle: "Local Vault Password (AES-256-GCM)",
    vaultCardDesc: "Encrypts saved chats on this device using WebCrypto PBKDF2. Password never leaves your browser.",
    vaultActive: "AES-256 lock enabled",
    vaultOff: "No password set",
    newPassPlaceholder: "Create password (min 4 chars)",
    confirmPassPlaceholder: "Confirm password",
    passMinErr: "Password must be at least 4 characters.",
    passMismatchErr: "Passwords do not match.",
    enableLock: "Enable password lock",
    lockNow: "Lock app now",
    disableLock: "Remove password",
    dataHeading: "Local Data",
    exportChats: "Export saved chats (.json)",
    eraseAll: "Erase all local chats & vault",
    eraseDone: "Cleared",

    browserTitle: "Private Browser",
    browserDesc: "Configure zero-tracking search engine, default reader mode, and split-pane sizes.",
    searchEngineLabel: "Private search engine",
    searchEngineDesc: "Used when you type search keywords into the browser bar.",
    defaultViewLabel: "Default page view",
    defaultViewDesc: "Private Reader strips trackers and scripts; Web frame renders supported sites directly.",
    viewReader: "Private Reader",
    viewFrame: "Web Frame",
    sidebarWidthLabel: "Left sidebar width",
    browserWidthLabel: "Browser panel width",
    resetWidths: "Reset panel widths",

    shortcutsTitle: "Keyboard Shortcuts",
    shortcutsDesc: "Navigate ZPayAI instantly without touching the mouse.",
    enableShortcutsLabel: "Enable keyboard shortcuts",
    enableShortcutsDesc: "Allow global hotkeys across the workspace.",
    shortcutsList: [
      { keys: "Ctrl + K", action: "Start a new chat" },
      { keys: "Ctrl + B", action: "Show or hide left sidebar" },
      { keys: "Ctrl + Shift + B", action: "Open or close Private Browser" },
      { keys: "Ctrl + Shift + S", action: "Open Styling Studio" },
      { keys: "Ctrl + ,", action: "Open Settings" },
      { keys: "Esc", action: "Close active modal or dialog" },
    ],
  },
  ru: {
    title: "Настройки",
    searchPlaceholder: "Поиск настроек...",
    groupPrefs: "ПАРАМЕТРЫ",
    groupAgent: "АГЕНТ И ПРИВАТНОСТЬ",
    navGeneral: "Основные",
    navStyling: "Стайлинг",
    navShortcuts: "Горячие клавиши",
    navModels: "Модели и расход",
    navPrivacy: "Приватность и сейф",
    navBrowser: "Приватный браузер",
    resetAll: "Сбросить всё",

    generalTitle: "Основные",
    generalDesc: "Настройте режим интерфейса, отправку сообщений и поведение рабочего пространства.",
    layoutHeading: "Режим интерфейса",
    layoutStandardTitle: "Стандартный",
    layoutStandardDesc: "Чистый интерфейс для приватного общения, поиска и повседневных задач.",
    layoutProTitle: "Профессиональный",
    layoutProDesc: "Расширенный режим с детальными шагами агента, метаданными ZIP-321 и телеметрией.",
    inputBoxHeading: "Поле ввода",
    sendKeyLabel: "Отправка сообщения",
    sendKeyDesc: "Выберите клавишу для отправки сообщения в чате.",
    autoFocusLabel: "Автофокус на ввод",
    autoFocusDesc: "Сразу переводить курсор в поле ввода при создании нового чата.",
    chatHeading: "Чат",
    stepsLabel: "Детализация шагов",
    stepsDesc: "Сколько технических подробностей показывать под ответами ИИ.",
    stepsDefault: "Обычный",
    stepsVerbose: "Подробный",
    defaultPrivacyLabel: "Режим новых чатов",
    defaultPrivacyDesc: "Открывать новые чаты только в памяти (RAM) или сохранять локально в списке слева.",
    privacyRam: "Приватный (RAM)",
    privacySaved: "Сохранённый",

    modelsTitle: "Модели и расход",
    modelsDesc: "Выберите модель Overpay по умолчанию, лимиты сессии и сеть Zcash.",
    balanceCardLabel: "Баланс кредитов Overpay",
    defaultModelLabel: "ИИ-модель по умолчанию",
    defaultModelDesc: "Модель, которая выбирается при открытии нового чата.",
    sessionCapLabel: "Лимит авто-сессии Overpay",
    sessionCapDesc: "Серверный потолок расходов на одну открытую Zcash-сессию.",
    defaultRailLabel: "Сеть Zcash по умолчанию",
    defaultRailDesc: "Безопасная тестовая сеть Testnet (TAZ) или живое пополнение Overpay ZEC.",
    railTestnet: "Testnet (TAZ)",
    railLive: "Живой ZEC ($1+)",
    autoAmazonLabel: "Включать поиск Amazon по умолчанию",
    autoAmazonDesc: "Активировать агентский поиск товаров Amazon ($0.03) в каждом новом чате.",

    privacyTitle: "Приватность и локальный сейф",
    privacyDesc: "Без аккаунта на сервере. Защитите локальные чаты шифрованием AES-256-GCM прямо в браузере.",
    vaultCardTitle: "Локальный пароль-сейф (AES-256-GCM)",
    vaultCardDesc: "Шифрует сохранённые чаты на вашем устройстве через WebCrypto PBKDF2. Пароль никуда не отправляется.",
    vaultActive: "Защита AES-256 включена",
    vaultOff: "Пароль не задан",
    newPassPlaceholder: "Придумайте пароль (от 4 символов)",
    confirmPassPlaceholder: "Повторите пароль",
    passMinErr: "Пароль должен содержать минимум 4 символа.",
    passMismatchErr: "Пароли не совпадают.",
    enableLock: "Включить защиту паролем",
    lockNow: "Заблокировать сейчас",
    disableLock: "Убрать пароль",
    dataHeading: "Локальные данные",
    exportChats: "Экспорт чатов (.json)",
    eraseAll: "Удалить все чаты и сейф",
    eraseDone: "Очищено",

    browserTitle: "Приватный браузер",
    browserDesc: "Настройте поисковик без трекеров, режим отображения сайтов и ширину панелей.",
    searchEngineLabel: "Приватный поисковик",
    searchEngineDesc: "Используется при вводе поисковых запросов в адресной строке браузера.",
    defaultViewLabel: "Режим просмотра по умолчанию",
    defaultViewDesc: "Режим чтения вырезает трекеры и скрипты; веб-фрейм открывает сайт напрямую.",
    viewReader: "Приватное чтение",
    viewFrame: "Веб-фрейм",
    sidebarWidthLabel: "Ширина левой панели",
    browserWidthLabel: "Ширина окна браузера",
    resetWidths: "Сбросить размеры окон",

    shortcutsTitle: "Горячие клавиши",
    shortcutsDesc: "Управляйте ZPayAI мгновенно с клавиатуры.",
    enableShortcutsLabel: "Включить горячие клавиши",
    enableShortcutsDesc: "Активировать быстрые сочетания клавиш в приложении.",
    shortcutsList: [
      { keys: "Ctrl + K", action: "Создать новый чат" },
      { keys: "Ctrl + B", action: "Скрыть или показать левую панель" },
      { keys: "Ctrl + Shift + B", action: "Открыть или скрыть приватный браузер" },
      { keys: "Ctrl + Shift + S", action: "Открыть Стайлинг" },
      { keys: "Ctrl + ,", action: "Открыть Настройки" },
      { keys: "Esc", action: "Закрыть активное окно" },
    ],
  },
  kz: {
    title: "Баптаулар",
    searchPlaceholder: "Баптауларды іздеу...",
    groupPrefs: "ПАРАМЕТРЛЕР",
    groupAgent: "АГЕНТ ЖӘНЕ ҚҰПИЯЛЫҚ",
    navGeneral: "Жалпы",
    navStyling: "Стильдеу",
    navShortcuts: "Перне тіркесімдері",
    navModels: "Модельдер және шығын",
    navPrivacy: "Құпиялық және сейф",
    navBrowser: "Құпия браузер",
    resetAll: "Бәрін қалпына келтіру",

    generalTitle: "Жалпы",
    generalDesc: "Интерфейс режимін, хабарлама жіберу тәсілін және жұмыс аймағын баптаңыз.",
    layoutHeading: "Интерфейс режимі",
    layoutStandardTitle: "Стандартты",
    layoutStandardDesc: "Құпия сөйлесу, іздеу және күнделікті тапсырмаларға арналған таза көрініс.",
    layoutProTitle: "Кәсіби (Pro)",
    layoutProDesc: "Агент қадамдары, ZIP-321 деректері және кеңейтілген құралдары бар толық режим.",
    inputBoxHeading: "Енгізу өрісі",
    sendKeyLabel: "Хабарлама жіберу",
    sendKeyDesc: "Чатта хабарламаны қандай пернемен жіберетініңізді таңдаңыз.",
    autoFocusLabel: "Өріске автофокус",
    autoFocusDesc: "Жаңа чат ашқанда курсорды бірден енгізу өрісіне қою.",
    chatHeading: "Чат",
    stepsLabel: "Қадамдарды көрсету",
    stepsDesc: "ЖИ жауаптарының астында қанша техникалық мәлімет көрсетілетінін таңдаңыз.",
    stepsDefault: "Қалыпты",
    stepsVerbose: "Толық",
    defaultPrivacyLabel: "Жаңа чаттар режимі",
    defaultPrivacyDesc: "Жаңа чаттарды тек жедел жадта (RAM) ашу немесе құрылғыда сақтау.",
    privacyRam: "Құпия (RAM)",
    privacySaved: "Сақталған",

    modelsTitle: "Модельдер және шығын",
    modelsDesc: "Әдепкі Overpay ЖИ моделін, сессия шегін және Zcash желісін таңдаңыз.",
    balanceCardLabel: "Overpay кредит балансы",
    defaultModelLabel: "Әдепкі ЖИ моделі",
    defaultModelDesc: "Жаңа чат ашқанда автоматты таңдалатын модель.",
    sessionCapLabel: "Авто-сессия лимиті",
    sessionCapDesc: "Бір ашылған Zcash сессиясындағы серверлік шығын шегі.",
    defaultRailLabel: "Әдепкі Zcash желісі",
    defaultRailDesc: "Қауіпсіз Testnet (TAZ) немесе нақты Overpay ZEC толықтыруы.",
    railTestnet: "Testnet (TAZ)",
    railLive: "Нақты ZEC ($1+)",
    autoAmazonLabel: "Amazon іздеуін әдепкі қосу",
    autoAmazonDesc: "Әр жаңа чатта $0.03 Amazon өнім іздеу агентін дайын күйде ашу.",

    privacyTitle: "Құпиялық және жергілікті сейф",
    privacyDesc: "Серверлік аккаунтсыз. Сақталған чаттарды браузер ішінде AES-256-GCM арқылы қорғаңыз.",
    vaultCardTitle: "Жергілікті құпия сөз сейфі (AES-256-GCM)",
    vaultCardDesc: "Чаттарды осы құрылғыда WebCrypto PBKDF2 арқылы шифрлайды. Құпия сөз серверге жіберілмейді.",
    vaultActive: "AES-256 қорғауы қосулы",
    vaultOff: "Құпия сөз орнатылмаған",
    newPassPlaceholder: "Құпия сөз ойлап табыңыз (кемі 4 таңба)",
    confirmPassPlaceholder: "Құпия сөзді қайталаңыз",
    passMinErr: "Құпия сөз кемінде 4 таңбадан тұруы керек.",
    passMismatchErr: "Құпия сөздер сәйкес келмейді.",
    enableLock: "Құпия сөзді қосу",
    lockNow: "Қазір құлыптау",
    disableLock: "Құпия сөзді өшіру",
    dataHeading: "Жергілікті деректер",
    exportChats: "Чаттарды экспорттау (.json)",
    eraseAll: "Барлық чат пен сейфті өшіру",
    eraseDone: "Тазартылды",

    browserTitle: "Құпия браузер",
    browserDesc: "Трекерсіз іздеу жүйесін, бет көрінісін және панель өлшемдерін баптаңыз.",
    searchEngineLabel: "Құпия іздеу жүйесі",
    searchEngineDesc: "Браузер жолағына іздеу сөзін жазғанда қолданылады.",
    defaultViewLabel: "Әдепкі бет режимі",
    defaultViewDesc: "Оқу режимі трекерлерді алып тастайды; веб-фрейм сайтты тікелей ашады.",
    viewReader: "Құпия оқу",
    viewFrame: "Веб-фрейм",
    sidebarWidthLabel: "Сол жақ панель ені",
    browserWidthLabel: "Браузер терезесінің ені",
    resetWidths: "Терезе өлшемдерін қалпына келтіру",

    shortcutsTitle: "Перне тіркесімдері",
    shortcutsDesc: "ZPayAI жүйесін пернетақта арқылы жылдам басқарыңыз.",
    enableShortcutsLabel: "Перне тіркесімдерін қосу",
    enableShortcutsDesc: "Жұмыс аймағында жылдам пернелерді белсендіру.",
    shortcutsList: [
      { keys: "Ctrl + K", action: "Жаңа чат бастау" },
      { keys: "Ctrl + B", action: "Сол жақ панельді жасыру немесе көрсету" },
      { keys: "Ctrl + Shift + B", action: "Құпия браузерді ашу немесе жабу" },
      { keys: "Ctrl + Shift + S", action: "Стильдеу терезесін ашу" },
      { keys: "Ctrl + ,", action: "Баптауларды ашу" },
      { keys: "Esc", action: "Ашық терезені жабу" },
    ],
  },
  es: {
    title: "Ajustes",
    searchPlaceholder: "Buscar ajustes...",
    groupPrefs: "PREFERENCIAS",
    groupAgent: "AGENTE Y PRIVACIDAD",
    navGeneral: "General",
    navStyling: "Estudio de estilo",
    navShortcuts: "Atajos de teclado",
    navModels: "Modelos y uso",
    navPrivacy: "Privacidad y bóveda",
    navBrowser: "Navegador privado",
    resetAll: "Restablecer todo",
    generalTitle: "General",
    generalDesc: "Configura el idioma, la vista del espacio de trabajo y el comportamiento del chat.",
    layoutHeading: "Diseño de interfaz",
    layoutStandardTitle: "Espacio estándar",
    layoutStandardDesc: "Interfaz limpia para chat privado, investigación y tareas diarias.",
    layoutProTitle: "Pro y herramientas Zcash",
    layoutProDesc: "Vista completa con trazas detalladas del agente, metadatos ZIP-321 y métricas.",
    inputBoxHeading: "Campo de entrada",
    sendKeyLabel: "Enviar mensaje",
    sendKeyDesc: "Elige qué tecla envía el mensaje en el chat.",
    autoFocusLabel: "Enfoque automático",
    autoFocusDesc: "Coloca el cursor en el cuadro de texto al iniciar un nuevo chat.",
    chatHeading: "Conversación",
    stepsLabel: "Detalle de pasos",
    stepsDesc: "Nivel de detalle técnico mostrado bajo las respuestas de la IA.",
    stepsDefault: "Normal",
    stepsVerbose: "Detallado",
    defaultPrivacyLabel: "Modo de chat predeterminado",
    defaultPrivacyDesc: "Inicia nuevos chats solo en RAM o guárdalos localmente en el dispositivo.",
    privacyRam: "Privado (RAM)",
    privacySaved: "Guardado local",
    modelsTitle: "Modelos y uso",
    modelsDesc: "Elige tu modelo predeterminado, límites de sesión y red Zcash.",
    balanceCardLabel: "Saldo Overpay Core",
    defaultModelLabel: "Modelo de IA predeterminado",
    defaultModelDesc: "Modelo preseleccionado al abrir un chat nuevo.",
    sessionCapLabel: "Límite automático de sesión",
    sessionCapDesc: "Tope máximo de gasto en Overpay por cada sesión desbloqueada.",
    defaultRailLabel: "Red Zcash predeterminada",
    defaultRailDesc: "Usa el sandbox Testnet TAZ o recargas reales de ZEC en Overpay.",
    railTestnet: "Testnet (TAZ)",
    railLive: "ZEC real ($1+)",
    autoAmazonLabel: "Activar Amazon por defecto",
    autoAmazonDesc: "Inicia nuevos chats con el buscador privado de Amazon ($0.03) activo.",
    privacyTitle: "Privacidad y bóveda local",
    privacyDesc: "Sin cuentas en servidor. Protege tus chats locales con cifrado AES-256-GCM.",
    vaultCardTitle: "Contraseña de bóveda local (AES-256-GCM)",
    vaultCardDesc: "Cifra tus chats guardados en este dispositivo con WebCrypto PBKDF2.",
    vaultActive: "Bloqueo AES-256 activo",
    vaultOff: "Sin contraseña",
    newPassPlaceholder: "Crear contraseña (mín. 4 caracteres)",
    confirmPassPlaceholder: "Confirmar contraseña",
    passMinErr: "La contraseña debe tener al menos 4 caracteres.",
    passMismatchErr: "Las contraseñas no coinciden.",
    enableLock: "Activar bloqueo",
    lockNow: "Bloquear ahora",
    disableLock: "Quitar contraseña",
    dataHeading: "Datos locales",
    exportChats: "Exportar chats (.json)",
    eraseAll: "Borrar todos los chats y bóveda",
    eraseDone: "Borrado",
    browserTitle: "Navegador privado",
    browserDesc: "Configura buscador sin rastreo, modo lector y tamaños de paneles.",
    searchEngineLabel: "Buscador privado",
    searchEngineDesc: "Se usa al escribir palabras clave en la barra del navegador.",
    defaultViewLabel: "Vista de página predeterminada",
    defaultViewDesc: "El modo Lector elimina rastreadores; el marco web carga el sitio directo.",
    viewReader: "Lector privado",
    viewFrame: "Marco web",
    sidebarWidthLabel: "Ancho de barra lateral",
    browserWidthLabel: "Ancho del panel navegador",
    resetWidths: "Restablecer anchos",
    shortcutsTitle: "Atajos de teclado",
    shortcutsDesc: "Navega por ZPayAI al instante desde el teclado.",
    enableShortcutsLabel: "Activar atajos de teclado",
    enableShortcutsDesc: "Permite accesos rápidos globales en el espacio de trabajo.",
    shortcutsList: [
      { keys: "Ctrl + K", action: "Iniciar un chat nuevo" },
      { keys: "Ctrl + B", action: "Mostrar u ocultar barra lateral" },
      { keys: "Ctrl + Shift + B", action: "Abrir o cerrar navegador privado" },
      { keys: "Ctrl + Shift + S", action: "Abrir Estudio de estilo" },
      { keys: "Ctrl + ,", action: "Abrir Ajustes" },
      { keys: "Esc", action: "Cerrar ventana activa" },
    ],
  },
  zh: {
    title: "设置",
    searchPlaceholder: "搜索设置...",
    groupPrefs: "偏好设置",
    groupAgent: "智能体与隐私",
    navGeneral: "常规",
    navStyling: "视觉风格",
    navShortcuts: "快捷键",
    navModels: "模型与额度",
    navPrivacy: "隐私与保险库",
    navBrowser: "隐私浏览器",
    resetAll: "全部重置",
    generalTitle: "常规",
    generalDesc: "配置界面语言、工作区布局以及对话输入行为。",
    layoutHeading: "界面布局",
    layoutStandardTitle: "标准工作区",
    layoutStandardDesc: "简洁高效的私密对话、搜索与日常任务界面。",
    layoutProTitle: "专业与 Zcash 工具",
    layoutProDesc: "显示完整的代理步骤、ZIP-321 元数据与实时指标。",
    inputBoxHeading: "输入框",
    sendKeyLabel: "发送快捷键",
    sendKeyDesc: "选择在输入框中发送消息的按键方式。",
    autoFocusLabel: "自动聚焦输入框",
    autoFocusDesc: "新建对话时自动将光标置于输入框中。",
    chatHeading: "对话",
    stepsLabel: "执行步骤详情",
    stepsDesc: "控制在 AI 回复下方显示多少技术执行细节。",
    stepsDefault: "标准",
    stepsVerbose: "详细",
    defaultPrivacyLabel: "新对话默认模式",
    defaultPrivacyDesc: "选择默认仅存于内存或自动保存在本地设备。",
    privacyRam: "私密 (RAM)",
    privacySaved: "本地保存",
    modelsTitle: "模型与额度",
    modelsDesc: "选择默认 AI 模型、会话消费上限和 Zcash 结算网络。",
    balanceCardLabel: "Overpay 核心余额",
    defaultModelLabel: "默认 AI 模型",
    defaultModelDesc: "打开新对话时预选的模型。",
    sessionCapLabel: "自动消费会话上限",
    sessionCapDesc: "每次解锁 Zcash 会话的服务端最高消费限额。",
    defaultRailLabel: "默认 Zcash 网络",
    defaultRailDesc: "使用 Testnet TAZ 沙盒或真实 Overpay ZEC 充值。",
    railTestnet: "测试网 (TAZ)",
    railLive: "主网 ZEC ($1+)",
    autoAmazonLabel: "默认启用 Amazon 搜索",
    autoAmazonDesc: "新建对话时自动启用 $0.03 Overpay Amazon 检索。",
    privacyTitle: "隐私与本地保险库",
    privacyDesc: "零云端账号。使用纯浏览器端 AES-256-GCM 加密保护本地对话。",
    vaultCardTitle: "本地保险库密码 (AES-256-GCM)",
    vaultCardDesc: "使用 WebCrypto PBKDF2 在本机加密对话，密码绝不离开浏览器。",
    vaultActive: "AES-256 加密已开启",
    vaultOff: "未设置密码",
    newPassPlaceholder: "创建密码（至少 4 位）",
    confirmPassPlaceholder: "确认密码",
    passMinErr: "密码长度至少为 4 个字符。",
    passMismatchErr: "两次输入的密码不一致。",
    enableLock: "启用密码锁",
    lockNow: "立即锁定",
    disableLock: "移除密码",
    dataHeading: "本地数据",
    exportChats: "导出对话 (.json)",
    eraseAll: "清除所有本地对话与保险库",
    eraseDone: "已清除",
    browserTitle: "隐私浏览器",
    browserDesc: "配置无追踪搜索引擎、默认阅读模式与分栏宽度。",
    searchEngineLabel: "隐私搜索引擎",
    searchEngineDesc: "在浏览器地址栏输入关键词时默认使用。",
    defaultViewLabel: "默认页面视图",
    defaultViewDesc: "隐私阅读会过滤追踪脚本；网页框架直接渲染支持的站点。",
    viewReader: "隐私阅读",
    viewFrame: "网页框架",
    sidebarWidthLabel: "左侧栏宽度",
    browserWidthLabel: "右侧浏览器宽度",
    resetWidths: "重置分栏宽度",
    shortcutsTitle: "快捷键",
    shortcutsDesc: "无需鼠标，使用快捷键高效操作 ZPayAI。",
    enableShortcutsLabel: "启用键盘快捷键",
    enableShortcutsDesc: "在工作区启用全局快捷操作。",
    shortcutsList: [
      { keys: "Ctrl + K", action: "新建对话" },
      { keys: "Ctrl + B", action: "显示或隐藏左侧栏" },
      { keys: "Ctrl + Shift + B", action: "打开或关闭隐私浏览器" },
      { keys: "Ctrl + Shift + S", action: "打开视觉风格设置" },
      { keys: "Ctrl + ,", action: "打开设置" },
      { keys: "Esc", action: "关闭当前弹窗" },
    ],
  },
  de: {
    title: "Einstellungen",
    searchPlaceholder: "Einstellungen durchsuchen...",
    groupPrefs: "EINSTELLUNGEN",
    groupAgent: "AGENT & DATENSCHUTZ",
    navGeneral: "Allgemein",
    navStyling: "Design-Studio",
    navShortcuts: "Tastenkürzel",
    navModels: "Modelle & Nutzung",
    navPrivacy: "Datenschutz & Tresor",
    navBrowser: "Privater Browser",
    resetAll: "Alles zurücksetzen",
    generalTitle: "Allgemein",
    generalDesc: "Konfiguriere Sprache, Layout, Eingabeverhalten und Standardoptionen.",
    layoutHeading: "Oberflächen-Layout",
    layoutStandardTitle: "Standard-Arbeitsbereich",
    layoutStandardDesc: "Klare Oberfläche für private Chats, Recherche und den Alltag.",
    layoutProTitle: "Pro & Zcash-Tools",
    layoutProDesc: "Vollständige Entwickleransicht mit Agenten-Spuren und ZIP-321-Metadaten.",
    inputBoxHeading: "Eingabefeld",
    sendKeyLabel: "Nachricht senden",
    sendKeyDesc: "Wähle die Taste zum Absenden einer Nachricht.",
    autoFocusLabel: "Eingabefeld automatisch fokussieren",
    autoFocusDesc: "Setzt den Cursor beim Start eines neuen Chats direkt ins Textfeld.",
    chatHeading: "Konversation",
    stepsLabel: "Ausführungsschritte",
    stepsDesc: "Wie viele technische Details unter KI-Antworten angezeigt werden.",
    stepsDefault: "Standard",
    stepsVerbose: "Ausführlich",
    defaultPrivacyLabel: "Standardmodus für neue Chats",
    defaultPrivacyDesc: "Starte neue Chats nur im RAM oder speichere sie lokal auf dem Gerät.",
    privacyRam: "Privat (RAM)",
    privacySaved: "Lokal gespeichert",
    modelsTitle: "Modelle & Nutzung",
    modelsDesc: "Wähle Standard-KI-Modell, Sitzungslimits und Zcash-Netzwerk.",
    balanceCardLabel: "Overpay Core-Guthaben",
    defaultModelLabel: "Standard-KI-Modell",
    defaultModelDesc: "Vorausgewähltes Modell für neue Chats.",
    sessionCapLabel: "Automatisches Sitzungslimit",
    sessionCapDesc: "Serverseitige Ausgabengrenze pro freigeschalteter Zcash-Sitzung.",
    defaultRailLabel: "Standard-Zcash-Netzwerk",
    defaultRailDesc: "Sicheres Testnet TAZ oder echtes Overpay-ZEC-Guthaben.",
    railTestnet: "Testnet (TAZ)",
    railLive: "Live-ZEC ($1+)",
    autoAmazonLabel: "Amazon-Suche standardmäßig aktiv",
    autoAmazonDesc: "Startet neue Chats direkt mit der $0.03 Overpay Amazon-Suche.",
    privacyTitle: "Datenschutz & Lokaler Tresor",
    privacyDesc: "Keine Server-Konten. Schütze lokale Chats mit AES-256-GCM im Browser.",
    vaultCardTitle: "Lokales Tresor-Passwort (AES-256-GCM)",
    vaultCardDesc: "Verschlüsselt gespeicherte Chats lokal mit WebCrypto PBKDF2.",
    vaultActive: "AES-256-Sperre aktiv",
    vaultOff: "Kein Passwort gesetzt",
    newPassPlaceholder: "Passwort erstellen (mind. 4 Zeichen)",
    confirmPassPlaceholder: "Passwort bestätigen",
    passMinErr: "Das Passwort muss mindestens 4 Zeichen lang sein.",
    passMismatchErr: "Die Passwörter stimmen nicht überein.",
    enableLock: "Passwortsperre aktivieren",
    lockNow: "Jetzt sperren",
    disableLock: "Passwort entfernen",
    dataHeading: "Lokale Daten",
    exportChats: "Chats exportieren (.json)",
    eraseAll: "Alle lokalen Chats & Tresor löschen",
    eraseDone: "Gelöscht",
    browserTitle: "Privater Browser",
    browserDesc: "Konfiguriere Suchmaschine ohne Tracking, Leseansicht und Panelgrößen.",
    searchEngineLabel: "Private Suchmaschine",
    searchEngineDesc: "Wird bei Suchbegriffen in der Browserleiste genutzt.",
    defaultViewLabel: "Standard-Seitenansicht",
    defaultViewDesc: "Der Reader entfernt Tracker; Web-Frame zeigt unterstützte Seiten direkt.",
    viewReader: "Privater Reader",
    viewFrame: "Web-Frame",
    sidebarWidthLabel: "Breite der Seitenleiste",
    browserWidthLabel: "Breite des Browser-Panels",
    resetWidths: "Panelbreiten zurücksetzen",
    shortcutsTitle: "Tastenkürzel",
    shortcutsDesc: "Steuere ZPayAI blitzschnell per Tastatur.",
    enableShortcutsLabel: "Tastenkürzel aktivieren",
    enableShortcutsDesc: "Globale Shortcuts im Arbeitsbereich erlauben.",
    shortcutsList: [
      { keys: "Ctrl + K", action: "Neuen Chat starten" },
      { keys: "Ctrl + B", action: "Seitenleiste ein-/ausblenden" },
      { keys: "Ctrl + Shift + B", action: "Privaten Browser öffnen/schließen" },
      { keys: "Ctrl + Shift + S", action: "Design-Studio öffnen" },
      { keys: "Ctrl + ,", action: "Einstellungen öffnen" },
      { keys: "Esc", action: "Aktives Fenster schließen" },
    ],
  },
  fr: {
    title: "Paramètres",
    searchPlaceholder: "Rechercher un paramètre...",
    groupPrefs: "PRÉFÉRENCES",
    groupAgent: "AGENT & CONFIDENTIALITÉ",
    navGeneral: "Général",
    navStyling: "Studio de style",
    navShortcuts: "Raccourcis clavier",
    navModels: "Modèles & usage",
    navPrivacy: "Vie privée & coffre",
    navBrowser: "Navigateur privé",
    resetAll: "Tout réinitialiser",
    generalTitle: "Général",
    generalDesc: "Configurez la langue, la mise en page et le comportement du chat.",
    layoutHeading: "Disposition de l'interface",
    layoutStandardTitle: "Espace standard",
    layoutStandardDesc: "Interface épurée pour le chat privé, la recherche et le quotidien.",
    layoutProTitle: "Pro & outils Zcash",
    layoutProDesc: "Vue complète avec traces de l'agent, métadonnées ZIP-321 et métriques.",
    inputBoxHeading: "Zone de saisie",
    sendKeyLabel: "Envoi du message",
    sendKeyDesc: "Choisissez la touche utilisée pour envoyer un message.",
    autoFocusLabel: "Focus automatique",
    autoFocusDesc: "Place automatiquement le curseur dans la saisie lors d'un nouveau chat.",
    chatHeading: "Conversation",
    stepsLabel: "Détail des étapes",
    stepsDesc: "Niveau de détails techniques affichés sous les réponses de l'IA.",
    stepsDefault: "Standard",
    stepsVerbose: "Détaillé",
    defaultPrivacyLabel: "Mode des nouveaux chats",
    defaultPrivacyDesc: "Démarrez en RAM uniquement ou sauvegardez localement sur cet appareil.",
    privacyRam: "Privé (RAM)",
    privacySaved: "Enregistré localement",
    modelsTitle: "Modèles & usage",
    modelsDesc: "Choisissez votre modèle par défaut, les plafonds et le réseau Zcash.",
    balanceCardLabel: "Solde Overpay Core",
    defaultModelLabel: "Modèle IA par défaut",
    defaultModelDesc: "Modèle présélectionné lors de l'ouverture d'un nouveau chat.",
    sessionCapLabel: "Plafond automatique de session",
    sessionCapDesc: "Plafond de dépense côté serveur par session Zcash déverrouillée.",
    defaultRailLabel: "Réseau Zcash par défaut",
    defaultRailDesc: "Testnet TAZ sécurisé ou recharges ZEC réelles sur Overpay.",
    railTestnet: "Testnet (TAZ)",
    railLive: "ZEC réel ($1+)",
    autoAmazonLabel: "Activer Amazon par défaut",
    autoAmazonDesc: "Active la recherche Amazon Overpay ($0.03) dès l'ouverture d'un chat.",
    privacyTitle: "Confidentialité & coffre local",
    privacyDesc: "Aucun compte serveur. Protégez vos chats locaux en AES-256-GCM.",
    vaultCardTitle: "Mot de passe du coffre local (AES-256-GCM)",
    vaultCardDesc: "Chiffre vos chats enregistrés localement via WebCrypto PBKDF2.",
    vaultActive: "Verrou AES-256 actif",
    vaultOff: "Aucun mot de passe",
    newPassPlaceholder: "Créer un mot de passe (min. 4 car.)",
    confirmPassPlaceholder: "Confirmer le mot de passe",
    passMinErr: "Le mot de passe doit contenir au moins 4 caractères.",
    passMismatchErr: "Les mots de passe ne correspondent pas.",
    enableLock: "Activer le verrouillage",
    lockNow: "Verrouiller maintenant",
    disableLock: "Supprimer le mot de passe",
    dataHeading: "Données locales",
    exportChats: "Exporter les chats (.json)",
    eraseAll: "Effacer tous les chats et le coffre",
    eraseDone: "Effacé",
    browserTitle: "Navigateur privé",
    browserDesc: "Configurez le moteur sans pistage, le mode lecteur et la largeur des panneaux.",
    searchEngineLabel: "Moteur de recherche privé",
    searchEngineDesc: "Utilisé lorsque vous saisissez des mots-clés dans le navigateur.",
    defaultViewLabel: "Affichage par défaut",
    defaultViewDesc: "Le Lecteur supprime les traceurs ; le cadre web affiche directement le site.",
    viewReader: "Lecteur privé",
    viewFrame: "Cadre web",
    sidebarWidthLabel: "Largeur de la barre latérale",
    browserWidthLabel: "Largeur du panneau navigateur",
    resetWidths: "Réinitialiser les largeurs",
    shortcutsTitle: "Raccourcis clavier",
    shortcutsDesc: "Naviguez instantanément dans ZPayAI au clavier.",
    enableShortcutsLabel: "Activer les raccourcis clavier",
    enableShortcutsDesc: "Autorise les raccourcis globaux dans l'espace de travail.",
    shortcutsList: [
      { keys: "Ctrl + K", action: "Démarrer un nouveau chat" },
      { keys: "Ctrl + B", action: "Afficher ou masquer la barre latérale" },
      { keys: "Ctrl + Shift + B", action: "Ouvrir ou fermer le navigateur privé" },
      { keys: "Ctrl + Shift + S", action: "Ouvrir le Studio de style" },
      { keys: "Ctrl + ,", action: "Ouvrir les Paramètres" },
      { keys: "Esc", action: "Fermer la fenêtre active" },
    ],
  },
  tr: {
    title: "Ayarlar",
    searchPlaceholder: "Ayarlarda ara...",
    groupPrefs: "TERCİHLER",
    groupAgent: "AJAN VE GİZLİLİK",
    navGeneral: "Genel",
    navStyling: "Stil Stüdyosu",
    navShortcuts: "Klavye Kısayolları",
    navModels: "Modeller ve Kullanım",
    navPrivacy: "Gizlilik ve Kasa",
    navBrowser: "Gizli Tarayıcı",
    resetAll: "Tümünü sıfırla",
    generalTitle: "Genel",
    generalDesc: "Dili, arayüz düzenini ve sohbet giriş davranışını yapılandırın.",
    layoutHeading: "Arayüz Düzeni",
    layoutStandardTitle: "Standart Çalışma Alanı",
    layoutStandardDesc: "Gizli sohbet, araştırma ve günlük işler için sade arayüz.",
    layoutProTitle: "Pro ve Zcash Araçları",
    layoutProDesc: "Ayrıntılı ajan adımları, ZIP-321 verileri ve canlı metriklerle tam görünüm.",
    inputBoxHeading: "Giriş Kutusu",
    sendKeyLabel: "Mesaj gönderme",
    sendKeyDesc: "Sohbette mesaj göndermek için kullanılacak tuşu seçin.",
    autoFocusLabel: "Otomatik odaklanma",
    autoFocusDesc: "Yeni sohbet başlatıldığında imleci otomatik giriş alanına getirir.",
    chatHeading: "Sohbet",
    stepsLabel: "Adım ayrıntısı",
    stepsDesc: "YZ yanıtlarının altında ne kadar teknik detay gösterileceğini seçin.",
    stepsDefault: "Varsayılan",
    stepsVerbose: "Ayrıntılı",
    defaultPrivacyLabel: "Yeni sohbet modu",
    defaultPrivacyDesc: "Yeni sohbetleri yalnızca RAM'de başlatın veya cihazda saklayın.",
    privacyRam: "Gizli (RAM)",
    privacySaved: "Yerel kayıt",
    modelsTitle: "Modeller ve Kullanım",
    modelsDesc: "Varsayılan YZ modelini, oturum limitlerini ve Zcash ağını seçin.",
    balanceCardLabel: "Overpay Core bakiyesi",
    defaultModelLabel: "Varsayılan YZ modeli",
    defaultModelDesc: "Yeni sohbet açıldığında seçili gelen model.",
    sessionCapLabel: "Otomatik oturum limiti",
    sessionCapDesc: "Her açılan Zcash oturumu için sunucu tarafı harcama üst sınırı.",
    defaultRailLabel: "Varsayılan Zcash ağı",
    defaultRailDesc: "Güvenli Testnet TAZ veya canlı Overpay ZEC kredisi kullanın.",
    railTestnet: "Testnet (TAZ)",
    railLive: "Canlı ZEC ($1+)",
    autoAmazonLabel: "Amazon Aramasını varsayılan aç",
    autoAmazonDesc: "Yeni sohbetleri $0.03 Overpay Amazon araması açık başlatır.",
    privacyTitle: "Gizlilik ve Yerel Kasa",
    privacyDesc: "Sunucu hesabı yok. Yerel sohbetlerinizi tarayıcı içi AES-256-GCM ile koruyun.",
    vaultCardTitle: "Yerel Kasa Parolası (AES-256-GCM)",
    vaultCardDesc: "Kayıtlı sohbetleri WebCrypto PBKDF2 ile cihazınızda şifreler.",
    vaultActive: "AES-256 kilidi etkin",
    vaultOff: "Parola ayarlanmadı",
    newPassPlaceholder: "Parola oluştur (en az 4 karakter)",
    confirmPassPlaceholder: "Parolayı onayla",
    passMinErr: "Parola en az 4 karakter olmalıdır.",
    passMismatchErr: "Parolalar eşleşmiyor.",
    enableLock: "Parola kilidini aç",
    lockNow: "Şimdi kilitle",
    disableLock: "Parolayı kaldır",
    dataHeading: "Yerel Veriler",
    exportChats: "Sohbetleri dışa aktar (.json)",
    eraseAll: "Tüm yerel sohbetleri ve kasayı sil",
    eraseDone: "Temizlendi",
    browserTitle: "Gizli Tarayıcı",
    browserDesc: "İzleme yapmayan arama motorunu, okuma modunu ve panel genişliklerini ayarlayın.",
    searchEngineLabel: "Gizli arama motoru",
    searchEngineDesc: "Tarayıcı çubuğuna anahtar kelime yazdığınızda kullanılır.",
    defaultViewLabel: "Varsayılan sayfa görünümü",
    defaultViewDesc: "Okuyucu izleyicileri temizler; Web Çerçevesi desteklenen siteleri doğrudan açar.",
    viewReader: "Gizli Okuyucu",
    viewFrame: "Web Çerçevesi",
    sidebarWidthLabel: "Sol kenar çubuğu genişliği",
    browserWidthLabel: "Tarayıcı paneli genişliği",
    resetWidths: "Genişlikleri sıfırla",
    shortcutsTitle: "Klavye Kısayolları",
    shortcutsDesc: "Fareye dokunmadan ZPayAI'yi anında yönetin.",
    enableShortcutsLabel: "Klavye kısayollarını etkinleştir",
    enableShortcutsDesc: "Çalışma alanında genel kısayol tuşlarına izin ver.",
    shortcutsList: [
      { keys: "Ctrl + K", action: "Yeni sohbet başlat" },
      { keys: "Ctrl + B", action: "Sol paneli göster veya gizle" },
      { keys: "Ctrl + Shift + B", action: "Gizli tarayıcıyı aç veya kapat" },
      { keys: "Ctrl + Shift + S", action: "Stil Stüdyosu'nu aç" },
      { keys: "Ctrl + ,", action: "Ayarları aç" },
      { keys: "Esc", action: "Etkin pencereyi kapat" },
    ],
  },
};

export function SettingsModal({
  open,
  locale,
  settings,
  models,
  coreBalanceCents,
  overpayConnected,
  vaultEnabled,
  savedChatCount,
  onUpdateSettings,
  onChangeLocale,
  onResetSettings,
  onOpenStyling,
  onSetVaultPassword,
  onDisableVaultPassword,
  onLockNow,
  onExportChats,
  onClearAllData,
  onClose,
}: SettingsModalProps) {
  const c = pickLocale(SETTINGS_COPY, locale);
  const langMeta =
    (
      {
        en: { heading: "Interface & AI Language", desc: "Changes the entire workspace language and default AI response language." },
        ru: { heading: "Язык интерфейса и ИИ", desc: "Меняет язык всего приложения и основной язык ответов ИИ." },
        kz: { heading: "Интерфейс және ЖИ тілі", desc: "Бүкіл қосымшаның және ЖИ жауаптарының тілін өзгертеді." },
        es: { heading: "Idioma de la interfaz y la IA", desc: "Cambia el idioma de toda la aplicación y de las respuestas de la IA." },
        zh: { heading: "界面与 AI 语言", desc: "切换整个应用界面语言以及 AI 默认回复语言。" },
        de: { heading: "Sprache für Oberfläche & KI", desc: "Ändert die Sprache der gesamten App und der KI-Antworten." },
        fr: { heading: "Langue de l'interface et de l'IA", desc: "Modifie la langue de toute l'application et des réponses IA." },
        tr: { heading: "Arayüz ve YZ Dili", desc: "Tüm uygulamanın ve yapay zekâ yanıtlarının dilini değiştirir." },
      } as const
    )[locale] ?? { heading: "Interface & AI Language", desc: "Changes the entire workspace language and default AI response language." };
  const [section, setSection] = useState<SettingsSection>("general");
  const [searchQuery, setSearchQuery] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passError, setPassError] = useState<string | null>(null);
  const [savingPass, setSavingPass] = useState(false);
  const [erased, setErased] = useState(false);
  const [closing, setClosing] = useState(false);

  const requestClose = () => {
    setClosing(true);
    setTimeout(() => {
      setClosing(false);
      onClose();
    }, 180);
  };

  const navItems = useMemo(
    () => [
      {
        group: "prefs",
        id: "general" as const,
        label: c.navGeneral,
        icon: SettingsIcon,
        keywords: "general layout enter ctrl focus steps privacy chat стандартный основные жалпы",
      },
      {
        group: "prefs",
        id: "styling" as const,
        label: c.navStyling,
        icon: Palette,
        keywords: "styling theme color background accent font motion стайлинг цвета фон шрифт стильдеу",
      },
      {
        group: "prefs",
        id: "shortcuts" as const,
        label: c.navShortcuts,
        icon: Keyboard,
        keywords: "keyboard shortcuts hotkeys клавиши перне",
      },
      {
        group: "agent",
        id: "models" as const,
        label: c.navModels,
        icon: Sparkles,
        keywords: "models usage overpay credits zcash amazon spend session модели расход кредит",
      },
      {
        group: "agent",
        id: "privacy" as const,
        label: c.navPrivacy,
        icon: ShieldCheck,
        keywords: "privacy vault password aes lock export erase приватность пароль сейф құпиялық",
      },
      {
        group: "agent",
        id: "browser" as const,
        label: c.navBrowser,
        icon: Globe,
        keywords: "browser search duckduckgo wikipedia width reader iframe браузер поиск ширина",
      },
    ],
    [c]
  );

  const filteredNav = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return navItems;
    return navItems.filter(
      (item) =>
        item.label.toLowerCase().includes(q) || item.keywords.toLowerCase().includes(q)
    );
  }, [navItems, searchQuery]);

  if (!open && !closing) return null;

  const handleEnableVault = async () => {
    setPassError(null);
    if (newPassword.trim().length < 4) {
      setPassError(c.passMinErr);
      return;
    }
    if (newPassword !== confirmPassword) {
      setPassError(c.passMismatchErr);
      return;
    }
    setSavingPass(true);
    try {
      await onSetVaultPassword(newPassword);
      setNewPassword("");
      setConfirmPassword("");
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-0 backdrop-blur-sm transition-opacity duration-200 sm:p-6 ${
        closing ? "opacity-0" : "animate-backdrop opacity-100"
      }`}
      onClick={requestClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={c.title}
        onClick={(e) => e.stopPropagation()}
        className={`theme-surface flex h-[100dvh] w-full max-w-[860px] flex-col overflow-hidden rounded-none border-[var(--border-main)] bg-[var(--bg-card)] pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] shadow-2xl transition-all duration-200 ease-out sm:h-[86vh] sm:max-h-[720px] sm:rounded-3xl sm:border sm:pt-0 sm:pb-0 md:flex-row ${
          closing ? "scale-95 opacity-0" : "animate-modal-in scale-100 opacity-100"
        }`}
      >
        {/* Mobile Sticky Top Bar inside Settings */}
        <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] px-4 py-3 md:hidden">
          <div className="flex items-center gap-2">
            <SettingsIcon className="h-4 w-4 text-[var(--accent-gold)]" />
            <span className="text-[15px] font-semibold text-[var(--text-primary)]">{c.title}</span>
          </div>
          <button
            onClick={requestClose}
            aria-label="Close"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] text-[var(--text-primary)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* LEFT SETTINGS NAVIGATION (Antigravity Style) */}
        <div className="flex shrink-0 flex-col border-b border-[var(--border-main)] bg-[var(--bg-sidebar)] md:w-[240px] md:border-r md:border-b-0">
          <div className="hidden p-3.5 md:block">
            <div className="relative flex items-center">
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={c.searchPlaceholder}
                className="w-full rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] py-1.5 pr-3 pl-8 text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
              />
            </div>
          </div>

          <nav className="no-scrollbar flex flex-row gap-1 overflow-x-auto px-3 py-2 md:flex-1 md:flex-col md:overflow-y-auto md:pt-0 md:pb-4">
            <div className="hidden px-2.5 pt-1 pb-1 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] md:block">
              {c.groupPrefs}
            </div>
            {filteredNav
              .filter((i) => i.group === "prefs")
              .map((item) => {
                const Icon = item.icon;
                const isActive = item.id !== "styling" && section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id === "styling") {
                        onClose();
                        onOpenStyling();
                      } else {
                        setSection(item.id);
                      }
                    }}
                    className={`flex shrink-0 items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition ${
                      isActive
                        ? "bg-[var(--bg-pill-active)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-card)]/60 hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? "text-[var(--accent-gold)]" : "text-[var(--text-muted)]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}

            <div className="hidden px-2.5 pt-4 pb-1 text-[10px] font-semibold tracking-wider text-[var(--text-muted)] md:block">
              {c.groupAgent}
            </div>
            {filteredNav
              .filter((i) => i.group === "agent")
              .map((item) => {
                const Icon = item.icon;
                const isActive = section === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => {
                      if (item.id !== "styling") setSection(item.id);
                    }}
                    className={`flex shrink-0 items-center gap-2.5 rounded-xl px-2.5 py-2 text-[13px] font-medium transition ${
                      isActive
                        ? "bg-[var(--bg-pill-active)] text-[var(--text-primary)] shadow-xs"
                        : "text-[var(--text-secondary)] hover:bg-[var(--bg-card)]/60 hover:text-[var(--text-primary)]"
                    }`}
                  >
                    <Icon
                      className={`h-4 w-4 ${
                        isActive ? "text-[var(--accent-gold)]" : "text-[var(--text-muted)]"
                      }`}
                    />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
          </nav>

          <div className="hidden border-t border-[var(--border-main)] p-3 md:block">
            <button
              onClick={onResetSettings}
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] py-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {c.resetAll}
            </button>
          </div>
        </div>

        {/* RIGHT SETTINGS DETAIL PANE */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <div className="flex shrink-0 items-center justify-between border-b border-[var(--border-main)] px-4 py-3 md:px-6 md:py-4">
            <div>
              <h2 className="text-[16px] font-semibold text-[var(--text-primary)] md:text-[18px]">
                {section === "general" && c.generalTitle}
                {section === "models" && c.modelsTitle}
                {section === "privacy" && c.privacyTitle}
                {section === "browser" && c.browserTitle}
                {section === "shortcuts" && c.shortcutsTitle}
              </h2>
              <p className="mt-0.5 text-[12px] text-[var(--text-secondary)]">
                {section === "general" && c.generalDesc}
                {section === "models" && c.modelsDesc}
                {section === "privacy" && c.privacyDesc}
                {section === "browser" && c.browserDesc}
                {section === "shortcuts" && c.shortcutsDesc}
              </p>
            </div>
            <button
              onClick={requestClose}
              aria-label="Close"
              className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--border-main)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] md:flex"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div key={section} className="animate-tab-enter flex-1 space-y-6 overflow-y-auto p-6">
            {/* ==================== GENERAL ==================== */}
            {section === "general" && (
              <>
                {/* Language Picker Card (all 8 world languages!) */}
                <div>
                  <div className="mb-1 flex items-center gap-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                    <Globe className="h-3.5 w-3.5 text-[var(--accent-gold)]" />
                    <span>{langMeta.heading}</span>
                  </div>
                  <p className="mb-2.5 text-[11.5px] text-[var(--text-secondary)]">
                    {langMeta.desc}
                  </p>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {SUPPORTED_LOCALES.map((opt) => {
                      const active = locale === opt.code;
                      return (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => onChangeLocale(opt.code)}
                          className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-left transition ${
                            active
                              ? "border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/50 text-[var(--text-primary)]"
                              : "border-[var(--border-main)] bg-[var(--bg-subtle)]/55 text-[var(--text-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--text-primary)]"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-[12.5px] font-semibold text-[var(--text-primary)]">
                              {opt.nativeName}
                            </div>
                            <div className="font-mono text-[10px] uppercase text-[var(--text-muted)]">
                              {opt.shortCode}
                            </div>
                          </div>
                          {active && <Check className="h-3.5 w-3.5 shrink-0 text-[var(--accent-gold)]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2.5 text-[12.5px] font-semibold text-[var(--text-primary)]">
                    {c.layoutHeading}
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {(
                      [
                        {
                          id: "standard" as InterfaceLayout,
                          title: c.layoutStandardTitle,
                          desc: c.layoutStandardDesc,
                          icon: Briefcase,
                        },
                        {
                          id: "pro" as InterfaceLayout,
                          title: c.layoutProTitle,
                          desc: c.layoutProDesc,
                          icon: Wrench,
                        },
                      ]
                    ).map((card) => {
                      const Icon = card.icon;
                      const active = settings.interfaceLayout === card.id;
                      return (
                        <button
                          key={card.id}
                          onClick={() =>
                            onUpdateSettings({
                              interfaceLayout: card.id,
                              conversationSteps: card.id === "pro" ? "verbose" : "default",
                            })
                          }
                          className={`rounded-2xl border p-4 text-left transition ${
                            active
                              ? "border-[var(--accent-gold)] bg-[var(--accent-gold-soft)]/45"
                              : "border-[var(--border-main)] bg-[var(--bg-subtle)]/40 hover:border-[var(--border-strong)]"
                          }`}
                        >
                          <div className="mb-2 flex items-center justify-between">
                            <Icon
                              className={`h-4 w-4 ${
                                active ? "text-[var(--accent-gold)]" : "text-[var(--text-secondary)]"
                              }`}
                            />
                            {active && <Check className="h-4 w-4 text-[var(--accent-gold)]" />}
                          </div>
                          <div className="text-[13.5px] font-semibold text-[var(--text-primary)]">
                            {card.title}
                          </div>
                          <p className="mt-1 text-[11.5px] leading-relaxed text-[var(--text-secondary)]">
                            {card.desc}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <div className="mb-2.5 text-[12.5px] font-semibold text-[var(--text-primary)]">
                    {c.inputBoxHeading}
                  </div>
                  <div className="divide-y divide-[var(--border-main)] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">
                          {c.sendKeyLabel}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-secondary)]">
                          {c.sendKeyDesc}
                        </div>
                      </div>
                      <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px]">
                        {(
                          [
                            { id: "enter", label: "Enter" },
                            { id: "ctrl_enter", label: "Ctrl+Enter" },
                          ] as Array<{ id: SendShortcutMode; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            onClick={() => onUpdateSettings({ sendShortcut: opt.id })}
                            className={`rounded-full px-3 py-1 font-medium transition ${
                              settings.sendShortcut === opt.id
                                ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                                : "text-[var(--text-secondary)]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">
                          {c.autoFocusLabel}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-secondary)]">
                          {c.autoFocusDesc}
                        </div>
                      </div>
                      <button
                        role="switch"
                        aria-checked={settings.autoFocusInput}
                        onClick={() =>
                          onUpdateSettings({ autoFocusInput: !settings.autoFocusInput })
                        }
                        className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                          settings.autoFocusInput
                            ? "bg-[var(--accent-gold)]"
                            : "bg-[var(--border-strong)]"
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                            settings.autoFocusInput ? "translate-x-5" : "translate-x-0"
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-2.5 text-[12.5px] font-semibold text-[var(--text-primary)]">
                    {c.chatHeading}
                  </div>
                  <div className="divide-y divide-[var(--border-main)] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">
                          {c.stepsLabel}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-secondary)]">
                          {c.stepsDesc}
                        </div>
                      </div>
                      <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px]">
                        {(["default", "verbose"] as ConversationStepsMode[]).map((mode) => (
                          <button
                            key={mode}
                            onClick={() => onUpdateSettings({ conversationSteps: mode })}
                            className={`rounded-full px-3 py-1 font-medium transition ${
                              settings.conversationSteps === mode
                                ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                                : "text-[var(--text-secondary)]"
                            }`}
                          >
                            {mode === "default" ? c.stepsDefault : c.stepsVerbose}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                      <div>
                        <div className="text-[13px] font-medium text-[var(--text-primary)]">
                          {c.defaultPrivacyLabel}
                        </div>
                        <div className="text-[11.5px] text-[var(--text-secondary)]">
                          {c.defaultPrivacyDesc}
                        </div>
                      </div>
                      <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px]">
                        {(["private", "saved"] as DefaultChatPrivacy[]).map((mode) => (
                          <button
                            key={mode}
                            onClick={() => onUpdateSettings({ defaultChatPrivacy: mode })}
                            className={`rounded-full px-3 py-1 font-medium transition ${
                              settings.defaultChatPrivacy === mode
                                ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                                : "text-[var(--text-secondary)]"
                            }`}
                          >
                            {mode === "private" ? c.privacyRam : c.privacySaved}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              </>
            )}

            {/* ==================== MODELS & USAGE ==================== */}
            {section === "models" && (
              <>
                <div className="flex items-center justify-between rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/60 px-4 py-3.5">
                  <div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {c.balanceCardLabel}
                    </div>
                    <div className="mt-0.5 text-[22px] font-semibold tabular text-[var(--text-primary)]">
                      {overpayConnected ? `$${(coreBalanceCents / 100).toFixed(2)}` : "Sandbox"}
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-[var(--accent-green-bg)] px-3 py-1 text-[11.5px] font-semibold text-[var(--accent-green)]">
                    <span className="h-2 w-2 rounded-full bg-[var(--accent-green)]" />
                    Overpay API v1
                  </span>
                </div>

                <div className="divide-y divide-[var(--border-main)] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40">
                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">
                        {c.defaultModelLabel}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-secondary)]">
                        {c.defaultModelDesc}
                      </div>
                    </div>
                    <select
                      value={settings.defaultModel}
                      onChange={(e) => onUpdateSettings({ defaultModel: e.target.value })}
                      className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-1.5 text-[12.5px] text-[var(--text-primary)] outline-none"
                    >
                      {models.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label} · {m.provider}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">
                        {c.sessionCapLabel}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-secondary)]">
                        {c.sessionCapDesc}
                      </div>
                    </div>
                    <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px] tabular">
                      {[50, 100, 200, 500].map((cents) => (
                        <button
                          key={cents}
                          onClick={() => onUpdateSettings({ spendSessionCapCents: cents })}
                          className={`rounded-full px-2.5 py-1 font-medium transition ${
                            settings.spendSessionCapCents === cents
                              ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                              : "text-[var(--text-secondary)]"
                          }`}
                        >
                          ${(cents / 100).toFixed(2)}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                    <div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">
                        {c.defaultRailLabel}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-secondary)]">
                        {c.defaultRailDesc}
                      </div>
                    </div>
                    <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px]">
                      {(
                        [
                          { id: "testnet_sandbox", label: c.railTestnet },
                          { id: "overpay_zec_load", label: c.railLive },
                        ] as const
                      ).map((r) => (
                        <button
                          key={r.id}
                          onClick={() => onUpdateSettings({ defaultNetwork: r.id })}
                          className={`rounded-full px-3 py-1 font-medium transition ${
                            settings.defaultNetwork === r.id
                              ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                              : "text-[var(--text-secondary)]"
                          }`}
                        >
                          {r.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-3 px-4 py-3.5">
                    <div>
                      <div className="text-[13px] font-medium text-[var(--text-primary)]">
                        {c.autoAmazonLabel}
                      </div>
                      <div className="text-[11.5px] text-[var(--text-secondary)]">
                        {c.autoAmazonDesc}
                      </div>
                    </div>
                    <button
                      role="switch"
                      aria-checked={settings.autoAmazonMode}
                      onClick={() =>
                        onUpdateSettings({ autoAmazonMode: !settings.autoAmazonMode })
                      }
                      className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                        settings.autoAmazonMode
                          ? "bg-[var(--accent-gold)]"
                          : "bg-[var(--border-strong)]"
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          settings.autoAmazonMode ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>

                {/* Built-in multi-engine status + collapsible optional BYOK */}
                <details className="group rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40 p-4">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-2 text-[12.5px] font-medium text-[var(--text-primary)]">
                    <div>
                      <div className="font-semibold">
                        {locale === "ru"
                          ? "Встроенные движки активны (Overpay · Gemini 3.5 · OpenRouter)"
                          : locale === "kz"
                            ? "Кіріктірілген қозғалтқыштар белсенді (Overpay · Gemini 3.5 · OpenRouter)"
                            : "Built-in engines active (Overpay · Gemini 3.5 · OpenRouter)"}
                      </div>
                      <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                        {locale === "ru"
                          ? "Работает сразу из коробки. Нажмите, если хотите подключить свои API-ключи (BYOK)."
                          : locale === "kz"
                            ? "Бірден жұмыс істейді. Жеке API-кілттерді (BYOK) қосу үшін басыңыз."
                            : "Ready out of the box. Expand only if you want to override with your own keys (BYOK)."}
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-2.5 py-1 text-[11px] font-medium text-[var(--text-secondary)]">
                      BYOK
                    </span>
                  </summary>

                  <div className="mt-3.5 space-y-2.5 border-t border-[var(--border-main)] pt-3">
                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11.5px]">
                        <span className="font-medium text-[var(--text-primary)]">
                          Google Gemini API Key (Gemini 3.5 Flash · 65K)
                        </span>
                        <a
                          href="https://aistudio.google.com/apikey"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--accent-gold)] underline"
                        >
                          aistudio.google.com
                        </a>
                      </div>
                      <input
                        type="password"
                        value={settings.byokGeminiKey || ""}
                        onChange={(e) => onUpdateSettings({ byokGeminiKey: e.target.value })}
                        placeholder="AIza..."
                        autoComplete="off"
                        className="w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between text-[11.5px]">
                        <span className="font-medium text-[var(--text-primary)]">
                          OpenRouter API Key (GLM 5.3 / Nemotron 3.5 · 1M Ctx)
                        </span>
                        <a
                          href="https://openrouter.ai/keys"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--accent-gold)] underline"
                        >
                          openrouter.ai
                        </a>
                      </div>
                      <input
                        type="password"
                        value={settings.byokOpenRouterKey || ""}
                        onChange={(e) => onUpdateSettings({ byokOpenRouterKey: e.target.value })}
                        placeholder="sk-or-v1-..."
                        autoComplete="off"
                        className="w-full rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-1.5 font-mono text-[12px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
                      />
                    </div>
                  </div>
                </details>
              </>
            )}

            {/* ==================== PRIVACY & VAULT ==================== */}
            {section === "privacy" && (
              <>
                <div className="rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-[13.5px] font-semibold text-[var(--text-primary)]">
                      {vaultEnabled ? (
                        <Lock className="h-4 w-4 text-[var(--accent-green)]" />
                      ) : (
                        <Unlock className="h-4 w-4 text-[var(--text-muted)]" />
                      )}
                      {c.vaultCardTitle}
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                        vaultEnabled
                          ? "bg-[var(--accent-green-bg)] text-[var(--accent-green)]"
                          : "bg-[var(--bg-card)] text-[var(--text-secondary)]"
                      }`}
                    >
                      {vaultEnabled ? c.vaultActive : c.vaultOff}
                    </span>
                  </div>
                  <p className="mt-1.5 text-[12px] leading-relaxed text-[var(--text-secondary)]">
                    {c.vaultCardDesc}
                  </p>

                  {vaultEnabled ? (
                    <div className="mt-3.5 flex flex-wrap gap-2">
                      <button
                        onClick={() => {
                          onClose();
                          onLockNow();
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--btn-primary-bg)] px-4 py-1.5 text-[12px] font-semibold text-[var(--btn-primary-fg)]"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {c.lockNow}
                      </button>
                      <button
                        onClick={onDisableVaultPassword}
                        className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-4 py-1.5 text-[12px] font-medium text-[var(--text-secondary)] hover:text-red-500"
                      >
                        <Unlock className="h-3.5 w-3.5" />
                        {c.disableLock}
                      </button>
                    </div>
                  ) : (
                    <div className="mt-3.5 space-y-2">
                      <div className="grid gap-2 sm:grid-cols-2">
                        <input
                          type="password"
                          value={newPassword}
                          onChange={(e) => {
                            setNewPassword(e.target.value);
                            setPassError(null);
                          }}
                          placeholder={c.newPassPlaceholder}
                          className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
                        />
                        <input
                          type="password"
                          value={confirmPassword}
                          onChange={(e) => {
                            setConfirmPassword(e.target.value);
                            setPassError(null);
                          }}
                          placeholder={c.confirmPassPlaceholder}
                          className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-2 text-[12.5px] text-[var(--text-primary)] outline-none focus:border-[var(--accent-gold)]"
                        />
                      </div>
                      {passError && (
                        <div className="text-[11.5px] font-medium text-red-500">{passError}</div>
                      )}
                      <button
                        onClick={() => void handleEnableVault()}
                        disabled={savingPass || !newPassword}
                        className="inline-flex items-center gap-1.5 rounded-full bg-[var(--btn-primary-bg)] px-4 py-2 text-[12px] font-semibold text-[var(--btn-primary-fg)] disabled:opacity-40"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {c.enableLock}
                      </button>
                    </div>
                  )}
                </div>

                <div>
                  <div className="mb-2 text-[12.5px] font-semibold text-[var(--text-primary)]">
                    {c.dataHeading}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      onClick={onExportChats}
                      disabled={savedChatCount === 0}
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-4 py-2 text-[12.5px] font-medium text-[var(--text-primary)] hover:border-[var(--accent-gold)] disabled:opacity-40"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {c.exportChats} ({savedChatCount})
                    </button>
                    <button
                      onClick={() => {
                        onClearAllData();
                        setErased(true);
                        setTimeout(() => setErased(false), 2000);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-full border border-red-400/40 bg-red-500/10 px-4 py-2 text-[12.5px] font-medium text-red-500 hover:bg-red-500/15"
                    >
                      {erased ? <Check className="h-3.5 w-3.5" /> : <Trash2 className="h-3.5 w-3.5" />}
                      {erased ? c.eraseDone : c.eraseAll}
                    </button>
                  </div>
                </div>
              </>
            )}

            {/* ==================== PRIVATE BROWSER ==================== */}
            {section === "browser" && (
              <div className="divide-y divide-[var(--border-main)] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40">
                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div>
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">
                      {c.searchEngineLabel}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {c.searchEngineDesc}
                    </div>
                  </div>
                  <select
                    value={settings.searchEngine}
                    onChange={(e) =>
                      onUpdateSettings({
                        searchEngine: e.target.value as SearchEnginePreference,
                      })
                    }
                    className="rounded-xl border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-1.5 text-[12.5px] text-[var(--text-primary)] outline-none"
                  >
                    <option value="duckduckgo">DuckDuckGo Private</option>
                    <option value="youtube">YouTube (No-Cookie)</option>
                    <option value="wikipedia">Wikipedia</option>
                    <option value="overpay">Overpay Shop</option>
                  </select>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
                  <div>
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">
                      {c.defaultViewLabel}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {c.defaultViewDesc}
                    </div>
                  </div>
                  <div className="inline-flex rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] p-0.5 text-[11.5px]">
                    {(
                      [
                        { id: "reader", label: c.viewReader },
                        { id: "iframe", label: c.viewFrame },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        onClick={() => onUpdateSettings({ browserDefaultView: m.id })}
                        className={`rounded-full px-3 py-1 font-medium transition ${
                          settings.browserDefaultView === m.id
                            ? "bg-[var(--btn-primary-bg)] text-[var(--btn-primary-fg)]"
                            : "text-[var(--text-secondary)]"
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="space-y-3 px-4 py-3.5">
                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-medium text-[var(--text-primary)]">
                      {c.sidebarWidthLabel}
                    </span>
                    <span className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                      {settings.sidebarWidth}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={210}
                    max={340}
                    step={4}
                    value={settings.sidebarWidth}
                    onChange={(e) =>
                      onUpdateSettings({ sidebarWidth: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-gold)]"
                  />

                  <div className="flex items-center justify-between text-[12.5px]">
                    <span className="font-medium text-[var(--text-primary)]">
                      {c.browserWidthLabel}
                    </span>
                    <span className="font-mono text-[11.5px] text-[var(--text-secondary)]">
                      {settings.browserWidth}px
                    </span>
                  </div>
                  <input
                    type="range"
                    min={340}
                    max={760}
                    step={10}
                    value={settings.browserWidth}
                    onChange={(e) =>
                      onUpdateSettings({ browserWidth: Number(e.target.value) })
                    }
                    className="w-full accent-[var(--accent-gold)]"
                  />

                  <button
                    onClick={() =>
                      onUpdateSettings({ sidebarWidth: 256, browserWidth: 460 })
                    }
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-main)] bg-[var(--bg-card)] px-3 py-1 text-[11.5px] font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {c.resetWidths}
                  </button>
                </div>
              </div>
            )}

            {/* ==================== KEYBOARD SHORTCUTS ==================== */}
            {section === "shortcuts" && (
              <>
                <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40 px-4 py-3.5">
                  <div>
                    <div className="text-[13px] font-medium text-[var(--text-primary)]">
                      {c.enableShortcutsLabel}
                    </div>
                    <div className="text-[11.5px] text-[var(--text-secondary)]">
                      {c.enableShortcutsDesc}
                    </div>
                  </div>
                  <button
                    role="switch"
                    aria-checked={settings.keyboardShortcutsEnabled}
                    onClick={() =>
                      onUpdateSettings({
                        keyboardShortcutsEnabled: !settings.keyboardShortcutsEnabled,
                      })
                    }
                    className={`relative h-6 w-11 shrink-0 rounded-full transition ${
                      settings.keyboardShortcutsEnabled
                        ? "bg-[var(--accent-gold)]"
                        : "bg-[var(--border-strong)]"
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform ${
                        settings.keyboardShortcutsEnabled ? "translate-x-5" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>

                <div className="divide-y divide-[var(--border-main)] rounded-2xl border border-[var(--border-main)] bg-[var(--bg-subtle)]/40">
                  {c.shortcutsList.map((row) => (
                    <div
                      key={row.keys}
                      className="flex items-center justify-between gap-3 px-4 py-3"
                    >
                      <span className="text-[13px] text-[var(--text-primary)]">
                        {row.action}
                      </span>
                      <kbd className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-card)] px-2.5 py-1 font-mono text-[11px] font-semibold text-[var(--text-primary)]">
                        {row.keys}
                      </kbd>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
