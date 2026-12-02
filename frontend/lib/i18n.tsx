"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export const LOCALES = ["en", "ru", "kk"] as const;
export type Locale = (typeof LOCALES)[number];

export const LOCALE_LABEL: Record<Locale, string> = { en: "EN", ru: "RU", kk: "KZ" };
export const LOCALE_NAME: Record<Locale, string> = {
  en: "English",
  ru: "Русский",
  kk: "Қазақша",
};

const en = {
  nav: {
    overview: "Overview",
    people: "People",
    cards: "Cards",
    log: "Access log",
    scanner: "Scanner",
    tagline: "Gate access console",
  },
  common: {
    refresh: "Refresh",
    search: "Search",
    loading: "Loading…",
    apiDown: "Can't reach the server. Is the backend running on port 8000?",
    invalidInput: "Check the fields — something is not in the right format.",
    genericError: "Something went wrong. Try again.",
    language: "Language",
    justNow: "just now",
    minAgo: "{n} min ago",
    hourAgo: "{n} h ago",
  },
  auth: {
    title: "Sign in",
    subtitle: "Staff console for the gates. Students don't need an account — only a card.",
    login: "Login",
    password: "Password",
    submit: "Sign in",
    signingIn: "Signing in…",
    wrong: "Wrong login or password.",
    expired: "Your session has ended. Please sign in again.",
    demoTitle: "Demo accounts",
    demoUse: "Use",
    sceneTitle: "Tap a card, the gate decides, the log remembers",
    sceneText: "Readers send the card UID to the server. It checks the card, answers allow or deny, and writes every pass to the access log.",
    signOut: "Sign out",
  },
  roles: { student: "Student", guard: "Guard", admin: "Admin" },
  status: { active: "Active", blocked: "Blocked" },
  decision: { allow: "Allowed", deny: "Denied" },
  reason: {
    ok: "Access granted",
    unknown_card: "Unknown card",
    blocked: "Card is blocked",
    passback: "Already passed here",
    suspect_clone: "Possible cloned card",
  },
  overview: {
    title: "Overview",
    subtitle: "What happened at the gates today, and what to do next.",
    allowedToday: "Allowed today",
    deniedToday: "Denied today",
    activeCards: "Active cards",
    blockedCards: "Blocked cards",
    recent: "Latest passes",
    viewAll: "Open the full log",
    noEvents: "No passes yet. Tap a card on the Scanner page to see it here.",
    setupTitle: "Getting started",
    setupDone: "Setup complete — the system is ready.",
    step1: "Add a person",
    step1Text: "Students, guards and admins who will use cards.",
    step2: "Register their card",
    step2Text: "Link the card's UID to that person.",
    step3: "Tap the card at the gate",
    step3Text: "Use the Scanner on an Android phone, or type the UID.",
    go: "Go",
    gatesTitle: "Gates, last 24 hours",
    gatesEmpty: "No gate has reported in the last day",
    unknownPerson: "Unknown card",
    dayTitle: "Last 24 hours",
    dayAllowed: "Allowed",
    dayDenied: "Denied",
    dayNow: "Now",
    dayEmpty: "No passes in the last 24 hours",
    lastPass: "Last pass",
    noPassYet: "Waiting for the first card",
  },
  people: {
    title: "People",
    subtitle: "Everyone who can hold a card. Add a person first, then give them a card.",
    addTitle: "Add a person",
    name: "Full name",
    namePlaceholder: "e.g. Emily Carter",
    role: "Role",
    add: "Add person",
    added: "Person added.",
    empty: "No people yet. Add the first one above.",
    noMatch: "Nobody matches your search.",
    cardsCount: "Cards",
    searchPlaceholder: "Search by name",
    consoleLogin: "Console login",
    consolePassword: "Password (8+ characters)",
    loginHint: "Guards and admins sign in to this console with a login. Students only carry a card.",
    loginTaken: "This login is already taken.",
    canSignIn: "Signs in as {login}",
    roleHint: {
      student: "Passes through the gate",
      guard: "Watches the log",
      admin: "Manages people and cards",
    },
  },
  cards: {
    title: "Cards",
    subtitle: "Each card belongs to one person. Blocked cards are denied at the gate.",
    addTitle: "Register a card",
    uid: "Card UID",
    uidHint: "Don't know it? Tap the card on the Scanner — it shows the UID even for unknown cards.",
    owner: "Owner",
    chooseOwner: "Choose a person",
    needPeople: "Add a person first — every card needs an owner.",
    register: "Register card",
    registered: "Card registered.",
    duplicate: "This card is already registered.",
    ownerMissing: "That person no longer exists.",
    block: "Block",
    unblock: "Unblock",
    blockedMsg: "Card blocked. It will be denied at the gate.",
    unblockedMsg: "Card unblocked.",
    since: "Added",
    empty: "No cards yet. Register the first one above.",
    noMatch: "No cards match your search.",
    searchPlaceholder: "Search by UID or name",
  },
  log: {
    title: "Access log",
    subtitle: "Every tap at every gate, newest first. Updates automatically.",
    reader: "Gate",
    anyReader: "Any gate",
    result: "Result",
    all: "All",
    from: "From",
    to: "To",
    clear: "Clear filters",
    empty: "No passes match these filters.",
    prev: "Newer",
    next: "Older",
    range: "{from}–{to} of {total}",
    live: "Live",
    unknownPerson: "Unknown card",
    export: "Export CSV",
  },
  scanner: {
    title: "Scanner",
    subtitle: "Turns an Android phone into a gate reader.",
    gate: "This gate",
    gateHint: "Name of the entrance this phone stands at.",
    start: "Start scanning",
    stop: "Stop",
    scanning: "Hold a card to the back of the phone",
    tapToStart: "Tap to start NFC",
    waiting: "Waiting for a card",
    checking: "Checking…",
    allowed: "Come in",
    denied: "No entry",
    unsupportedTitle: "NFC is not available in this browser",
    unsupportedText:
      "Web NFC works only in Chrome on Android. On this device, type the card UID below.",
    manual: "Enter UID by hand",
    manualPlaceholder: "04:A1:B2:C3",
    check: "Check",
    history: "This session",
    noHistory: "Scans will appear here.",
    permissionDenied: "NFC permission was denied. Allow it in the browser settings.",
    startFailed: "Could not start NFC. Check that NFC is turned on in the phone settings.",
    readError: "Couldn't read the card. Hold it still and try again.",
    noSerial: "This card doesn't share its number with the browser.",
    needGate: "Enter the gate name first.",
    unknownPerson: "Not registered",
  },
};

