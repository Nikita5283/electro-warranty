window.NDS_MEDIA = {
    hero: "/img/hero.jpg",
    bannerWarranty: "/img/banner-warranty.jpg",
    bannerAiGpu: "/img/banner-ai-gpu.jpg",
    categoryImages: {
        "Видеокарты": "/img/gpu-rtx5090.jpg",
        "Процессоры": "/img/cpu-ryzen9800x3d.jpg",
        "Мониторы": "/img/monitor-oled27.jpg",
        "Периферия": "/img/kbd-keychron-q1.jpg",
        "Накопители": "/img/ssd-nvme-2tb.jpg",
        "Ноутбуки": "/img/laptop-thinkpad.jpg",
        "Смартфоны": "/img/phone-s24ultra.jpg",
        "Аудио": "/img/audio-xm5.jpg",
        "Телевизоры": "/img/tv-oled55.jpg",
        "Бытовая техника": "/img/app-washer.jpg",
        "Техника для кухни": "/img/app-kettle.jpg",
        "Климат и дом": "/img/app-humidifier.jpg",
    },
    defectPresets: {
        "Видеокарты": [
            "Артефакты изображения под нагрузкой",
            "Перегрев и шум вентиляторов",
            "Не выводит изображение на монитор",
            "Свист дросселей и нестабильные частоты",
        ],
        "Процессоры": [
            "Перегрев в простое и троттлинг",
            "Не стартует система после установки",
            "Ошибки памяти при штатных частотах",
        ],
        "Мониторы": [
            "Битые пиксели или полосы на матрице",
            "Мерцание подсветки при 240 Гц",
            "Не работает порт DisplayPort / HDMI",
        ],
        "Смартфоны": [
            "Быстро разряжается аккумулятор",
            "Не реагирует сенсорный экран",
            "Не работает разъём зарядки",
        ],
        "Ноутбуки": [
            "Не работают клавиши на клавиатуре",
            "Сильный нагрев и отключение под нагрузкой",
            "Не заряжается аккумулятор",
        ],
        "Периферия": [
            "Двойное нажатие клавиш или кнопок",
            "Теряется беспроводное соединение",
            "Не заряжается от кабеля USB-C",
        ],
        "Накопители": [
            "Накопитель не определяется в системе",
            "Снижение скорости записи и ошибки SMART",
            "Перегрев контроллера под нагрузкой",
        ],
        "Бытовая техника": [
            "Устройство не включается или не реагирует на кнопки",
            "Посторонний шум или вибрация при работе",
            "Ошибка на дисплее или сбой программы",
        ],
        "Техника для кухни": [
            "Не нагревается или отключается раньше времени",
            "Протекает корпус или уплотнитель",
            "Не реагирует панель управления",
        ],
        "Климат и дом": [
            "Не подаёт пар или упала мощность потока",
            "Датчик показывает неверные значения",
            "Протечка резервуара или ошибка питания",
        ],
        default: [
            "Устройство не включается",
            "Неисправность в работе после покупки",
            "Посторонний шум или перегрев",
            "Проблема с питанием или разъёмом",
        ],
    },
};

