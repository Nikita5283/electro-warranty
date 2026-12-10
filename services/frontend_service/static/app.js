const GATEWAY_URL = (window.APP_CONFIG && window.APP_CONFIG.gatewayUrl) || "http://127.0.0.1:8000";
document.getElementById("gw-label").textContent = GATEWAY_URL;

const ROLE_LABELS = {
    CLIENT: "Клиент",
    EMPLOYEE: "Сотрудник сервиса",
    MANAGER: "Руководитель",
    ADMIN: "Администратор",
};

const NEXT_STATUS_MAP = {
    "принят": "товар принят в сервис",
    "товар принят в сервис": "товар на обслуживании",
    "товар на обслуживании": "товар обслужен",
    "товар обслужен": "товар выдан покупателю",
    "товар выдан покупателю": null,
};

const state = {
    token: localStorage.getItem("ew_token") || "",
    user: JSON.parse(localStorage.getItem("ew_user") || "null"),
    page: "home",
    searchQuery: "",
    catalogCategory: "",
    queueStatusFilter: "",
    selectedRequestId: null,
    statsTab: "requests",
    statsFrom: "",
    statsTo: "",
    adminTab: "products",
    logServiceFilter: "",
    logLevelFilter: "",
};

function esc(value) {
    return String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function fmtDate(iso) {
    if (!iso) return "—";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso);
    return d.toLocaleString("ru-RU", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
    });
}

function fmtPrice(val) {
    return new Intl.NumberFormat("ru-RU").format(Number(val || 0)) + " ₽";
}

function statusBadgeClass(status) {
    if (status === "товар выдан покупателю") return "green";
    if (status === "товар обслужен") return "blue";
    if (status === "товар на обслуживании" || status === "товар принят в сервис") return "amber";
    return "";
}

function showToast(message, type = "info") {
    const box = document.getElementById("toast-container");
    const el = document.createElement("div");
    el.className = `toast ${type}`;
    el.textContent = message;
    box.appendChild(el);
    setTimeout(() => el.remove(), 3500);
}

function openModal(html) {
    const backdrop = document.getElementById("modal-backdrop");
    const box = document.getElementById("modal-box");
    box.innerHTML = html;
    backdrop.classList.remove("hidden");
}

function closeModal() {
    document.getElementById("modal-backdrop").classList.add("hidden");
    document.getElementById("modal-box").innerHTML = "";
}

document.getElementById("modal-backdrop").addEventListener("click", (e) => {
    if (e.target.id === "modal-backdrop") closeModal();
});

async function apiFetch(path, options = {}) {
    const headers = { ...(options.headers || {}) };
    if (state.token) {
        headers["Authorization"] = `Bearer ${state.token}`;
    }
    if (options.body && !(options.body instanceof FormData) && !headers["Content-Type"]) {
        headers["Content-Type"] = "application/json";
    }
    const resp = await fetch(`${GATEWAY_URL}${path}`, { ...options, headers });
    if (!resp.ok) {
        let detail = `Ошибка ${resp.status}`;
        try {
            const errJson = await resp.json();
            detail = errJson.detail || JSON.stringify(errJson);
        } catch (_) {}
        if (resp.status === 401 && state.token && !path.startsWith("/api/v1/auth/")) {
            logout(false);
        }
        throw new Error(detail);
    }
    const contentType = resp.headers.get("content-type") || "";
    if (contentType.includes("text/csv")) {
        return resp.blob();
    }
    return resp.json();
}

function saveSession(token, user) {
    state.token = token;
    state.user = user;
    localStorage.setItem("ew_token", token);
    localStorage.setItem("ew_user", JSON.stringify(user));
}

function logout(notify = true) {
    state.token = "";
    state.user = null;
    localStorage.removeItem("ew_token");
    localStorage.removeItem("ew_user");
    renderHeader();
    navigate("home");
    if (notify) showToast("Вы вышли из системы");
}

function getNavItems() {
    const items = [{ id: "home", label: "Главная" }];
    if (!state.user) return items;
    const role = state.user.role;
    items.push({ id: "catalog", label: "Каталог" });
    if (role === "CLIENT" || role === "ADMIN") {
        items.push({ id: "purchases", label: "Мои покупки" });
        items.push({ id: "my-requests", label: "Мои заявки" });
    }
    if (role === "EMPLOYEE" || role === "MANAGER" || role === "ADMIN") {
        items.push({ id: "queue", label: "Очередь заявок" });
    }
    if (role === "MANAGER" || role === "ADMIN") {
        items.push({ id: "stats", label: "Статистика" });
    }
    if (role === "ADMIN") {
        items.push({ id: "admin", label: "Справочники и логи" });
    }
    return items;
}

function renderHeader() {
    const nav = document.getElementById("main-nav");
    nav.innerHTML = getNavItems()
        .map(
            (item) =>
                `<button class="nav-link ${state.page === item.id ? "active" : ""}" data-nav="${item.id}">${esc(item.label)}</button>`
        )
        .join("");

    for (const btn of nav.querySelectorAll("[data-nav]")) {
        btn.onclick = () => navigate(btn.dataset.nav);
    }

    const authBar = document.getElementById("auth-bar");
    if (state.user) {
        const roleName = ROLE_LABELS[state.user.role] || state.user.role;
        authBar.innerHTML = `
            <div class="user-pill">
                <span><strong>${esc(state.user.full_name)}</strong></span>
                <span class="badge blue">${esc(roleName)}</span>
            </div>
            <button class="btn btn-secondary btn-sm" id="logout-btn">Выход</button>
        `;
        document.getElementById("logout-btn").onclick = () => logout(true);
    } else {
        authBar.innerHTML = `<button class="btn btn-primary btn-sm" id="login-open-btn">Вход</button>`;
        document.getElementById("login-open-btn").onclick = () => navigate("auth");
    }
}

function navigate(page, extra = {}) {
    Object.assign(state, extra);
    state.page = page;
    window.location.hash = page;
    renderHeader();
    renderCurrentPage();
}

document.getElementById("brand-link").onclick = (e) => {
    e.preventDefault();
    navigate("home");
};

document.getElementById("global-search-form").addEventListener("submit", (e) => {
    e.preventDefault();
    state.searchQuery = document.getElementById("global-search-input").value.trim();
    if (!state.user) {
        showToast("Для просмотра и поиска в каталоге выполните вход", "info");
        navigate("auth");
        return;
    }
    navigate("catalog");
});

async function renderCurrentPage() {
    const root = document.getElementById("app-root");
    if (state.page === "home") return renderHomePage(root);
    if (state.page === "auth") return renderAuthPage(root);
    if (!state.user) {
        navigate("auth");
        return;
    }
    if (state.page === "catalog") return renderCatalogPage(root);
    if (state.page === "purchases") return renderPurchasesPage(root);
    if (state.page === "my-requests") return renderMyRequestsPage(root);
    if (state.page === "queue") return renderQueuePage(root);
    if (state.page === "request-detail") return renderRequestDetailPage(root);
    if (state.page === "stats") return renderStatsPage(root);
    if (state.page === "admin") return renderAdminPage(root);
    renderHomePage(root);
}

