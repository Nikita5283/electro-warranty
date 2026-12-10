window.createNdsCabinets = function createNdsCabinets(ctx) {
    const {
        state,
        ICONS,
        ROLE_LABELS,
        RETURN_STEPS,
        NEXT_STATUS_MAP,
        getRoleHome,
        esc,
        fmtPrice,
        fmtDate,
        fmtDateTime,
        apiFetch,
        ensureProducts,
        showToast,
        openModal,
        closeModal,
        navigate,
        logout,
        renderCustomSelect,
        bindCustomSelect,
        getUserInitials,
        getOrderedCategories,
        renderAuthPage,
        getRouteSeq,
    } = ctx;

    const COMMENT_PRESETS = {
        "товар принят в сервис": [
            "Устройство принято на диагностику",
            "Комплектация и внешний вид проверены",
        ],
        "товар на обслуживании": [
            "Передано инженеру на ремонт",
            "Выполняется замена комплектующих",
        ],
        "товар обслужен": [
            "Ремонт завершён, проверка пройдена",
            "Устройство размещено в постамате",
        ],
        "товар выдан покупателю": [
            "Товар выдан клиенту из постамата",
            "Претензий у покупателя нет",
        ],
    };

    const STATUS_SHORT_LABELS = {
        "принят": "Принят",
        "товар принят в сервис": "В сервисе",
        "товар на обслуживании": "Ремонт",
        "товар обслужен": "Постамат",
        "товар выдан покупателю": "Выдан",
    };

    function createInitialUiState() {
        return {
            emp: {
                statusFilter: "",
                ownerFilter: "all",
                search: "",
                cellsFilter: "all",
                cache: { requests: null, users: null, products: null, cells: null },
            },
            mgr: {
                from: "",
                to: "",
                periodPreset: "all",
                cache: {},
            },
            adm: {
                prodSearch: "",
                prodCategory: "",
                prodStatus: "all",
                auditService: "all",
                logService: "",
                logLevel: "",
                cache: { products: null, cells: null, requests: null, audit: null },
            },
        };
    }

    let ui = createInitialUiState();

    function resetState() {
        ui = createInitialUiState();
    }

    function statusPillClass(status) {
        if (status === "товар выдан покупателю") return "status-pill--ok";
        if (status === "товар обслужен") return "status-pill--ready";
        if (status === "товар на обслуживании" || status === "товар принят в сервис") return "status-pill--warn";
        return "";
    }

    function indexById(list) {
        const map = {};
        for (const item of list || []) {
            map[item.id] = item;
        }
        return map;
    }

    function animateWorkspaceSwitch(el) {
        if (!el) return;
        el.classList.remove("is-switching");
        el.offsetHeight;
        el.classList.add("is-switching");
    }

    function renderAccessDenied(root, allowedLabel) {
        const homeHref = state.user ? getRoleHome(state.user.role) : "#/auth";
        root.innerHTML = `
            <div class="container page-shell">
                <div class="access-card">
                    <div class="access-icon">${ICONS.lock}</div>
                    <h1 class="access-title">Недостаточно прав</h1>
                    <p class="access-text">Этот раздел доступен для роли «${esc(allowedLabel)}».</p>
                    <div class="access-actions">
                        <a href="${esc(homeHref)}" class="btn btn-primary btn-sm">Вернуться в кабинет</a>
                        <a href="#/auth" class="btn btn-outline btn-sm">Сменить аккаунт</a>
                    </div>
                </div>
            </div>
        `;
    }

    function renderWorkspaceShell(root, { cabinet, breadcrumb, metrics, navItems, serviceNote }) {
        const roleLabel = ROLE_LABELS[state.user.role] || state.user.role;
        root.innerHTML = `
            <div class="container page-shell">
                <nav class="breadcrumbs" aria-label="Навигация">
                    <a href="#/">Главная</a>
                    <span class="breadcrumbs-sep">/</span>
                    <span>${esc(breadcrumb)}</span>
                </nav>

                <div class="profile-layout" id="workspace-shell" data-cabinet="${esc(cabinet)}">
                    <aside class="profile-sidebar">
                        <div class="profile-id-card">
                            <div class="profile-id-top">
                                <span class="profile-avatar">${esc(getUserInitials(state.user.full_name))}</span>
                                <div style="min-width: 0;">
                                    <div class="profile-name">${esc(state.user.full_name)}</div>
                                    <div class="workspace-role-sub">${esc(roleLabel)}</div>
                                </div>
                            </div>
                            <div class="profile-contacts">
                                <span>${esc(state.user.email)}</span>
                                ${state.user.phone ? `<span>${esc(state.user.phone)}</span>` : ""}
                            </div>
                            <div class="profile-metrics" id="ws-metrics">
                                ${metrics
                                    .map(
                                        (m) => `
                                    <div>
                                        <div class="profile-metric-val" id="${esc(m.id)}">${esc(m.val)}</div>
                                        <div class="profile-metric-label">${esc(m.label)}</div>
                                    </div>
                                `
                                    )
                                    .join("")}
                            </div>
                        </div>

                        <nav class="profile-nav-card" id="ws-nav" aria-label="Разделы кабинета">
                            ${navItems
                                .map((item) => {
                                    if (item.divider) return `<div class="profile-nav-divider"></div>`;
                                    return `
                                        <a href="${esc(item.href)}" class="profile-nav-item ${item.active ? "is-active" : ""}" data-ws-nav="${esc(item.key)}">
                                            <span>${esc(item.label)}</span>
                                            ${
                                                item.countId
                                                    ? `<span class="profile-nav-count" id="${esc(item.countId)}">${esc(item.count ?? "-")}</span>`
                                                    : ""
                                            }
                                        </a>
                                    `;
                                })
                                .join("")}
                            <div class="profile-nav-divider"></div>
                            <a href="#/auth" class="profile-nav-item">
                                <span>Сменить аккаунт</span>
                            </a>
                            <button type="button" class="profile-nav-item profile-nav-item--danger" id="ws-logout-btn">
                                <span>Выйти из аккаунта</span>
                            </button>
                        </nav>

                        ${
                            serviceNote
                                ? `<div class="profile-service-card">${serviceNote}</div>`
                                : ""
                        }
                    </aside>

                    <section class="profile-main" id="workspace-main"></section>
                </div>
            </div>
        `;

        const logoutBtn = document.getElementById("ws-logout-btn");
        if (logoutBtn) logoutBtn.onclick = () => logout(true);
    }

    function setWsNavActive(activeKey) {
        for (const el of document.querySelectorAll("[data-ws-nav]")) {
            el.classList.toggle("is-active", el.dataset.wsNav === activeKey);
        }
    }

    function setMetric(id, val) {
        const el = document.getElementById(id);
        if (el) el.textContent = String(val);
    }

    function isoDateOffset(daysAgo) {
        const d = new Date();
        d.setDate(d.getDate() - daysAgo);
        const yyyy = d.getFullYear();
        const mm = String(d.getMonth() + 1).padStart(2, "0");
        const dd = String(d.getDate()).padStart(2, "0");
        return `${yyyy}-${mm}-${dd}`;
    }

    function bindCopyChips(container) {
        for (const chip of container.querySelectorAll("[data-copy-sn]")) {
            chip.onclick = async () => {
                const sn = chip.dataset.copySn;
                try {
                    await navigator.clipboard.writeText(sn);
                    showToast(`Серийный номер ${sn} скопирован`);
                } catch (_) {
                    showToast(sn);
                }
            };
        }
    }

    // кабинет сотрудника

    function getEmployeeNavItems(activeKey) {
        const role = state.user.role;
        const canSeeCells = role === "EMPLOYEE" || role === "ADMIN";
        const items = [
            { key: "queue", href: "#/service", label: "Очередь заявок", countId: "emp-nav-queue", count: "-", active: activeKey === "queue" },
        ];
        if (canSeeCells) {
            items.push({
                key: "cells",
                href: "#/service/cells",
                label: "Ячейки постамата",
                countId: "emp-nav-cells",
                count: "-",
                active: activeKey === "cells",
            });
        }
        if (role === "MANAGER" || role === "ADMIN") {
            items.push({ divider: true });
            items.push({ key: "go-analytics", href: "#/analytics", label: "Аналитика" });
        }
        if (role === "ADMIN") {
            items.push({ key: "go-admin", href: "#/admin", label: "Администрирование" });
        }
        return items;
    }

    function syncEmployeeSidebar(requests, cells, activeKey) {
        setWsNavActive(activeKey);
        const list = requests || [];
        const unassigned = list.filter((r) => !r.employee_id && r.status !== "товар выдан покупателю").length;
        const inWork =
            state.user.role === "EMPLOYEE"
                ? list.filter((r) => r.employee_id === state.user.id && r.status !== "товар выдан покупателю").length
                : list.filter((r) => r.employee_id && r.status !== "товар выдан покупателю").length;
        const done = list.filter((r) => r.status === "товар выдан покупателю").length;

        setMetric("emp-m-queue", unassigned);
        setMetric("emp-m-work", inWork);
        setMetric("emp-m-done", done);
        setMetric("emp-nav-queue", list.length);

        if (Array.isArray(cells)) {
            const free = cells.filter((c) => c.status === "FREE").length;
            setMetric("emp-nav-cells", `${free}/${cells.length}`);
        }
    }

    async function loadEmployeeData(force = false) {
        const cache = ui.emp.cache;
        const canSeeCells = state.user.role === "EMPLOYEE" || state.user.role === "ADMIN";
        if (!force && cache.requests && cache.products) {
            return cache;
        }
        const [requests, products, users, cells] = await Promise.all([
            apiFetch("/api/v1/requests"),
            apiFetch("/api/v1/products?include_inactive=true").catch(() => state.products),
            apiFetch("/api/v1/users").catch(() => []),
            canSeeCells ? apiFetch("/api/v1/cells").catch(() => []) : Promise.resolve(null),
        ]);
        cache.requests = Array.isArray(requests) ? requests : [];
        cache.products = Array.isArray(products) ? products : [];
        cache.users = Array.isArray(users) ? users : [];
        cache.cells = cells;
        return cache;
    }

    async function renderEmployee(root, info, seq, inPlace = false) {
        if (!state.user) {
            renderAuthPage(root);
            return;
        }
        const role = state.user.role;
        if (!["EMPLOYEE", "MANAGER", "ADMIN"].includes(role)) {
            renderAccessDenied(root, "Сотрудник сервиса");
            return;
        }
        if (info.view === "cells" && !["EMPLOYEE", "ADMIN"].includes(role)) {
            renderAccessDenied(root, "Сотрудник сервиса");
            return;
        }

        const activeKey = info.view === "cells" ? "cells" : "queue";
        if (!inPlace || !document.getElementById("workspace-shell")) {
            renderWorkspaceShell(root, {
                cabinet: "employee",
                breadcrumb: "Сервисный центр",
                metrics: [
                    { id: "emp-m-queue", val: "-", label: "В очереди" },
                    { id: "emp-m-work", val: "-", label: role === "EMPLOYEE" ? "Мои" : "В работе" },
                    { id: "emp-m-done", val: "-", label: "Выдано" },
                ],
                navItems: getEmployeeNavItems(activeKey),
                serviceNote: `
                    <strong>Пункт постаматов nds</strong>
                    г. Пермь, ул. Проф. Поздеева, 11<br>
                    Приём и выдача: 08:00-23:00
                `,
            });
        } else {
            setWsNavActive(activeKey);
        }

        const main = document.getElementById("workspace-main");
        if (!main) return;

        if (info.view === "queue") {
            await renderEmployeeQueue(main, seq, inPlace);
        } else if (info.view === "cells") {
            await renderEmployeeCells(main, seq, inPlace);
        } else if (info.view === "detail") {
            await renderEmployeeRequestDetail(main, info.requestId, seq);
        }
    }

    async function renderEmployeeQueue(main, seq, animate = false) {
        const cached = ui.emp.cache;
        if (cached.requests) {
            syncEmployeeSidebar(cached.requests, cached.cells, "queue");
            drawEmployeeQueue(main, cached, animate);
        } else {
            main.innerHTML = `<div class="ws-loading">Загрузка очереди заявок...</div>`;
        }

        try {
            const data = await loadEmployeeData(true);
            if (seq !== getRouteSeq()) return;
            syncEmployeeSidebar(data.requests, data.cells, "queue");
            drawEmployeeQueue(main, data, !cached.requests);
        } catch (err) {
            if (seq !== getRouteSeq()) return;
            main.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
        }
    }

    function drawEmployeeQueue(main, data, animate = false) {
        const requests = data.requests || [];
        const prodMap = indexById(data.products);
        const userMap = indexById(data.users);
        const canWork = state.user.role === "EMPLOYEE" || state.user.role === "ADMIN";

        const statusCounts = {};
        for (const st of RETURN_STEPS) statusCounts[st.key] = 0;
        for (const r of requests) {
            statusCounts[r.status] = (statusCounts[r.status] || 0) + 1;
        }

        const q = ui.emp.search.trim().toLowerCase();
        const filtered = requests.filter((r) => {
            if (ui.emp.statusFilter && r.status !== ui.emp.statusFilter) return false;
            if (canWork && ui.emp.ownerFilter === "unassigned") {
                if (r.employee_id || r.status === "товар выдан покупателю") return false;
            }
            if (canWork && ui.emp.ownerFilter === "mine") {
                if (r.employee_id !== state.user.id) return false;
            }
            if (q) {
                const prod = prodMap[r.product_id];
                const client = userMap[r.client_id];
                const hay = [
                    r.id,
                    r.product_id,
                    prod?.name || "",
                    r.client_id,
                    client?.full_name || "",
                    client?.phone || "",
                    r.problem_description || "",
                    r.cell_code || "",
                ]
                    .join(" ")
                    .toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        main.innerHTML = `
            <div class="profile-main-head">
                <h1 class="profile-main-title">Очередь заявок</h1>
                <button type="button" class="btn btn-outline btn-sm" id="emp-queue-refresh">Обновить</button>
            </div>

            <div class="workspace-toolbar">
                <div class="workspace-toolbar-row">
                    <input
                        type="search"
                        id="emp-queue-search"
                        class="input-clean workspace-search-input"
                        value="${esc(ui.emp.search)}"
                        placeholder="Поиск по номеру заявки, товару или клиенту"
                        aria-label="Поиск по заявкам"
                    >
                    ${
                        canWork
                            ? `
                        <div class="profile-filter-pills">
                            <button type="button" class="filter-pill ${ui.emp.ownerFilter === "all" ? "is-active" : ""}" data-emp-owner="all">Все</button>
                            <button type="button" class="filter-pill ${ui.emp.ownerFilter === "unassigned" ? "is-active" : ""}" data-emp-owner="unassigned">Свободные</button>
                            <button type="button" class="filter-pill ${ui.emp.ownerFilter === "mine" ? "is-active" : ""}" data-emp-owner="mine">Мои</button>
                        </div>
                    `
                            : `<span class="status-pill">Режим просмотра</span>`
                    }
                </div>

                <div class="profile-filter-pills">
                    <button type="button" class="filter-pill ${ui.emp.statusFilter === "" ? "is-active" : ""}" data-emp-status="">Все (${requests.length})</button>
                    ${RETURN_STEPS.map(
                        (st) => `
                        <button type="button" class="filter-pill ${ui.emp.statusFilter === st.key ? "is-active" : ""}" data-emp-status="${esc(st.key)}">
                            ${esc(st.label)} (${statusCounts[st.key] || 0})
                        </button>
                    `
                    ).join("")}
                </div>
            </div>

            ${
                filtered.length
                    ? `<div class="list-stack">
                        ${filtered
                            .map((r, idx) => {
                                const prod = prodMap[r.product_id];
                                const meta = window.getProductMeta(prod);
                                const client = userMap[r.client_id];
                                const emp = r.employee_id ? userMap[r.employee_id] : null;
                                const canAssign = canWork && !r.employee_id && r.status !== "товар выдан покупателю";

                                return `
                                    <article class="srv-req-card" style="--stagger-i: ${idx};">
                                        <div class="srv-req-top">
                                            <div class="claim-product">
                                                <img class="claim-thumb" src="${esc(meta.image)}" alt="${esc(prod ? prod.name : r.product_id || "")}">
                                                <div>
                                                    <div class="order-meta-top">
                                                        <span class="mono">№ ${esc(r.id)}</span>
                                                        <span>·</span>
                                                        <span>${fmtDateTime(r.created_at)}</span>
                                                    </div>
                                                    <a href="#/service/request/${esc(r.id)}" class="order-title">${esc(prod ? prod.name : r.product_id || "Электротовар")}</a>
                                                    <div class="srv-req-client">
                                                        ${
                                                            client
                                                                ? `${esc(client.full_name)}${client.phone ? ` · ${esc(client.phone)}` : ""}`
                                                                : `Клиент ${esc(r.client_id)}`
                                                        }
                                                    </div>
                                                </div>
                                            </div>
                                            <span class="status-pill ${statusPillClass(r.status)}">${esc(r.status)}</span>
                                        </div>

                                        <div class="srv-req-problem">${esc(r.problem_description)}</div>

                                        <div class="srv-req-footer">
                                            <div class="srv-req-meta">
                                                <span>Исполнитель: <strong>${esc(emp ? emp.full_name : r.employee_id || "Не назначен")}</strong></span>
                                                ${
                                                    r.cell_code
                                                        ? `<span class="srv-cell-tag">Ячейка <span class="mono">${esc(r.cell_code)}</span></span>`
                                                        : ""
                                                }
                                            </div>
                                            <div class="srv-req-actions">
                                                ${
                                                    canAssign
                                                        ? `<button type="button" class="btn btn-primary btn-sm" data-emp-assign="${esc(r.id)}">Взять в работу</button>`
                                                        : ""
                                                }
                                                <a href="#/service/request/${esc(r.id)}" class="btn btn-outline btn-sm">Открыть</a>
                                            </div>
                                        </div>
                                    </article>
                                `;
                            })
                            .join("")}
                    </div>`
                    : `<div class="empty-box">
                        <h3>Заявки не найдены</h3>
                        <p>Попробуйте изменить фильтр статуса или очистить строку поиска.</p>
                    </div>`
            }
        `;

        if (animate) animateWorkspaceSwitch(main);

        const searchEl = document.getElementById("emp-queue-search");
        if (searchEl) {
            searchEl.oninput = () => {
                ui.emp.search = searchEl.value;
                drawEmployeeQueue(main, data, false);
                const nextInput = document.getElementById("emp-queue-search");
                if (nextInput) {
                    nextInput.focus();
                    nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
                }
            };
        }

        for (const btn of main.querySelectorAll("[data-emp-owner]")) {
            btn.onclick = () => {
                ui.emp.ownerFilter = btn.dataset.empOwner;
                drawEmployeeQueue(main, data, false);
            };
        }

        for (const btn of main.querySelectorAll("[data-emp-status]")) {
            btn.onclick = () => {
                ui.emp.statusFilter = btn.dataset.empStatus;
                drawEmployeeQueue(main, data, false);
            };
        }

        const refreshBtn = document.getElementById("emp-queue-refresh");
        if (refreshBtn) {
            refreshBtn.onclick = async () => {
                refreshBtn.disabled = true;
                refreshBtn.textContent = "Обновляем...";
                try {
                    const fresh = await loadEmployeeData(true);
                    syncEmployeeSidebar(fresh.requests, fresh.cells, "queue");
                    drawEmployeeQueue(main, fresh, false);
                    showToast("Очередь заявок обновлена");
                } catch (err) {
                    showToast(err.message, "error");
                    refreshBtn.disabled = false;
                    refreshBtn.textContent = "Обновить";
                }
            };
        }

        for (const btn of main.querySelectorAll("[data-emp-assign]")) {
            btn.onclick = async () => {
                const reqId = btn.dataset.empAssign;
                btn.disabled = true;
                btn.textContent = "Назначаем...";
                try {
                    await apiFetch(`/api/v1/requests/${encodeURIComponent(reqId)}/assign`, { method: "POST" });
                    ui.emp.cache.requests = null;
                    showToast(`Заявка ${reqId} взята в работу`);
                    navigate(`#/service/request/${encodeURIComponent(reqId)}`);
                } catch (err) {
                    showToast(err.message, "error");
                    btn.disabled = false;
                    btn.textContent = "Взять в работу";
                }
            };
        }
    }

    async function renderEmployeeRequestDetail(main, requestId, seq) {
        if (!requestId) {
            navigate("#/service");
            return;
        }
        main.innerHTML = `<div class="ws-loading">Загрузка карточки заявки...</div>`;

        try {
            const baseData = await loadEmployeeData(false).catch(() => ({ requests: [], products: [], users: [], cells: null }));
            const req = await apiFetch(`/api/v1/requests/${encodeURIComponent(requestId)}`);
            const canWork = state.user.role === "EMPLOYEE" || state.user.role === "ADMIN";
            const [client, purchase, allCells] = await Promise.all([
                apiFetch(`/api/v1/users/${encodeURIComponent(req.client_id)}`).catch(() => null),
                canWork ? apiFetch(`/api/v1/purchases/${encodeURIComponent(req.purchase_id)}`).catch(() => null) : Promise.resolve(null),
                canWork && req.status === "товар на обслуживании"
                    ? apiFetch("/api/v1/cells").catch(() => [])
                    : Promise.resolve(baseData.cells || []),
            ]);
            if (seq !== getRouteSeq()) return;

            syncEmployeeSidebar(baseData.requests, canWork ? allCells : baseData.cells, "queue");
            drawEmployeeRequestDetail(main, { req, client, purchase, allCells, baseData, seq });
        } catch (err) {
            if (seq !== getRouteSeq()) return;
            main.innerHTML = `
                <div class="notice-error">${esc(err.message)}</div>
                <div style="margin-top: 16px;">
                    <a href="#/service" class="btn btn-outline btn-sm">К очереди заявок</a>
                </div>
            `;
        }
    }

    function drawEmployeeRequestDetail(main, { req, client, purchase, allCells, baseData, seq }) {
        const prodMap = indexById(baseData.products || state.products);
        const userMap = indexById(baseData.users);
        const prod = prodMap[req.product_id] || (purchase ? { id: purchase.product_id, name: purchase.product_name, category: purchase.product_category } : null);
        const meta = window.getProductMeta(prod);
        const canWork = state.user.role === "EMPLOYEE" || state.user.role === "ADMIN";
        const nextStatus = NEXT_STATUS_MAP[req.status] || null;
        const needsCell = nextStatus === "товар обслужен";
        const stepIndex = Math.max(0, RETURN_STEPS.findIndex((s) => s.key === req.status));
        const assigneeUser = req.employee_id ? userMap[req.employee_id] : null;
        const freeCells = (allCells || []).filter((c) => c.status === "FREE");
        const presets = COMMENT_PRESETS[nextStatus] || [];

        let selectedCell = freeCells.length ? freeCells[0].code : "";

        main.innerHTML = `
            <div class="profile-main-head">
                <a href="#/service" class="btn btn-outline btn-sm">К очереди заявок</a>
                <button type="button" class="btn btn-outline btn-sm" id="emp-detail-refresh">Обновить</button>
            </div>

            <div class="list-stack">
                <article class="return-card">
                    <div class="claim-top">
                        <div class="claim-product">
                            <img class="claim-thumb" src="${esc(meta.image)}" alt="${esc(prod ? prod.name : req.product_id || "")}">
                            <div>
                                <div style="font-size: 13px; color: var(--ink-muted);">Заявка <span class="mono">№ ${esc(req.id)}</span> · ${fmtDateTime(req.created_at)}</div>
                                <h1 style="font-size: 24px; font-weight: 500; letter-spacing: -0.5px; margin-top: 3px;">${esc(prod ? prod.name : req.product_id || "Электротовар")}</h1>
                            </div>
                        </div>
                        <span class="status-pill ${statusPillClass(req.status)}">${esc(req.status)}</span>
                    </div>

                    <div class="return-stepper" aria-label="Этапы обслуживания">
                        ${RETURN_STEPS.map((st, sIdx) => {
                            const cls = sIdx < stepIndex ? "is-done" : sIdx === stepIndex ? "is-current" : "";
                            return `
                                <div class="return-step ${cls}">
                                    <div class="return-step-bar"></div>
                                    <span class="return-step-label">${esc(st.label)}</span>
                                </div>
                            `;
                        }).join("")}
                    </div>

                    <div class="claim-problem">
                        <span style="color: var(--ink-muted);">Описание неисправности:</span> ${esc(req.problem_description)}
                    </div>

                    <div class="srv-info-grid">
                        <div class="srv-info-card">
                            <div class="srv-info-label">Клиент</div>
                            <div class="srv-info-val">${esc(client ? client.full_name : req.client_id)}</div>
                            ${
                                client
                                    ? `<div class="srv-info-sub">${esc(client.email)}${client.phone ? `<br>${esc(client.phone)}` : ""}</div>`
                                    : ""
                            }
                        </div>

                        <div class="srv-info-card">
                            <div class="srv-info-label">Покупка и гарантия</div>
                            ${
                                purchase
                                    ? `
                                <div style="margin-top: 4px;">
                                    <button type="button" class="serial-chip" data-copy-sn="${esc(purchase.serial_number)}" title="Скопировать серийный номер">
                                        <span>${esc(purchase.serial_number)}</span>
                                        ${ICONS.copy}
                                    </button>
                                </div>
                                <div class="srv-info-sub">Куплен ${fmtDate(purchase.purchase_date)} · Гарантия до ${fmtDate(purchase.warranty_until)}</div>
                            `
                                    : `<div class="srv-info-val mono">${esc(req.purchase_id)}</div>
                                       <div class="srv-info-sub">${esc(prod?.category || "Электроника")}</div>`
                            }
                        </div>

                        <div class="srv-info-card">
                            <div class="srv-info-label">Исполнитель и ячейка</div>
                            <div class="srv-info-val">${esc(assigneeUser ? assigneeUser.full_name : req.employee_id || "Не назначен")}</div>
                            <div class="srv-info-sub">
                                ${
                                    req.cell_code
                                        ? `Ячейка постамата: <span class="mono" style="color: #000;">${esc(req.cell_code)}</span>`
                                        : "Ячейка ещё не назначена"
                                }
                            </div>
                        </div>
                    </div>
                </article>

                ${
                    canWork && nextStatus
                        ? `
                    <section class="srv-action-panel">
                        <h2 style="font-size: 20px; font-weight: 500; letter-spacing: -0.4px;">Управление заявкой</h2>
                        ${
                            !req.employee_id
                                ? `
                            <p style="font-size: 14.5px; color: var(--ink-muted); margin-top: 8px; margin-bottom: 16px;">
                                Назначьте себя исполнителем, чтобы переводить заявку по этапам обслуживания.
                            </p>
                            <button type="button" class="btn btn-primary" id="srv-assign-btn">Взять в работу</button>
                        `
                                : `
                            <form id="srv-status-form" class="form-stack" style="margin-top: 14px;">
                                <div style="font-size: 14.5px; color: var(--ink-muted);">
                                    Следующий этап: <strong style="color: var(--ink-primary); font-weight: 500;">${esc(nextStatus)}</strong>
                                </div>

                                ${
                                    needsCell
                                        ? `
                                    <div class="field">
                                        <label>Выберите свободную ячейку постамата</label>
                                        ${
                                            freeCells.length
                                                ? `
                                            <div class="locker-grid locker-grid--compact" id="srv-cell-picker">
                                                ${(allCells || [])
                                                    .map((c) => {
                                                        const isFree = c.status === "FREE";
                                                        const isSel = isFree && c.code === selectedCell;
                                                        return `
                                                            <button
                                                                type="button"
                                                                class="locker-tile ${isFree ? "locker-tile--free is-selectable" : "locker-tile--occupied"} ${isSel ? "is-selected" : ""}"
                                                                data-pick-cell="${esc(c.code)}"
                                                                ${isFree ? "" : "disabled"}
                                                            >
                                                                <span class="locker-tile-code mono">${esc(c.code)}</span>
                                                                <span class="locker-tile-state">${isFree ? "Свободна" : "Занята"}</span>
                                                            </button>
                                                        `;
                                                    })
                                                    .join("")}
                                            </div>
                                        `
                                                : `<div class="notice-error">Нет свободных ячеек постамата. Освободите ячейку или добавьте новую в панели администратора.</div>`
                                        }
                                    </div>
                                `
                                        : ""
                                }

                                <div class="field">
                                    <label for="srv-status-comment">Комментарий</label>
                                    <textarea class="textarea-clean" id="srv-status-comment" maxlength="500" style="min-height: 84px;" placeholder="Необязательный комментарий к переходу"></textarea>
                                    ${
                                        presets.length
                                            ? `
                                        <div class="preset-chips">
                                            ${presets.map((txt) => `<button type="button" class="preset-chip" data-srv-preset="${esc(txt)}">${esc(txt)}</button>`).join("")}
                                        </div>
                                    `
                                            : ""
                                    }
                                </div>

                                <div id="srv-status-err"></div>

                                <div>
                                    <button type="submit" class="btn btn-primary" id="srv-status-submit" ${needsCell && !freeCells.length ? "disabled" : ""}>
                                        ${nextStatus === "товар выдан покупателю" ? "Подтвердить выдачу и освободить ячейку" : `Перевести в «${esc(nextStatus)}»`}
                                    </button>
                                </div>
                            </form>
                        `
                        }
                    </section>
                `
                        : req.status === "товар выдан покупателю"
                          ? `
                    <div class="srv-complete-box">
                        <div>
                            <strong>Заявка закрыта</strong>
                            <div style="font-size: 13.5px; color: var(--ink-muted); margin-top: 2px;">
                                Товар выдан покупателю${req.closed_at ? ` · ${fmtDateTime(req.closed_at)}` : ""}
                            </div>
                        </div>
                        <span class="status-pill status-pill--ok">Завершена</span>
                    </div>
                `
                          : ""
                }

                <article class="return-card">
                    <h2 style="font-size: 19px; font-weight: 500; letter-spacing: -0.35px;">История статусов</h2>
                    <ul class="timeline">
                        ${(req.history || [])
                            .map((h) => {
                                const hEmp = h.employee_id ? userMap[h.employee_id] : null;
                                return `
                                    <li>
                                        <strong>${esc(h.status)}</strong>
                                        <span class="timeline-date">${fmtDateTime(h.changed_at)}</span>
                                        ${
                                            h.employee_id
                                                ? `<span class="timeline-date">· ${esc(hEmp ? hEmp.full_name : h.employee_id)}</span>`
                                                : ""
                                        }
                                        ${h.comment ? `<div class="timeline-comment">${esc(h.comment)}</div>` : ""}
                                    </li>
                                `;
                            })
                            .join("")}
                    </ul>
                </article>
            </div>
        `;

        animateWorkspaceSwitch(main);
        bindCopyChips(main);

        const refreshBtn = document.getElementById("emp-detail-refresh");
        if (refreshBtn) {
            refreshBtn.onclick = () => renderEmployeeRequestDetail(main, req.id, seq);
        }

        const assignBtn = document.getElementById("srv-assign-btn");
        if (assignBtn) {
            assignBtn.onclick = async () => {
                assignBtn.disabled = true;
                assignBtn.textContent = "Назначаем...";
                try {
                    await apiFetch(`/api/v1/requests/${encodeURIComponent(req.id)}/assign`, { method: "POST" });
                    ui.emp.cache.requests = null;
                    showToast("Заявка взята в работу");
                    await renderEmployeeRequestDetail(main, req.id, seq);
                } catch (err) {
                    showToast(err.message, "error");
                    assignBtn.disabled = false;
                    assignBtn.textContent = "Взять в работу";
                }
            };
        }

        const cellPicker = document.getElementById("srv-cell-picker");
        if (cellPicker) {
            for (const tile of cellPicker.querySelectorAll("[data-pick-cell]")) {
                tile.onclick = () => {
                    if (tile.disabled) return;
                    selectedCell = tile.dataset.pickCell;
                    for (const t of cellPicker.querySelectorAll("[data-pick-cell]")) {
                        t.classList.toggle("is-selected", t.dataset.pickCell === selectedCell);
                    }
                };
            }
        }

        const commentInput = document.getElementById("srv-status-comment");
        for (const chip of main.querySelectorAll("[data-srv-preset]")) {
            chip.onclick = () => {
                if (!commentInput) return;
                commentInput.value = chip.dataset.srvPreset;
                for (const c of main.querySelectorAll("[data-srv-preset]")) {
                    c.classList.toggle("is-active", c.dataset.srvPreset === commentInput.value);
                }
                commentInput.focus();
            };
        }

        const statusForm = document.getElementById("srv-status-form");
        if (statusForm) {
            statusForm.onsubmit = async (e) => {
                e.preventDefault();
                const errBox = document.getElementById("srv-status-err");
                const submitBtn = document.getElementById("srv-status-submit");
                errBox.innerHTML = "";

                if (needsCell && !selectedCell) {
                    errBox.innerHTML = `<div class="notice-error">Выберите свободную ячейку постамата.</div>`;
                    return;
                }

                const payload = {
                    status: nextStatus,
                    comment: commentInput?.value.trim() || null,
                };
                if (needsCell) payload.cell_code = selectedCell;

                submitBtn.disabled = true;
                const prevText = submitBtn.textContent;
                submitBtn.textContent = "Сохраняем...";

                try {
                    await apiFetch(`/api/v1/requests/${encodeURIComponent(req.id)}/status`, {
                        method: "POST",
                        body: JSON.stringify(payload),
                    });
                    ui.emp.cache.requests = null;
                    ui.emp.cache.cells = null;
                    showToast(`Статус изменён: ${nextStatus}`);
                    await renderEmployeeRequestDetail(main, req.id, seq);
                } catch (err) {
                    errBox.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
                    submitBtn.disabled = false;
                    submitBtn.textContent = prevText;
                }
            };
        }
    }

    async function renderEmployeeCells(main, seq, animate = false) {
        const cached = ui.emp.cache;
        if (Array.isArray(cached.cells) && cached.requests) {
            syncEmployeeSidebar(cached.requests, cached.cells, "cells");
            drawEmployeeCells(main, cached, animate);
        } else {
            main.innerHTML = `<div class="ws-loading">Загрузка карты постамата...</div>`;
        }

        try {
            const data = await loadEmployeeData(true);
            if (seq !== getRouteSeq()) return;
            syncEmployeeSidebar(data.requests, data.cells, "cells");
            drawEmployeeCells(main, data, !Array.isArray(cached.cells));
        } catch (err) {
            if (seq !== getRouteSeq()) return;
            main.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
        }
    }

    function drawEmployeeCells(main, data, animate = false) {
        const cells = data.cells || [];
        const reqMap = indexById(data.requests);
        const prodMap = indexById(data.products);
        const freeCount = cells.filter((c) => c.status === "FREE").length;
        const occCount = cells.length - freeCount;

        const filtered = cells.filter((c) => {
            if (ui.emp.cellsFilter === "FREE") return c.status === "FREE";
            if (ui.emp.cellsFilter === "OCCUPIED") return c.status === "OCCUPIED";
            return true;
        });

        main.innerHTML = `
            <div class="profile-main-head">
                <h1 class="profile-main-title">Ячейки постамата</h1>
                <button type="button" class="btn btn-outline btn-sm" id="emp-cells-refresh">Обновить</button>
            </div>

            <div class="kpi-strip" style="margin-bottom: 20px;">
                <div class="kpi-card kpi-card--lead">
                    <div class="kpi-card-label">Свободно ячеек</div>
                    <div class="kpi-card-val">${freeCount} <span class="kpi-card-sub">из ${cells.length}</span></div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-card-label">Занято под выдачу</div>
                    <div class="kpi-card-val">${occCount}</div>
                </div>
            </div>

            <div class="profile-filter-pills" style="margin-bottom: 20px;">
                <button type="button" class="filter-pill ${ui.emp.cellsFilter === "all" ? "is-active" : ""}" data-cell-filter="all">Все (${cells.length})</button>
                <button type="button" class="filter-pill ${ui.emp.cellsFilter === "FREE" ? "is-active" : ""}" data-cell-filter="FREE">Свободные (${freeCount})</button>
                <button type="button" class="filter-pill ${ui.emp.cellsFilter === "OCCUPIED" ? "is-active" : ""}" data-cell-filter="OCCUPIED">Занятые (${occCount})</button>
            </div>

            ${
                filtered.length
                    ? `<div class="locker-grid">
                        ${filtered
                            .map((c) => {
                                const isFree = c.status === "FREE";
                                const req = c.request_id ? reqMap[c.request_id] : null;
                                const prod = req ? prodMap[req.product_id] : null;
                                return `
                                    <div class="locker-tile ${isFree ? "locker-tile--free" : "locker-tile--occupied"}">
                                        <div class="locker-tile-head">
                                            <span class="locker-tile-code mono">${esc(c.code)}</span>
                                            <span class="status-pill ${isFree ? "status-pill--ok" : "status-pill--warn"}">${isFree ? "Свободна" : "Занята"}</span>
                                        </div>
                                        <div class="locker-tile-meta">
                                            ${
                                                c.request_id
                                                    ? `<a href="#/service/request/${esc(c.request_id)}" class="locker-req-link">Заявка № ${esc(c.request_id)}</a>
                                                       ${prod ? `<div class="locker-prod-name">${esc(prod.name)}</div>` : ""}`
                                                    : `<span style="color: var(--ink-muted);">Готова к размещению</span>`
                                            }
                                        </div>
                                    </div>
                                `;
                            })
                            .join("")}
                    </div>`
                    : `<div class="empty-box"><h3>Ячейки не найдены</h3><p>По выбранному фильтру ячеек нет.</p></div>`
            }
        `;

        if (animate) animateWorkspaceSwitch(main);

        for (const btn of main.querySelectorAll("[data-cell-filter]")) {
            btn.onclick = () => {
                ui.emp.cellsFilter = btn.dataset.cellFilter;
                drawEmployeeCells(main, data, false);
            };
        }

        const refBtn = document.getElementById("emp-cells-refresh");
        if (refBtn) {
            refBtn.onclick = async () => {
                refBtn.disabled = true;
                refBtn.textContent = "Обновляем...";
                try {
                    const fresh = await loadEmployeeData(true);
                    syncEmployeeSidebar(fresh.requests, fresh.cells, "cells");
                    drawEmployeeCells(main, fresh, false);
                    showToast("Состояние постамата обновлено");
                } catch (err) {
                    showToast(err.message, "error");
                    refBtn.disabled = false;
                    refBtn.textContent = "Обновить";
                }
            };
        }
    }

    // кабинет руководителя

    function getManagerNavItems(activeTab) {
        const items = [
            { key: "requests", href: "#/analytics/requests", label: "Заявки", active: activeTab === "requests" },
            { key: "employees", href: "#/analytics/employees", label: "Сотрудники", active: activeTab === "employees" },
            { key: "products", href: "#/analytics/products", label: "Товары", active: activeTab === "products" },
            { divider: true },
            { key: "go-service", href: "#/service", label: "Очередь заявок" },
        ];
        if (state.user.role === "ADMIN") {
            items.push({ key: "go-admin", href: "#/admin", label: "Администрирование" });
        }
        return items;
    }

    async function renderManager(root, tab = "requests", seq, inPlace = false) {
        if (!state.user) {
            renderAuthPage(root);
            return;
        }
        if (!["MANAGER", "ADMIN"].includes(state.user.role)) {
            renderAccessDenied(root, "Руководитель");
            return;
        }

        if (!inPlace || !document.getElementById("workspace-shell")) {
            renderWorkspaceShell(root, {
                cabinet: "manager",
                breadcrumb: "Аналитика",
                metrics: [
                    { id: "mgr-m-total", val: "-", label: "Заявок" },
                    { id: "mgr-m-hours", val: "-", label: "Средн. ч." },
                    { id: "mgr-m-emp", val: "-", label: "Сотрудников" },
                ],
                navItems: getManagerNavItems(tab),
                serviceNote: `
                    <strong>Отчётность nds</strong>
                    Выгрузка таблиц в CSV с кодировкой UTF-8 для Excel и Р-7 Офис.
                `,
            });
        } else {
            setWsNavActive(tab);
        }

        const main = document.getElementById("workspace-main");
        if (!main) return;

        await loadAndDrawManagerTab(main, tab, seq, inPlace);
    }

    function buildStatsQuery() {
        const qs = new URLSearchParams();
        if (ui.mgr.from) qs.set("from", ui.mgr.from);
        if (ui.mgr.to) qs.set("to", ui.mgr.to);
        return qs;
    }

    async function loadAndDrawManagerTab(main, tab, seq, animate = true) {
        const qs = buildStatsQuery();
        const qStr = qs.toString() ? `?${qs.toString()}` : "";
        const cacheKey = `${tab}|${qStr}`;

        if (!ui.mgr.cache[cacheKey]) {
            main.innerHTML = `<div class="ws-loading">Загрузка отчёта...</div>`;
        } else {
            drawManagerTab(main, tab, ui.mgr.cache[cacheKey], seq, animate);
        }

        try {
            const reqs = [
                apiFetch(`/api/v1/stats/${tab}${qStr}`),
                tab === "products" ? apiFetch("/api/v1/products?include_inactive=true").catch(() => state.products) : Promise.resolve(null),
            ];
            if (!ui.mgr.cache[`summary|${qStr}`] && tab !== "requests") {
                reqs.push(apiFetch(`/api/v1/stats/requests${qStr}`).catch(() => null));
            }
            if (!ui.mgr.cache[`empSummary|${qStr}`] && tab !== "employees") {
                reqs.push(apiFetch(`/api/v1/stats/employees${qStr}`).catch(() => null));
            }

            const [data, allProducts, reqSummary, empSummary] = await Promise.all(reqs);
            if (seq !== getRouteSeq()) return;

            const bundle = { data, allProducts };
            ui.mgr.cache[cacheKey] = bundle;

            if (tab === "requests") {
                setMetric("mgr-m-total", data.total_requests);
                setMetric("mgr-m-hours", data.avg_duration_hours);
            } else if (reqSummary) {
                ui.mgr.cache[`summary|${qStr}`] = reqSummary;
                setMetric("mgr-m-total", reqSummary.total_requests);
                setMetric("mgr-m-hours", reqSummary.avg_duration_hours);
            }

            if (tab === "employees") {
                setMetric("mgr-m-emp", data.total_employees);
            } else if (empSummary) {
                ui.mgr.cache[`empSummary|${qStr}`] = empSummary;
                setMetric("mgr-m-emp", empSummary.total_employees);
            }

            drawManagerTab(main, tab, bundle, seq, !ui.mgr.cache[cacheKey]);
        } catch (err) {
            if (seq !== getRouteSeq()) return;
            main.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
        }
    }

    function drawManagerTab(main, tab, { data, allProducts }, seq, animate = false) {
        const titles = {
            requests: "Отчёт по заявкам",
            employees: "Работа сотрудников",
            products: "Обращения по товарам",
        };

        let contentHtml = "";

        if (tab === "requests") {
            const byStatus = data.by_status || {};
            const closedCount = byStatus["товар выдан покупателю"] || 0;
            const activeCount = Math.max(0, (data.total_requests || 0) - closedCount);
            const maxStatus = Math.max(1, ...RETURN_STEPS.map((s) => byStatus[s.key] || 0));

            contentHtml = `
                <div class="kpi-strip">
                    <div class="kpi-card kpi-card--lead">
                        <div class="kpi-card-label">Всего заявок</div>
                        <div class="kpi-card-val">${data.total_requests}</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-card-label">Среднее время</div>
                        <div class="kpi-card-val">${data.avg_duration_hours} ч. <span class="kpi-card-sub">${data.avg_duration_days} дн.</span></div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-card-label">Закрыто</div>
                        <div class="kpi-card-val">${closedCount}</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-card-label">В работе</div>
                        <div class="kpi-card-val">${activeCount}</div>
                    </div>
                </div>

                <div class="panel-card" style="margin-bottom: 20px;">
                    <h2 style="font-size: 18px; font-weight: 500; letter-spacing: -0.3px; margin-bottom: 14px;">Распределение по статусам</h2>
                    <div class="stat-bars">
                        ${RETURN_STEPS.map((st) => {
                            const cnt = byStatus[st.key] || 0;
                            const pct = data.total_requests ? Math.round((cnt / maxStatus) * 100) : 0;
                            return `
                                <div class="stat-bar-row">
                                    <span class="stat-bar-label">${esc(STATUS_SHORT_LABELS[st.key] || st.label)}</span>
                                    <div class="stat-bar-track"><div class="stat-bar-fill" style="width: ${pct}%;"></div></div>
                                    <span class="stat-bar-val">${cnt}</span>
                                </div>
                            `;
                        }).join("")}
                    </div>
                </div>

                ${
                    (data.requests || []).length
                        ? `<div class="nds-table-wrap">
                            <table class="nds-table">
                                <thead>
                                    <tr>
                                        <th>№ заявки</th>
                                        <th>Создана</th>
                                        <th>Товар</th>
                                        <th>Сотрудник</th>
                                        <th>Статус</th>
                                        <th>Закрыта</th>
                                        <th>Длит., ч.</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${data.requests
                                        .map(
                                            (r) => `
                                        <tr>
                                            <td class="mono"><a href="#/service/request/${esc(r.id)}" class="table-link">${esc(r.id)}</a></td>
                                            <td>${fmtDateTime(r.created_at)}</td>
                                            <td>${esc(r.product_name)}</td>
                                            <td>${esc(r.employee_name)}</td>
                                            <td><span class="status-pill ${statusPillClass(r.status)}">${esc(STATUS_SHORT_LABELS[r.status] || r.status)}</span></td>
                                            <td>${r.closed_at ? fmtDateTime(r.closed_at) : "В работе"}</td>
                                            <td class="mono">${r.duration_hours ?? "-"}</td>
                                        </tr>
                                    `
                                        )
                                        .join("")}
                                </tbody>
                            </table>
                        </div>`
                        : `<div class="empty-box"><h3>За выбранный период заявок нет</h3><p>Измените даты фильтра или выберите «Всё время».</p></div>`
                }
            `;
        } else if (tab === "employees") {
            const emps = data.employees || [];
            const totalDone = emps.reduce((s, e) => s + (e.completed_count || 0), 0);
            const totalInProg = emps.reduce((s, e) => s + (e.in_progress_count || 0), 0);
            const maxDone = Math.max(1, ...emps.map((e) => e.completed_count || 0));

            contentHtml = `
                <div class="kpi-strip">
                    <div class="kpi-card kpi-card--lead">
                        <div class="kpi-card-label">Сотрудников в отчёте</div>
                        <div class="kpi-card-val">${data.total_employees}</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-card-label">Обработано</div>
                        <div class="kpi-card-val">${totalDone}</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-card-label">В работе</div>
                        <div class="kpi-card-val">${totalInProg}</div>
                    </div>
                </div>

                ${
                    emps.length
                        ? `<div class="nds-table-wrap">
                            <table class="nds-table">
                                <thead>
                                    <tr>
                                        <th>Сотрудник</th>
                                        <th>Обработано</th>
                                        <th>В работе</th>
                                        <th>Среднее время</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${emps
                                        .map((emp) => {
                                            const pct = Math.round(((emp.completed_count || 0) / maxDone) * 100);
                                            return `
                                                <tr>
                                                    <td>
                                                        <div style="font-weight: 500;">${esc(emp.full_name)}</div>
                                                        <div class="mono" style="font-size: 12px; color: var(--ink-muted);">${esc(emp.employee_id)}</div>
                                                    </td>
                                                    <td>
                                                        <div class="nds-inline-metric">
                                                            <span style="font-weight: 500;">${emp.completed_count}</span>
                                                            <div class="nds-inline-bar"><div class="nds-inline-bar-fill" style="width: ${pct}%;"></div></div>
                                                        </div>
                                                    </td>
                                                    <td>${emp.in_progress_count}</td>
                                                    <td class="mono">${emp.avg_time_hours} ч. <span style="color: var(--ink-muted);">(${emp.avg_time_days} дн.)</span></td>
                                                </tr>
                                            `;
                                        })
                                        .join("")}
                                </tbody>
                            </table>
                        </div>`
                        : `<div class="empty-box"><h3>Нет данных по сотрудникам</h3><p>За выбранный период назначенных заявок не найдено.</p></div>`
                }
            `;
        } else {
            const prods = data.products || [];
            const prodMap = indexById(allProducts || state.products);
            const maxClaims = Math.max(1, ...prods.map((p) => p.requests_count || 0));

            contentHtml = `
                <div class="kpi-strip">
                    <div class="kpi-card kpi-card--lead">
                        <div class="kpi-card-label">Всего обращений</div>
                        <div class="kpi-card-val">${data.total_claims}</div>
                    </div>
                    <div class="kpi-card">
                        <div class="kpi-card-label">Моделей в рейтинге</div>
                        <div class="kpi-card-val">${prods.length}</div>
                    </div>
                </div>

                ${
                    prods.length
                        ? `<div class="nds-table-wrap">
                            <table class="nds-table">
                                <thead>
                                    <tr>
                                        <th>Товар</th>
                                        <th>Категория</th>
                                        <th>Обращений</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    ${prods
                                        .map((p) => {
                                            const fullProd = prodMap[p.product_id] || { id: p.product_id, name: p.name, category: p.category };
                                            const meta = window.getProductMeta(fullProd);
                                            const pct = Math.round(((p.requests_count || 0) / maxClaims) * 100);
                                            return `
                                                <tr>
                                                    <td>
                                                        <div class="nds-table-prod">
                                                            <img class="nds-table-thumb" src="${esc(meta.image)}" alt="${esc(p.name)}">
                                                            <div>
                                                                <a href="#/product/${esc(p.product_id)}" class="table-link" style="font-weight: 500;">${esc(p.name)}</a>
                                                                <div class="mono" style="font-size: 12px; color: var(--ink-muted);">${esc(p.product_id)}</div>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td>${esc(p.category)}</td>
                                                    <td>
                                                        <div class="nds-inline-metric">
                                                            <span style="font-weight: 500;">${p.requests_count}</span>
                                                            <div class="nds-inline-bar"><div class="nds-inline-bar-fill" style="width: ${pct}%;"></div></div>
                                                        </div>
                                                    </td>
                                                </tr>
                                            `;
                                        })
                                        .join("")}
                                </tbody>
                            </table>
                        </div>`
                        : `<div class="empty-box"><h3>Обращений по товарам нет</h3><p>За выбранный период гарантийных заявок не найдено.</p></div>`
                }
            `;
        }

        main.innerHTML = `
            <div class="profile-main-head">
                <h1 class="profile-main-title">${esc(titles[tab] || "Аналитика")}</h1>
                <button type="button" class="btn btn-primary btn-sm" id="mgr-csv-btn">Скачать CSV</button>
            </div>

            <form class="analytics-period-bar" id="mgr-period-form">
                <div class="profile-filter-pills">
                    <button type="button" class="filter-pill ${ui.mgr.periodPreset === "all" ? "is-active" : ""}" data-mgr-preset="all">Всё время</button>
                    <button type="button" class="filter-pill ${ui.mgr.periodPreset === "7" ? "is-active" : ""}" data-mgr-preset="7">7 дней</button>
                    <button type="button" class="filter-pill ${ui.mgr.periodPreset === "30" ? "is-active" : ""}" data-mgr-preset="30">30 дней</button>
                    <button type="button" class="filter-pill ${ui.mgr.periodPreset === "365" ? "is-active" : ""}" data-mgr-preset="365">Год</button>
                </div>

                <div class="analytics-date-row">
                    <label class="date-field">
                        <span>С</span>
                        <input type="date" class="input-clean" id="mgr-from" value="${esc(ui.mgr.from)}">
                    </label>
                    <label class="date-field">
                        <span>По</span>
                        <input type="date" class="input-clean" id="mgr-to" value="${esc(ui.mgr.to)}">
                    </label>
                    <button type="submit" class="btn btn-outline btn-sm">Применить</button>
                    ${ui.mgr.from || ui.mgr.to ? `<button type="button" class="btn btn-outline btn-sm" id="mgr-reset-btn">Сбросить</button>` : ""}
                </div>
            </form>

            ${contentHtml}
        `;

        if (animate) animateWorkspaceSwitch(main);

        for (const btn of main.querySelectorAll("[data-mgr-preset]")) {
            btn.onclick = () => {
                const preset = btn.dataset.mgrPreset;
                ui.mgr.periodPreset = preset;
                if (preset === "all") {
                    ui.mgr.from = "";
                    ui.mgr.to = "";
                } else {
                    ui.mgr.from = isoDateOffset(Number(preset));
                    ui.mgr.to = isoDateOffset(0);
                }
                loadAndDrawManagerTab(main, tab, seq, false);
            };
        }

        const form = document.getElementById("mgr-period-form");
        if (form) {
            form.onsubmit = (e) => {
                e.preventDefault();
                ui.mgr.from = document.getElementById("mgr-from").value;
                ui.mgr.to = document.getElementById("mgr-to").value;
                ui.mgr.periodPreset = ui.mgr.from || ui.mgr.to ? "custom" : "all";
                loadAndDrawManagerTab(main, tab, seq, false);
            };
        }

        const resetBtn = document.getElementById("mgr-reset-btn");
        if (resetBtn) {
            resetBtn.onclick = () => {
                ui.mgr.from = "";
                ui.mgr.to = "";
                ui.mgr.periodPreset = "all";
                loadAndDrawManagerTab(main, tab, seq, false);
            };
        }

        const csvBtn = document.getElementById("mgr-csv-btn");
        if (csvBtn) {
            csvBtn.onclick = async () => {
                csvBtn.disabled = true;
                csvBtn.textContent = "Готовим CSV...";
                try {
                    const qs = buildStatsQuery();
                    qs.set("format", "csv");
                    const blob = await apiFetch(`/api/v1/stats/${tab}?${qs.toString()}`);
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `stats_${tab}.csv`;
                    document.body.appendChild(a);
                    a.click();
                    a.remove();
                    URL.revokeObjectURL(url);
                    showToast(`Файл stats_${tab}.csv сохранён`);
                } catch (err) {
                    showToast(err.message, "error");
                } finally {
                    csvBtn.disabled = false;
                    csvBtn.textContent = "Скачать CSV";
                }
            };
        }
    }

    // админка

    function getAdminNavItems(activeTab) {
        return [
            { key: "products", href: "#/admin/products", label: "Товары", countId: "adm-nav-prods", count: "-", active: activeTab === "products" },
            { key: "cells", href: "#/admin/cells", label: "Ячейки постамата", countId: "adm-nav-cells", count: "-", active: activeTab === "cells" },
            { key: "audit", href: "#/admin/audit", label: "Протокол изменений", countId: "adm-nav-audit", count: "-", active: activeTab === "audit" },
            { key: "logs", href: "#/admin/logs", label: "Системные логи", active: activeTab === "logs" },
            { divider: true },
            { key: "go-service", href: "#/service", label: "Очередь заявок" },
            { key: "go-analytics", href: "#/analytics", label: "Аналитика" },
            { key: "go-profile", href: "#/profile", label: "Профиль покупателя" },
        ];
    }

    async function renderAdmin(root, tab = "products", seq, inPlace = false) {
        if (!state.user) {
            renderAuthPage(root);
            return;
        }
        if (state.user.role !== "ADMIN") {
            renderAccessDenied(root, "Администратор");
            return;
        }

        if (!inPlace || !document.getElementById("workspace-shell")) {
            renderWorkspaceShell(root, {
                cabinet: "admin",
                breadcrumb: "Администрирование",
                metrics: [
                    { id: "adm-m-prods", val: "-", label: "Товаров" },
                    { id: "adm-m-cells", val: "-", label: "Ячеек" },
                    { id: "adm-m-audit", val: "-", label: "Аудит" },
                ],
                navItems: getAdminNavItems(tab),
                serviceNote: `
                    <strong>Справочники и аудит</strong>
                    Изменения товаров и ячеек автоматически записываются в протокол.
                `,
            });
            refreshAdminSummaryMetrics(seq);
        } else {
            setWsNavActive(tab);
        }

        const main = document.getElementById("workspace-main");
        if (!main) return;

        if (tab === "products") {
            await renderAdminProducts(main, seq, inPlace);
        } else if (tab === "cells") {
            await renderAdminCells(main, seq, inPlace);
        } else if (tab === "audit") {
            await renderAdminAudit(main, seq, inPlace);
        } else {
            await renderAdminLogs(main, seq, inPlace);
        }
    }

    async function refreshAdminSummaryMetrics(seq) {
        try {
            const [prods, cells, catAudit, lockAudit] = await Promise.all([
                apiFetch("/api/v1/products?include_inactive=true").catch(() => null),
                apiFetch("/api/v1/cells").catch(() => null),
                apiFetch("/api/v1/audit/catalog").catch(() => []),
                apiFetch("/api/v1/audit/lockers").catch(() => []),
            ]);
            if (seq !== getRouteSeq()) return;
            if (Array.isArray(prods)) {
                setMetric("adm-m-prods", prods.length);
                setMetric("adm-nav-prods", prods.length);
            }
            if (Array.isArray(cells)) {
                setMetric("adm-m-cells", cells.length);
                setMetric("adm-nav-cells", cells.length);
            }
            const auditTotal = (catAudit?.length || 0) + (lockAudit?.length || 0);
            setMetric("adm-m-audit", auditTotal);
            setMetric("adm-nav-audit", auditTotal);
        } catch (_) {}
    }

    async function renderAdminProducts(main, seq, animate = false) {
        if (!ui.adm.cache.products) {
            main.innerHTML = `<div class="ws-loading">Загрузка справочника товаров...</div>`;
        } else {
            drawAdminProducts(main, ui.adm.cache.products, seq, animate);
        }

        try {
            const products = await apiFetch("/api/v1/products?include_inactive=true");
            if (seq !== getRouteSeq()) return;
            ui.adm.cache.products = products;
            setMetric("adm-m-prods", products.length);
            setMetric("adm-nav-prods", products.length);
            drawAdminProducts(main, products, seq, !animate && !ui.adm.cache.products);
        } catch (err) {
            if (seq !== getRouteSeq()) return;
            main.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
        }
    }

    function drawAdminProducts(main, products, seq, animate = false) {
        const categories = [...new Set(products.map((p) => p.category))].sort((a, b) => a.localeCompare(b, "ru"));
        const activeCount = products.filter((p) => p.is_active).length;
        const archCount = products.length - activeCount;
        const q = ui.adm.prodSearch.trim().toLowerCase();

        const filtered = products.filter((p) => {
            if (ui.adm.prodStatus === "active" && !p.is_active) return false;
            if (ui.adm.prodStatus === "archived" && p.is_active) return false;
            if (ui.adm.prodCategory && p.category !== ui.adm.prodCategory) return false;
            if (q) {
                const hay = `${p.id} ${p.name} ${p.category}`.toLowerCase();
                if (!hay.includes(q)) return false;
            }
            return true;
        });

        const catOptions = [
            { value: "", label: "Все категории" },
            ...categories.map((c) => ({ value: c, label: c })),
        ];

        main.innerHTML = `
            <div class="profile-main-head">
                <h1 class="profile-main-title">Справочник товаров</h1>
                <button type="button" class="btn btn-primary btn-sm" id="adm-add-prod-btn">Добавить товар</button>
            </div>

            <div class="workspace-toolbar">
                <div class="workspace-toolbar-row">
                    <input
                        type="search"
                        id="adm-prod-search"
                        class="input-clean workspace-search-input"
                        value="${esc(ui.adm.prodSearch)}"
                        placeholder="Поиск по названию или ID"
                        aria-label="Поиск товаров"
                    >
                    <div style="min-width: 220px;">
                        ${renderCustomSelect({
                            id: "adm-prod-cat-select",
                            options: catOptions,
                            value: ui.adm.prodCategory,
                            ariaLabel: "Фильтр по категории",
                            extraClass: "nds-select--full",
                        })}
                    </div>
                </div>

                <div class="profile-filter-pills">
                    <button type="button" class="filter-pill ${ui.adm.prodStatus === "all" ? "is-active" : ""}" data-adm-pstatus="all">Все (${products.length})</button>
                    <button type="button" class="filter-pill ${ui.adm.prodStatus === "active" ? "is-active" : ""}" data-adm-pstatus="active">Активные (${activeCount})</button>
                    <button type="button" class="filter-pill ${ui.adm.prodStatus === "archived" ? "is-active" : ""}" data-adm-pstatus="archived">Архив (${archCount})</button>
                </div>
            </div>

            ${
                filtered.length
                    ? `<div class="nds-table-wrap">
                        <table class="nds-table">
                            <thead>
                                <tr>
                                    <th>Товар</th>
                                    <th>Категория</th>
                                    <th>Цена</th>
                                    <th>Гарантия</th>
                                    <th>Статус</th>
                                    <th>Действия</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered
                                    .map((p) => {
                                        const meta = window.getProductMeta(p);
                                        return `
                                            <tr>
                                                <td>
                                                    <div class="nds-table-prod">
                                                        <img class="nds-table-thumb" src="${esc(meta.image)}" alt="${esc(p.name)}">
                                                        <div>
                                                            <div style="font-weight: 500;">${esc(p.name)}</div>
                                                            <div class="mono" style="font-size: 12px; color: var(--ink-muted);">${esc(p.id)}</div>
                                                        </div>
                                                    </div>
                                                </td>
                                                <td>${esc(p.category)}</td>
                                                <td class="mono" style="white-space: nowrap;">${fmtPrice(p.price)}</td>
                                                <td style="white-space: nowrap;">${p.warranty_months} мес.</td>
                                                <td>
                                                    <span class="status-pill ${p.is_active ? "status-pill--ok" : "status-pill--expired"}">
                                                        ${p.is_active ? "Активен" : "Архив"}
                                                    </span>
                                                </td>
                                                <td>
                                                    <div class="table-actions">
                                                        <button type="button" class="btn btn-outline btn-sm" data-adm-edit="${esc(p.id)}">Изменить</button>
                                                        ${
                                                            p.is_active
                                                                ? `<button type="button" class="btn btn-danger-outline btn-sm" data-adm-del="${esc(p.id)}">В архив</button>`
                                                                : `<button type="button" class="btn btn-outline btn-sm" data-adm-restore="${esc(p.id)}">Восстановить</button>`
                                                        }
                                                    </div>
                                                </td>
                                            </tr>
                                        `;
                                    })
                                    .join("")}
                            </tbody>
                        </table>
                    </div>`
                    : `<div class="empty-box"><h3>Товары не найдены</h3><p>Попробуйте изменить параметры фильтрации.</p></div>`
            }
        `;

        if (animate) animateWorkspaceSwitch(main);

        bindCustomSelect(main, "adm-prod-cat-select", (val) => {
            ui.adm.prodCategory = val;
            drawAdminProducts(main, products, seq, false);
        });

        const searchEl = document.getElementById("adm-prod-search");
        if (searchEl) {
            searchEl.oninput = () => {
                ui.adm.prodSearch = searchEl.value;
                drawAdminProducts(main, products, seq, false);
                const next = document.getElementById("adm-prod-search");
                if (next) {
                    next.focus();
                    next.setSelectionRange(next.value.length, next.value.length);
                }
            };
        }

        for (const btn of main.querySelectorAll("[data-adm-pstatus]")) {
            btn.onclick = () => {
                ui.adm.prodStatus = btn.dataset.admPstatus;
                drawAdminProducts(main, products, seq, false);
            };
        }

        const reloadAll = async () => {
            await ensureProducts(true).catch(() => {});
            ui.adm.cache.products = null;
            await renderAdminProducts(main, seq, false);
            refreshAdminSummaryMetrics(seq);
        };

        const addBtn = document.getElementById("adm-add-prod-btn");
        if (addBtn) {
            addBtn.onclick = () => openAdminProductModal(null, categories, reloadAll);
        }

        for (const btn of main.querySelectorAll("[data-adm-edit]")) {
            const prod = products.find((x) => x.id === btn.dataset.admEdit);
            btn.onclick = () => openAdminProductModal(prod, categories, reloadAll);
        }

        for (const btn of main.querySelectorAll("[data-adm-del]")) {
            btn.onclick = async () => {
                btn.disabled = true;
                try {
                    await apiFetch(`/api/v1/products/${encodeURIComponent(btn.dataset.admDel)}`, { method: "DELETE" });
                    showToast("Товар переведён в архив");
                    await reloadAll();
                } catch (err) {
                    showToast(err.message, "error");
                    btn.disabled = false;
                }
            };
        }

        for (const btn of main.querySelectorAll("[data-adm-restore]")) {
            btn.onclick = async () => {
                btn.disabled = true;
                try {
                    await apiFetch(`/api/v1/products/${encodeURIComponent(btn.dataset.admRestore)}`, {
                        method: "PUT",
                        body: JSON.stringify({ is_active: true }),
                    });
                    showToast("Товар восстановлен");
                    await reloadAll();
                } catch (err) {
                    showToast(err.message, "error");
                    btn.disabled = false;
                }
            };
        }
    }

    function openAdminProductModal(product, existingCategories, onSaved) {
        const isEdit = Boolean(product);
        const catList = getOrderedCategories().length ? getOrderedCategories() : existingCategories;
        const initialMeta = product ? window.getProductMeta(product) : null;
        let currentImageUrl = product?.image_url || "";
        let pendingFile = null; // { filename, dataUrl }
        let clearedImage = false;

        openModal(`
            <div class="modal-head">
                <h2 class="modal-title">${isEdit ? "Редактировать товар" : "Новый товар"}</h2>
                <button type="button" class="icon-btn" id="apm-close" aria-label="Закрыть">${ICONS.close}</button>
            </div>

            <form id="apm-form" class="form-stack">
                <div class="field">
                    <label>Фотография товара</label>
                    <div class="upload-field-wrap" id="apm-upload-wrap">
                        <div class="upload-preview-box ${initialMeta ? "" : "is-empty"}" id="apm-preview-box">
                            ${
                                initialMeta
                                    ? `<img src="${esc(initialMeta.image)}" alt="" id="apm-preview-img">`
                                    : `<span class="upload-preview-placeholder">Нет фото</span>`
                            }
                        </div>
                        <div class="upload-controls">
                            <label class="upload-dropzone" id="apm-dropzone" for="apm-image-file">
                                <span id="apm-file-label">Выберите файл или перетащите сюда</span>
                                <span class="upload-hint">JPG, PNG, WebP до 5 МБ</span>
                                <input type="file" id="apm-image-file" accept="image/jpeg,image/png,image/webp,image/gif" class="hidden">
                            </label>
                            <button type="button" class="btn btn-outline btn-sm ${currentImageUrl ? "" : "hidden"}" id="apm-clear-img">Убрать фото</button>
                        </div>
                    </div>
                </div>
                ${
                    !isEdit
                        ? `
                    <div class="field">
                        <label for="apm-id">ID товара (необязательно, до 8 символов)</label>
                        <input class="input-clean mono" type="text" id="apm-id" maxlength="8" placeholder="PROD0033">
                    </div>
                `
                        : ""
                }
                <div class="field">
                    <label for="apm-name">Наименование</label>
                    <input class="input-clean" type="text" id="apm-name" required maxlength="500" value="${esc(product ? product.name : "")}">
                </div>
                <div class="field">
                    <label for="apm-category">Категория</label>
                    <input class="input-clean" type="text" id="apm-category" required maxlength="100" value="${esc(product ? product.category : "")}" placeholder="Выберите ниже или введите новую">
                    <div class="preset-chips">
                        ${catList
                            .slice(0, 8)
                            .map((c) => `<button type="button" class="preset-chip ${product && product.category === c ? "is-active" : ""}" data-apm-cat="${esc(c)}">${esc(c)}</button>`)
                            .join("")}
                    </div>
                </div>
                <div class="admin-modal-row">
                    <div class="field">
                        <label for="apm-price">Цена (₽)</label>
                        <input class="input-clean" type="number" step="0.01" min="0.01" id="apm-price" required value="${esc(product ? product.price : "")}">
                    </div>
                    <div class="field">
                        <label for="apm-warranty">Гарантия (мес.)</label>
                        <input class="input-clean" type="number" min="1" max="120" id="apm-warranty" required value="${esc(product ? product.warranty_months : 12)}">
                    </div>
                </div>
                <div id="apm-err"></div>
                <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 6px;">
                    <button type="button" class="btn btn-outline" id="apm-cancel">Отмена</button>
                    <button type="submit" class="btn btn-primary" id="apm-submit">${isEdit ? "Сохранить" : "Добавить"}</button>
                </div>
            </form>
        `);

        document.getElementById("apm-close").onclick = closeModal;
        document.getElementById("apm-cancel").onclick = closeModal;

        const fileInput = document.getElementById("apm-image-file");
        const dropzone = document.getElementById("apm-dropzone");
        const previewBox = document.getElementById("apm-preview-box");
        const fileLabel = document.getElementById("apm-file-label");
        const clearImgBtn = document.getElementById("apm-clear-img");
        const errBoxEl = document.getElementById("apm-err");

        function handlePickedFile(file) {
            if (!file) return;
            errBoxEl.innerHTML = "";
            if (!/^image\/(jpeg|png|webp|gif)$/.test(file.type)) {
                errBoxEl.innerHTML = `<div class="notice-error">Поддерживаются только изображения JPG, PNG, WebP или GIF.</div>`;
                return;
            }
            if (file.size > 5 * 1024 * 1024) {
                errBoxEl.innerHTML = `<div class="notice-error">Размер изображения не должен превышать 5 МБ.</div>`;
                return;
            }
            const reader = new FileReader();
            reader.onload = () => {
                const dataUrl = String(reader.result || "");
                pendingFile = { filename: file.name, dataUrl };
                clearedImage = false;
                previewBox.classList.remove("is-empty");
                previewBox.innerHTML = `<img src="${esc(dataUrl)}" alt="">`;
                fileLabel.textContent = file.name;
                clearImgBtn.classList.remove("hidden");
            };
            reader.readAsDataURL(file);
        }

        fileInput.onchange = () => handlePickedFile(fileInput.files?.[0]);

        dropzone.addEventListener("dragover", (e) => {
            e.preventDefault();
            dropzone.classList.add("is-dragover");
        });
        dropzone.addEventListener("dragleave", () => dropzone.classList.remove("is-dragover"));
        dropzone.addEventListener("drop", (e) => {
            e.preventDefault();
            dropzone.classList.remove("is-dragover");
            handlePickedFile(e.dataTransfer?.files?.[0]);
        });

        clearImgBtn.onclick = () => {
            pendingFile = null;
            currentImageUrl = "";
            clearedImage = true;
            fileInput.value = "";
            fileLabel.textContent = "Выберите файл или перетащите сюда";
            previewBox.classList.add("is-empty");
            previewBox.innerHTML = `<span class="upload-preview-placeholder">Нет фото</span>`;
            clearImgBtn.classList.add("hidden");
        };

        const catInput = document.getElementById("apm-category");
        const catChips = Array.from(document.querySelectorAll("[data-apm-cat]"));
        for (const chip of catChips) {
            chip.onclick = () => {
                catInput.value = chip.dataset.apmCat;
                catChips.forEach((c) => c.classList.toggle("is-active", c.dataset.apmCat === catInput.value));
            };
        }

        document.getElementById("apm-form").onsubmit = async (e) => {
            e.preventDefault();
            const errBox = document.getElementById("apm-err");
            const submitBtn = document.getElementById("apm-submit");
            errBox.innerHTML = "";

            submitBtn.disabled = true;
            submitBtn.textContent = pendingFile ? "Загружаем фото..." : "Сохраняем...";

            try {
                let finalImageUrl = currentImageUrl;
                if (pendingFile) {
                    const uploaded = await apiFetch("/api/v1/products/upload-image", {
                        method: "POST",
                        body: JSON.stringify({
                            filename: pendingFile.filename,
                            data_url: pendingFile.dataUrl,
                        }),
                    });
                    finalImageUrl = uploaded.image_url;
                }

                submitBtn.textContent = "Сохраняем...";
                const payload = {
                    name: document.getElementById("apm-name").value.trim(),
                    category: catInput.value.trim(),
                    price: Number(document.getElementById("apm-price").value),
                    warranty_months: Number(document.getElementById("apm-warranty").value),
                };
                if (pendingFile || clearedImage || (!isEdit && finalImageUrl)) {
                    payload.image_url = finalImageUrl || "";
                }
                if (!isEdit) {
                    const customId = document.getElementById("apm-id").value.trim();
                    if (customId) payload.id = customId;
                }

                if (isEdit) {
                    await apiFetch(`/api/v1/products/${encodeURIComponent(product.id)}`, {
                        method: "PUT",
                        body: JSON.stringify(payload),
                    });
                    showToast("Товар обновлён");
                } else {
                    await apiFetch("/api/v1/products", {
                        method: "POST",
                        body: JSON.stringify(payload),
                    });
                    showToast("Товар добавлен в каталог");
                }
                closeModal();
                await onSaved();
            } catch (err) {
                errBox.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
                submitBtn.disabled = false;
                submitBtn.textContent = isEdit ? "Сохранить" : "Добавить";
            }
        };
    }

    async function renderAdminCells(main, seq, animate = false) {
        if (!ui.adm.cache.cells) {
            main.innerHTML = `<div class="ws-loading">Загрузка справочника ячеек...</div>`;
        } else {
            drawAdminCells(main, ui.adm.cache.cells, ui.adm.cache.requests || [], seq, animate);
        }

        try {
            const [cells, requests] = await Promise.all([
                apiFetch("/api/v1/cells"),
                apiFetch("/api/v1/requests").catch(() => []),
            ]);
            if (seq !== getRouteSeq()) return;
            ui.adm.cache.cells = cells;
            ui.adm.cache.requests = requests;
            setMetric("adm-m-cells", cells.length);
            setMetric("adm-nav-cells", cells.length);
            drawAdminCells(main, cells, requests, seq, false);
        } catch (err) {
            if (seq !== getRouteSeq()) return;
            main.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
        }
    }

    function drawAdminCells(main, cells, requests, seq, animate = false) {
        const freeCount = cells.filter((c) => c.status === "FREE").length;

        main.innerHTML = `
            <div class="profile-main-head">
                <h1 class="profile-main-title">Ячейки постамата</h1>
                <form id="adm-add-cell-form" class="admin-inline-form">
                    <input class="input-clean mono" type="text" id="adm-new-cell-code" required maxlength="20" placeholder="Код, напр. C-301" aria-label="Код новой ячейки">
                    <button type="submit" class="btn btn-primary btn-sm">Добавить</button>
                </form>
            </div>

            <div class="kpi-strip" style="margin-bottom: 20px;">
                <div class="kpi-card kpi-card--lead">
                    <div class="kpi-card-label">Всего ячеек</div>
                    <div class="kpi-card-val">${cells.length}</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-card-label">Свободно</div>
                    <div class="kpi-card-val">${freeCount}</div>
                </div>
                <div class="kpi-card">
                    <div class="kpi-card-label">Занято</div>
                    <div class="kpi-card-val">${cells.length - freeCount}</div>
                </div>
            </div>

            ${
                cells.length
                    ? `<div class="locker-grid">
                        ${cells
                            .map((c) => {
                                const isFree = c.status === "FREE";
                                return `
                                    <div class="locker-tile ${isFree ? "locker-tile--free" : "locker-tile--occupied"}">
                                        <div class="locker-tile-head">
                                            <span class="locker-tile-code mono">${esc(c.code)}</span>
                                            <span class="status-pill ${isFree ? "status-pill--ok" : "status-pill--warn"}">${isFree ? "Свободна" : "Занята"}</span>
                                        </div>
                                        <div class="locker-tile-meta">
                                            ${
                                                c.request_id
                                                    ? `<a href="#/service/request/${esc(c.request_id)}" class="locker-req-link">Заявка № ${esc(c.request_id)}</a>`
                                                    : `<span style="color: var(--ink-muted);">ID: <span class="mono">${esc(c.id)}</span></span>`
                                            }
                                        </div>
                                        <div style="margin-top: 10px;">
                                            <button type="button" class="btn btn-danger-outline btn-sm btn-full" data-adm-del-cell="${esc(c.code)}" ${isFree ? "" : "disabled"}>
                                                Удалить
                                            </button>
                                        </div>
                                    </div>
                                `;
                            })
                            .join("")}
                    </div>`
                    : `<div class="empty-box"><h3>Ячеек пока нет</h3><p>Добавьте первую ячейку постамата в форме выше.</p></div>`
            }
        `;

        if (animate) animateWorkspaceSwitch(main);

        document.getElementById("adm-add-cell-form").onsubmit = async (e) => {
            e.preventDefault();
            const input = document.getElementById("adm-new-cell-code");
            const code = input.value.trim();
            if (!code) return;
            try {
                await apiFetch("/api/v1/cells", {
                    method: "POST",
                    body: JSON.stringify({ code }),
                });
                showToast(`Ячейка ${code} добавлена`);
                ui.adm.cache.cells = null;
                await renderAdminCells(main, seq, false);
                refreshAdminSummaryMetrics(seq);
            } catch (err) {
                showToast(err.message, "error");
            }
        };

        for (const btn of main.querySelectorAll("[data-adm-del-cell]")) {
            btn.onclick = async () => {
                const code = btn.dataset.admDelCell;
                btn.disabled = true;
                try {
                    await apiFetch(`/api/v1/cells/${encodeURIComponent(code)}`, { method: "DELETE" });
                    showToast(`Ячейка ${code} удалена`);
                    ui.adm.cache.cells = null;
                    await renderAdminCells(main, seq, false);
                    refreshAdminSummaryMetrics(seq);
                } catch (err) {
                    showToast(err.message, "error");
                    btn.disabled = false;
                }
            };
        }
    }

    async function renderAdminAudit(main, seq, animate = false) {
        if (!ui.adm.cache.audit) {
            main.innerHTML = `<div class="ws-loading">Загрузка протокола изменений...</div>`;
        } else {
            drawAdminAudit(main, ui.adm.cache.audit, seq, animate);
        }

        try {
            const [catAudit, lockAudit] = await Promise.all([
                apiFetch("/api/v1/audit/catalog").catch(() => []),
                apiFetch("/api/v1/audit/lockers").catch(() => []),
            ]);
            if (seq !== getRouteSeq()) return;

            const combined = [
                ...catAudit.map((x) => ({ ...x, source: "catalog-service" })),
                ...lockAudit.map((x) => ({ ...x, source: "locker-service" })),
            ].sort((a, b) => String(b.changed_at).localeCompare(String(a.changed_at)));

            ui.adm.cache.audit = combined;
            setMetric("adm-m-audit", combined.length);
            setMetric("adm-nav-audit", combined.length);
            drawAdminAudit(main, combined, seq, false);
        } catch (err) {
            if (seq !== getRouteSeq()) return;
            main.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
        }
    }

    function drawAdminAudit(main, entries, seq, animate = false) {
        const filtered = entries.filter((a) => {
            if (ui.adm.auditService !== "all" && a.source !== ui.adm.auditService) return false;
            return true;
        });

        main.innerHTML = `
            <div class="profile-main-head">
                <h1 class="profile-main-title">Протокол изменений</h1>
                <button type="button" class="btn btn-outline btn-sm" id="adm-audit-refresh">Обновить</button>
            </div>

            <div class="profile-filter-pills" style="margin-bottom: 18px;">
                <button type="button" class="filter-pill ${ui.adm.auditService === "all" ? "is-active" : ""}" data-audit-svc="all">Все (${entries.length})</button>
                <button type="button" class="filter-pill ${ui.adm.auditService === "catalog-service" ? "is-active" : ""}" data-audit-svc="catalog-service">catalog-service</button>
                <button type="button" class="filter-pill ${ui.adm.auditService === "locker-service" ? "is-active" : ""}" data-audit-svc="locker-service">locker-service</button>
            </div>

            ${
                filtered.length
                    ? `<div class="nds-table-wrap">
                        <table class="nds-table">
                            <thead>
                                <tr>
                                    <th>Дата</th>
                                    <th>Сервис</th>
                                    <th>Объект</th>
                                    <th>Действие</th>
                                    <th>Было</th>
                                    <th>Стало</th>
                                    <th>Пользователь</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${filtered
                                    .map(
                                        (a) => `
                                    <tr>
                                        <td style="white-space: nowrap;">${fmtDateTime(a.changed_at)}</td>
                                        <td class="mono">${esc(a.source)}</td>
                                        <td>${esc(a.entity)} <span class="mono" style="color: var(--ink-muted);">${esc(a.entity_id)}</span></td>
                                        <td><span class="status-pill">${esc(a.action)}</span></td>
                                        <td class="log-msg-cell">${esc(a.old_value || "-")}</td>
                                        <td class="log-msg-cell">${esc(a.new_value || "-")}</td>
                                        <td class="mono">${esc(a.changed_by || "SYSTEM")}</td>
                                    </tr>
                                `
                                    )
                                    .join("")}
                            </tbody>
                        </table>
                    </div>`
                    : `<div class="empty-box"><h3>Записей протокола нет</h3><p>Изменения товаров и ячеек появятся здесь автоматически.</p></div>`
            }
        `;

        if (animate) animateWorkspaceSwitch(main);

        for (const btn of main.querySelectorAll("[data-audit-svc]")) {
            btn.onclick = () => {
                ui.adm.auditService = btn.dataset.auditSvc;
                drawAdminAudit(main, entries, seq, false);
            };
        }

        const refBtn = document.getElementById("adm-audit-refresh");
        if (refBtn) {
            refBtn.onclick = () => {
                ui.adm.cache.audit = null;
                renderAdminAudit(main, seq, false);
            };
        }
    }

    async function renderAdminLogs(main, seq, animate = false) {
        main.innerHTML = `<div class="ws-loading">Загрузка системных логов...</div>`;
        try {
            const qs = new URLSearchParams({ limit: "150" });
            if (ui.adm.logService) qs.set("service", ui.adm.logService);
            if (ui.adm.logLevel) qs.set("level", ui.adm.logLevel);
            const data = await apiFetch(`/api/v1/logs?${qs.toString()}`);
            if (seq !== getRouteSeq()) return;

            drawAdminLogs(main, data.entries || [], seq, animate);
        } catch (err) {
            if (seq !== getRouteSeq()) return;
            main.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
        }
    }

    function drawAdminLogs(main, entries, seq, animate = false) {
        const svcOptions = [
            { value: "", label: "Все сервисы" },
            ...["gateway", "users-service", "catalog-service", "request-service", "locker-service", "stats-service"].map((s) => ({
                value: s,
                label: s,
            })),
        ];

        const lvlOptions = [
            { value: "", label: "Все уровни" },
            { value: "INFO", label: "INFO" },
            { value: "WARNING", label: "WARNING" },
            { value: "ERROR", label: "ERROR" },
        ];

        main.innerHTML = `
            <div class="profile-main-head">
                <h1 class="profile-main-title">Системные логи</h1>
                <button type="button" class="btn btn-outline btn-sm" id="adm-logs-refresh">Обновить</button>
            </div>

            <div class="workspace-toolbar">
                <div class="workspace-toolbar-row">
                    <div style="min-width: 220px;">
                        ${renderCustomSelect({
                            id: "adm-log-svc-select",
                            options: svcOptions,
                            value: ui.adm.logService,
                            ariaLabel: "Фильтр по сервису",
                            extraClass: "nds-select--full",
                        })}
                    </div>
                    <div style="min-width: 180px;">
                        ${renderCustomSelect({
                            id: "adm-log-lvl-select",
                            options: lvlOptions,
                            value: ui.adm.logLevel,
                            ariaLabel: "Фильтр по уровню",
                            extraClass: "nds-select--full",
                        })}
                    </div>
                    <span style="font-size: 13.5px; color: var(--ink-muted); margin-left: auto;">Показано записей: ${entries.length}</span>
                </div>
            </div>

            ${
                entries.length
                    ? `<div class="nds-table-wrap">
                        <table class="nds-table">
                            <thead>
                                <tr>
                                    <th>Время</th>
                                    <th>Сервис</th>
                                    <th>Уровень</th>
                                    <th>Сообщение</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${entries
                                    .map((e) => {
                                        const lvlCls =
                                            e.level === "ERROR"
                                                ? "status-pill--expired"
                                                : e.level === "WARNING"
                                                  ? "status-pill--warn"
                                                  : "status-pill--ok";
                                        return `
                                            <tr>
                                                <td class="mono" style="white-space: nowrap; font-size: 12.5px;">${esc(e.timestamp || "-")}</td>
                                                <td class="mono" style="white-space: nowrap;">${esc(e.service)}</td>
                                                <td><span class="status-pill ${lvlCls}">${esc(e.level)}</span></td>
                                                <td class="log-msg-cell">${esc(e.message)}</td>
                                            </tr>
                                        `;
                                    })
                                    .join("")}
                            </tbody>
                        </table>
                    </div>`
                    : `<div class="empty-box"><h3>Логи не найдены</h3><p>По выбранному фильтру записей нет.</p></div>`
            }
        `;

        if (animate) animateWorkspaceSwitch(main);

        bindCustomSelect(main, "adm-log-svc-select", (val) => {
            ui.adm.logService = val;
            renderAdminLogs(main, seq, false);
        });

        bindCustomSelect(main, "adm-log-lvl-select", (val) => {
            ui.adm.logLevel = val;
            renderAdminLogs(main, seq, false);
        });

        const refBtn = document.getElementById("adm-logs-refresh");
        if (refBtn) {
            refBtn.onclick = () => renderAdminLogs(main, seq, false);
        }
    }

    return {
        resetState,
        renderEmployee,
        renderManager,
        renderAdmin,
    };
};