export type Dict = typeof en;

const ru: Dict = {
  nav: {
    overview: "Обзор",
    people: "Люди",
    cards: "Карты",
    log: "Журнал",
    scanner: "Сканер",
    tagline: "Пульт проходной",
  },
  common: {
    refresh: "Обновить",
    search: "Поиск",
    loading: "Загрузка…",
    apiDown: "Нет связи с сервером. Запущен ли бэкенд на порту 8000?",
    invalidInput: "Проверьте поля — что-то введено в неверном формате.",
    genericError: "Что-то пошло не так. Попробуйте ещё раз.",
    language: "Язык",
    justNow: "только что",
    minAgo: "{n} мин назад",
    hourAgo: "{n} ч назад",
  },
  auth: {
    title: "Вход",
    subtitle: "Пульт проходной для сотрудников. Студентам аккаунт не нужен — только карта.",
    login: "Логин",
    password: "Пароль",
    submit: "Войти",
    signingIn: "Вход…",
    wrong: "Неверный логин или пароль.",
    expired: "Сессия закончилась. Войдите снова.",
    demoTitle: "Демо-аккаунты",
    demoUse: "Подставить",
    sceneTitle: "Карта у считывателя, решение за сервером, всё в журнале",
    sceneText: "Считыватель отправляет UID карты на сервер. Тот проверяет карту, отвечает «пропустить» или «отказать» и записывает каждый проход в журнал.",
    signOut: "Выйти",
  },
  roles: { student: "Студент", guard: "Охрана", admin: "Администратор" },
  status: { active: "Активна", blocked: "Заблокирована" },
  decision: { allow: "Пропущен", deny: "Отказ" },
  reason: {
    ok: "Доступ разрешён",
    unknown_card: "Неизвестная карта",
    blocked: "Карта заблокирована",
    passback: "Уже прошла здесь",
    suspect_clone: "Возможен клон карты",
  },
  overview: {
    title: "Обзор",
    subtitle: "Что происходило на проходной сегодня и что делать дальше.",
    allowedToday: "Пропущено сегодня",
    deniedToday: "Отказов сегодня",
    activeCards: "Активных карт",
    blockedCards: "Заблокировано",
    recent: "Последние проходы",
    viewAll: "Открыть весь журнал",
    noEvents: "Проходов пока нет. Приложите карту на странице «Сканер», и она появится здесь.",
    setupTitle: "С чего начать",
    setupDone: "Настройка завершена — система готова.",
    step1: "Добавьте человека",
    step1Text: "Студенты, охрана и администраторы, у которых будут карты.",
    step2: "Зарегистрируйте его карту",
    step2Text: "Привяжите UID карты к этому человеку.",
    step3: "Приложите карту на входе",
    step3Text: "Сканер на Android-телефоне или ручной ввод UID.",
    go: "Перейти",
    gatesTitle: "Входы за сутки",
    gatesEmpty: "За сутки ни один вход не выходил на связь",
    unknownPerson: "Неизвестная карта",
    dayTitle: "Последние 24 часа",
    dayAllowed: "Пропущено",
    dayDenied: "Отказы",
    dayNow: "Сейчас",
    dayEmpty: "За последние сутки проходов не было",
    lastPass: "Последний проход",
    noPassYet: "Ждём первую карту",
  },
  people: {
    title: "Люди",
    subtitle: "Все, кому можно выдать карту. Сначала добавьте человека, затем выдайте ему карту.",
    addTitle: "Добавить человека",
    name: "ФИО",
    namePlaceholder: "например, Emily Carter",
    role: "Роль",
    add: "Добавить",
    added: "Человек добавлен.",
    empty: "Пока никого нет. Добавьте первого человека выше.",
    noMatch: "Никого не найдено.",
    cardsCount: "Карт",
    searchPlaceholder: "Поиск по имени",
    consoleLogin: "Логин для пульта",
    consolePassword: "Пароль (от 8 символов)",
    loginHint: "Охрана и администраторы входят в пульт по логину. Студентам нужна только карта.",
    loginTaken: "Этот логин уже занят.",
    canSignIn: "Входит как {login}",
    roleHint: {
      student: "Проходит через турникет",
      guard: "Следит за журналом",
      admin: "Управляет людьми и картами",
    },
  },
  cards: {
    title: "Карты",
    subtitle: "Каждая карта принадлежит одному человеку. Заблокированные карты не пропускаются.",
    addTitle: "Зарегистрировать карту",
    uid: "UID карты",
    uidHint: "Не знаете UID? Приложите карту в «Сканере» — он покажет UID даже у незарегистрированной карты.",
    owner: "Владелец",
    chooseOwner: "Выберите человека",
    needPeople: "Сначала добавьте человека — у каждой карты должен быть владелец.",
    register: "Зарегистрировать",
    registered: "Карта зарегистрирована.",
    duplicate: "Эта карта уже зарегистрирована.",
    ownerMissing: "Этого человека больше нет.",
    block: "Заблокировать",
    unblock: "Разблокировать",
    blockedMsg: "Карта заблокирована. На входе будет отказ.",
    unblockedMsg: "Карта разблокирована.",
    since: "Добавлена",
    empty: "Карт пока нет. Зарегистрируйте первую выше.",
    noMatch: "Карты не найдены.",
    searchPlaceholder: "Поиск по UID или имени",
  },
  log: {
    title: "Журнал проходов",
    subtitle: "Каждое прикладывание карты на каждом входе, сначала новые. Обновляется сам.",
    reader: "Вход",
    anyReader: "Любой вход",
    result: "Результат",
    all: "Все",
    from: "С",
    to: "По",
    clear: "Сбросить фильтры",
    empty: "Под эти фильтры проходов нет.",
    prev: "Новее",
    next: "Старше",
    range: "{from}–{to} из {total}",
    live: "Онлайн",
    unknownPerson: "Неизвестная карта",
    export: "Выгрузить CSV",
  },
  scanner: {
    title: "Сканер",
    subtitle: "Превращает Android-телефон в считыватель на входе.",
    gate: "Этот вход",
    gateHint: "Название входа, у которого стоит телефон.",
    start: "Начать сканирование",
    stop: "Стоп",
    scanning: "Приложите карту к задней панели телефона",
    tapToStart: "Нажмите, чтобы включить NFC",
    waiting: "Ожидание карты",
    checking: "Проверка…",
    allowed: "Проходите",
    denied: "Вход запрещён",
    unsupportedTitle: "NFC недоступен в этом браузере",
    unsupportedText:
      "Web NFC работает только в Chrome на Android. На этом устройстве введите UID карты ниже.",
    manual: "Ввести UID вручную",
    manualPlaceholder: "04:A1:B2:C3",
    check: "Проверить",
    history: "За эту сессию",
    noHistory: "Здесь появятся сканирования.",
    permissionDenied: "Доступ к NFC запрещён. Разрешите его в настройках браузера.",
    startFailed: "Не удалось включить NFC. Проверьте, что NFC включён в настройках телефона.",
    readError: "Не удалось прочитать карту. Держите её неподвижно и попробуйте снова.",
    noSerial: "Эта карта не передаёт свой номер браузеру.",
    needGate: "Сначала укажите название входа.",
    unknownPerson: "Не зарегистрирована",
  },
};