// 1. Главный экран
function renderHomePage(root) {
    const quickAction = state.user
        ? `<button class="btn btn-primary" id="hero-go-catalog">Перейти в каталог товаров</button>`
        : `<button class="btn btn-primary" id="hero-go-auth">Вход и регистрация</button>`;

    root.innerHTML = `
        <div class="stack">
            <section class="card hero">
                <h1>Система гарантийного обслуживания электротоваров</h1>
                <p>Полный цикл сопровождения покупателя: от покупки электротовара в магазине до получения обслуженного устройства из ячейки постамата.</p>
                <div class="btn-row">${quickAction}</div>
                <div class="steps-row">
                    <div class="step-box"><strong>1. Покупка</strong>Оформление товара с автоматической фиксацией срока гарантии</div>
                    <div class="step-box"><strong>2. Заявка</strong>Проверка действующей гарантии и постановка в очередь сервиса</div>
                    <div class="step-box"><strong>3. Обслуживание</strong>Диагностика и ремонт с прозрачной историей статусов</div>
                    <div class="step-box"><strong>4. Постамат</strong>Размещение в свободной ячейке и бесконтактная выдача клиенту</div>
                </div>
            </section>

            <section class="grid-2">
                <div class="card">
                    <h2>Общая информация</h2>
                    <p>Платформа «ЭлектроГарант» объединяет личные кабинеты трёх категорий пользователей и панель администратора через единый защищённый API Gateway:</p>
                    <ul>
                        <li><strong>Кабинет клиента:</strong> каталог электротоваров, покупка в один клик, контроль срока гарантии, подача заявок и отслеживание ячейки постамата.</li>
                        <li><strong>Кабинет сотрудника сервиса:</strong> очередь обращений, просмотр карточки клиента и товара, перевод по регламентированным статусам и назначение ячейки.</li>
                        <li><strong>Кабинет руководителя:</strong> аналитика по заявкам, эффективности сотрудников и проблемным товарам за период с выгрузкой в CSV.</li>
                    </ul>
                </div>

                <div class="card">
                    <h2>Контакты сервисного центра</h2>
                    <div class="stack" style="gap: 10px;">
                        <div><strong>Адрес:</strong> г. Пермь, ул. Профессора Поздеева, д. 11 (зона постаматов 24/7)</div>
                        <div><strong>Телефон горячей линии:</strong> +7 (342) 200-45-90</div>
                        <div><strong>Электронная почта:</strong> support@electro-warranty.local</div>
                        <div><strong>Режим приёма заявок:</strong> круглосуточно через личный кабинет</div>
                        <div><strong>Выдача из постамата:</strong> ежедневно 08:00 — 23:00 по коду ячейки из ЛК</div>
                    </div>
                </div>
            </section>
        </div>
    `;

    const catalogBtn = document.getElementById("hero-go-catalog");
    if (catalogBtn) catalogBtn.onclick = () => navigate("catalog");
    const authBtn = document.getElementById("hero-go-auth");
    if (authBtn) authBtn.onclick = () => navigate("auth");
}

// 2. Страница входа и регистрации
function renderAuthPage(root) {
    let mode = "login";

    const draw = () => {
        root.innerHTML = `
            <div class="grid-2">
                <div class="card">
                    <div class="tabs">
                        <button class="tab-btn ${mode === "login" ? "active" : ""}" id="tab-login">Вход</button>
                        <button class="tab-btn ${mode === "register" ? "active" : ""}" id="tab-register">Регистрация</button>
                    </div>
                    <form id="auth-form" class="form-grid">
                        <div class="field">
                            <label>E-mail</label>
                            <input type="email" id="auth-email" required placeholder="user@example.com">
                        </div>
                        <div class="field">
                            <label>Пароль</label>
                            <input type="password" id="auth-password" required minlength="4" placeholder="Минимум 4 символа">
                        </div>
                        ${
                            mode === "register"
                                ? `
                            <div class="field">
                                <label>ФИО</label>
                                <input type="text" id="auth-fullname" required minlength="2" placeholder="Иванов Иван Иванович">
                            </div>
                            <div class="field">
                                <label>Телефон</label>
                                <input type="text" id="auth-phone" required minlength="5" placeholder="+79001112233">
                            </div>
                        `
                                : ""
                        }
                        <div class="btn-row">
                            <button type="submit" class="btn btn-primary">${mode === "login" ? "Войти" : "Регистрация"}</button>
                        </div>
                        <div id="auth-error"></div>
                    </form>
                </div>

                <div class="card">
                    <h3>Быстрый вход для проверки кабинетов</h3>
                    <p class="muted" style="font-size: 13.5px;">Предустановленные учётные записи из <code>users-service</code>:</p>
                    <div class="stack" style="gap: 10px;">
                        <button class="btn btn-secondary" data-demo="client@example.com|client123">Клиент — client@example.com</button>
                        <button class="btn btn-secondary" data-demo="employee@example.com|employee123">Сотрудник сервиса — employee@example.com</button>
                        <button class="btn btn-secondary" data-demo="manager@example.com|manager123">Руководитель — manager@example.com</button>
                        <button class="btn btn-secondary" data-demo="admin@example.com|admin123">Администратор — admin@example.com</button>
                    </div>
                </div>
            </div>
        `;

        document.getElementById("tab-login").onclick = () => { mode = "login"; draw(); };
        document.getElementById("tab-register").onclick = () => { mode = "register"; draw(); };

        for (const btn of root.querySelectorAll("[data-demo]")) {
            btn.onclick = async () => {
                const [email, password] = btn.dataset.demo.split("|");
                await performAuth("/api/v1/auth/login", { email, password });
            };
        }

        document.getElementById("auth-form").onsubmit = async (e) => {
            e.preventDefault();
            const email = document.getElementById("auth-email").value.trim();
            const password = document.getElementById("auth-password").value;
            if (mode === "login") {
                await performAuth("/api/v1/auth/login", { email, password });
            } else {
                const full_name = document.getElementById("auth-fullname").value.trim();
                const phone = document.getElementById("auth-phone").value.trim();
                await performAuth("/api/v1/auth/register", { email, password, full_name, phone, role: "CLIENT" });
            }
        };
    };

    async function performAuth(endpoint, payload) {
        const errBox = document.getElementById("auth-error");
        errBox.innerHTML = "";
        try {
            const data = await apiFetch(endpoint, { method: "POST", body: JSON.stringify(payload) });
            saveSession(data.access_token, data.user);
            showToast(`Добро пожаловать, ${data.user.full_name}`, "success");
            const role = data.user.role;
            if (role === "EMPLOYEE") navigate("queue");
            else if (role === "MANAGER") navigate("stats");
            else if (role === "ADMIN") navigate("admin");
            else navigate("catalog");
        } catch (err) {
            errBox.innerHTML = `<div class="notice error">${esc(err.message)}</div>`;
        }
    }

    draw();
}