window.NDS_PRODUCTS_META = {
    PROD0007: {
        image: "/img/gpu-rtx5090.jpg",
        badge: "Флагман",
        shortSpec: "32 ГБ GDDR7 · PCIe 5.0 · 4K/8K",
        description:
            "Флагманская видеокарта архитектуры Blackwell с двумя сквозными вентиляторами и 32 ГБ памяти GDDR7. Подходит для 4K-игр на максимальных настройках, рендеринга 3D-сцен и локального запуска нейросетей.",
        specs: [
            { label: "Видеопамять", value: "32 ГБ GDDR7" },
            { label: "Шина памяти", value: "512 бит" },
            { label: "Частота Boost", value: "2407 МГц" },
            { label: "Интерфейс", value: "PCIe 5.0 x16" },
            { label: "Видеовыходы", value: "3x DisplayPort 2.1b, HDMI 2.1b" },
            { label: "Охлаждение", value: "Двухслотовое сквозное Dual-Flow" },
            { label: "Рекомендуемый БП", value: "1000 Вт" },
        ],
    },
    PROD0008: {
        image: "/img/gpu-rtx5080.jpg",
        badge: "Новинка",
        shortSpec: "16 ГБ GDDR7 · Заводской разгон OC",
        description:
            "Видеокарта с массивным фрезерованным кожухом и усиленной подсистемой питания для стабильной работы под длительной нагрузкой. Тихое охлаждение с тремя осевыми вентиляторами и испарительной камерой.",
        specs: [
            { label: "Видеопамять", value: "16 ГБ GDDR7" },
            { label: "Шина памяти", value: "256 бит" },
            { label: "Частота Boost", value: "2760 МГц (OC)" },
            { label: "Интерфейс", value: "PCIe 5.0 x16" },
            { label: "Видеовыходы", value: "3x DisplayPort 2.1b, 2x HDMI 2.1b" },
            { label: "Охлаждение", value: "3 вентилятора, испарительная камера" },
            { label: "Рекомендуемый БП", value: "850 Вт" },
        ],
    },
    PROD0009: {
        image: "/img/gpu-rtx5070ti.jpg",
        badge: "-10%",
        oldPrice: 99990,
        shortSpec: "16 ГБ GDDR7 · 3 вентилятора · QHD/4K",
        description:
            "Сбалансированная видеокарта в строгом корпусе Ventus 3X без лишней подсветки. Обеспечивает высокую частоту кадров в разрешении 1440p и 4K с поддержкой DLSS 4 и трассировки лучей.",
        specs: [
            { label: "Видеопамять", value: "16 ГБ GDDR7" },
            { label: "Шина памяти", value: "256 бит" },
            { label: "Частота Boost", value: "2482 МГц" },
            { label: "Интерфейс", value: "PCIe 5.0 x16" },
            { label: "Видеовыходы", value: "3x DisplayPort 2.1b, HDMI 2.1b" },
            { label: "Охлаждение", value: "3 вентилятора TORX 5.0" },
            { label: "Рекомендуемый БП", value: "750 Вт" },
        ],
    },
    PROD0010: {
        image: "/img/gpu-rx9070xt.jpg",
        badge: "Хит",
        shortSpec: "16 ГБ GDDR6 · RDNA 4 · QHD/4K",
        description:
            "Видеокарта на архитектуре RDNA 4 в металлическом корпусе Nitro+ с тихой системой охлаждения. Высокая производительность в современных играх и ускорение декодирования AV1.",
        specs: [
            { label: "Видеопамять", value: "16 ГБ GDDR6" },
            { label: "Шина памяти", value: "256 бит" },
            { label: "Частота Boost", value: "3060 МГц" },
            { label: "Интерфейс", value: "PCIe 5.0 x16" },
            { label: "Видеовыходы", value: "2x DisplayPort 2.1a, 2x HDMI 2.1b" },
            { label: "Охлаждение", value: "Алюминиевый кожух, 2x Dual-Ball" },
            { label: "Рекомендуемый БП", value: "750 Вт" },
        ],
    },
    PROD0011: {
        image: "/img/cpu-ryzen9800x3d.jpg",
        badge: "Хит",
        shortSpec: "8 ядер / 16 потоков · 96 МБ L3 · AM5",
        description:
            "Настольный процессор с технологией 3D V-Cache второго поколения под сокет AM5. Низкое энергопотребление и максимальная стабильность кадровой частоты в требовательных играх.",
        specs: [
            { label: "Сокет", value: "AM5" },
            { label: "Ядра и потоки", value: "8 ядер / 16 потоков" },
            { label: "Частота", value: "4.7 ГГц (до 5.2 ГГц Boost)" },
            { label: "Кэш L3", value: "96 МБ 3D V-Cache" },
            { label: "Теплопакет (TDP)", value: "120 Вт" },
            { label: "Поддержка памяти", value: "DDR5 до 5600 МТ/с" },
        ],
    },
    PROD0012: {
        image: "/img/monitor-oled27.jpg",
        badge: "Новинка",
        shortSpec: "27\" QHD OLED · 240 Гц · 0.03 мс",
        description:
            "Тонкий безрамочный OLED-монитор диагональю 27 дюймов с откликом 0.03 мс и точной заводской калибровкой цвета. Подходит для динамичных игр, монтажа видео и работы с графикой.",
        specs: [
            { label: "Диагональ и матрица", value: "27\", WOLED антибликовая" },
            { label: "Разрешение", value: "2560x1440 (QHD)" },
            { label: "Частота обновления", value: "240 Гц" },
            { label: "Время отклика", value: "0.03 мс GtG" },
            { label: "Охват DCI-P3", value: "98.5%" },
            { label: "Порты", value: "DisplayPort 1.4, 2x HDMI 2.1, USB-C 65 Вт" },
        ],
    },
    PROD0001: {
        image: "/img/phone-s24ultra.jpg",
        badge: null,
        shortSpec: "6.8\" AMOLED 120 Гц · 256 ГБ · Титан",
        description:
            "Флагманский смартфон в титановом корпусе с антибликовым дисплеем, встроенным стилусом и системой из четырёх камер с оптическим зумом.",
        specs: [
            { label: "Экран", value: "6.8\" Dynamic AMOLED 2X, 120 Гц" },
            { label: "Память", value: "12 ГБ ОЗУ / 256 ГБ накопитель" },
            { label: "Основная камера", value: "200 МП + 50 МП + 12 МП + 10 МП" },
            { label: "Аккумулятор", value: "5000 мАч, быстрая зарядка 45 Вт" },
            { label: "Защита корпуса", value: "IP68, титановая рамка" },
        ],
    },
    PROD0002: {
        image: "/img/laptop-thinkpad.jpg",
        badge: null,
        shortSpec: "14\" IPS · 16 ГБ · 1 ТБ SSD · 1.12 кг",
        description:
            "Ультралёгкий бизнес-ноутбук в корпусе из углеродного волокна с тихой клавиатурой и длительной автономной работой на весь рабочий день.",
        specs: [
            { label: "Экран", value: "14\" 2.8K антибликовый, 100% sRGB" },
            { label: "Память", value: "16 ГБ LPDDR5 / 1 ТБ NVMe SSD" },
            { label: "Порты", value: "2x Thunderbolt 4, 2x USB-A, HDMI 2.1" },
            { label: "Вес", value: "1.12 кг" },
            { label: "Корпус", value: "Углеродное волокно и магниевый сплав" },
        ],
    },
    PROD0003: {
        image: "/img/tv-oled55.jpg",
        badge: null,
        shortSpec: "55\" 4K OLED · 120 Гц · HDR10+",
        description:
            "Тонкий 55-дюймовый OLED-телевизор с глубоким чёрным цветом, частотой 120 Гц и поддержкой игровых режимов VRR и ALLM через HDMI 2.1.",
        specs: [
            { label: "Диагональ", value: "55\" (139 см)" },
            { label: "Разрешение", value: "3840x2160 (4K UHD)" },
            { label: "Частота обновления", value: "120 Гц" },
            { label: "HDR", value: "Dolby Vision, HDR10, HLG" },
            { label: "Интерфейсы", value: "4x HDMI 2.1, Wi-Fi 6, Bluetooth 5.2" },
        ],
    },
    PROD0004: {
        image: "/img/audio-xm5.jpg",
        badge: null,
        shortSpec: "ANC · До 30 ч работы · LDAC",
        description:
            "Полноразмерные беспроводные наушники с адаптивным шумоподавлением, восемью микрофонами для чёткой передачи голоса и поддержкой кодека LDAC.",
        specs: [
            { label: "Тип", value: "Полноразмерные закрытые" },
            { label: "Шумоподавление", value: "Активное адаптивное (8 микрофонов)" },
            { label: "Автономность", value: "До 30 часов с ANC" },
            { label: "Кодеки", value: "LDAC, AAC, SBC" },
            { label: "Вес", value: "250 г" },
        ],
    },
    PROD0005: {
        image: "/img/vacuum-robovac.jpg",
        badge: null,
        shortSpec: "Лидар · 4000 Па · Влажная уборка",
        description:
            "Робот-пылесос с лазерной навигацией, двумя турбинами всасывания и построением точной карты нескольких комнат.",
        specs: [
            { label: "Навигация", value: "Лазерный лидар iPath" },
            { label: "Мощность всасывания", value: "2x 2000 Па" },
            { label: "Тип уборки", value: "Сухая и влажная" },
            { label: "Время работы", value: "До 180 минут" },
            { label: "Уровень шума", value: "58 дБ" },
        ],
    },
    PROD0006: {
        image: "/img/coffee-barista.jpg",
        badge: null,
        shortSpec: "15 бар · Встроенная кофемолка · Сенсор",
        description:
            "Полуавтоматическая кофемашина из шлифованной стали с конической кофемолкой, быстрым нагревом за 3 секунды и автоматическим вспенивателем молока.",
        specs: [
            { label: "Давление помпы", value: "15 бар" },
            { label: "Нагрев", value: "ThermoJet, готовность за 3 сек." },
            { label: "Кофемолка", value: "Встроенная, 30 степеней помола" },
            { label: "Резервуар для воды", value: "2 л" },
            { label: "Корпус", value: "Нержавеющая сталь" },
        ],
    },
    PROD0013: {
        image: "/img/gpu-rtx5070-aero.jpg",
        badge: "Новинка",
        shortSpec: "12 ГБ GDDR7 · Белый корпус Aero · PCIe 5.0",
        description:
            "Видеокарта в белом матовом исполнении Aero OC с тремя вентиляторами и заводским разгоном. Создана для светлых игровых и рабочих сборок в разрешении QHD.",
        specs: [
            { label: "Видеопамять", value: "12 ГБ GDDR7" },
            { label: "Шина памяти", value: "192 бит" },
            { label: "Частота Boost", value: "2625 МГц (OC)" },
            { label: "Интерфейс", value: "PCIe 5.0 x16" },
            { label: "Видеовыходы", value: "3x DisplayPort 2.1b, HDMI 2.1b" },
            { label: "Охлаждение", value: "WINDFORCE 3X, 3 вентилятора" },
            { label: "Рекомендуемый БП", value: "700 Вт" },
        ],
    },
    PROD0014: {
        image: "/img/gpu-rx9070-pulse.jpg",
        badge: "-12%",
        oldPrice: 71990,
        shortSpec: "16 ГБ GDDR6 · RDNA 4 · Компактный корпус",
        description:
            "Тихая двухвентиляторная видеокарта серии Pulse с 16 ГБ видеопамяти и цельной металлической задней пластиной. Уверенно тянет современные игры в 1440p и 4K.",
        specs: [
            { label: "Видеопамять", value: "16 ГБ GDDR6" },
            { label: "Шина памяти", value: "256 бит" },
            { label: "Частота Boost", value: "2520 МГц" },
            { label: "Интерфейс", value: "PCIe 5.0 x16" },
            { label: "Видеовыходы", value: "2x DisplayPort 2.1a, 2x HDMI 2.1b" },
            { label: "Охлаждение", value: "Dual-X, 2 вентилятора" },
            { label: "Рекомендуемый БП", value: "650 Вт" },
        ],
    },
    PROD0015: {
        image: "/img/cpu-ultra9-285k.jpg",
        badge: "Флагман",
        shortSpec: "24 ядра · До 5.7 ГГц · LGA 1851",
        description:
            "Флагманский процессор с гибридной архитектурой из 24 ядер и встроенным нейроускорителем NPU. Подходит для монтажа 4K-видео, компиляции и многозадачной работы.",
        specs: [
            { label: "Сокет", value: "LGA 1851" },
            { label: "Ядра и потоки", value: "24 ядра (8P + 16E)" },
            { label: "Частота Boost", value: "До 5.7 ГГц" },
            { label: "Кэш L3", value: "36 МБ Smart Cache" },
            { label: "Теплопакет (TDP)", value: "125 Вт" },
            { label: "Поддержка памяти", value: "DDR5 до 6400 МТ/с" },
        ],
    },
    PROD0016: {
        image: "/img/cpu-ryzen9950x.jpg",
        badge: null,
        shortSpec: "16 ядер / 32 потока · Zen 5 · AM5",
        description:
            "Шестнадцатиядерный процессор архитектуры Zen 5 для рабочих станций, 3D-рендеринга и тяжёлых вычислений с поддержкой PCIe 5.0 и DDR5.",
        specs: [
            { label: "Сокет", value: "AM5" },
            { label: "Ядра и потоки", value: "16 ядер / 32 потока" },
            { label: "Частота", value: "4.3 ГГц (до 5.7 ГГц Boost)" },
            { label: "Кэш L3", value: "64 МБ" },
            { label: "Теплопакет (TDP)", value: "170 Вт" },
        ],
    },
    PROD0017: {
        image: "/img/monitor-ultrawide34.jpg",
        badge: "Хит",
        shortSpec: "34\" 3440x1440 QD-OLED · 175 Гц · 1800R",
        description:
            "Изогнутый широкоформатный монитор с матрицей QD-OLED, бесконечной контрастностью и частотой 175 Гц. Удобен одновременно для игр и работы с несколькими окнами.",
        specs: [
            { label: "Диагональ и матрица", value: "34\", QD-OLED, изгиб 1800R" },
            { label: "Разрешение", value: "3440x1440 (UWQHD)" },
            { label: "Частота обновления", value: "175 Гц" },
            { label: "Время отклика", value: "0.03 мс GtG" },
            { label: "Порты", value: "DisplayPort 1.4, 2x HDMI 2.1, USB-C 90 Вт" },
        ],
    },
    PROD0018: {
        image: "/img/monitor-studio32.jpg",
        badge: null,
        shortSpec: "32\" 4K IPS · 99% DCI-P3 · USB-C 96 Вт",
        description:
            "Профессиональный 4K-монитор в алюминиевом корпусе с точной цветопередачей Delta E < 1 и одним кабелем USB-C для зарядки ноутбука.",
        specs: [
            { label: "Диагональ и матрица", value: "32\", IPS Black 4K" },
            { label: "Разрешение", value: "3840x2160 (4K UHD)" },
            { label: "Цветовой охват", value: "99% DCI-P3, 100% sRGB" },
            { label: "Яркость", value: "450 кд/м²" },
            { label: "Порты", value: "USB-C 96 Вт, DisplayPort 1.4, HDMI 2.1, USB-хаб" },
        ],
    },
    PROD0019: {
        image: "/img/kbd-keychron-q1.jpg",
        badge: "Хит",
        shortSpec: "75% · Алюминий CNC · Hot-Swap · Bluetooth",
        description:
            "Механическая клавиатура в цельнофрезерованном алюминиевом корпусе с конструкцией Gasket Mount, поддержкой QMK/VIA и горячей заменой переключателей.",
        specs: [
            { label: "Форм-фактор", value: "75% (82 клавиши + энкодер)" },
            { label: "Корпус", value: "Анодированный алюминий CNC" },
            { label: "Подключение", value: "Bluetooth 5.1 (до 3 устройств) / USB-C" },
            { label: "Переключатели", value: "Линейные смазанные, Hot-Swap" },
            { label: "Аккумулятор", value: "4000 мАч" },
        ],
    },
    PROD0020: {
        image: "/img/mouse-superlight2.jpg",
        badge: "Новинка",
        shortSpec: "60 г · Сенсор 32000 DPI · 4000 Гц",
        description:
            "Сверхлёгкая беспроводная игровая мышь весом 60 граммов с оптико-механическими переключателями и частотой опроса до 4000 Гц.",
        specs: [
            { label: "Вес", value: "60 г" },
            { label: "Сенсор", value: "Оптический, до 32 000 DPI" },
            { label: "Частота опроса", value: "До 4000 Гц" },
            { label: "Автономность", value: "До 95 часов" },
            { label: "Интерфейс", value: "Радиоканал 2.4 ГГц / USB-C" },
        ],
    },
    PROD0021: {
        image: "/img/laptop-mbp14.jpg",
        badge: "Флагман",
        shortSpec: "14.2\" Liquid Retina XDR · 24 ГБ · 512 ГБ",
        description:
            "Ноутбук на чипе M4 Pro с дисплеем 120 Гц, 24 ГБ объединённой памяти и до 22 часов автономной работы в компактном алюминиевом корпусе.",
        specs: [
            { label: "Экран", value: "14.2\" Liquid Retina XDR, 120 Гц" },
            { label: "Процессор", value: "M4 Pro (12 ядер CPU, 16 ядер GPU)" },
            { label: "Память", value: "24 ГБ ОЗУ / 512 ГБ SSD" },
            { label: "Порты", value: "3x Thunderbolt 5, HDMI, SDXC, MagSafe 3" },
            { label: "Вес", value: "1.6 кг" },
        ],
    },
    PROD0022: {
        image: "/img/phone-iphone16pro.jpg",
        badge: "Хит",
        shortSpec: "6.3\" OLED 120 Гц · 256 ГБ · Титан",
        description:
            "Смартфон в корпусе из титана с дисплеем 120 Гц, тройной камерой с 5-кратным оптическим зумом и съёмкой видео 4K 120 кадров в секунду.",
        specs: [
            { label: "Экран", value: "6.3\" Super Retina XDR OLED, 120 Гц" },
            { label: "Накопитель", value: "256 ГБ" },
            { label: "Камеры", value: "48 МП основная + 48 МП ультраширокая + 12 МП 5x" },
            { label: "Корпус", value: "Титан Grade 5, защита IP68" },
            { label: "Разъём", value: "USB-C (USB 3, до 10 Гбит/с)" },
        ],
    },
    PROD0023: {
        image: "/img/speaker-studio-one.jpg",
        badge: "-15%",
        oldPrice: 29490,
        shortSpec: "60 Вт · Bluetooth 5.3 · Защита IP67",
        description:
            "Портативная акустическая система в цилиндрическом корпусе из анодированного алюминия и акустической ткани с объёмным звучанием на 360 градусов.",
        specs: [
            { label: "Мощность", value: "60 Вт RMS" },
            { label: "Автономность", value: "До 24 часов" },
            { label: "Защита", value: "IP67 (пыль и влага)" },
            { label: "Подключение", value: "Bluetooth 5.3, AirPlay 2, USB-C" },
            { label: "Вес", value: "1.15 кг" },
        ],
    },
    PROD0024: {
        image: "/img/ssd-nvme-2tb.jpg",
        badge: "60 мес.",
        shortSpec: "2 ТБ · PCIe 5.0 x4 · До 14 000 МБ/с",
        description:
            "Высокоскоростной твердотельный накопитель M.2 NVMe с ребристым алюминиевым радиатором и ресурсом 1400 TBW. Гарантия производителя 5 лет.",
        specs: [
            { label: "Объём", value: "2 ТБ" },
            { label: "Форм-фактор", value: "M.2 2280 с радиатором" },
            { label: "Интерфейс", value: "PCIe 5.0 x4 (NVMe 2.0)" },
            { label: "Чтение / Запись", value: "До 14 000 / 12 000 МБ/с" },
            { label: "Ресурс (TBW)", value: "1400 ТБ" },
        ],
    },
    PROD0025: {
        image: "/img/app-washer.jpg",
        badge: "Хит",
        shortSpec: "Загрузка 8 кг · Инвертор · 1400 об/мин",
        description:
            "Фронтальная стиральная машина с прямым инверторным приводом, тихим отжимом и 14 автоматическими программами, включая обработку паром.",
        specs: [
            { label: "Максимальная загрузка", value: "8 кг" },
            { label: "Скорость отжима", value: "До 1400 об/мин" },
            { label: "Двигатель", value: "Прямой инверторный привод" },
            { label: "Класс энергопотребления", value: "A+++" },
            { label: "Уровень шума (стирка/отжим)", value: "52 / 72 дБ" },
        ],
    },
    PROD0026: {
        image: "/img/app-fridge.jpg",
        badge: "Новинка",
        shortSpec: "360 л · Full NoFrost · Инвертор · Графит",
        description:
            "Двухкамерный холодильник в матовом графитовом корпусе с системой полного NoFrost, зоной свежести и тихим инверторным компрессором.",
        specs: [
            { label: "Полезный объём", value: "360 л (256 л + 104 л)" },
            { label: "Размораживание", value: "Total NoFrost" },
            { label: "Компрессор", value: "Инверторный" },
            { label: "Уровень шума", value: "36 дБ" },
            { label: "Габариты (ВхШхГ)", value: "200 x 59.5 x 65 см" },
        ],
    },
    PROD0027: {
        image: "/img/app-stick-vac.jpg",
        badge: "-10%",
        oldPrice: 36990,
        shortSpec: "240 аВт · До 65 мин · Подсветка зоны",
        description:
            "Лёгкий беспроводной вертикальный пылесос с циклонным фильтром HEPA, электрощёткой с подсветкой пыли и сменным аккумулятором.",
        specs: [
            { label: "Мощность всасывания", value: "240 аВт" },
            { label: "Время работы", value: "До 65 минут" },
            { label: "Фильтрация", value: "Многоступенчатая HEPA H13" },
            { label: "Объём пылесборника", value: "0.7 л" },
            { label: "Вес", value: "2.6 кг" },
        ],
    },
    PROD0028: {
        image: "/img/app-microwave.jpg",
        badge: null,
        shortSpec: "23 л · Гриль · 800 Вт · Поворотный регулятор",
        description:
            "Компактная микроволновая печь со стеклянной передней панелью, кварцевым грилем и интуитивным управлением одним металлическим регулятором.",
        specs: [
            { label: "Объём камеры", value: "23 л" },
            { label: "Мощность микроволн", value: "800 Вт" },
            { label: "Гриль", value: "Кварцевый, 1000 Вт" },
            { label: "Внутреннее покрытие", value: "Биокерамическая эмаль" },
            { label: "Диаметр поворотного стола", value: "288 мм" },
        ],
    },
    PROD0029: {
        image: "/img/app-kettle.jpg",
        badge: "Хит",
        shortSpec: "1.7 л · 2200 Вт · Нержавеющая сталь",
        description:
            "Электрический чайник с двойными стенками, цельной внутренней колбой из нержавеющей стали 304 и поддержанием заданной температуры.",
        specs: [
            { label: "Объём", value: "1.7 л" },
            { label: "Мощность", value: "2200 Вт" },
            { label: "Режимы температуры", value: "40 / 60 / 80 / 90 / 100 °C" },
            { label: "Материал колбы", value: "Нержавеющая сталь AISI 304" },
            { label: "Контроллер", value: "Strix, защита от включения без воды" },
        ],
    },
    PROD0030: {
        image: "/img/app-airfryer.jpg",
        badge: "Новинка",
        shortSpec: "6.5 л · 1800 Вт · 8 программ",
        description:
            "Вместительный аэрогриль с конвекцией на 360 градусов, антипригарной чашей и точной регулировкой температуры от 60 до 200 градусов.",
        specs: [
            { label: "Объём чаши", value: "6.5 л" },
            { label: "Мощность", value: "1800 Вт" },
            { label: "Температура", value: "60-200 °C" },
            { label: "Программы", value: "8 автоматических режимов" },
            { label: "Мытьё чаши", value: "Подходит для посудомоечной машины" },
        ],
    },
    PROD0031: {
        image: "/img/app-humidifier.jpg",
        badge: null,
        shortSpec: "Бак 5 л · HEPA H13 · До 45 м²",
        description:
            "Климатический комплекс с холодным испарением без белого налёта и фильтром тонкой очистки воздуха для спальни и рабочего кабинета.",
        specs: [
            { label: "Обслуживаемая площадь", value: "До 45 м²" },
            { label: "Резервуар для воды", value: "5 л" },
            { label: "Производительность", value: "450 мл/ч" },
            { label: "Фильтр воздуха", value: "HEPA H13 + угольный слой" },
            { label: "Уровень шума", value: "От 22 дБ (ночной режим)" },
        ],
    },
    PROD0032: {
        image: "/img/app-steamer.jpg",
        badge: null,
        shortSpec: "2600 Вт · Давление 6.5 бар · Бак 1.5 л",
        description:
            "Мощный парогенератор с постоянной подачей пара, быстрым нагревом за 35 секунд и съёмным баком для длительной глажки без долива.",
        specs: [
            { label: "Мощность", value: "2600 Вт" },
            { label: "Давление пара", value: "6.5 бар" },
            { label: "Паровой удар", value: "420 г/мин" },
            { label: "Съёмный резервуар", value: "1.5 л" },
            { label: "Подошва", value: "Керамическая, защита от накипи" },
        ],
    },
};