const kk: Dict = {
  nav: {
    overview: "Шолу",
    people: "Адамдар",
    cards: "Карталар",
    log: "Журнал",
    scanner: "Сканер",
    tagline: "Өткізу пунктінің пульті",
  },
  common: {
    refresh: "Жаңарту",
    search: "Іздеу",
    loading: "Жүктелуде…",
    apiDown: "Сервермен байланыс жоқ. Бэкенд 8000 портында іске қосылған ба?",
    invalidInput: "Өрістерді тексеріңіз — бірдеңе қате форматта енгізілген.",
    genericError: "Бірдеңе дұрыс болмады. Қайталап көріңіз.",
    language: "Тіл",
    justNow: "жаңа ғана",
    minAgo: "{n} мин бұрын",
    hourAgo: "{n} сағ бұрын",
  },
  auth: {
    title: "Кіру",
    subtitle: "Қызметкерлерге арналған өткізу пунктінің пульті. Студенттерге аккаунт қажет емес — тек карта.",
    login: "Логин",
    password: "Құпиясөз",
    submit: "Кіру",
    signingIn: "Кіру…",
    wrong: "Логин немесе құпиясөз қате.",
    expired: "Сессия аяқталды. Қайта кіріңіз.",
    demoTitle: "Демо-аккаунттар",
    demoUse: "Қою",
    sceneTitle: "Карта оқырманда, шешімді сервер қабылдайды, бәрі журналда",
    sceneText: "Оқырман карта UID-ін серверге жібереді. Сервер картаны тексеріп, рұқсат не бас тарту туралы жауап береді және әр өтуді журналға жазады.",
    signOut: "Шығу",
  },
  roles: { student: "Студент", guard: "Күзетші", admin: "Әкімші" },
  status: { active: "Белсенді", blocked: "Бұғатталған" },
  decision: { allow: "Өткізілді", deny: "Бас тартылды" },
  reason: {
    ok: "Кіруге рұқсат",
    unknown_card: "Белгісіз карта",
    blocked: "Карта бұғатталған",
    passback: "Осы жерден өтіп қойған",
    suspect_clone: "Карта көшірмесі болуы мүмкін",
  },
  overview: {
    title: "Шолу",
    subtitle: "Бүгін өткізу пунктінде не болды және келесі қадам қандай.",
    allowedToday: "Бүгін өткізілді",
    deniedToday: "Бүгінгі бас тартулар",
    activeCards: "Белсенді карталар",
    blockedCards: "Бұғатталған",
    recent: "Соңғы өтулер",
    viewAll: "Толық журналды ашу",
    noEvents: "Әзірге өтулер жоқ. «Сканер» бетінде картаны жақындатыңыз, ол осында пайда болады.",
    setupTitle: "Неден бастау керек",
    setupDone: "Баптау аяқталды — жүйе дайын.",
    step1: "Адамды қосыңыз",
    step1Text: "Картасы болатын студенттер, күзетшілер және әкімшілер.",
    step2: "Оның картасын тіркеңіз",
    step2Text: "Карта UID-ін осы адамға байланыстырыңыз.",
    step3: "Кіреберісте картаны жақындатыңыз",
    step3Text: "Android телефонындағы сканер немесе UID-ті қолмен енгізу.",
    go: "Өту",
    gatesTitle: "Кіру нүктелері, тәулік",
    gatesEmpty: "Тәулік бойы бірде-бір кіру нүктесі байланысқа шықпады",
    unknownPerson: "Белгісіз карта",
    dayTitle: "Соңғы 24 сағат",
    dayAllowed: "Өткізілді",
    dayDenied: "Бас тартылды",
    dayNow: "Қазір",
    dayEmpty: "Соңғы тәулікте өту болған жоқ",
    lastPass: "Соңғы өту",
    noPassYet: "Алғашқы картаны күтудеміз",
  },
  people: {
    title: "Адамдар",
    subtitle: "Карта беруге болатын барлық адамдар. Алдымен адамды қосып, содан кейін карта беріңіз.",
    addTitle: "Адам қосу",
    name: "Аты-жөні",
    namePlaceholder: "мысалы, Emily Carter",
    role: "Рөлі",
    add: "Қосу",
    added: "Адам қосылды.",
    empty: "Әзірге ешкім жоқ. Жоғарыда бірінші адамды қосыңыз.",
    noMatch: "Ешкім табылмады.",
    cardsCount: "Карталар",
    searchPlaceholder: "Аты бойынша іздеу",
    consoleLogin: "Пульт логині",
    consolePassword: "Құпиясөз (кемінде 8 таңба)",
    loginHint: "Күзетшілер мен әкімшілер пультке логинмен кіреді. Студенттерге тек карта керек.",
    loginTaken: "Бұл логин бос емес.",
    canSignIn: "{login} ретінде кіреді",
    roleHint: {
      student: "Турникеттен өтеді",
      guard: "Журналды қадағалайды",
      admin: "Адамдар мен карталарды басқарады",
    },
  },
  cards: {
    title: "Карталар",
    subtitle: "Әр карта бір адамға тиесілі. Бұғатталған карталар өткізілмейді.",
    addTitle: "Карта тіркеу",
    uid: "Карта UID",
    uidHint: "UID білмейсіз бе? «Сканерде» картаны жақындатыңыз — ол тіркелмеген картаның да UID-ін көрсетеді.",
    owner: "Иесі",
    chooseOwner: "Адамды таңдаңыз",
    needPeople: "Алдымен адам қосыңыз — әр картаның иесі болуы керек.",
    register: "Тіркеу",
    registered: "Карта тіркелді.",
    duplicate: "Бұл карта бұрын тіркелген.",
    ownerMissing: "Бұл адам енді жоқ.",
    block: "Бұғаттау",
    unblock: "Бұғаттан шығару",
    blockedMsg: "Карта бұғатталды. Кіреберісте бас тартылады.",
    unblockedMsg: "Карта бұғаттан шығарылды.",
    since: "Қосылды",
    empty: "Әзірге карталар жоқ. Жоғарыда біріншісін тіркеңіз.",
    noMatch: "Карталар табылмады.",
    searchPlaceholder: "UID немесе аты бойынша іздеу",
  },
  log: {
    title: "Өту журналы",
    subtitle: "Әр кіреберістегі әр картаны жақындату, жаңалары бірінші. Өзі жаңарады.",
    reader: "Кіреберіс",
    anyReader: "Кез келген кіреберіс",
    result: "Нәтиже",
    all: "Барлығы",
    from: "Бастап",
    to: "Дейін",
    clear: "Сүзгілерді тазалау",
    empty: "Бұл сүзгілерге сай өтулер жоқ.",
    prev: "Жаңарақ",
    next: "Ескірек",
    range: "{total} ішінен {from}–{to}",
    live: "Тікелей",
    unknownPerson: "Белгісіз карта",
    export: "CSV жүктеу",
  },
  scanner: {
    title: "Сканер",
    subtitle: "Android телефонын кіреберістегі оқу құрылғысына айналдырады.",
    gate: "Осы кіреберіс",
    gateHint: "Телефон тұрған кіреберістің атауы.",
    start: "Сканерлеуді бастау",
    stop: "Тоқтату",
    scanning: "Картаны телефонның артқы жағына жақындатыңыз",
    tapToStart: "NFC қосу үшін басыңыз",
    waiting: "Карта күтілуде",
    checking: "Тексерілуде…",
    allowed: "Өтіңіз",
    denied: "Кіруге болмайды",
    unsupportedTitle: "Бұл браузерде NFC қолжетімсіз",
    unsupportedText:
      "Web NFC тек Android-тағы Chrome-да жұмыс істейді. Бұл құрылғыда карта UID-ін төменде енгізіңіз.",
    manual: "UID-ті қолмен енгізу",
    manualPlaceholder: "04:A1:B2:C3",
    check: "Тексеру",
    history: "Осы сессияда",
    noHistory: "Сканерлеулер осында пайда болады.",
    permissionDenied: "NFC-ге рұқсат берілмеді. Браузер баптауларында рұқсат етіңіз.",
    startFailed: "NFC қосылмады. Телефон баптауларында NFC қосулы екенін тексеріңіз.",
    readError: "Картаны оқу мүмкін болмады. Оны қозғалтпай ұстап, қайталаңыз.",
    noSerial: "Бұл карта өз нөмірін браузерге бермейді.",
    needGate: "Алдымен кіреберіс атауын енгізіңіз.",
    unknownPerson: "Тіркелмеген",
  },
};