// 3. Страница каталога
async function renderCatalogPage(root) {
    root.innerHTML = `<div class="card">Загрузка каталога...</div>`;
    try {
        const qs = new URLSearchParams();
        if (state.searchQuery) qs.set("search", state.searchQuery);
        if (state.catalogCategory) qs.set("category", state.catalogCategory);
        const querySuffix = qs.toString() ? `?${qs.toString()}` : "";
        const products = await apiFetch(`/api/v1/products${querySuffix}`);
        const allProducts = state.catalogCategory || state.searchQuery ? await apiFetch("/api/v1/products") : products;
        const categories = [...new Set(allProducts.map((p) => p.category))];
        const canBuy = state.user.role === "CLIENT" || state.user.role === "ADMIN";

        root.innerHTML = `
            <div class="stack">
                <div class="card">
                    <div class="section-head">
                        <h2>Каталог электротоваров</h2>
                        <form id="cat-filter-form" class="btn-row">
                            <input type="text" id="cat-search" value="${esc(state.searchQuery)}" placeholder="Поиск по названию...">
                            <select id="cat-select">
                                <option value="">Все категории</option>
                                ${categories.map((c) => `<option value="${esc(c)}" ${state.catalogCategory === c ? "selected" : ""}>${esc(c)}</option>`).join("")}
                            </select>
                            <button type="submit" class="btn btn-primary btn-sm">Найти</button>
                            ${state.searchQuery || state.catalogCategory ? `<button type="button" class="btn btn-secondary btn-sm" id="cat-reset">Сбросить</button>` : ""}
                        </form>
                    </div>
                </div>

                ${
                    products.length
                        ? `<div class="grid-3">
                            ${products
                                .map(
                                    (p) => `
                                <div class="card product-card">
                                    <div>
                                        <span class="badge">${esc(p.category)}</span>
                                        <h3 style="margin-top: 8px;">${esc(p.name)}</h3>
                                        <div class="muted" style="font-size: 13px;">Гарантия производителя: <strong>${p.warranty_months} мес.</strong></div>
                                    </div>
                                    <div class="section-head" style="margin-bottom: 0; margin-top: 8px;">
                                        <span class="price">${fmtPrice(p.price)}</span>
                                        ${
                                            canBuy
                                                ? `<button class="btn btn-primary btn-sm" data-buy="${esc(p.id)}" data-name="${esc(p.name)}">Купить</button>`
                                                : `<span class="badge">Только просмотр</span>`
                                        }
                                    </div>
                                </div>`
                                )
                                .join("")}
                        </div>`
                        : `<div class="card empty-state">По вашему запросу товары не найдены.</div>`
                }
            </div>
        `;

        document.getElementById("cat-filter-form").onsubmit = (e) => {
            e.preventDefault();
            state.searchQuery = document.getElementById("cat-search").value.trim();
            state.catalogCategory = document.getElementById("cat-select").value;
            document.getElementById("global-search-input").value = state.searchQuery;
            renderCatalogPage(root);
        };
        const resetBtn = document.getElementById("cat-reset");
        if (resetBtn) {
            resetBtn.onclick = () => {
                state.searchQuery = "";
                state.catalogCategory = "";
                document.getElementById("global-search-input").value = "";
                renderCatalogPage(root);
            };
        }
        for (const btn of root.querySelectorAll("[data-buy]")) {
            btn.onclick = async () => {
                btn.disabled = true;
                try {
                    const purchase = await apiFetch("/api/v1/purchases", {
                        method: "POST",
                        body: JSON.stringify({ product_id: btn.dataset.buy }),
                    });
                    showToast(`Покупка оформлена! Серийный номер: ${purchase.serial_number}`, "success");
                    navigate("purchases");
                } catch (err) {
                    showToast(err.message, "error");
                    btn.disabled = false;
                }
            };
        }
    } catch (err) {
        root.innerHTML = `<div class="card notice error">${esc(err.message)}</div>`;
    }
}

// 4 & 5. Страница "Мои покупки" и форма создания заявки
async function renderPurchasesPage(root) {
    root.innerHTML = `<div class="card">Загрузка ваших покупок...</div>`;
    try {
        const purchases = await apiFetch("/api/v1/purchases");
        root.innerHTML = `
            <div class="card">
                <div class="section-head">
                    <h2>Мои покупки</h2>
                    <button class="btn btn-secondary btn-sm" id="go-catalog-btn">Перейти в каталог</button>
                </div>
                ${
                    purchases.length
                        ? `<div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>Товар</th>
                                        <th>Серийный номер</th>
                                        <th>Дата покупки</th>
                                        <th>Гарантия до</th>
                                        <th>Гарантийное обслуживание</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${purchases
                                        .map(
                                            (p) => `
                                        <tr>
                                            <td>
                                                <strong>${esc(p.product_name || p.product_id)}</strong>
                                                <div class="muted" style="font-size: 12px;">${esc(p.product_category || "")}</div>
                                            </td>
                                            <td class="mono">${esc(p.serial_number)}</td>
                                            <td>${fmtDate(p.purchase_date)}</td>
                                            <td>${fmtDate(p.warranty_until)}</td>
                                            <td>
                                                ${
                                                    p.is_warranty_valid
                                                        ? `<button class="btn btn-primary btn-sm" data-create-req="${esc(p.id)}" data-product="${esc(p.product_name || p.product_id)}" data-serial="${esc(p.serial_number)}">Создать заявку</button>`
                                                        : `<span class="badge red">Гарантия истекла</span>`
                                                }
                                            </td>
                                        </tr>`
                                        )
                                        .join("")}
                                </tbody>
                            </table>
                        </div>`
                        : `<div class="empty-state">У вас пока нет покупок. Купите товар в каталоге!</div>`
                }
            </div>
        `;

        document.getElementById("go-catalog-btn").onclick = () => navigate("catalog");
        for (const btn of root.querySelectorAll("[data-create-req]")) {
            btn.onclick = () => openCreateRequestModal(btn.dataset.createReq, btn.dataset.product, btn.dataset.serial);
        }
    } catch (err) {
        root.innerHTML = `<div class="card notice error">${esc(err.message)}</div>`;
    }
}

function openCreateRequestModal(purchaseId, productName, serialNumber) {
    openModal(`
        <h2>Создание гарантийной заявки</h2>
        <form id="create-req-form" class="form-grid">
            <div class="field">
                <label>Товар</label>
                <input type="text" value="${esc(productName)} (${esc(serialNumber)})" disabled>
            </div>
            <div class="field">
                <label>Описание проблемы</label>
                <textarea id="req-problem" required maxlength="500" placeholder="Опишите неисправность электротовара..."></textarea>
            </div>
            <div id="req-modal-err"></div>
            <div class="btn-row">
                <button type="submit" class="btn btn-primary">Отправить</button>
                <button type="button" class="btn btn-secondary" id="req-cancel-btn">Отмена</button>
            </div>
        </form>
    `);

    document.getElementById("req-cancel-btn").onclick = closeModal;
    document.getElementById("create-req-form").onsubmit = async (e) => {
        e.preventDefault();
        const errBox = document.getElementById("req-modal-err");
        errBox.innerHTML = "";
        const problem_description = document.getElementById("req-problem").value.trim();
        try {
            const created = await apiFetch("/api/v1/requests", {
                method: "POST",
                body: JSON.stringify({ purchase_id: purchaseId, problem_description }),
            });
            closeModal();
            showToast(`Заявка №${created.id} создана`, "success");
            navigate("my-requests");
        } catch (err) {
            errBox.innerHTML = `<div class="notice error">${esc(err.message)}</div>`;
        }
    };
}