window.resolveProductImageUrl = function resolveProductImageUrl(imageUrl) {
    if (!imageUrl) return null;
    if (imageUrl.startsWith("/api/")) {
        const gw = (window.APP_CONFIG && window.APP_CONFIG.gatewayUrl) || "http://127.0.0.1:8000";
        return `${gw.replace(/\/$/, "")}${imageUrl}`;
    }
    return imageUrl;
};

window.getProductMeta = function getProductMeta(product) {
    if (!product) {
        return {
            image: "/img/gpu-rtx5090.jpg",
            badge: null,
            oldPrice: null,
            shortSpec: "",
            description: "Официальная поставка с гарантией и обслуживанием через постамат.",
            specs: [],
        };
    }
    const uploadedImg = window.resolveProductImageUrl(product.image_url);
    const found = window.NDS_PRODUCTS_META[product.id];
    if (found) {
        return uploadedImg ? { ...found, image: uploadedImg } : found;
    }
    const catImg = uploadedImg || window.NDS_MEDIA.categoryImages[product.category] || "/img/gpu-rtx5090.jpg";
    return {
        image: catImg,
        badge: null,
        oldPrice: null,
        shortSpec: `${product.category} · Гарантия ${product.warranty_months} мес.`,
        description: `${product.name}. Официальная гарантия ${product.warranty_months} мес. фиксируется по серийному номеру при оформлении заказа.`,
        specs: [
            { label: "Категория", value: product.category },
            { label: "Гарантия", value: `${product.warranty_months} мес.` },
            { label: "Артикул", value: product.id },
        ],
    };
};