const DICTS: Record<Locale, Dict> = { en, ru, kk };
const STORAGE_KEY = "nfc-pass.locale";

function detectLocale(): Locale {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved && (LOCALES as readonly string[]).includes(saved)) return saved as Locale;
  } catch {
    // storage unavailable
  }
  const nav = (typeof navigator !== "undefined" ? navigator.language : "en").toLowerCase();
  if (nav.startsWith("kk")) return "kk";
  if (nav.startsWith("ru")) return "ru";
  return "en";
}

interface I18nValue {
  locale: Locale;
  t: Dict;
  setLocale: (l: Locale) => void;
  fmt: (template: string, vars: Record<string, string | number>) => string;
  dateTime: (iso: string) => string;
  relative: (iso: string) => string;
}

const I18nContext = createContext<I18nValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    setLocaleState(detectLocale());
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setLocale = useCallback((l: Locale) => {
    setLocaleState(l);
    try {
      localStorage.setItem(STORAGE_KEY, l);
    } catch {
      // storage unavailable — choice lasts for this visit only
    }
  }, []);

  const value = useMemo<I18nValue>(() => {
    const t = DICTS[locale];
    const dtf = new Intl.DateTimeFormat(locale, {
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    const fmt = (template: string, vars: Record<string, string | number>) =>
      template.replace(/\{(\w+)\}/g, (_, k: string) => String(vars[k] ?? `{${k}}`));
    // Own phrases instead of Intl.RelativeTimeFormat: browsers have poor CLDR data for Kazakh.
    return {
      locale,
      t,
      setLocale,
      fmt,
      dateTime: (iso) => dtf.format(new Date(iso)),
      relative: (iso) => {
        const ago = Math.round((Date.now() - new Date(iso).getTime()) / 1000);
        if (ago < 45) return t.common.justNow;
        if (ago < 3600) return fmt(t.common.minAgo, { n: Math.max(1, Math.round(ago / 60)) });
        if (ago < 6 * 3600) return fmt(t.common.hourAgo, { n: Math.round(ago / 3600) });
        return dtf.format(new Date(iso));
      },
    };
  }, [locale, setLocale]);

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18nValue {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used inside I18nProvider");
  return ctx;
}