// 6. Страница "Мои заявки"
async function renderMyRequestsPage(root) {
    root.innerHTML = `<div class="card">Загрузка ваших заявок...</div>`;
    try {
        const [requests, products] = await Promise.all([
            apiFetch("/api/v1/requests"),
            apiFetch("/api/v1/products?include_inactive=true"),
        ]);
        const prodMap = Object.fromEntries(products.map((p) => [p.id, p]));

        root.innerHTML = `
            <div class="stack">
                <div class="card section-head" style="margin-bottom: 0;">
                    <h2>Мои гарантийные заявки</h2>
                    <button class="btn btn-secondary btn-sm" id="refresh-my-req">Обновить</button>
                </div>
                ${
                    requests.length
                        ? requests
                              .map((r) => {
                                  const prod = prodMap[r.product_id];
                                  const showCell = r.cell_code && (r.status === "товар обслужен" || r.status === "товар выдан покупателю");
                                  return `
                                    <div class="card stack" style="gap: 12px;">
                                        <div class="section-head" style="margin-bottom: 0;">
                                            <div>
                                                <span class="mono muted">№ ${esc(r.id)}</span>
                                                <h3 style="margin: 2px 0 0;">${esc(prod ? prod.name : r.product_id || "Электротовар")}</h3>
                                                <div class="muted" style="font-size: 12.5px;">Создана: ${fmtDate(r.created_at)}</div>
                                            </div>
                                            <span class="badge ${statusBadgeClass(r.status)}">${esc(r.status)}</span>
                                        </div>
                                        <div><strong>Описание проблемы:</strong> ${esc(r.problem_description)}</div>
                                        ${
                                            showCell
                                                ? `<div class="cell-highlight">Ячейка постамата: <span class="mono">${esc(r.cell_code)}</span> ${r.status === "товар обслужен" ? "— товар готов к выдаче!" : "(товар получен)"}</div>`
                                                : ""
                                        }
                                        <div>
                                            <strong>История статусов:</strong>
                                            <ul class="timeline">
                                                ${(r.history || [])
                                                    .map(
                                                        (h) => `
                                                    <li>
                                                        <strong>${esc(h.status)}</strong> · <span class="muted">${fmtDate(h.changed_at)}</span>
                                                        ${h.comment ? `<div class="muted">${esc(h.comment)}</div>` : ""}
                                                    </li>`
                                                    )
                                                    .join("")}
                                            </ul>
                                        </div>
                                    </div>`;
                              })
                              .join("")
                        : `<div class="card empty-state">Заявок пока нет. Вы можете создать заявку на странице «Мои покупки».</div>`
                }
            </div>
        `;

        document.getElementById("refresh-my-req").onclick = () => renderMyRequestsPage(root);
    } catch (err) {
        root.innerHTML = `<div class="card notice error">${esc(err.message)}</div>`;
    }
}

// 7. Страница "Очередь заявок" (сотрудник сервиса)
async function renderQueuePage(root) {
    root.innerHTML = `<div class="card">Загрузка очереди заявок...</div>`;
    try {
        const qs = state.queueStatusFilter ? `?status=${encodeURIComponent(state.queueStatusFilter)}` : "";
        const [requests, statuses, products] = await Promise.all([
            apiFetch(`/api/v1/requests${qs}`),
            apiFetch("/api/v1/requests/statuses"),
            apiFetch("/api/v1/products?include_inactive=true"),
        ]);
        const prodMap = Object.fromEntries(products.map((p) => [p.id, p]));
        const canWork = state.user.role === "EMPLOYEE" || state.user.role === "ADMIN";

        root.innerHTML = `
            <div class="card stack">
                <div class="section-head" style="margin-bottom: 0;">
                    <h2>Очередь гарантийных заявок</h2>
                    <div class="btn-row">
                        <select id="queue-status-select">
                            <option value="">Все статусы</option>
                            ${statuses.map((s) => `<option value="${esc(s)}" ${state.queueStatusFilter === s ? "selected" : ""}>${esc(s)}</option>`).join("")}
                        </select>
                        <button class="btn btn-secondary btn-sm" id="queue-refresh-btn">Обновить</button>
                    </div>
                </div>
                ${
                    requests.length
                        ? `<div class="table-wrap">
                            <table>
                                <thead>
                                    <tr>
                                        <th>№ заявки</th>
                                        <th>Дата создания</th>
                                        <th>Товар</th>
                                        <th>Статус</th>
                                        <th>Исполнитель</th>
                                        <th>Ячейка</th>
                                        <th>Действия</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${requests
                                        .map((r) => {
                                            const prod = prodMap[r.product_id];
                                            return `
                                                <tr>
                                                    <td class="mono">${esc(r.id)}</td>
                                                    <td>${fmtDate(r.created_at)}</td>
                                                    <td>
                                                        <strong>${esc(prod ? prod.name : r.product_id || "—")}</strong>
                                                        <div class="muted" style="font-size: 12px;">Клиент: ${esc(r.client_id)}</div>
                                                    </td>
                                                    <td><span class="badge ${statusBadgeClass(r.status)}">${esc(r.status)}</span></td>
                                                    <td class="mono">${esc(r.employee_id || "Не назначен")}</td>
                                                    <td class="mono">${esc(r.cell_code || "—")}</td>
                                                    <td>
                                                        <div class="btn-row">
                                                            ${
                                                                canWork && !r.employee_id && r.status !== "товар выдан покупателю"
                                                                    ? `<button class="btn btn-primary btn-sm" data-assign="${esc(r.id)}">Взять в работу</button>`
                                                                    : ""
                                                            }
                                                            <button class="btn btn-secondary btn-sm" data-open-req="${esc(r.id)}">Открыть</button>
                                                        </div>
                                                    </td>
                                                </tr>`;
                                        })
                                        .join("")}
                                </tbody>
                            </table>
                        </div>`
                        : `<div class="empty-state">Заявок с выбранным статусом не найдено.</div>`
                }
            </div>
        `;

        document.getElementById("queue-status-select").onchange = (e) => {
            state.queueStatusFilter = e.target.value;
            renderQueuePage(root);
        };
        document.getElementById("queue-refresh-btn").onclick = () => renderQueuePage(root);

        for (const btn of root.querySelectorAll("[data-assign]")) {
            btn.onclick = async () => {
                btn.disabled = true;
                try {
                    await apiFetch(`/api/v1/requests/${btn.dataset.assign}/assign`, { method: "POST" });
                    showToast(`Заявка ${btn.dataset.assign} взята в работу`, "success");
                    navigate("request-detail", { selectedRequestId: btn.dataset.assign });
                } catch (err) {
                    showToast(err.message, "error");
                    btn.disabled = false;
                }
            };
        }
        for (const btn of root.querySelectorAll("[data-open-req]")) {
            btn.onclick = () => navigate("request-detail", { selectedRequestId: btn.dataset.openReq });
        }
    } catch (err) {
        root.innerHTML = `<div class="card notice error">${esc(err.message)}</div>`;
    }
}

// 8. Карточка заявки (сотрудник сервиса)
async function renderRequestDetailPage(root) {
    if (!state.selectedRequestId) return navigate("queue");
    root.innerHTML = `<div class="card">Загрузка карточки заявки...</div>`;
    try {
        const req = await apiFetch(`/api/v1/requests/${state.selectedRequestId}`);
        const [client, purchase, freeCells] = await Promise.all([
            apiFetch(`/api/v1/users/${req.client_id}`).catch(() => null),
            apiFetch(`/api/v1/purchases/${req.purchase_id}`).catch(() => null),
            req.status === "товар на обслуживании" && (state.user.role === "EMPLOYEE" || state.user.role === "ADMIN")
                ? apiFetch("/api/v1/cells?status=FREE").catch(() => [])
                : Promise.resolve([]),
        ]);

        const nextStatus = NEXT_STATUS_MAP[req.status] || null;
        const canWork = state.user.role === "EMPLOYEE" || state.user.role === "ADMIN";
        const needsCell = nextStatus === "товар обслужен";

        root.innerHTML = `
            <div class="stack">
                <div class="btn-row">
                    <button class="btn btn-secondary btn-sm" id="back-to-queue">← К очереди заявок</button>
                </div>

                <div class="card stack">
                    <div class="section-head" style="margin-bottom: 0;">
                        <div>
                            <div class="mono muted">Заявка № ${esc(req.id)}</div>
                            <h2 style="margin-top: 2px;">${esc(purchase ? purchase.product_name : req.product_id || "Электротовар")}</h2>
                        </div>
                        <span class="badge ${statusBadgeClass(req.status)}">${esc(req.status)}</span>
                    </div>

                    <div class="grid-2">
                        <div class="kpi">
                            <div class="kpi-label">Данные клиента</div>
                            ${
                                client
                                    ? `<div><strong>${esc(client.full_name)}</strong></div>
                                       <div class="muted" style="font-size: 13px;">${esc(client.email)} · ${esc(client.phone)}</div>`
                                    : `<div class="mono">${esc(req.client_id)}</div>`
                            }
                        </div>
                        <div class="kpi">
                            <div class="kpi-label">Товар и покупка</div>
                            ${
                                purchase
                                    ? `<div><strong>${esc(purchase.product_name)}</strong> (${esc(purchase.product_category || "—")})</div>
                                       <div class="muted" style="font-size: 13px;">SN: <span class="mono">${esc(purchase.serial_number)}</span> · Гарантия до ${fmtDate(purchase.warranty_until)}</div>`
                                    : `<div class="mono">Покупка ${esc(req.purchase_id)}</div>`
                            }
                        </div>
                    </div>

                    <div>
                        <strong>Описание проблемы:</strong>
                        <p style="margin: 4px 0 0;">${esc(req.problem_description)}</p>
                    </div>

                    <div class="btn-row">
                        <span class="badge">Исполнитель: <span class="mono" style="margin-left: 4px;">${esc(req.employee_id || "Не назначен")}</span></span>
                        ${req.cell_code ? `<span class="cell-highlight">Ячейка постамата: <span class="mono">${esc(req.cell_code)}</span></span>` : ""}
                    </div>
                </div>

                ${
                    canWork && nextStatus
                        ? `<div class="card stack">
                            <h3>Управление заявкой</h3>
                            ${
                                !req.employee_id
                                    ? `<div class="notice info">Чтобы переводить заявку по статусам, сначала возьмите её в работу.</div>
                                       <div><button class="btn btn-primary" id="assign-self-btn">Взять в работу</button></div>`
                                    : `<form id="status-change-form" class="form-grid">
                                        ${
                                            needsCell
                                                ? `<div class="field">
                                                    <label>Выберите свободную ячейку постамата</label>
                                                    <select id="cell-select" required>
                                                        <option value="">— Выберите ячейку —</option>
                                                        ${freeCells.map((c) => `<option value="${esc(c.code)}">${esc(c.code)} (FREE)</option>`).join("")}
                                                    </select>
                                                </div>`
                                                : ""
                                        }
                                        <div class="field">
                                            <label>Комментарий к переходу в статус «${esc(nextStatus)}»</label>
                                            <input type="text" id="status-comment" maxlength="500" placeholder="Необязательный комментарий...">
                                        </div>
                                        <div id="status-err"></div>
                                        <div class="btn-row">
                                            <button type="submit" class="btn btn-primary">
                                                ${nextStatus === "товар выдан покупателю" ? "Подтвердить выдачу и освободить ячейку" : `Перевести в «${esc(nextStatus)}»`}
                                            </button>
                                        </div>
                                    </form>`
                            }
                        </div>`
                        : ""
                }

                <div class="card">
                    <h3>История статусов (StatusHistory)</h3>
                    <ul class="timeline">
                        ${(req.history || [])
                            .map(
                                (h) => `
                            <li>
                                <strong>${esc(h.status)}</strong> · <span class="muted">${fmtDate(h.changed_at)}</span>
                                ${h.employee_id ? ` · <span class="mono">${esc(h.employee_id)}</span>` : ""}
                                ${h.comment ? `<div class="muted">${esc(h.comment)}</div>` : ""}
                            </li>`
                            )
                            .join("")}
                    </ul>
                </div>
            </div>
        `;

        document.getElementById("back-to-queue").onclick = () => navigate("queue");
        const assignBtn = document.getElementById("assign-self-btn");
        if (assignBtn) {
            assignBtn.onclick = async () => {
                assignBtn.disabled = true;
                try {
                    await apiFetch(`/api/v1/requests/${req.id}/assign`, { method: "POST" });
                    showToast("Заявка взята в работу", "success");
                    renderRequestDetailPage(root);
                } catch (err) {
                    showToast(err.message, "error");
                    assignBtn.disabled = false;
                }
            };
        }
        const statusForm = document.getElementById("status-change-form");
        if (statusForm) {
            statusForm.onsubmit = async (e) => {
                e.preventDefault();
                const errBox = document.getElementById("status-err");
                errBox.innerHTML = "";
                const body = {
                    status: nextStatus,
                    comment: document.getElementById("status-comment").value.trim() || null,
                };
                if (needsCell) {
                    body.cell_code = document.getElementById("cell-select").value;
                }
                try {
                    await apiFetch(`/api/v1/requests/${req.id}/status`, {
                        method: "POST",
                        body: JSON.stringify(body),
                    });
                    showToast(`Статус изменён на «${nextStatus}»`, "success");
                    renderRequestDetailPage(root);
                } catch (err) {
                    errBox.innerHTML = `<div class="notice error">${esc(err.message)}</div>`;
                }
            };
        }
    } catch (err) {
        root.innerHTML = `<div class="card notice error">${esc(err.message)}</div>`;
    }
}

// 9. Страница статистики (руководитель)
async function renderStatsPage(root) {
    root.innerHTML = `<div class="card">Загрузка аналитической статистики...</div>`;
    try {
        const qs = new URLSearchParams();
        if (state.statsFrom) qs.set("from", state.statsFrom);
        if (state.statsTo) qs.set("to", state.statsTo);
        const qStr = qs.toString() ? `?${qs.toString()}` : "";
        const data = await apiFetch(`/api/v1/stats/${state.statsTab}${qStr}`);

        let tabContent = "";
        if (state.statsTab === "requests") {
            const statusBadges = Object.entries(data.by_status || {})
                .map(([k, v]) => `<span class="badge">${esc(k)}: <strong>${v}</strong></span>`)
                .join(" ");
            tabContent = `
                <div class="kpi-grid" style="margin-bottom: 16px;">
                    <div class="kpi"><div class="kpi-label">Всего заявок</div><div class="kpi-val">${data.total_requests}</div></div>
                    <div class="kpi"><div class="kpi-label">Среднее время (дн.)</div><div class="kpi-val">${data.avg_duration_days}</div></div>
                    <div class="kpi"><div class="kpi-label">Среднее время (ч.)</div><div class="kpi-val">${data.avg_duration_hours}</div></div>
                </div>
                <div class="btn-row" style="margin-bottom: 14px;">${statusBadges || '<span class="muted">Нет данных по статусам</span>'}</div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>№ заявки</th><th>Дата создания</th><th>Товар</th><th>Сотрудник</th><th>Статус</th><th>Дата закрытия</th><th>Длит., ч.</th></tr></thead>
                        <tbody>
                            ${(data.requests || [])
                                .map(
                                    (r) => `
                                <tr>
                                    <td class="mono">${esc(r.id)}</td>
                                    <td>${fmtDate(r.created_at)}</td>
                                    <td>${esc(r.product_name)}</td>
                                    <td>${esc(r.employee_name)}</td>
                                    <td><span class="badge ${statusBadgeClass(r.status)}">${esc(r.status)}</span></td>
                                    <td>${r.closed_at ? fmtDate(r.closed_at) : "В работе"}</td>
                                    <td>${r.duration_hours ?? "—"}</td>
                                </tr>`
                                )
                                .join("")}
                        </tbody>
                    </table>
                </div>
            `;
        } else if (state.statsTab === "employees") {
            tabContent = `
                <div class="kpi-grid" style="margin-bottom: 16px;">
                    <div class="kpi"><div class="kpi-label">Сотрудников / групп</div><div class="kpi-val">${data.total_employees}</div></div>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>ФИО сотрудника</th><th>Обработано заявок</th><th>В работе</th><th>Среднее время, дн.</th><th>Среднее время, ч.</th></tr></thead>
                        <tbody>
                            ${(data.employees || [])
                                .map(
                                    (emp) => `
                                <tr>
                                    <td><strong>${esc(emp.full_name)}</strong> <span class="mono muted">${esc(emp.employee_id)}</span></td>
                                    <td>${emp.completed_count}</td>
                                    <td>${emp.in_progress_count}</td>
                                    <td>${emp.avg_time_days}</td>
                                    <td>${emp.avg_time_hours}</td>
                                </tr>`
                                )
                                .join("")}
                        </tbody>
                    </table>
                </div>
            `;
        } else {
            tabContent = `
                <div class="kpi-grid" style="margin-bottom: 16px;">
                    <div class="kpi"><div class="kpi-label">Всего обращений</div><div class="kpi-val">${data.total_claims}</div></div>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>Товар</th><th>Категория</th><th>Количество заявок</th></tr></thead>
                        <tbody>
                            ${(data.products || [])
                                .map(
                                    (p) => `
                                <tr>
                                    <td><strong>${esc(p.name)}</strong> <span class="mono muted">${esc(p.product_id)}</span></td>
                                    <td>${esc(p.category)}</td>
                                    <td><strong>${p.requests_count}</strong></td>
                                </tr>`
                                )
                                .join("")}
                        </tbody>
                    </table>
                </div>
            `;
        }

        root.innerHTML = `
            <div class="card stack">
                <div class="section-head" style="margin-bottom: 0;">
                    <h2>Аналитика и отчётность</h2>
                    <form id="stats-period-form" class="btn-row">
                        <label class="muted" style="font-size: 13px;">С:</label>
                        <input type="date" id="stats-from" value="${esc(state.statsFrom)}">
                        <label class="muted" style="font-size: 13px;">По:</label>
                        <input type="date" id="stats-to" value="${esc(state.statsTo)}">
                        <button type="submit" class="btn btn-primary btn-sm">Применить</button>
                        <button type="button" class="btn btn-secondary btn-sm" id="stats-reset">Сбросить</button>
                        <button type="button" class="btn btn-success btn-sm" id="download-csv-btn">Скачать CSV</button>
                    </form>
                </div>

                <div class="tabs" style="margin-bottom: 0;">
                    <button class="tab-btn ${state.statsTab === "requests" ? "active" : ""}" data-stab="requests">Заявки</button>
                    <button class="tab-btn ${state.statsTab === "employees" ? "active" : ""}" data-stab="employees">Сотрудники</button>
                    <button class="tab-btn ${state.statsTab === "products" ? "active" : ""}" data-stab="products">Товары</button>
                </div>

                ${tabContent}
            </div>
        `;

        for (const btn of root.querySelectorAll("[data-stab]")) {
            btn.onclick = () => {
                state.statsTab = btn.dataset.stab;
                renderStatsPage(root);
            };
        }
        document.getElementById("stats-period-form").onsubmit = (e) => {
            e.preventDefault();
            state.statsFrom = document.getElementById("stats-from").value;
            state.statsTo = document.getElementById("stats-to").value;
            renderStatsPage(root);
        };
        document.getElementById("stats-reset").onclick = () => {
            state.statsFrom = "";
            state.statsTo = "";
            renderStatsPage(root);
        };
        document.getElementById("download-csv-btn").onclick = async () => {
            try {
                const csvQs = new URLSearchParams(qs);
                csvQs.set("format", "csv");
                const blob = await apiFetch(`/api/v1/stats/${state.statsTab}?${csvQs.toString()}`);
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `stats_${state.statsTab}.csv`;
                a.click();
                URL.revokeObjectURL(url);
            } catch (err) {
                showToast(err.message, "error");
            }
        };
    } catch (err) {
        root.innerHTML = `<div class="card notice error">${esc(err.message)}</div>`;
    }
}

// 10. Справочники, аудит и системные логи (администратор)
async function renderAdminPage(root) {
    root.innerHTML = `<div class="card">Загрузка панели администратора...</div>`;
    try {
        let bodyHtml = "";
        if (state.adminTab === "products") {
            const products = await apiFetch("/api/v1/products?include_inactive=true");
            bodyHtml = `
                <div class="section-head">
                    <h3>Справочник товаров</h3>
                    <button class="btn btn-primary btn-sm" id="add-prod-btn">+ Добавить товар</button>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>ID</th><th>Наименование</th><th>Категория</th><th>Цена</th><th>Гарантия</th><th>Статус</th><th>Действия</th></tr></thead>
                        <tbody>
                            ${products
                                .map(
                                    (p) => `
                                <tr>
                                    <td class="mono">${esc(p.id)}</td>
                                    <td><strong>${esc(p.name)}</strong></td>
                                    <td>${esc(p.category)}</td>
                                    <td>${fmtPrice(p.price)}</td>
                                    <td>${p.warranty_months} мес.</td>
                                    <td>${p.is_active ? '<span class="badge green">Активен</span>' : '<span class="badge red">Архив</span>'}</td>
                                    <td>
                                        <div class="btn-row">
                                            <button class="btn btn-secondary btn-sm" data-edit-prod="${esc(p.id)}">Изменить</button>
                                            ${
                                                p.is_active
                                                    ? `<button class="btn btn-danger btn-sm" data-del-prod="${esc(p.id)}">Удалить</button>`
                                                    : `<button class="btn btn-secondary btn-sm" data-restore-prod="${esc(p.id)}">Восстановить</button>`
                                            }
                                        </div>
                                    </td>
                                </tr>`
                                )
                                .join("")}
                        </tbody>
                    </table>
                </div>
            `;
            root.innerHTML = adminShellHtml(bodyHtml);
            bindAdminTabs(root);

            document.getElementById("add-prod-btn").onclick = () => openProductModal(null, () => renderAdminPage(root));
            for (const btn of root.querySelectorAll("[data-edit-prod]")) {
                const prod = products.find((x) => x.id === btn.dataset.editProd);
                btn.onclick = () => openProductModal(prod, () => renderAdminPage(root));
            }
            for (const btn of root.querySelectorAll("[data-del-prod]")) {
                btn.onclick = async () => {
                    try {
                        await apiFetch(`/api/v1/products/${btn.dataset.delProd}`, { method: "DELETE" });
                        showToast("Товар переведён в архив", "success");
                        renderAdminPage(root);
                    } catch (err) {
                        showToast(err.message, "error");
                    }
                };
            }
            for (const btn of root.querySelectorAll("[data-restore-prod]")) {
                btn.onclick = async () => {
                    try {
                        await apiFetch(`/api/v1/products/${btn.dataset.restoreProd}`, {
                            method: "PUT",
                            body: JSON.stringify({ is_active: true }),
                        });
                        showToast("Товар восстановлен", "success");
                        renderAdminPage(root);
                    } catch (err) {
                        showToast(err.message, "error");
                    }
                };
            }
            return;
        }

        if (state.adminTab === "cells") {
            const cells = await apiFetch("/api/v1/cells");
            bodyHtml = `
                <div class="section-head">
                    <h3>Справочник ячеек постамата</h3>
                    <form id="add-cell-form" class="btn-row">
                        <input type="text" id="new-cell-code" required maxlength="20" placeholder="Код, напр. C-301">
                        <button type="submit" class="btn btn-primary btn-sm">+ Добавить ячейку</button>
                    </form>
                </div>
                <div class="table-wrap">
                    <table>
                        <thead><tr><th>ID</th><th>Код ячейки</th><th>Статус</th><th>Заявка</th><th>Действия</th></tr></thead>
                        <tbody>
                            ${cells
                                .map(
                                    (c) => `
                                <tr>
                                    <td class="mono">${esc(c.id)}</td>
                                    <td class="mono"><strong>${esc(c.code)}</strong></td>
                                    <td><span class="badge ${c.status === "FREE" ? "green" : "amber"}">${esc(c.status)}</span></td>
                                    <td class="mono">${esc(c.request_id || "—")}</td>
                                    <td>
                                        <button class="btn btn-danger btn-sm" data-del-cell="${esc(c.code)}" ${c.status === "OCCUPIED" ? "disabled" : ""}>Удалить</button>
                                    </td>
                                </tr>`
                                )
                                .join("")}
                        </tbody>
                    </table>
                </div>
            `;
            root.innerHTML = adminShellHtml(bodyHtml);
            bindAdminTabs(root);

            document.getElementById("add-cell-form").onsubmit = async (e) => {
                e.preventDefault();
                const code = document.getElementById("new-cell-code").value.trim();
                try {
                    await apiFetch("/api/v1/cells", { method: "POST", body: JSON.stringify({ code }) });
                    showToast(`Ячейка ${code} добавлена`, "success");
                    renderAdminPage(root);
                } catch (err) {
                    showToast(err.message, "error");
                }
            };
            for (const btn of root.querySelectorAll("[data-del-cell]")) {
                btn.onclick = async () => {
                    try {
                        await apiFetch(`/api/v1/cells/${encodeURIComponent(btn.dataset.delCell)}`, { method: "DELETE" });
                        showToast(`Ячейка ${btn.dataset.delCell} удалена`, "success");
                        renderAdminPage(root);
                    } catch (err) {
                        showToast(err.message, "error");
                    }
                };
            }
            return;
        }

        if (state.adminTab === "audit") {
            const [catAudit, lockAudit] = await Promise.all([
                apiFetch("/api/v1/audit/catalog").catch(() => []),
                apiFetch("/api/v1/audit/lockers").catch(() => []),
            ]);
            const combined = [
                ...catAudit.map((x) => ({ ...x, source: "catalog-service" })),
                ...lockAudit.map((x) => ({ ...x, source: "locker-service" })),
            ].sort((a, b) => String(b.changed_at).localeCompare(String(a.changed_at)));

            bodyHtml = `
                <h3>Протокол изменений справочников (audit_log)</h3>
                ${
                    combined.length
                        ? `<div class="table-wrap">
                            <table>
                                <thead><tr><th>Дата</th><th>Сервис</th><th>Объект</th><th>Действие</th><th>Было</th><th>Стало</th><th>Кто</th></tr></thead>
                                <tbody>
                                    ${combined
                                        .map(
                                            (a) => `
                                        <tr>
                                            <td>${fmtDate(a.changed_at)}</td>
                                            <td class="mono">${esc(a.source)}</td>
                                            <td>${esc(a.entity)} <span class="mono muted">${esc(a.entity_id)}</span></td>
                                            <td><span class="badge">${esc(a.action)}</span></td>
                                            <td style="font-size: 12px;">${esc(a.old_value || "—")}</td>
                                            <td style="font-size: 12px;">${esc(a.new_value || "—")}</td>
                                            <td class="mono">${esc(a.changed_by || "SYSTEM")}</td>
                                        </tr>`
                                        )
                                        .join("")}
                                </tbody>
                            </table>
                        </div>`
                        : `<div class="empty-state">Записей протокола пока нет.</div>`
                }
            `;
            root.innerHTML = adminShellHtml(bodyHtml);
            bindAdminTabs(root);
            return;
        }

        const logQs = new URLSearchParams({ limit: "150" });
        if (state.logServiceFilter) logQs.set("service", state.logServiceFilter);
        if (state.logLevelFilter) logQs.set("level", state.logLevelFilter);
        const logData = await apiFetch(`/api/v1/logs?${logQs.toString()}`);

        bodyHtml = `
            <div class="section-head">
                <h3>Системные логи сервисов</h3>
                <div class="btn-row">
                    <select id="log-svc-filter">
                        <option value="">Все сервисы</option>
                        ${["gateway", "users-service", "catalog-service", "request-service", "locker-service", "stats-service"]
                            .map((s) => `<option value="${s}" ${state.logServiceFilter === s ? "selected" : ""}>${s}</option>`)
                            .join("")}
                    </select>
                    <select id="log-lvl-filter">
                        <option value="">Все уровни</option>
                        ${["INFO", "WARNING", "ERROR"]
                            .map((l) => `<option value="${l}" ${state.logLevelFilter === l ? "selected" : ""}>${l}</option>`)
                            .join("")}
                    </select>
                    <button class="btn btn-secondary btn-sm" id="logs-refresh-btn">Обновить</button>
                </div>
            </div>
            <div class="table-wrap">
                <table>
                    <thead><tr><th>Время</th><th>Сервис</th><th>Уровень</th><th>Сообщение</th></tr></thead>
                    <tbody>
                        ${(logData.entries || [])
                            .map(
                                (e) => `
                            <tr>
                                <td class="mono">${esc(e.timestamp)}</td>
                                <td class="mono">${esc(e.service)}</td>
                                <td><span class="badge ${e.level === "ERROR" ? "red" : e.level === "WARNING" ? "amber" : "green"}">${esc(e.level)}</span></td>
                                <td style="font-size: 12.5px;">${esc(e.message)}</td>
                            </tr>`
                            )
                            .join("")}
                    </tbody>
                </table>
            </div>
        `;
        root.innerHTML = adminShellHtml(bodyHtml);
        bindAdminTabs(root);

        document.getElementById("log-svc-filter").onchange = (e) => {
            state.logServiceFilter = e.target.value;
            renderAdminPage(root);
        };
        document.getElementById("log-lvl-filter").onchange = (e) => {
            state.logLevelFilter = e.target.value;
            renderAdminPage(root);
        };
        document.getElementById("logs-refresh-btn").onclick = () => renderAdminPage(root);
    } catch (err) {
        root.innerHTML = `<div class="card notice error">${esc(err.message)}</div>`;
    }
}

function adminShellHtml(inner) {
    return `
        <div class="card stack">
            <h2 style="margin-bottom: 0;">Администрирование и справочники</h2>
            <div class="tabs" style="margin-bottom: 0;">
                <button class="tab-btn ${state.adminTab === "products" ? "active" : ""}" data-atab="products">Товары</button>
                <button class="tab-btn ${state.adminTab === "cells" ? "active" : ""}" data-atab="cells">Ячейки постамата</button>
                <button class="tab-btn ${state.adminTab === "audit" ? "active" : ""}" data-atab="audit">Протокол изменений</button>
                <button class="tab-btn ${state.adminTab === "logs" ? "active" : ""}" data-atab="logs">Системные логи</button>
            </div>
            ${inner}
        </div>
    `;
}

function bindAdminTabs(root) {
    for (const btn of root.querySelectorAll("[data-atab]")) {
        btn.onclick = () => {
            state.adminTab = btn.dataset.atab;
            renderAdminPage(root);
        };
    }
}

function openProductModal(product, onDone) {
    const isEdit = Boolean(product);
    openModal(`
        <h2>${isEdit ? "Редактирование товара" : "Новый товар"}</h2>
        <form id="prod-modal-form" class="form-grid">
            ${
                !isEdit
                    ? `<div class="field"><label>ID товара (опционально, до 8 символов)</label><input type="text" id="pm-id" maxlength="8" placeholder="PROD0007"></div>`
                    : ""
            }
            <div class="field"><label>Наименование</label><input type="text" id="pm-name" required maxlength="500" value="${esc(product ? product.name : "")}"></div>
            <div class="field"><label>Категория</label><input type="text" id="pm-category" required maxlength="100" value="${esc(product ? product.category : "")}"></div>
            <div class="field"><label>Цена (₽)</label><input type="number" step="0.01" min="0.01" id="pm-price" required value="${esc(product ? product.price : "")}"></div>
            <div class="field"><label>Срок гарантии (мес., 1–120)</label><input type="number" min="1" max="120" id="pm-warranty" required value="${esc(product ? product.warranty_months : 12)}"></div>
            <div id="pm-err"></div>
            <div class="btn-row">
                <button type="submit" class="btn btn-primary">${isEdit ? "Сохранить" : "Добавить"}</button>
                <button type="button" class="btn btn-secondary" id="pm-cancel">Отмена</button>
            </div>
        </form>
    `);
    document.getElementById("pm-cancel").onclick = closeModal;
    document.getElementById("prod-modal-form").onsubmit = async (e) => {
        e.preventDefault();
        const errBox = document.getElementById("pm-err");
        errBox.innerHTML = "";
        const payload = {
            name: document.getElementById("pm-name").value.trim(),
            category: document.getElementById("pm-category").value.trim(),
            price: Number(document.getElementById("pm-price").value),
            warranty_months: Number(document.getElementById("pm-warranty").value),
        };
        if (!isEdit) {
            const customId = document.getElementById("pm-id").value.trim();
            if (customId) payload.id = customId;
        }
        try {
            if (isEdit) {
                await apiFetch(`/api/v1/products/${product.id}`, { method: "PUT", body: JSON.stringify(payload) });
                showToast("Товар обновлён", "success");
            } else {
                await apiFetch("/api/v1/products", { method: "POST", body: JSON.stringify(payload) });
                showToast("Товар добавлен", "success");
            }
            closeModal();
            onDone();
        } catch (err) {
            errBox.innerHTML = `<div class="notice error">${esc(err.message)}</div>`;
        }
    };
}

async function init() {
    if (state.token) {
        try {
            state.user = await apiFetch("/api/v1/users/me");
            localStorage.setItem("ew_user", JSON.stringify(state.user));
        } catch (_) {
            state.token = "";
            state.user = null;
            localStorage.removeItem("ew_token");
            localStorage.removeItem("ew_user");
        }
    }
    const hashPage = window.location.hash.replace(/^#/, "");
    if (hashPage) state.page = hashPage;
    renderHeader();
    renderCurrentPage();
}

window.addEventListener("hashchange", () => {
    const hashPage = window.location.hash.replace(/^#/, "") || "home";
    if (hashPage !== state.page) {
        state.page = hashPage;
        renderHeader();
        renderCurrentPage();
    }
});

init();
