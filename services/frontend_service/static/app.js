(function () {
    const GATEWAY_URL = (window.APP_CONFIG && window.APP_CONFIG.gatewayUrl) || "http://127.0.0.1:8000";

    const state = {
        token: localStorage.getItem("nds_token") || localStorage.getItem("ew_token") || "",
        user: JSON.parse(localStorage.getItem("nds_user") || localStorage.getItem("ew_user") || "null"),
        cart: JSON.parse(localStorage.getItem("nds_cart") || "[]"),
        products: [],
        productsLoaded: false,
        cleanupHomeEffects: null,
        profileCache: { userId: null, purchases: null, requests: null, purchaseFilter: "all" },
        catalogSidebarOpen: false,
    };

    const ICONS = {
        close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" aria-hidden="true"><line x1="6" y1="6" x2="18" y2="18" /><line x1="18" y1="6" x2="6" y2="18" /></svg>`,
        minus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="5" y1="12" x2="19" y2="12" /></svg>`,
        plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>`,
        chevron: `<svg class="nds-select-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9" /></svg>`,
        check: `<svg class="nds-select-check" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>`,
        tickSmall: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12" /></svg>`,
        copy: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>`,
        sliders: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="width:16px;height:16px;"><line x1="4" y1="6" x2="20" y2="6" /><line x1="4" y1="12" x2="20" y2="12" /><line x1="4" y1="18" x2="20" y2="18" /><circle cx="8" cy="6" r="2" fill="currentColor" /><circle cx="16" cy="12" r="2" fill="currentColor" /><circle cx="10" cy="18" r="2" fill="currentColor" /></svg>`,
        eye: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z" /><circle cx="12" cy="12" r="3" /></svg>`,
        eyeOff: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17.94 17.94A10.94 10.94 0 0 1 12 19c-6.5 0-10-7-10-7a21.8 21.8 0 0 1 5.06-5.94" /><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c6.5 0 10 7 10 7a21.8 21.8 0 0 1-3.17 4.49" /><line x1="1" y1="1" x2="23" y2="23" /></svg>`,
        download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></svg>`,
        refresh: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="23 4 23 10 17 10" /><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10" /></svg>`,
        edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>`,
        trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6" /><path d="M14 11v6" /><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" /></svg>`,
        lock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></svg>`,
    };

    const ROLE_LABELS = {
        CLIENT: "Покупатель",
        EMPLOYEE: "Сотрудник сервиса",
        MANAGER: "Руководитель",
        ADMIN: "Администратор",
    };

    const ROLE_SHORT_LABELS = {
        EMPLOYEE: "Сотрудник",
        MANAGER: "Руководитель",
        ADMIN: "Админ",
    };

    const NEXT_STATUS_MAP = {
        "принят": "товар принят в сервис",
        "товар принят в сервис": "товар на обслуживании",
        "товар на обслуживании": "товар обслужен",
        "товар обслужен": "товар выдан покупателю",
        "товар выдан покупателю": null,
    };

    function getRoleHome(role) {
        if (role === "EMPLOYEE") return "#/service";
        if (role === "MANAGER") return "#/analytics";
        if (role === "ADMIN") return "#/admin";
        return "#/profile";
    }

    let cabinets = null;

    const CATEGORY_ORDER = [
        "Видеокарты",
        "Процессоры",
        "Мониторы",
        "Периферия",
        "Накопители",
        "Ноутбуки",
        "Смартфоны",
        "Аудио",
        "Телевизоры",
        "Бытовая техника",
        "Техника для кухни",
        "Климат и дом",
    ];

    function getOrderedCategories() {
        const present = [...new Set(state.products.map((p) => p.category))];
        return [
            ...CATEGORY_ORDER.filter((c) => present.includes(c)),
            ...present.filter((c) => !CATEGORY_ORDER.includes(c)),
        ];
    }

    function pluralizeGoods(count) {
        const n = Math.abs(count) % 100;
        const n1 = n % 10;
        if (n > 10 && n < 20) return `${count} товаров`;
        if (n1 > 1 && n1 < 5) return `${count} товара`;
        if (n1 === 1) return `${count} товар`;
        return `${count} товаров`;
    }

    // кастомный select

    function renderCustomSelect({ id, options, value, ariaLabel, extraClass = "" }) {
        const selected = options.find((o) => o.value === value) || options[0];
        return `
            <div class="nds-select ${esc(extraClass)}" id="${esc(id)}" data-value="${esc(selected.value)}">
                <button
                    type="button"
                    class="nds-select-trigger"
                    role="combobox"
                    aria-haspopup="listbox"
                    aria-expanded="false"
                    aria-label="${esc(ariaLabel || "Выбрать значение")}"
                >
                    <span class="nds-select-label">${esc(selected.label)}</span>
                    ${ICONS.chevron}
                </button>
                <div class="nds-select-menu" role="listbox" tabindex="-1">
                    ${options
                        .map(
                            (o) => `
                        <button
                            type="button"
                            class="nds-select-option ${o.value === selected.value ? "is-selected" : ""}"
                            role="option"
                            aria-selected="${o.value === selected.value ? "true" : "false"}"
                            data-opt-value="${esc(o.value)}"
                        >
                            <span>${esc(o.label)}</span>
                            ${ICONS.check}
                        </button>
                    `
                        )
                        .join("")}
                </div>
            </div>
        `;
    }

    function bindCustomSelect(container, id, onChange) {
        const wrap = container.querySelector(`#${id}`);
        if (!wrap) return;
        const trigger = wrap.querySelector(".nds-select-trigger");
        const opts = Array.from(wrap.querySelectorAll(".nds-select-option"));
        let focusIdx = opts.findIndex((o) => o.classList.contains("is-selected"));

        function setOpen(open) {
            wrap.classList.toggle("is-open", open);
            trigger.setAttribute("aria-expanded", open ? "true" : "false");
            if (open) {
                focusIdx = Math.max(0, opts.findIndex((o) => o.classList.contains("is-selected")));
                updateFocusHighlight();
            } else {
                opts.forEach((o) => o.classList.remove("is-focused"));
            }
        }

        function updateFocusHighlight() {
            opts.forEach((o, i) => o.classList.toggle("is-focused", i === focusIdx));
        }

        function selectValue(val) {
            setOpen(false);
            if (val !== wrap.dataset.value) {
                wrap.dataset.value = val;
                onChange(val);
            }
        }

        trigger.onclick = (e) => {
            e.stopPropagation();
            const isOpen = wrap.classList.contains("is-open");
            document.querySelectorAll(".nds-select.is-open").forEach((el) => {
                if (el !== wrap) {
                    el.classList.remove("is-open");
                    el.querySelector(".nds-select-trigger")?.setAttribute("aria-expanded", "false");
                }
            });
            setOpen(!isOpen);
        };

        trigger.onkeydown = (e) => {
            const isOpen = wrap.classList.contains("is-open");
            if (e.key === "ArrowDown") {
                e.preventDefault();
                if (!isOpen) setOpen(true);
                else {
                    focusIdx = (focusIdx + 1) % opts.length;
                    updateFocusHighlight();
                }
            } else if (e.key === "ArrowUp") {
                e.preventDefault();
                if (!isOpen) setOpen(true);
                else {
                    focusIdx = (focusIdx - 1 + opts.length) % opts.length;
                    updateFocusHighlight();
                }
            } else if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                if (!isOpen) setOpen(true);
                else if (opts[focusIdx]) selectValue(opts[focusIdx].dataset.optValue);
            } else if (e.key === "Escape" && isOpen) {
                e.preventDefault();
                setOpen(false);
            }
        };

        opts.forEach((opt) => {
            opt.onclick = (e) => {
                e.stopPropagation();
                selectValue(opt.dataset.optValue);
            };
        });
    }

    document.addEventListener("click", (e) => {
        if (!e.target.closest(".nds-select")) {
            document.querySelectorAll(".nds-select.is-open").forEach((el) => {
                el.classList.remove("is-open");
                el.querySelector(".nds-select-trigger")?.setAttribute("aria-expanded", "false");
            });
        }
    });

    function indexById(list) {
        const map = {};
        for (const item of list || []) {
            map[item.id] = item;
        }
        return map;
    }

    function esc(value) {
        return String(value ?? "")
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;");
    }

    function fmtPrice(val) {
        return new Intl.NumberFormat("ru-RU").format(Math.round(Number(val || 0))) + " ₽";
    }

    function fmtDate(iso) {
        if (!iso) return "-";
        const d = new Date(iso);
        if (Number.isNaN(d.getTime())) return String(iso);
        return d.toLocaleDateString("ru-RU", {
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
        });
    }

    function fmtDateTime(iso) {
        if (!iso) return "-";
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

    let modalSeq = 0;
    let routeSeq = 0;
    let hasRenderedOnce = false;

    function syncOverlayLock() {
        const modalOpen = document.getElementById("modal-backdrop")?.classList.contains("is-open");
        const drawerOpen = document.getElementById("cart-drawer")?.classList.contains("is-open");
        document.body.classList.toggle("has-overlay", Boolean(modalOpen || drawerOpen));
    }

    function showToast(message, type = "info") {
        const box = document.getElementById("toast-container");
        const el = document.createElement("div");
        el.className = `toast ${type === "error" ? "toast--error" : ""}`;
        el.textContent = message;
        box.appendChild(el);
        setTimeout(() => el.classList.add("is-leaving"), 3100);
        setTimeout(() => el.remove(), 3350);
    }

    const modalBackdrop = document.getElementById("modal-backdrop");
    let modalDownOnBackdrop = false;

    function openModal(html) {
        modalSeq += 1;
        modalDownOnBackdrop = false;
        const box = document.getElementById("modal-box");
        box.innerHTML = html;
        modalBackdrop.setAttribute("aria-hidden", "false");
        requestAnimationFrame(() => {
            modalBackdrop.classList.add("is-open");
            syncOverlayLock();
        });
    }

    function closeModal() {
        const seq = ++modalSeq;
        modalDownOnBackdrop = false;
        const box = document.getElementById("modal-box");
        modalBackdrop.classList.remove("is-open");
        modalBackdrop.setAttribute("aria-hidden", "true");
        syncOverlayLock();
        setTimeout(() => {
            if (seq === modalSeq) box.innerHTML = "";
        }, 260);
    }

    modalBackdrop.addEventListener("pointerdown", (e) => {
        modalDownOnBackdrop = e.button === 0 && e.target === modalBackdrop;
    });

    modalBackdrop.addEventListener("pointerup", (e) => {
        if (modalDownOnBackdrop && e.target === modalBackdrop) {
            closeModal();
        }
        modalDownOnBackdrop = false;
    });

    modalBackdrop.addEventListener("pointercancel", () => {
        modalDownOnBackdrop = false;
    });

    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") {
            closeModal();
            closeCartDrawer();
            hideSearchDropdown();
        }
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
        if (resp.status === 204) return null;
        return resp.json();
    }

    async function ensureProducts(force = false) {
        if (state.productsLoaded && !force) return state.products;
        const data = await apiFetch("/api/v1/products");
        state.products = Array.isArray(data) ? data : [];
        state.productsLoaded = true;
        return state.products;
    }

    function saveSession(token, user) {
        state.token = token;
        state.user = user;
        state.profileCache = { userId: user?.id || null, purchases: null, requests: null, purchaseFilter: "all" };
        if (cabinets) cabinets.resetState();
        localStorage.setItem("nds_token", token);
        localStorage.setItem("nds_user", JSON.stringify(user));
        updateHeaderState();
    }

    function logout(notify = true) {
        state.token = "";
        state.user = null;
        state.profileCache = { userId: null, purchases: null, requests: null, purchaseFilter: "all" };
        if (cabinets) cabinets.resetState();
        localStorage.removeItem("nds_token");
        localStorage.removeItem("nds_user");
        localStorage.removeItem("ew_token");
        localStorage.removeItem("ew_user");
        updateHeaderState();
        if (notify) showToast("Вы вышли из аккаунта");
        renderRoute();
    }

    // корзина

    function saveCart() {
        localStorage.setItem("nds_cart", JSON.stringify(state.cart));
        updateHeaderState();
    }

    function getCartCount() {
        return state.cart.reduce((sum, item) => sum + item.qty, 0);
    }

    function addToCart(productId, qty = 1, openDrawer = false) {
        const existing = state.cart.find((i) => i.productId === productId);
        if (existing) {
            existing.qty += qty;
        } else {
            state.cart.push({ productId, qty });
        }
        saveCart();
        const prod = state.products.find((p) => p.id === productId);
        showToast(prod ? `${prod.name} добавлен в корзину` : "Товар добавлен в корзину");
        if (openDrawer) {
            openCartDrawer();
        } else if (document.getElementById("cart-drawer").classList.contains("is-open")) {
            renderCartDrawer();
        }
    }

    function updateCartQty(productId, delta) {
        const item = state.cart.find((i) => i.productId === productId);
        if (!item) return;
        item.qty += delta;
        if (item.qty <= 0) {
            state.cart = state.cart.filter((i) => i.productId !== productId);
        }
        saveCart();
        renderCartDrawer();
        if (parseRoute().path === "/cart") renderRoute();
    }

    function removeFromCart(productId) {
        state.cart = state.cart.filter((i) => i.productId !== productId);
        saveCart();
        renderCartDrawer();
        if (parseRoute().path === "/cart") renderRoute();
    }

    const drawerBackdrop = document.getElementById("cart-drawer-backdrop");
    let drawerDownOnBackdrop = false;

    function openCartDrawer() {
        const drawer = document.getElementById("cart-drawer");
        drawerDownOnBackdrop = false;
        renderCartDrawer();
        drawerBackdrop.setAttribute("aria-hidden", "false");
        drawer.setAttribute("aria-hidden", "false");
        requestAnimationFrame(() => {
            drawerBackdrop.classList.add("is-open");
            drawer.classList.add("is-open");
            syncOverlayLock();
        });
    }

    function closeCartDrawer() {
        const drawer = document.getElementById("cart-drawer");
        drawerDownOnBackdrop = false;
        drawerBackdrop.classList.remove("is-open");
        drawer.classList.remove("is-open");
        drawerBackdrop.setAttribute("aria-hidden", "true");
        drawer.setAttribute("aria-hidden", "true");
        syncOverlayLock();
    }

    document.getElementById("nav-cart-btn").onclick = openCartDrawer;
    document.getElementById("cart-drawer-close").onclick = closeCartDrawer;
    drawerBackdrop.addEventListener("pointerdown", (e) => {
        drawerDownOnBackdrop = e.button === 0 && e.target === drawerBackdrop;
    });
    drawerBackdrop.addEventListener("pointerup", (e) => {
        if (drawerDownOnBackdrop && e.target === drawerBackdrop) {
            closeCartDrawer();
        }
        drawerDownOnBackdrop = false;
    });
    drawerBackdrop.addEventListener("pointercancel", () => {
        drawerDownOnBackdrop = false;
    });

    function getCartDetailedItems() {
        const prodMap = indexById(state.products);
        return state.cart
            .map((item) => {
                const product = prodMap[item.productId];
                if (!product) return null;
                return {
                    ...item,
                    product,
                    meta: window.getProductMeta(product),
                    subtotal: product.price * item.qty,
                };
            })
            .filter(Boolean);
    }

    function renderCartDrawer() {
        const body = document.getElementById("cart-drawer-body");
        const footer = document.getElementById("cart-drawer-footer");
        const items = getCartDetailedItems();

        if (!items.length) {
            body.innerHTML = `
                <div class="empty-box" style="margin-top: 24px;">
                    <h3>Корзина пуста</h3>
                    <p>Добавьте товары из каталога, чтобы оформить заказ с гарантией.</p>
                    <a href="#/catalog" class="btn btn-primary btn-sm" id="drawer-go-catalog">Открыть каталог</a>
                </div>
            `;
            footer.innerHTML = "";
            const goBtn = document.getElementById("drawer-go-catalog");
            if (goBtn) goBtn.onclick = closeCartDrawer;
            return;
        }

        const total = items.reduce((s, i) => s + i.subtotal, 0);
        const totalQty = items.reduce((s, i) => s + i.qty, 0);

        body.innerHTML = items
            .map(
                (i) => `
            <div class="cart-item">
                <a href="#/product/${esc(i.product.id)}" class="cart-link-close">
                    <img class="cart-item-img" src="${esc(i.meta.image)}" alt="${esc(i.product.name)}">
                </a>
                <div class="cart-item-info">
                    <a href="#/product/${esc(i.product.id)}" class="cart-item-title cart-link-close">${esc(i.product.name)}</a>
                    <div class="cart-item-meta">${fmtPrice(i.product.price)} · Гарантия ${i.product.warranty_months} мес.</div>
                    <div class="cart-item-bottom">
                        <div class="qty-stepper qty-stepper--sm">
                            <button type="button" class="qty-btn" data-qty-dec="${esc(i.product.id)}" aria-label="Уменьшить количество">${ICONS.minus}</button>
                            <span class="qty-val">${i.qty}</span>
                            <button type="button" class="qty-btn" data-qty-inc="${esc(i.product.id)}" aria-label="Увеличить количество">${ICONS.plus}</button>
                        </div>
                        <button type="button" class="cart-remove-btn" data-cart-del="${esc(i.product.id)}">Удалить</button>
                    </div>
                </div>
            </div>
        `
            )
            .join("");

        footer.innerHTML = `
            <div class="cart-summary-row">
                <span class="cart-summary-label">Итого (${totalQty} шт.)</span>
                <span class="cart-summary-total">${fmtPrice(total)}</span>
            </div>
            <div class="form-stack" style="gap: 10px;">
                <button type="button" class="btn btn-primary btn-full" id="drawer-checkout-btn">Оформить заказ</button>
                <a href="#/cart" class="btn btn-outline btn-full" id="drawer-full-cart">Перейти в корзину</a>
            </div>
        `;

        for (const el of body.querySelectorAll(".cart-link-close")) {
            el.onclick = closeCartDrawer;
        }
        for (const btn of body.querySelectorAll("[data-qty-dec]")) {
            btn.onclick = () => updateCartQty(btn.dataset.qtyDec, -1);
        }
        for (const btn of body.querySelectorAll("[data-qty-inc]")) {
            btn.onclick = () => updateCartQty(btn.dataset.qtyInc, 1);
        }
        for (const btn of body.querySelectorAll("[data-cart-del]")) {
            btn.onclick = () => removeFromCart(btn.dataset.cartDel);
        }
        document.getElementById("drawer-full-cart").onclick = closeCartDrawer;
        document.getElementById("drawer-checkout-btn").onclick = () => checkoutCart();
    }

    async function checkoutCart() {
        const items = getCartDetailedItems();
        if (!items.length) return;

        if (!state.user) {
            closeCartDrawer();
            openQuickAuthModal(() => checkoutCart());
            return;
        }

        if (state.user.role !== "CLIENT" && state.user.role !== "ADMIN") {
            showToast("Оформление покупок доступно для учётной записи клиента", "error");
            return;
        }

        const btn = document.getElementById("drawer-checkout-btn") || document.getElementById("cart-page-checkout-btn");
        if (btn) {
            btn.disabled = true;
            btn.textContent = "Оформляем заказ...";
        }

        try {
            const createdPurchases = [];
            for (const item of items) {
                for (let n = 0; n < item.qty; n++) {
                    const p = await apiFetch("/api/v1/purchases", {
                        method: "POST",
                        body: JSON.stringify({ product_id: item.product.id }),
                    });
                    createdPurchases.push(p);
                }
            }

            state.cart = [];
            saveCart();
            state.profileCache.purchases = null;
            closeCartDrawer();

            openModal(`
                <div class="modal-head">
                    <h2 class="modal-title">Заказ оформлен</h2>
                    <button type="button" class="icon-btn" id="order-ok-close" aria-label="Закрыть">${ICONS.close}</button>
                </div>
                <p style="font-size: 15px; color: #444; line-height: 1.5; margin-bottom: 16px;">
                    Гарантийные талоны и серийные номера сохранены в истории покупок вашего профиля.
                </p>
                <div class="list-stack" style="gap: 10px; margin-bottom: 22px;">
                    ${createdPurchases
                        .map(
                            (p) => `
                        <div style="padding: 12px 14px; border: 1px solid var(--border-hairline); border-radius: 8px;">
                            <div style="font-size: 15px; font-weight: 500;">${esc(p.product_name || p.product_id)}</div>
                            <div style="font-size: 13px; color: var(--ink-muted); margin-top: 4px;">
                                Серийный номер: <span class="mono" style="color: #000;">${esc(p.serial_number)}</span> · Гарантия до ${fmtDate(p.warranty_until)}
                            </div>
                        </div>
                    `
                        )
                        .join("")}
                </div>
                <div style="display: flex; gap: 10px; flex-wrap: wrap;">
                    <a href="#/profile" class="btn btn-primary" id="order-go-profile">История покупок</a>
                    <button type="button" class="btn btn-outline" id="order-stay">Продолжить покупки</button>
                </div>
            `);

            document.getElementById("order-ok-close").onclick = closeModal;
            document.getElementById("order-stay").onclick = closeModal;
            document.getElementById("order-go-profile").onclick = () => closeModal();
            if (parseRoute().path === "/cart") renderRoute();
        } catch (err) {
            showToast(err.message, "error");
            if (btn) {
                btn.disabled = false;
                btn.textContent = "Оформить заказ";
            }
        }
    }

    function openQuickAuthModal(onSuccess) {
        openModal(`
            <div class="modal-head">
                <h2 class="modal-title">Войдите для оформления</h2>
                <button type="button" class="icon-btn" id="qauth-close" aria-label="Закрыть">${ICONS.close}</button>
            </div>
            <p style="font-size: 14.5px; color: var(--ink-muted); margin-bottom: 18px; line-height: 1.45;">
                Покупки привязываются к вашему профилю, чтобы вы могли отслеживать гарантию и оформлять возврат.
            </p>
            <div class="form-stack">
                <button type="button" class="btn btn-primary btn-full" id="qauth-demo">Войти как тестовый клиент (client@example.com)</button>
                <a href="#/auth" class="btn btn-outline btn-full" id="qauth-full">Войти по почте или зарегистрироваться</a>
                <div id="qauth-err"></div>
            </div>
        `);

        document.getElementById("qauth-close").onclick = closeModal;
        document.getElementById("qauth-full").onclick = closeModal;
        document.getElementById("qauth-demo").onclick = async () => {
            const btn = document.getElementById("qauth-demo");
            btn.disabled = true;
            try {
                const data = await apiFetch("/api/v1/auth/login", {
                    method: "POST",
                    body: JSON.stringify({ email: "client@example.com", password: "client123" }),
                });
                saveSession(data.access_token, data.user);
                closeModal();
                showToast(`Вход выполнен: ${data.user.full_name}`);
                if (typeof onSuccess === "function") onSuccess();
            } catch (err) {
                document.getElementById("qauth-err").innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
                btn.disabled = false;
            }
        };
    }

    function getHeaderNavItems(role) {
        if (role === "EMPLOYEE") {
            return [
                { href: "#/service", label: "Очередь заявок", nav: "service" },
                { href: "#/service/cells", label: "Постамат", nav: "service-cells" },
                { href: "#/catalog", label: "Каталог", nav: "catalog" },
            ];
        }
        if (role === "MANAGER") {
            return [
                { href: "#/analytics", label: "Аналитика", nav: "analytics" },
                { href: "#/service", label: "Очередь заявок", nav: "service" },
                { href: "#/catalog", label: "Каталог", nav: "catalog" },
            ];
        }
        if (role === "ADMIN") {
            return [
                { href: "#/admin", label: "Администрирование", nav: "admin" },
                { href: "#/service", label: "Очередь", nav: "service" },
                { href: "#/analytics", label: "Аналитика", nav: "analytics" },
                { href: "#/catalog", label: "Каталог", nav: "catalog" },
            ];
        }
        return [
            { href: "#/catalog", label: "Каталог", nav: "catalog" },
            { href: "#/categories", label: "Категории", nav: "categories" },
            { href: "#/profile/returns", label: "Гарантия", nav: "returns" },
        ];
    }

    function updateHeaderState() {
        const role = state.user?.role || null;
        const isStaff = role === "EMPLOYEE" || role === "MANAGER" || role === "ADMIN";

        const mainNav = document.getElementById("main-nav");
        if (mainNav) {
            mainNav.innerHTML = getHeaderNavItems(role)
                .map((item) => `<a href="${item.href}" class="nav-link" data-nav="${item.nav}">${esc(item.label)}</a>`)
                .join("");
        }

        const promoBar = document.getElementById("promo-bar");
        const promoBarText = document.getElementById("promo-bar-text");
        if (promoBar && promoBarText) {
            if (isStaff) {
                promoBar.setAttribute("href", "#/auth");
                promoBarText.textContent = `${ROLE_LABELS[role]}: сменить учётную запись`;
            } else {
                promoBar.setAttribute("href", "#/profile");
                promoBarText.textContent = "Официальная гарантия до 36 мес. и выдача из постамата 24/7";
            }
        }

        const cartBtn = document.getElementById("nav-cart-btn");
        if (cartBtn) {
            const hideCart = role === "EMPLOYEE" || role === "MANAGER";
            cartBtn.classList.toggle("hidden", hideCart);
        }

        const badge = document.getElementById("cart-count-badge");
        const count = getCartCount();
        if (count > 0) {
            badge.textContent = String(count);
            badge.classList.remove("hidden");
        } else {
            badge.classList.add("hidden");
        }

        const profileBtn = document.getElementById("nav-profile-btn");
        if (profileBtn) {
            profileBtn.setAttribute("href", state.user ? getRoleHome(role) : "#/profile");
        }

        const userTag = document.getElementById("nav-user-tag");
        const rolePill = document.getElementById("nav-role-pill");
        if (state.user) {
            const parts = String(state.user.full_name || "").trim().split(/\s+/).filter(Boolean);
            const firstName =
                role === "ADMIN" && parts[0] === "Администратор"
                    ? "Админ"
                    : parts[1] || parts[0] || "Профиль";
            const shortRole = ROLE_SHORT_LABELS[role] || "";
            if (shortRole && firstName.toLowerCase() === shortRole.toLowerCase()) {
                userTag.classList.add("hidden");
            } else {
                userTag.textContent = firstName;
                userTag.classList.remove("hidden");
            }
            if (rolePill) {
                if (shortRole) {
                    rolePill.textContent = shortRole;
                    rolePill.classList.remove("hidden");
                } else {
                    rolePill.classList.add("hidden");
                }
            }
        } else {
            userTag.classList.add("hidden");
            if (rolePill) rolePill.classList.add("hidden");
        }

        highlightNav(parseRoute().path);
    }

    window.addEventListener(
        "scroll",
        () => {
            const nav = document.getElementById("site-nav");
            if (nav) nav.classList.toggle("is-scrolled", window.scrollY > 8);
        },
        { passive: true }
    );

    const searchInput = document.getElementById("global-search-input");
    const searchClearBtn = document.getElementById("global-search-clear");
    const searchDropdown = document.getElementById("search-dropdown");

    function syncSearchClearBtn() {
        if (!searchClearBtn) return;
        searchClearBtn.classList.toggle("hidden", !searchInput.value.trim());
    }

    if (searchClearBtn) {
        searchClearBtn.onclick = () => {
            searchInput.value = "";
            syncSearchClearBtn();
            hideSearchDropdown();
            searchInput.focus();
            if (parseRoute().path === "/catalog") navigate("#/catalog");
        };
    }

    function hideSearchDropdown() {
        searchDropdown.classList.remove("is-open");
    }

    function renderSearchDropdown(query) {
        const q = query.trim().toLowerCase();
        if (!q) {
            hideSearchDropdown();
            return;
        }
        const matches = state.products.filter((p) => {
            const meta = window.getProductMeta(p);
            return (
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                (meta.shortSpec || "").toLowerCase().includes(q)
            );
        });

        if (!matches.length) {
            searchDropdown.innerHTML = `<div style="padding: 14px; font-size: 14px; color: var(--ink-muted);">Ничего не найдено по запросу «${esc(query)}»</div>`;
            searchDropdown.classList.add("is-open");
            return;
        }

        searchDropdown.innerHTML =
            matches
                .slice(0, 6)
                .map((p) => {
                    const meta = window.getProductMeta(p);
                    return `
                    <a href="#/product/${esc(p.id)}" class="search-item" role="option">
                        <img class="search-item-img" src="${esc(meta.image)}" alt="${esc(p.name)}">
                        <div class="search-item-info">
                            <div class="search-item-title">${esc(p.name)}</div>
                            <div class="search-item-meta">${esc(p.category)} · Гарантия ${p.warranty_months} мес.</div>
                        </div>
                        <div class="search-item-price">${fmtPrice(p.price)}</div>
                    </a>
                `;
                })
                .join("") +
            `<button type="button" class="search-dropdown-footer" id="search-all-results">Показать все результаты (${matches.length})</button>`;

        searchDropdown.classList.add("is-open");

        for (const a of searchDropdown.querySelectorAll("a")) {
            a.onclick = () => hideSearchDropdown();
        }
        const allBtn = document.getElementById("search-all-results");
        if (allBtn) {
            allBtn.onclick = () => {
                hideSearchDropdown();
                navigate(`#/catalog?q=${encodeURIComponent(query.trim())}`);
            };
        }
    }

    searchInput.addEventListener("input", async () => {
        syncSearchClearBtn();
        if (!state.productsLoaded) {
            try {
                await ensureProducts();
            } catch (_) {}
        }
        renderSearchDropdown(searchInput.value);
    });

    searchInput.addEventListener("focus", () => {
        if (searchInput.value.trim()) renderSearchDropdown(searchInput.value);
    });

    document.addEventListener("click", (e) => {
        if (!e.target.closest(".search-wrap")) hideSearchDropdown();
    });

    document.getElementById("global-search-form").addEventListener("submit", (e) => {
        e.preventDefault();
        const q = searchInput.value.trim();
        hideSearchDropdown();
        navigate(q ? `#/catalog?q=${encodeURIComponent(q)}` : "#/catalog");
    });

    // роутер

    function parseRoute() {
        const raw = (window.location.hash || "#/").replace(/^#/, "") || "/";
        const [pathPart, queryPart] = raw.split("?");
        const path = pathPart.startsWith("/") ? pathPart : `/${pathPart}`;
        const params = new URLSearchParams(queryPart || "");
        return { path, params };
    }

    function navigate(hash) {
        if (window.location.hash === hash) {
            renderRoute();
        } else {
            window.location.hash = hash;
        }
    }

    function highlightNav(path) {
        for (const link of document.querySelectorAll(".nav-link")) {
            link.classList.remove("is-active");
            const key = link.dataset.nav;
            if (key === "catalog" && path === "/catalog") {
                link.classList.add("is-active");
            } else if (key === "categories" && path === "/categories") {
                link.classList.add("is-active");
            } else if (key === "returns" && path.startsWith("/profile")) {
                link.classList.add("is-active");
            } else if (key === "service" && (path === "/service" || path.startsWith("/service/request/"))) {
                link.classList.add("is-active");
            } else if (key === "service-cells" && path === "/service/cells") {
                link.classList.add("is-active");
            } else if (key === "analytics" && path.startsWith("/analytics")) {
                link.classList.add("is-active");
            } else if (key === "admin" && path.startsWith("/admin")) {
                link.classList.add("is-active");
            }
        }
    }

    function getCabinetRouteInfo(path) {
        if (path === "/service") return { cabinet: "employee", view: "queue" };
        if (path === "/service/cells") return { cabinet: "employee", view: "cells" };
        if (path.startsWith("/service/request/")) {
            return {
                cabinet: "employee",
                view: "detail",
                requestId: decodeURIComponent(path.replace("/service/request/", "")),
            };
        }
        if (path === "/analytics" || path.startsWith("/analytics/")) {
            const sub = path.replace("/analytics", "").replace(/^\//, "") || "requests";
            const tab = ["requests", "employees", "products"].includes(sub) ? sub : "requests";
            return { cabinet: "manager", tab };
        }
        if (path === "/admin" || path.startsWith("/admin/")) {
            const sub = path.replace("/admin", "").replace(/^\//, "") || "products";
            const tab = ["products", "cells", "audit", "logs"].includes(sub) ? sub : "products";
            return { cabinet: "admin", tab };
        }
        return null;
    }

    async function renderRoute() {
        const seq = ++routeSeq;
        if (typeof state.cleanupHomeEffects === "function") {
            state.cleanupHomeEffects();
            state.cleanupHomeEffects = null;
        }

        const { path, params } = parseRoute();
        highlightNav(path);

        const root = document.getElementById("app-root");
        const existingProfileWorkspace = document.getElementById("profile-workspace");
        const existingCabinetShell = document.getElementById("workspace-shell");
        const cabinetInfo = getCabinetRouteInfo(path);

        // Плавное переключение вкладок внутри уже открытого профиля без дёрганья страницы
        if (
            hasRenderedOnce &&
            state.user &&
            existingProfileWorkspace &&
            (path === "/profile" || path === "/profile/returns")
        ) {
            const tab = path === "/profile/returns" ? "returns" : "purchases";
            await ensureProducts();
            if (seq !== routeSeq) return;
            await renderProfileWorkspaceInPlace(tab, seq);
            return;
        }

        // Плавное переключение вкладок внутри уже открытого рабочего кабинета
        if (
            hasRenderedOnce &&
            state.user &&
            cabinets &&
            cabinetInfo &&
            existingCabinetShell &&
            existingCabinetShell.dataset.cabinet === cabinetInfo.cabinet
        ) {
            await ensureProducts();
            if (seq !== routeSeq) return;
            if (cabinetInfo.cabinet === "employee") {
                await cabinets.renderEmployee(root, cabinetInfo, seq, true);
            } else if (cabinetInfo.cabinet === "manager") {
                await cabinets.renderManager(root, cabinetInfo.tab, seq, true);
            } else if (cabinetInfo.cabinet === "admin") {
                await cabinets.renderAdmin(root, cabinetInfo.tab, seq, true);
            }
            return;
        }

        if (hasRenderedOnce) {
            root.classList.remove("is-entering");
            root.classList.add("is-leaving");
            await new Promise((r) => setTimeout(r, 130));
            if (seq !== routeSeq) return;
        }

        window.scrollTo({ top: 0, behavior: "instant" });

        try {
            await ensureProducts();
        } catch (err) {
            if (seq !== routeSeq) return;
            root.classList.remove("is-leaving");
            root.innerHTML = `<div class="container page-shell"><div class="notice-error">Не удалось загрузить каталог: ${esc(err.message)}</div></div>`;
            return;
        }
        if (seq !== routeSeq) return;

        if (path === "/" || path === "") {
            renderHome(root);
        } else if (path === "/categories") {
            renderCategoriesPage(root);
        } else if (path === "/catalog") {
            renderCatalog(root, params);
        } else if (path.startsWith("/product/")) {
            const id = decodeURIComponent(path.replace("/product/", ""));
            await renderProductPage(root, id);
        } else if (path === "/cart") {
            renderCartPage(root);
        } else if (path === "/profile/returns") {
            await renderProfilePage(root, "returns", seq);
        } else if (path === "/profile") {
            await renderProfilePage(root, "purchases", seq);
        } else if (path === "/auth") {
            renderAuthPage(root);
        } else if (cabinetInfo && cabinets) {
            if (cabinetInfo.cabinet === "employee") {
                await cabinets.renderEmployee(root, cabinetInfo, seq, false);
            } else if (cabinetInfo.cabinet === "manager") {
                await cabinets.renderManager(root, cabinetInfo.tab, seq, false);
            } else if (cabinetInfo.cabinet === "admin") {
                await cabinets.renderAdmin(root, cabinetInfo.tab, seq, false);
            }
        } else {
            renderHome(root);
        }
        if (seq !== routeSeq) return;

        root.classList.remove("is-leaving");
        if (hasRenderedOnce) {
            root.classList.remove("is-entering");
            root.offsetHeight;
            root.classList.add("is-entering");
            root.addEventListener(
                "animationend",
                () => root.classList.remove("is-entering"),
                { once: true }
            );
        }
        hasRenderedOnce = true;
    }

    window.addEventListener("hashchange", renderRoute);

    function renderProductCardHtml(product, withReveal = false, staggerIndex = 0) {
        const meta = window.getProductMeta(product);
        const badges = [];
        if (meta.badge) {
            const isRed = meta.badge.startsWith("-");
            badges.push(`<span class="badge ${isRed ? "badge--red" : ""}">${esc(meta.badge)}</span>`);
        }

        return `
            <article class="deal-card ${withReveal ? "reveal-item" : ""}" style="--stagger-i: ${staggerIndex};">
                <div class="deal-media">
                    ${badges.length ? `<div class="badge-row">${badges.join("")}</div>` : ""}
                    <a href="#/product/${esc(product.id)}" style="display: block; width: 100%; height: 100%;">
                        <img src="${esc(meta.image)}" alt="${esc(product.name)}" loading="lazy">
                    </a>
                    <button type="button" class="card-quick-add" data-add-cart="${esc(product.id)}">В корзину</button>
                </div>
                <a href="#/product/${esc(product.id)}" class="deal-title">${esc(product.name)}</a>
                <div class="deal-price-row">
                    <span class="deal-price">${fmtPrice(product.price)}</span>
                    ${meta.oldPrice ? `<span class="deal-old-price">${fmtPrice(meta.oldPrice)}</span>` : ""}
                </div>
                <p class="deal-note">Гарантия ${product.warranty_months} мес.</p>
            </article>
        `;
    }

    function bindQuickAddButtons(container) {
        for (const btn of container.querySelectorAll("[data-add-cart]")) {
            btn.onclick = (e) => {
                e.preventDefault();
                e.stopPropagation();
                addToCart(btn.dataset.addCart, 1, false);
            };
        }
    }

    function renderHome(root) {
        const gpus = state.products.filter((p) => p.category === "Видеокарты").slice(0, 4);
        const featured = gpus.length >= 4 ? gpus : state.products.slice(0, 4);

        const hotCategories = [
            { name: "Видеокарты", image: "/img/gpu-rtx5080.jpg", redTag: "-12%" },
            { name: "Процессоры", image: "/img/cpu-ryzen9800x3d.jpg" },
            { name: "Мониторы", image: "/img/monitor-ultrawide34.jpg" },
            { name: "Периферия", image: "/img/kbd-keychron-q1.jpg" },
        ];

        const latestCategories = [
            { name: "Бытовая техника", image: "/img/app-washer.jpg" },
            { name: "Техника для кухни", image: "/img/app-kettle.jpg" },
            { name: "Климат и дом", image: "/img/app-humidifier.jpg" },
            { name: "Смартфоны", image: "/img/phone-iphone16pro.jpg" },
        ];

        root.innerHTML = `
            <section class="hero" id="hero">
                <img class="hero-img" src="${esc(window.NDS_MEDIA.hero)}" alt="Флагманская видеокарта и монитор на студийном постаменте">
                <div class="hero-scrim" aria-hidden="true"></div>
                <div class="hero-inner">
                    <div class="hero-copy">
                        <div class="hero-title-wrap">
                            <h1 class="hero-title">Техника нового уровня</h1>
                        </div>
                        <div class="hero-sub-group">
                            <p class="hero-desc">Видеокарты, комплектующие и электроника с официальной гарантией и обслуживанием через постамат.</p>
                            <div class="hero-cta">
                                <a href="#/catalog?category=%D0%92%D0%B8%D0%B4%D0%B5%D0%BE%D0%BA%D0%B0%D1%80%D1%82%D1%8B" class="btn btn-primary">Выбрать видеокарту</a>
                                <a href="#/catalog" class="btn btn-outline">Весь каталог</a>
                            </div>
                        </div>
                    </div>
                </div>
            </section>
            <section class="container section-gap" id="featured-deals" aria-label="Видеокарты">
                <div class="section-header">
                    <h2 class="section-heading">Видеокарты</h2>
                    <a href="#/catalog?category=%D0%92%D0%B8%D0%B4%D0%B5%D0%BE%D0%BA%D0%B0%D1%80%D1%82%D1%8B" class="btn btn-outline">Все видеокарты</a>
                </div>
                <div class="deals-grid">
                    ${featured.map((p) => renderProductCardHtml(p, true)).join("")}
                </div>
            </section>
            <section class="container section-gap" id="whats-hot">
                <div class="section-header">
                    <h2 class="section-heading">Популярное сейчас</h2>
                    <a href="#/categories" class="btn btn-outline">Все категории</a>
                </div>
                <div class="cat-grid">
                    ${hotCategories
                        .map(
                            (c) => `
                        <a href="#/catalog?category=${encodeURIComponent(c.name)}" class="cat-tile whats-hot-tile" ${c.redTag ? 'data-has-tag="true"' : ""}>
                            <div class="cat-media">
                                ${c.redTag ? `<span class="red-tag">${esc(c.redTag)}</span>` : ""}
                                <img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy">
                            </div>
                            <p class="cat-label">${esc(c.name)}</p>
                        </a>
                    `
                        )
                        .join("")}
                </div>
            </section>
            <section class="split-banner section-gap" aria-label="Гарантия и постамат">
                <div class="split-media">
                    <img src="${esc(window.NDS_MEDIA.bannerWarranty)}" alt="Постамат выдачи электроники после гарантийного обслуживания" loading="lazy">
                </div>
                <div class="split-content">
                    <div>
                        <h2 class="banner-heading">Гарантия и возврат без очередей</h2>
                        <p class="split-desc">Серийный номер и срок гарантии фиксируются в профиле сразу после покупки. Если техника потребует сервиса, оформите заявку в два клика и заберите её из ячейки постамата.</p>
                        <div class="split-cta">
                            <a href="#/profile" class="btn btn-outline">История покупок</a>
                            <a href="#/profile/returns" class="btn btn-ghost">Мои заявки</a>
                        </div>
                    </div>
                </div>
            </section>
            <section class="container section-gap" id="get-the-latest">
                <div class="section-header">
                    <h2 class="section-heading">Категории электроники</h2>
                    <a href="#/catalog" class="btn btn-outline">Весь каталог</a>
                </div>
                <div class="cat-grid">
                    ${latestCategories
                        .map(
                            (c) => `
                        <a href="#/catalog?category=${encodeURIComponent(c.name)}" class="cat-tile">
                            <div class="cat-media">
                                <img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy">
                            </div>
                            <p class="cat-label">${esc(c.name)}</p>
                        </a>
                    `
                        )
                        .join("")}
                </div>
            </section>
            <section class="ai-banner section-gap" id="power-of-ai">
                <img class="ai-banner-img" src="${esc(window.NDS_MEDIA.bannerAiGpu)}" alt="Рабочая станция с флагманской видеокартой" loading="lazy">
                <div class="ai-scrim" aria-hidden="true"></div>
                <div class="ai-content">
                    <h2 class="banner-heading">Мощь для игр и ИИ</h2>
                    <p class="ai-desc">Видеокарты серии RTX 50 и Radeon RX 9000 в наличии с гарантией 36 месяцев.</p>
                    <div class="ai-cta">
                        <a href="#/catalog?category=%D0%92%D0%B8%D0%B4%D0%B5%D0%BE%D0%BA%D0%B0%D1%80%D1%82%D1%8B" class="btn btn-outline-white">Открыть раздел</a>
                    </div>
                </div>
            </section>
            <section class="container section-gap" id="why-buy">
                <div class="section-header">
                    <h2 class="section-heading">Почему покупают в nds</h2>
                </div>
                <div class="benefits-grid">
                    <a href="#/catalog?category=%D0%92%D0%B8%D0%B4%D0%B5%D0%BE%D0%BA%D0%B0%D1%80%D1%82%D1%8B" class="benefit-card">
                        <div class="benefit-media">
                            <img src="/img/gpu-rtx5090.jpg" alt="Гарантия до 36 месяцев" loading="lazy">
                        </div>
                        <h3 class="benefit-title">Гарантия до 36 месяцев</h3>
                        <p class="benefit-note">Срок фиксируется автоматически по серийному номеру.</p>
                    </a>

                    <a href="#/profile" class="benefit-card">
                        <div class="benefit-media">
                            <img src="/img/banner-warranty.jpg" alt="Постамат 24/7" loading="lazy">
                            <span class="benefit-red-tag">Постамат</span>
                        </div>
                        <h3 class="benefit-title">Выдача из постамата</h3>
                        <p class="benefit-note">Код ячейки приходит в личный кабинет сразу после ремонта.</p>
                    </a>

                    <a href="#/profile/returns" class="benefit-card">
                        <div class="benefit-media">
                            <img src="/img/monitor-oled27.jpg" alt="Прозрачные статусы" loading="lazy">
                        </div>
                        <h3 class="benefit-title">Прозрачная история ремонта</h3>
                        <p class="benefit-note">Каждый этап обслуживания отражается в заявке.</p>
                    </a>

                    <a href="#/catalog" class="benefit-card">
                        <div class="benefit-media">
                            <img src="/img/coffee-barista.jpg" alt="Оригинальная техника" loading="lazy">
                        </div>
                        <h3 class="benefit-title">Проверенная электроника</h3>
                        <p class="benefit-note">От флагманских видеокарт до техники для дома.</p>
                    </a>
                </div>
            </section>
            <section class="newsletter section-gap" id="newsletter">
                <div class="container">
                    <h2 class="newsletter-heading">Все покупки и гарантии в одном профиле</h2>
                    <div class="newsletter-rule-wrap" aria-hidden="true">
                        <div class="newsletter-rule"></div>
                        <svg class="play-tri newsletter-tri" viewBox="0 0 24 24" fill="currentColor">
                            <polygon points="6,4 20,12 6,20" />
                        </svg>
                    </div>
                    <div class="newsletter-bottom">
                        <p class="newsletter-desc">Храните серийные номера, проверяйте срок гарантии и создавайте заявки на возврат без бумажных чеков.</p>
                        <a href="${state.user ? "#/profile" : "#/auth"}" class="btn btn-white">${state.user ? "Открыть профиль" : "Войти в кабинет"}</a>
                    </div>
                </div>
            </section>
        `;

        bindQuickAddButtons(root);
        state.cleanupHomeEffects = initHomeEffects();
    }

    function initHomeEffects() {
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        const cleanups = [];

        const hero = document.getElementById("hero");
        if (hero) {
            if (reducedMotion) {
                hero.classList.add("is-loaded");
            } else {
                requestAnimationFrame(() => requestAnimationFrame(() => hero.classList.add("is-loaded")));
            }
        }

        const dealCards = Array.from(document.querySelectorAll(".deal-card.reveal-item"));
        const hotTiles = Array.from(document.querySelectorAll(".whats-hot-tile"));
        const newsletter = document.getElementById("newsletter");

        if (reducedMotion || !("IntersectionObserver" in window)) {
            dealCards.forEach((c) => c.classList.add("is-visible"));
            hotTiles.forEach((t) => {
                t.classList.add("is-visible");
                if (t.dataset.hasTag) t.classList.add("is-tag-visible");
            });
            if (newsletter) newsletter.classList.add("is-visible");
        } else {
            const dealsSection = document.getElementById("featured-deals");
            if (dealsSection) {
                const obs = new IntersectionObserver(
                    (entries) => {
                        entries.forEach((entry) => {
                            if (entry.isIntersecting) {
                                dealCards.forEach((card, i) => setTimeout(() => card.classList.add("is-visible"), i * 70));
                                obs.disconnect();
                            }
                        });
                    },
                    { threshold: 0.1 }
                );
                obs.observe(dealsSection);
                cleanups.push(() => obs.disconnect());
            }

            const hotSection = document.getElementById("whats-hot");
            if (hotSection) {
                const obs = new IntersectionObserver(
                    (entries) => {
                        entries.forEach((entry) => {
                            if (entry.isIntersecting) {
                                hotTiles.forEach((tile, i) => {
                                    setTimeout(() => {
                                        tile.classList.add("is-visible");
                                        if (tile.dataset.hasTag) {
                                            setTimeout(() => tile.classList.add("is-tag-visible"), 200);
                                        }
                                    }, i * 80);
                                });
                                obs.disconnect();
                            }
                        });
                    },
                    { threshold: 0.15 }
                );
                obs.observe(hotSection);
                cleanups.push(() => obs.disconnect());
            }

            if (newsletter) {
                const obs = new IntersectionObserver(
                    (entries) => {
                        entries.forEach((entry) => {
                            if (entry.isIntersecting) {
                                newsletter.classList.add("is-visible");
                                obs.disconnect();
                            }
                        });
                    },
                    { threshold: 0.2 }
                );
                obs.observe(newsletter);
                cleanups.push(() => obs.disconnect());
            }
        }

        if (!reducedMotion) {
            const aiBanner = document.getElementById("power-of-ai");
            const aiImg = aiBanner ? aiBanner.querySelector(".ai-banner-img") : null;
            if (aiBanner && aiImg) {
                let ticking = false;
                const updateParallax = () => {
                    const rect = aiBanner.getBoundingClientRect();
                    const vh = window.innerHeight;
                    if (rect.bottom > 0 && rect.top < vh) {
                        const centerOffset = rect.top + rect.height / 2 - vh / 2;
                        const shift = Math.max(-40, Math.min(40, centerOffset * 0.1));
                        aiImg.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
                    }
                    ticking = false;
                };
                const onScroll = () => {
                    if (!ticking) {
                        requestAnimationFrame(updateParallax);
                        ticking = true;
                    }
                };
                window.addEventListener("scroll", onScroll, { passive: true });
                updateParallax();
                cleanups.push(() => window.removeEventListener("scroll", onScroll));
            }
        }

        return () => cleanups.forEach((fn) => fn());
    }

    function renderCategoriesPage(root) {
        const categories = getOrderedCategories();
        const items = categories.map((cat) => {
            const prods = state.products.filter((p) => p.category === cat);
            const minPrice = prods.length ? Math.min(...prods.map((p) => p.price)) : 0;
            const discountBadges = prods
                .map((p) => window.getProductMeta(p))
                .filter((m) => m.badge && m.badge.startsWith("-"));
            const cover =
                window.NDS_MEDIA.categoryImages[cat] ||
                (prods[0] ? window.getProductMeta(prods[0]).image : "/img/gpu-rtx5090.jpg");
            return {
                name: cat,
                count: prods.length,
                minPrice,
                image: cover,
                redTag: discountBadges.length ? discountBadges[0].badge : null,
            };
        });

        root.innerHTML = `
            <div class="container page-shell">
                <nav class="breadcrumbs" aria-label="Навигация">
                    <a href="#/">Главная</a>
                    <span class="breadcrumbs-sep">/</span>
                    <span>Категории</span>
                </nav>

                <div class="catalog-head">
                    <div>
                        <h1 class="section-heading" style="display: inline;">Категории</h1>
                        <span class="catalog-count">${items.length} разд. · ${pluralizeGoods(state.products.length)}</span>
                    </div>
                    <a href="#/catalog" class="btn btn-outline btn-sm">Смотреть весь каталог</a>
                </div>

                <div class="categories-directory-grid">
                    ${items
                        .map(
                            (c, i) => `
                        <a href="#/catalog?category=${encodeURIComponent(c.name)}" class="category-dir-card" style="--stagger-i: ${i};">
                            <div class="category-dir-media">
                                ${c.redTag ? `<span class="badge badge--red" style="position:absolute;top:12px;left:12px;z-index:2;">${esc(c.redTag)}</span>` : ""}
                                <img src="${esc(c.image)}" alt="${esc(c.name)}" loading="lazy">
                            </div>
                            <h2 class="category-dir-name">${esc(c.name)}</h2>
                            <p class="category-dir-meta">${pluralizeGoods(c.count)} · от ${fmtPrice(c.minPrice)}</p>
                        </a>
                    `
                        )
                        .join("")}
                </div>
            </div>
        `;
    }

    function renderCatalog(root, params) {
        const activeCategory = params.get("category") || "";
        const query = params.get("q") || "";
        const sort = params.get("sort") || "default";
        const minPrice = params.get("minPrice") || "";
        const maxPrice = params.get("maxPrice") || "";
        const minWarranty = Number(params.get("minWarranty") || "0");
        const onlyDiscount = params.get("discount") === "1";

        searchInput.value = query;
        syncSearchClearBtn();

        const categories = getOrderedCategories();

        // Счётчики по категориям с учётом поискового запроса (без фильтра по самой категории)
        const baseForCounts = state.products.filter((p) => {
            if (!query.trim()) return true;
            const q = query.trim().toLowerCase();
            const meta = window.getProductMeta(p);
            return (
                p.name.toLowerCase().includes(q) ||
                p.category.toLowerCase().includes(q) ||
                (meta.shortSpec || "").toLowerCase().includes(q)
            );
        });

        const categoryCounts = {};
        for (const p of baseForCounts) {
            categoryCounts[p.category] = (categoryCounts[p.category] || 0) + 1;
        }

        let list = baseForCounts.slice();
        if (activeCategory) {
            list = list.filter((p) => p.category === activeCategory);
        }
        const minP = minPrice !== "" ? Number(minPrice) : null;
        const maxP = maxPrice !== "" ? Number(maxPrice) : null;
        if (minP !== null && !Number.isNaN(minP)) {
            list = list.filter((p) => p.price >= minP);
        }
        if (maxP !== null && !Number.isNaN(maxP)) {
            list = list.filter((p) => p.price <= maxP);
        }
        if (minWarranty > 0) {
            list = list.filter((p) => p.warranty_months >= minWarranty);
        }
        if (onlyDiscount) {
            list = list.filter((p) => Boolean(window.getProductMeta(p).oldPrice));
        }

        if (sort === "price_asc") list.sort((a, b) => a.price - b.price);
        else if (sort === "price_desc") list.sort((a, b) => b.price - a.price);
        else if (sort === "warranty_desc") list.sort((a, b) => b.warranty_months - a.warranty_months);
        else {
            list.sort((a, b) => {
                const aGpu = a.category === "Видеокарты" ? 0 : 1;
                const bGpu = b.category === "Видеокарты" ? 0 : 1;
                if (aGpu !== bGpu) return aGpu - bGpu;
                return b.price - a.price;
            });
        }

        function buildCatalogHash(overrides = {}) {
            const next = {
                category: activeCategory,
                q: query,
                sort,
                minPrice,
                maxPrice,
                minWarranty: minWarranty ? String(minWarranty) : "",
                discount: onlyDiscount ? "1" : "",
                ...overrides,
            };
            const p = new URLSearchParams();
            if (next.category) p.set("category", next.category);
            if (next.q) p.set("q", next.q);
            if (next.sort && next.sort !== "default") p.set("sort", next.sort);
            if (next.minPrice !== "" && next.minPrice != null) p.set("minPrice", String(next.minPrice));
            if (next.maxPrice !== "" && next.maxPrice != null) p.set("maxPrice", String(next.maxPrice));
            if (next.minWarranty && Number(next.minWarranty) > 0) p.set("minWarranty", String(next.minWarranty));
            if (next.discount === "1" || next.discount === true) p.set("discount", "1");
            const qs = p.toString();
            return qs ? `#/catalog?${qs}` : "#/catalog";
        }

        const hasActiveFilters = Boolean(
            activeCategory || query || sort !== "default" || minPrice !== "" || maxPrice !== "" || minWarranty > 0 || onlyDiscount
        );

        const activeChips = [];
        if (activeCategory) activeChips.push({ label: activeCategory, hash: buildCatalogHash({ category: "" }) });
        if (query) activeChips.push({ label: `Поиск: ${query}`, hash: buildCatalogHash({ q: "" }) });
        if (minPrice !== "" || maxPrice !== "") {
            const pLabel =
                minPrice && maxPrice
                    ? `${fmtPrice(minPrice)} - ${fmtPrice(maxPrice)}`
                    : minPrice
                    ? `от ${fmtPrice(minPrice)}`
                    : `до ${fmtPrice(maxPrice)}`;
            activeChips.push({ label: `Цена: ${pLabel}`, hash: buildCatalogHash({ minPrice: "", maxPrice: "" }) });
        }
        if (minWarranty > 0) {
            activeChips.push({ label: `Гарантия от ${minWarranty} мес.`, hash: buildCatalogHash({ minWarranty: "" }) });
        }
        if (onlyDiscount) {
            activeChips.push({ label: "Со скидкой", hash: buildCatalogHash({ discount: "" }) });
        }

        const isPricePreset = (mn, mx) => String(minPrice) === String(mn) && String(maxPrice) === String(mx);

        root.innerHTML = `
            <div class="container page-shell">
                <nav class="breadcrumbs" aria-label="Навигация">
                    <a href="#/">Главная</a>
                    <span class="breadcrumbs-sep">/</span>
                    <a href="#/categories">Категории</a>
                    <span class="breadcrumbs-sep">/</span>
                    <span>${activeCategory ? esc(activeCategory) : "Каталог"}</span>
                </nav>

                <div class="catalog-head">
                    <div>
                        <h1 class="section-heading" style="display: inline;">${activeCategory ? esc(activeCategory) : "Каталог"}</h1>
                        <span class="catalog-count">${pluralizeGoods(list.length)}</span>
                    </div>
                </div>

                ${
                    activeChips.length
                        ? `
                    <div class="catalog-active-bar">
                        ${activeChips
                            .map(
                                (c) => `
                            <a href="${c.hash}" class="active-filter-chip">
                                <span>${esc(c.label)}</span>
                                ${ICONS.close}
                            </a>
                        `
                            )
                            .join("")}
                    </div>
                `
                        : ""
                }

                <button type="button" class="btn btn-outline btn-sm mobile-filter-toggle" id="mobile-filter-toggle">
                    ${ICONS.sliders}
                    <span>Фильтры и сортировка</span>
                </button>

                <div class="catalog-layout">
                    <aside class="catalog-sidebar ${state.catalogSidebarOpen ? "is-mobile-open" : ""}" id="catalog-sidebar" aria-label="Фильтры и сортировка">
                        <div class="sidebar-group">
                            <span class="sidebar-label">Сортировка</span>
                            ${renderCustomSelect({
                                id: "catalog-sort-select",
                                ariaLabel: "Сортировка товаров",
                                value: sort,
                                extraClass: "nds-select--full",
                                options: [
                                    { value: "default", label: "По популярности" },
                                    { value: "price_asc", label: "Сначала дешевле" },
                                    { value: "price_desc", label: "Сначала дороже" },
                                    { value: "warranty_desc", label: "Макс. гарантия" },
                                ],
                            })}
                        </div>

                        <div class="sidebar-group">
                            <span class="sidebar-label">Категории</span>
                            <div class="sidebar-cat-list">
                                <a href="${buildCatalogHash({ category: "" })}" class="sidebar-cat-item ${!activeCategory ? "is-active" : ""}">
                                    <span>Все товары</span>
                                    <span class="sidebar-cat-count">${baseForCounts.length}</span>
                                </a>
                                ${categories
                                    .map(
                                        (c) => `
                                    <a href="${buildCatalogHash({ category: c })}" class="sidebar-cat-item ${activeCategory === c ? "is-active" : ""}">
                                        <span>${esc(c)}</span>
                                        <span class="sidebar-cat-count">${categoryCounts[c] || 0}</span>
                                    </a>
                                `
                                    )
                                    .join("")}
                            </div>
                        </div>

                        <div class="sidebar-group">
                            <span class="sidebar-label">Цена, ₽</span>
                            <form id="sidebar-price-form" class="form-stack" style="gap: 10px;">
                                <div class="price-inputs-row">
                                    <input type="number" min="0" step="1000" class="input-clean" id="filter-min-price" value="${esc(minPrice)}" placeholder="От" aria-label="Цена от">
                                    <input type="number" min="0" step="1000" class="input-clean" id="filter-max-price" value="${esc(maxPrice)}" placeholder="До" aria-label="Цена до">
                                </div>
                                <div class="sidebar-presets">
                                    <a href="${buildCatalogHash({ minPrice: "", maxPrice: "30000" })}" class="sidebar-chip ${isPricePreset("", "30000") ? "is-active" : ""}">До 30 000</a>
                                    <a href="${buildCatalogHash({ minPrice: "30000", maxPrice: "100000" })}" class="sidebar-chip ${isPricePreset("30000", "100000") ? "is-active" : ""}">30-100 тыс.</a>
                                    <a href="${buildCatalogHash({ minPrice: "100000", maxPrice: "" })}" class="sidebar-chip ${isPricePreset("100000", "") ? "is-active" : ""}">От 100 000</a>
                                </div>
                            </form>
                        </div>

                        <div class="sidebar-group">
                            <span class="sidebar-label">Гарантия</span>
                            <div class="sidebar-presets">
                                <a href="${buildCatalogHash({ minWarranty: "" })}" class="sidebar-chip ${minWarranty === 0 ? "is-active" : ""}">Любая</a>
                                <a href="${buildCatalogHash({ minWarranty: "24" })}" class="sidebar-chip ${minWarranty === 24 ? "is-active" : ""}">От 24 мес.</a>
                                <a href="${buildCatalogHash({ minWarranty: "36" })}" class="sidebar-chip ${minWarranty === 36 ? "is-active" : ""}">От 36 мес.</a>
                            </div>
                        </div>

                        <div class="sidebar-group">
                            <label class="nds-checkbox">
                                <input type="checkbox" id="filter-discount-cb" ${onlyDiscount ? "checked" : ""}>
                                <span class="nds-checkbox-box">${ICONS.tickSmall}</span>
                                <span>Только со скидкой</span>
                            </label>
                        </div>

                        ${
                            hasActiveFilters
                                ? `<a href="#/catalog" class="btn btn-outline btn-sm btn-full">Сбросить фильтры</a>`
                                : ""
                        }
                    </aside>

                    <div class="catalog-main">
                        ${
                            list.length
                                ? `<div class="deals-grid deals-grid--catalog">${list.map((p, idx) => renderProductCardHtml(p, false, idx)).join("")}</div>`
                                : `
                                <div class="empty-box">
                                    <h3>Товары не найдены</h3>
                                    <p>Попробуйте смягчить фильтры или выбрать другую категорию.</p>
                                    <a href="#/catalog" class="btn btn-primary btn-sm">Сбросить фильтры</a>
                                </div>
                            `
                        }
                    </div>
                </div>
            </div>
        `;

        bindQuickAddButtons(root);

        bindCustomSelect(root, "catalog-sort-select", (nextSort) => {
            navigate(buildCatalogHash({ sort: nextSort }));
        });

        const mobToggle = document.getElementById("mobile-filter-toggle");
        const sidebarEl = document.getElementById("catalog-sidebar");
        if (mobToggle && sidebarEl) {
            mobToggle.onclick = () => {
                state.catalogSidebarOpen = !state.catalogSidebarOpen;
                sidebarEl.classList.toggle("is-mobile-open", state.catalogSidebarOpen);
            };
        }

        const priceForm = document.getElementById("sidebar-price-form");
        const minInput = document.getElementById("filter-min-price");
        const maxInput = document.getElementById("filter-max-price");
        const applyPrice = () => {
            const nextMin = minInput.value.trim();
            const nextMax = maxInput.value.trim();
            if (nextMin !== minPrice || nextMax !== maxPrice) {
                navigate(buildCatalogHash({ minPrice: nextMin, maxPrice: nextMax }));
            }
        };
        if (priceForm) {
            priceForm.onsubmit = (e) => {
                e.preventDefault();
                applyPrice();
            };
            minInput.addEventListener("change", applyPrice);
            maxInput.addEventListener("change", applyPrice);
        }

        const discountCb = document.getElementById("filter-discount-cb");
        if (discountCb) {
            discountCb.onchange = () => {
                navigate(buildCatalogHash({ discount: discountCb.checked ? "1" : "" }));
            };
        }
    }

    async function renderProductPage(root, productId) {
        let product = state.products.find((p) => p.id === productId);
        if (!product) {
            try {
                product = await apiFetch(`/api/v1/products/${encodeURIComponent(productId)}`);
            } catch (_) {
                root.innerHTML = `
                    <div class="container page-shell">
                        <div class="empty-box">
                            <h2>Товар не найден</h2>
                            <p>Возможно, позиция была снята с продажи.</p>
                            <a href="#/catalog" class="btn btn-primary">Вернуться в каталог</a>
                        </div>
                    </div>
                `;
                return;
            }
        }

        const meta = window.getProductMeta(product);
        const related = state.products
            .filter((p) => p.id !== product.id && p.category === product.category)
            .concat(state.products.filter((p) => p.id !== product.id && p.category !== product.category))
            .slice(0, 4);

        let qty = 1;

        root.innerHTML = `
            <div class="container page-shell">
                <nav class="breadcrumbs" aria-label="Навигация">
                    <a href="#/">Главная</a>
                    <span class="breadcrumbs-sep">/</span>
                    <a href="#/catalog">Каталог</a>
                    <span class="breadcrumbs-sep">/</span>
                    <a href="#/catalog?category=${encodeURIComponent(product.category)}">${esc(product.category)}</a>
                    <span class="breadcrumbs-sep">/</span>
                    <span>${esc(product.name)}</span>
                </nav>

                <div class="pdp-grid">
                    <div class="pdp-gallery">
                        ${meta.badge ? `<div class="badge-row"><span class="badge ${meta.badge.startsWith("-") ? "badge--red" : ""}">${esc(meta.badge)}</span></div>` : ""}
                        <img src="${esc(meta.image)}" alt="${esc(product.name)}">
                    </div>

                    <div class="pdp-info">
                        <div class="pdp-category">${esc(product.category)} · Артикул <span class="mono">${esc(product.id)}</span></div>
                        <h1 class="pdp-title">${esc(product.name)}</h1>

                        <div class="pdp-price-block">
                            <span class="pdp-price">${fmtPrice(product.price)}</span>
                            ${meta.oldPrice ? `<span class="pdp-old-price">${fmtPrice(meta.oldPrice)}</span>` : ""}
                        </div>

                        <p class="pdp-desc">${esc(meta.description)}</p>

                        <div class="pdp-warranty-box">
                            <div><strong>Гарантия ${product.warranty_months} мес.</strong></div>
                            <div style="color: var(--ink-muted);">При оформлении заказа автоматически формируется серийный номер и электронный гарантийный талон в вашем профиле.</div>
                        </div>

                        <div class="pdp-buy-row">
                            <div class="qty-stepper">
                                <button type="button" class="qty-btn" id="pdp-qty-dec" aria-label="Уменьшить количество">${ICONS.minus}</button>
                                <span class="qty-val" id="pdp-qty-val">1</span>
                                <button type="button" class="qty-btn" id="pdp-qty-inc" aria-label="Увеличить количество">${ICONS.plus}</button>
                            </div>
                            <button type="button" class="btn btn-primary" id="pdp-add-btn" style="flex: 1;">Добавить в корзину</button>
                            <button type="button" class="btn btn-outline" id="pdp-buy-now">Купить сейчас</button>
                        </div>
                    </div>
                </div>

                ${
                    meta.specs && meta.specs.length
                        ? `
                    <section class="specs-section">
                        <h2 class="specs-heading">Характеристики</h2>
                        <table class="specs-table">
                            <tbody>
                                ${meta.specs
                                    .map(
                                        (s) => `
                                    <tr>
                                        <th>${esc(s.label)}</th>
                                        <td>${esc(s.value)}</td>
                                    </tr>
                                `
                                    )
                                    .join("")}
                                <tr>
                                    <th>Срок гарантии</th>
                                    <td>${product.warranty_months} мес.</td>
                                </tr>
                            </tbody>
                        </table>
                    </section>
                `
                        : ""
                }

                <section class="section-gap">
                    <div class="section-header">
                        <h2 class="specs-heading" style="margin-bottom: 0;">Похожие товары</h2>
                        <a href="#/catalog" class="btn btn-outline btn-sm">Весь каталог</a>
                    </div>
                    <div class="deals-grid">
                        ${related.map((p) => renderProductCardHtml(p, false)).join("")}
                    </div>
                </section>
            </div>
        `;

        const qtyEl = document.getElementById("pdp-qty-val");
        document.getElementById("pdp-qty-dec").onclick = () => {
            qty = Math.max(1, qty - 1);
            qtyEl.textContent = String(qty);
        };
        document.getElementById("pdp-qty-inc").onclick = () => {
            qty = Math.min(10, qty + 1);
            qtyEl.textContent = String(qty);
        };
        document.getElementById("pdp-add-btn").onclick = () => addToCart(product.id, qty, true);
        document.getElementById("pdp-buy-now").onclick = () => {
            addToCart(product.id, qty, false);
            navigate("#/cart");
        };

        bindQuickAddButtons(root);
    }

    function renderCartPage(root) {
        const items = getCartDetailedItems();
        const total = items.reduce((s, i) => s + i.subtotal, 0);
        const totalQty = items.reduce((s, i) => s + i.qty, 0);

        root.innerHTML = `
            <div class="container page-shell">
                <nav class="breadcrumbs" aria-label="Навигация">
                    <a href="#/">Главная</a>
                    <span class="breadcrumbs-sep">/</span>
                    <span>Корзина</span>
                </nav>

                <h1 class="section-heading">Корзина</h1>

                ${
                    !items.length
                        ? `
                        <div class="empty-box" style="margin-top: 28px;">
                            <h3>В корзине пока нет товаров</h3>
                            <p>Выберите электронику в каталоге и добавьте её к заказу.</p>
                            <a href="#/catalog" class="btn btn-primary">Перейти в каталог</a>
                        </div>
                    `
                        : `
                        <div class="cart-page-grid">
                            <div>
                                ${items
                                    .map(
                                        (i) => `
                                    <div class="cart-item">
                                        <a href="#/product/${esc(i.product.id)}">
                                            <img class="cart-item-img" src="${esc(i.meta.image)}" alt="${esc(i.product.name)}" style="width: 96px; height: 96px;">
                                        </a>
                                        <div class="cart-item-info">
                                            <a href="#/product/${esc(i.product.id)}" class="purchase-title">${esc(i.product.name)}</a>
                                            <div class="cart-item-meta">${esc(i.product.category)} · Гарантия ${i.product.warranty_months} мес.</div>
                                            <div class="cart-item-bottom" style="margin-top: 14px;">
                                                <div class="qty-stepper qty-stepper--sm">
                                                    <button type="button" class="qty-btn" data-cpage-dec="${esc(i.product.id)}" aria-label="Уменьшить количество">${ICONS.minus}</button>
                                                    <span class="qty-val">${i.qty}</span>
                                                    <button type="button" class="qty-btn" data-cpage-inc="${esc(i.product.id)}" aria-label="Увеличить количество">${ICONS.plus}</button>
                                                </div>
                                                <div style="display: flex; align-items: center; gap: 18px;">
                                                    <strong style="font-size: 17px; font-weight: 500;">${fmtPrice(i.subtotal)}</strong>
                                                    <button type="button" class="cart-remove-btn" data-cpage-del="${esc(i.product.id)}">Удалить</button>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                `
                                    )
                                    .join("")}
                            </div>

                            <aside class="summary-card">
                                <div class="cart-summary-row">
                                    <span class="cart-summary-label">Товары (${totalQty} шт.)</span>
                                    <span>${fmtPrice(total)}</span>
                                </div>
                                <div class="cart-summary-row" style="padding-bottom: 16px; border-bottom: 1px solid var(--border-hairline);">
                                    <span class="cart-summary-label">Гарантийный талон</span>
                                    <span>Включён</span>
                                </div>
                                <div class="cart-summary-row" style="margin-top: 16px;">
                                    <span class="cart-summary-label" style="color: #000;">К оплате</span>
                                    <span class="cart-summary-total">${fmtPrice(total)}</span>
                                </div>
                                <p style="font-size: 13.5px; color: var(--ink-muted); line-height: 1.45; margin-bottom: 18px;">
                                    Каждая позиция получит серийный номер и появится в истории покупок профиля.
                                </p>
                                <button type="button" class="btn btn-primary btn-full" id="cart-page-checkout-btn">Оформить заказ</button>
                            </aside>
                        </div>
                    `
                }
            </div>
        `;

        for (const btn of root.querySelectorAll("[data-cpage-dec]")) {
            btn.onclick = () => updateCartQty(btn.dataset.cpageDec, -1);
        }
        for (const btn of root.querySelectorAll("[data-cpage-inc]")) {
            btn.onclick = () => updateCartQty(btn.dataset.cpageInc, 1);
        }
        for (const btn of root.querySelectorAll("[data-cpage-del]")) {
            btn.onclick = () => removeFromCart(btn.dataset.cpageDel);
        }
        const checkoutBtn = document.getElementById("cart-page-checkout-btn");
        if (checkoutBtn) checkoutBtn.onclick = () => checkoutCart();
    }

    function renderAuthPage(root) {
        let mode = "login";

        const draw = () => {
            root.innerHTML = `
                <div class="container page-shell">
                    <nav class="breadcrumbs" aria-label="Навигация">
                        <a href="#/">Главная</a>
                        <span class="breadcrumbs-sep">/</span>
                        <span>Личный кабинет</span>
                    </nav>

                    <h1 class="section-heading">${mode === "login" ? "Вход в профиль" : "Регистрация"}</h1>

                    <div class="auth-grid">
                        <div class="panel-card">
                            <div class="tab-bar">
                                <button type="button" class="tab-item ${mode === "login" ? "is-active" : ""}" id="auth-tab-login">Вход</button>
                                <button type="button" class="tab-item ${mode === "register" ? "is-active" : ""}" id="auth-tab-register">Регистрация</button>
                            </div>

                            <form id="auth-form" class="form-stack">
                                <div class="field">
                                    <label for="auth-email">Электронная почта</label>
                                    <input class="input-clean" type="email" id="auth-email" autocomplete="email" required placeholder="name@example.com">
                                </div>
                                <div class="field">
                                    <label for="auth-password">Пароль</label>
                                    <div class="input-password-wrap">
                                        <input class="input-clean" type="password" id="auth-password" autocomplete="${mode === "login" ? "current-password" : "new-password"}" required minlength="4" placeholder="Минимум 4 символа">
                                        <button type="button" class="input-eye-btn" id="auth-pwd-toggle" aria-label="Показать пароль">${ICONS.eye}</button>
                                    </div>
                                </div>
                                ${
                                    mode === "register"
                                        ? `
                                    <div class="field">
                                        <label for="auth-fullname">ФИО</label>
                                        <input class="input-clean" type="text" id="auth-fullname" autocomplete="name" required minlength="2" placeholder="Иванов Иван Иванович">
                                    </div>
                                    <div class="field">
                                        <label for="auth-phone">Телефон</label>
                                        <input class="input-clean" type="tel" id="auth-phone" autocomplete="tel" required minlength="5" placeholder="+79001112233">
                                    </div>
                                `
                                        : ""
                                }
                                <div id="auth-error"></div>
                                <button type="submit" class="btn btn-primary btn-full">${mode === "login" ? "Войти" : "Создать аккаунт"}</button>
                            </form>
                        </div>

                        <div class="panel-card" style="background: var(--bg-subtle);">
                            <h2 style="font-size: 22px; font-weight: 400; letter-spacing: -0.5px; margin-bottom: 14px;">Быстрый вход по ролям</h2>
                            ${
                                state.user
                                    ? `
                                <div class="current-session-box">
                                    <div>
                                        <div style="font-size: 14px; font-weight: 500;">${esc(state.user.full_name)}</div>
                                        <div style="font-size: 13px; color: var(--ink-muted); margin-top: 2px;">${esc(ROLE_LABELS[state.user.role] || state.user.role)}</div>
                                    </div>
                                    <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                                        <a href="${esc(getRoleHome(state.user.role))}" class="btn btn-primary btn-sm">В кабинет</a>
                                        <button type="button" class="btn btn-outline btn-sm" id="auth-logout-btn">Выйти</button>
                                    </div>
                                </div>
                            `
                                    : ""
                            }
                            <div class="demo-role-grid">
                                <button type="button" class="demo-role-btn ${state.user?.role === "CLIENT" ? "is-current" : ""}" data-demo-auth="client@example.com|client123">
                                    <div class="demo-role-head">
                                        <span class="demo-role-title">Покупатель</span>
                                        <span class="mono demo-role-creds">client@example.com</span>
                                    </div>
                                    <div class="demo-role-desc">Каталог, корзина, история покупок и возвраты</div>
                                </button>
                                <button type="button" class="demo-role-btn ${state.user?.role === "EMPLOYEE" ? "is-current" : ""}" data-demo-auth="employee@example.com|employee123">
                                    <div class="demo-role-head">
                                        <span class="demo-role-title">Сотрудник сервиса</span>
                                        <span class="mono demo-role-creds">employee@example.com</span>
                                    </div>
                                    <div class="demo-role-desc">Очередь заявок, этапы ремонта и ячейки постамата</div>
                                </button>
                                <button type="button" class="demo-role-btn ${state.user?.role === "MANAGER" ? "is-current" : ""}" data-demo-auth="manager@example.com|manager123">
                                    <div class="demo-role-head">
                                        <span class="demo-role-title">Руководитель</span>
                                        <span class="mono demo-role-creds">manager@example.com</span>
                                    </div>
                                    <div class="demo-role-desc">Статистика по заявкам, сотрудникам, товарам и CSV</div>
                                </button>
                                <button type="button" class="demo-role-btn ${state.user?.role === "ADMIN" ? "is-current" : ""}" data-demo-auth="admin@example.com|admin123">
                                    <div class="demo-role-head">
                                        <span class="demo-role-title">Администратор</span>
                                        <span class="mono demo-role-creds">admin@example.com</span>
                                    </div>
                                    <div class="demo-role-desc">Справочник товаров, ячейки постамата, аудит и логи</div>
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            `;

            document.getElementById("auth-tab-login").onclick = () => {
                mode = "login";
                draw();
            };
            document.getElementById("auth-tab-register").onclick = () => {
                mode = "register";
                draw();
            };

            const authLogoutBtn = document.getElementById("auth-logout-btn");
            if (authLogoutBtn) {
                authLogoutBtn.onclick = () => logout(true);
            }

            const pwdInput = document.getElementById("auth-password");
            const pwdToggle = document.getElementById("auth-pwd-toggle");
            if (pwdInput && pwdToggle) {
                pwdToggle.onclick = () => {
                    const show = pwdInput.type === "password";
                    pwdInput.type = show ? "text" : "password";
                    pwdToggle.innerHTML = show ? ICONS.eyeOff : ICONS.eye;
                    pwdToggle.setAttribute("aria-label", show ? "Скрыть пароль" : "Показать пароль");
                };
            }

            for (const btn of root.querySelectorAll("[data-demo-auth]")) {
                btn.onclick = async () => {
                    const [email, password] = btn.dataset.demoAuth.split("|");
                    btn.disabled = true;
                    await submitAuth("/api/v1/auth/login", { email, password });
                    btn.disabled = false;
                };
            }

            document.getElementById("auth-form").onsubmit = async (e) => {
                e.preventDefault();
                const email = document.getElementById("auth-email").value.trim();
                const password = document.getElementById("auth-password").value;
                if (mode === "login") {
                    await submitAuth("/api/v1/auth/login", { email, password });
                } else {
                    const full_name = document.getElementById("auth-fullname").value.trim();
                    const phone = document.getElementById("auth-phone").value.trim();
                    await submitAuth("/api/v1/auth/register", { email, password, full_name, phone, role: "CLIENT" });
                }
            };
        };

        async function submitAuth(endpoint, payload) {
            const errBox = document.getElementById("auth-error");
            errBox.innerHTML = "";
            try {
                const data = await apiFetch(endpoint, { method: "POST", body: JSON.stringify(payload) });
                saveSession(data.access_token, data.user);
                showToast(`Добро пожаловать, ${data.user.full_name}`);
                navigate(getRoleHome(data.user.role));
            } catch (err) {
                errBox.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
            }
        }

        draw();
    }

    // профиль клиента

    function getUserInitials(fullName) {
        const parts = String(fullName || "П").trim().split(/\s+/).filter(Boolean);
        if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
        return (parts[0] || "П").slice(0, 2).toUpperCase();
    }

    function renderProfileShell(root, activeTab, purchases, requests) {
        const activeWarrantyCount = (purchases || []).filter((p) => p.is_warranty_valid).length;
        const pCount = purchases ? purchases.length : "-";
        const wCount = purchases ? activeWarrantyCount : "-";
        const rCount = requests ? requests.length : "-";
        const cartCount = getCartCount();

        root.innerHTML = `
            <div class="container page-shell">
                <nav class="breadcrumbs" aria-label="Навигация">
                    <a href="#/">Главная</a>
                    <span class="breadcrumbs-sep">/</span>
                    <span>Профиль</span>
                </nav>

                <div class="profile-layout">
                    <aside class="profile-sidebar">
                        <div class="profile-id-card">
                            <div class="profile-id-top">
                                <span class="profile-avatar">${esc(getUserInitials(state.user.full_name))}</span>
                                <div style="min-width: 0;">
                                    <div class="profile-name">${esc(state.user.full_name)}</div>
                                </div>
                            </div>
                            <div class="profile-contacts">
                                <span>${esc(state.user.email)}</span>
                                ${state.user.phone ? `<span>${esc(state.user.phone)}</span>` : ""}
                            </div>
                            <div class="profile-metrics">
                                <div>
                                    <div class="profile-metric-val" id="prof-metric-purchases">${pCount}</div>
                                    <div class="profile-metric-label">Покупок</div>
                                </div>
                                <div>
                                    <div class="profile-metric-val" id="prof-metric-warranty">${wCount}</div>
                                    <div class="profile-metric-label">На гарантии</div>
                                </div>
                                <div>
                                    <div class="profile-metric-val" id="prof-metric-requests">${rCount}</div>
                                    <div class="profile-metric-label">Заявок</div>
                                </div>
                            </div>
                        </div>

                        <nav class="profile-nav-card" aria-label="Разделы профиля">
                            <a href="#/profile" class="profile-nav-item ${activeTab === "purchases" ? "is-active" : ""}" data-prof-tab="purchases">
                                <span>История покупок</span>
                                <span class="profile-nav-count" id="prof-nav-purchases">${pCount}</span>
                            </a>
                            <a href="#/profile/returns" class="profile-nav-item ${activeTab === "returns" ? "is-active" : ""}" data-prof-tab="returns">
                                <span>Возвраты и гарантия</span>
                                <span class="profile-nav-count" id="prof-nav-requests">${rCount}</span>
                            </a>
                            <button type="button" class="profile-nav-item" id="prof-open-cart">
                                <span>Корзина</span>
                                <span class="profile-nav-count">${cartCount}</span>
                            </button>
                            <div class="profile-nav-divider"></div>
                            <button type="button" class="profile-nav-item profile-nav-item--danger" id="profile-logout-btn">
                                <span>Выйти из аккаунта</span>
                            </button>
                        </nav>

                        <div class="profile-service-card">
                            <strong>Пункт постаматов nds</strong>
                            г. Пермь, ул. Проф. Поздеева, 11<br>
                            Выдача по коду ячейки: 08:00-23:00
                        </div>
                    </aside>

                    <section class="profile-main" id="profile-workspace"></section>
                </div>
            </div>
        `;

        document.getElementById("profile-logout-btn").onclick = () => logout(true);
        document.getElementById("prof-open-cart").onclick = openCartDrawer;
    }

    function syncProfileSidebarMetrics(activeTab, purchases, requests) {
        const activeWarrantyCount = purchases.filter((p) => p.is_warranty_valid).length;
        const setTxt = (id, val) => {
            const el = document.getElementById(id);
            if (el) el.textContent = String(val);
        };
        setTxt("prof-metric-purchases", purchases.length);
        setTxt("prof-metric-warranty", activeWarrantyCount);
        setTxt("prof-metric-requests", requests.length);
        setTxt("prof-nav-purchases", purchases.length);
        setTxt("prof-nav-requests", requests.length);

        for (const item of document.querySelectorAll("[data-prof-tab]")) {
            item.classList.toggle("is-active", item.dataset.profTab === activeTab);
        }
    }

    function drawProfileWorkspace(activeTab, purchases, requests, animateSwitch = true) {
        const workspace = document.getElementById("profile-workspace");
        if (!workspace) return;

        const prodMap = indexById(state.products);
        const claimsByPurchase = {};
        for (const req of requests) {
            if (!claimsByPurchase[req.purchase_id]) claimsByPurchase[req.purchase_id] = [];
            claimsByPurchase[req.purchase_id].push(req);
        }

        if (activeTab === "purchases") {
            const filter = state.profileCache.purchaseFilter || "all";
            const filtered = purchases.filter((p) => {
                if (filter === "active") return p.is_warranty_valid;
                if (filter === "expired") return !p.is_warranty_valid;
                return true;
            });

            workspace.innerHTML = `
                <div class="profile-main-head">
                    <h1 class="profile-main-title">История покупок</h1>
                    <div class="profile-filter-pills">
                        <button type="button" class="filter-pill ${filter === "all" ? "is-active" : ""}" data-pfilter="all">Все (${purchases.length})</button>
                        <button type="button" class="filter-pill ${filter === "active" ? "is-active" : ""}" data-pfilter="active">На гарантии (${purchases.filter((p) => p.is_warranty_valid).length})</button>
                        <button type="button" class="filter-pill ${filter === "expired" ? "is-active" : ""}" data-pfilter="expired">Истекла (${purchases.filter((p) => !p.is_warranty_valid).length})</button>
                    </div>
                </div>
                ${renderPurchasesListHtml(filtered, prodMap, claimsByPurchase, purchases.length)}
            `;

            for (const fBtn of workspace.querySelectorAll("[data-pfilter]")) {
                fBtn.onclick = () => {
                    state.profileCache.purchaseFilter = fBtn.dataset.pfilter;
                    drawProfileWorkspace("purchases", purchases, requests, false);
                };
            }
        } else {
            const readyClaims = requests.filter((r) => r.status === "товар обслужен" && r.cell_code);
            workspace.innerHTML = `
                <div class="profile-main-head">
                    <h1 class="profile-main-title">Возвраты и гарантия</h1>
                    <button type="button" class="btn btn-outline btn-sm" id="prof-refresh-btn">Обновить</button>
                </div>
                ${
                    readyClaims.length
                        ? `
                    <div class="pickup-notice-banner">
                        <div>
                            <strong>Товар готов к выдаче в постамате</strong>
                            <div style="font-size: 13.5px; color: #b5b5b5; margin-top: 2px;">ул. Проф. Поздеева, 11 · Заберите устройство из указанной ячейки</div>
                        </div>
                        <div style="display: flex; gap: 8px; flex-wrap: wrap;">
                            ${readyClaims.map((c) => `<span class="cell-code">${esc(c.cell_code)}</span>`).join("")}
                        </div>
                    </div>
                `
                        : ""
                }
                ${renderReturnsListHtml(requests, prodMap)}
            `;

            const refBtn = document.getElementById("prof-refresh-btn");
            if (refBtn) {
                refBtn.onclick = async () => {
                    refBtn.disabled = true;
                    refBtn.textContent = "Обновляем...";
                    try {
                        const [freshP, freshR] = await Promise.all([
                            apiFetch("/api/v1/purchases"),
                            apiFetch("/api/v1/requests"),
                        ]);
                        state.profileCache.purchases = freshP;
                        state.profileCache.requests = freshR;
                        syncProfileSidebarMetrics("returns", freshP, freshR);
                        drawProfileWorkspace("returns", freshP, freshR, false);
                        showToast("Статусы заявок обновлены");
                    } catch (err) {
                        showToast(err.message, "error");
                        refBtn.disabled = false;
                        refBtn.textContent = "Обновить";
                    }
                };
            }
        }

        if (animateSwitch) {
            workspace.classList.remove("is-switching");
            workspace.offsetHeight;
            workspace.classList.add("is-switching");
        }

        for (const btn of workspace.querySelectorAll("[data-return-purchase]")) {
            btn.onclick = () => {
                const purchase = purchases.find((p) => p.id === btn.dataset.returnPurchase);
                if (purchase) openReturnModal(purchase, prodMap[purchase.product_id]);
            };
        }

        for (const chip of workspace.querySelectorAll("[data-copy-sn]")) {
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

    async function renderProfileWorkspaceInPlace(activeTab, seq) {
        const cachedOk =
            state.profileCache.userId === state.user.id &&
            Array.isArray(state.profileCache.purchases) &&
            Array.isArray(state.profileCache.requests);

        if (cachedOk) {
            syncProfileSidebarMetrics(activeTab, state.profileCache.purchases, state.profileCache.requests);
            drawProfileWorkspace(activeTab, state.profileCache.purchases, state.profileCache.requests, true);
        }

        try {
            const [purchases, requests] = await Promise.all([
                apiFetch("/api/v1/purchases"),
                apiFetch("/api/v1/requests"),
            ]);
            if (seq !== routeSeq) return;
            state.profileCache.userId = state.user.id;
            state.profileCache.purchases = purchases;
            state.profileCache.requests = requests;
            syncProfileSidebarMetrics(activeTab, purchases, requests);
            drawProfileWorkspace(activeTab, purchases, requests, !cachedOk);
        } catch (err) {
            if (seq !== routeSeq) return;
            const ws = document.getElementById("profile-workspace");
            if (ws) ws.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
        }
    }

    async function renderProfilePage(root, activeTab = "purchases", seq = routeSeq) {
        if (!state.user) {
            renderAuthPage(root);
            return;
        }
        if (state.user.role !== "CLIENT" && state.user.role !== "ADMIN") {
            navigate(getRoleHome(state.user.role));
            return;
        }

        const cachedOk =
            state.profileCache.userId === state.user.id &&
            Array.isArray(state.profileCache.purchases) &&
            Array.isArray(state.profileCache.requests);

        renderProfileShell(
            root,
            activeTab,
            cachedOk ? state.profileCache.purchases : null,
            cachedOk ? state.profileCache.requests : null
        );

        if (cachedOk) {
            drawProfileWorkspace(activeTab, state.profileCache.purchases, state.profileCache.requests, false);
        } else {
            const ws = document.getElementById("profile-workspace");
            if (ws) {
                ws.innerHTML = `<div style="padding: 48px 0; color: var(--ink-muted); font-size: 15px;">Загрузка истории покупок и заявок...</div>`;
            }
        }

        try {
            const [purchases, requests] = await Promise.all([
                apiFetch("/api/v1/purchases"),
                apiFetch("/api/v1/requests"),
            ]);
            if (seq !== routeSeq) return;
            state.profileCache.userId = state.user.id;
            state.profileCache.purchases = purchases;
            state.profileCache.requests = requests;
            syncProfileSidebarMetrics(activeTab, purchases, requests);
            drawProfileWorkspace(activeTab, purchases, requests, !cachedOk);
        } catch (err) {
            if (seq !== routeSeq) return;
            root.innerHTML = `
                <div class="container page-shell">
                    <div class="notice-error">${esc(err.message)}</div>
                    <div style="margin-top: 16px;">
                        <button type="button" class="btn btn-outline btn-sm" id="err-logout-btn">Сменить аккаунт</button>
                    </div>
                </div>
            `;
            document.getElementById("err-logout-btn").onclick = () => logout(false);
        }
    }

    function calcWarrantyProgress(purchaseDateIso, warrantyUntilIso) {
        const start = new Date(purchaseDateIso).getTime();
        const end = new Date(warrantyUntilIso).getTime();
        const now = Date.now();
        if (Number.isNaN(start) || Number.isNaN(end) || end <= start) return 0;
        const pct = ((end - now) / (end - start)) * 100;
        return Math.max(4, Math.min(100, Math.round(pct)));
    }

    function renderPurchasesListHtml(purchases, prodMap, claimsByPurchase, totalCount) {
        if (!totalCount) {
            return `
                <div class="empty-box">
                    <h3>Покупок пока нет</h3>
                    <p>Оформите заказ в каталоге, чтобы здесь появились ваши устройства и гарантийные талоны.</p>
                    <a href="#/catalog" class="btn btn-primary btn-sm">Перейти в каталог</a>
                </div>
            `;
        }
        if (!purchases.length) {
            return `
                <div class="empty-box">
                    <h3>Нет покупок по выбранному фильтру</h3>
                    <p>Переключите фильтр на «Все», чтобы увидеть весь список устройств.</p>
                </div>
            `;
        }

        return `
            <div class="list-stack">
                ${purchases
                    .map((p, idx) => {
                        const prod = prodMap[p.product_id] || { id: p.product_id, name: p.product_name, category: p.product_category, warranty_months: 12 };
                        const meta = window.getProductMeta(prod);
                        const linkedClaims = claimsByPurchase[p.id] || [];
                        const latestClaim = linkedClaims[0];
                        const remainPct = p.is_warranty_valid ? calcWarrantyProgress(p.purchase_date, p.warranty_until) : 0;

                        return `
                        <article class="order-card" style="--stagger-i: ${idx};">
                            <a href="#/product/${esc(p.product_id)}">
                                <img class="order-thumb" src="${esc(meta.image)}" alt="${esc(p.product_name || p.product_id)}">
                            </a>
                            <div class="order-body">
                                <div class="order-meta-top">
                                    <span>${esc(p.product_category || prod.category || "Электроника")}</span>
                                    <span>·</span>
                                    <span class="mono">#${esc(p.id)}</span>
                                    <span class="status-pill ${p.is_warranty_valid ? "status-pill--ok" : "status-pill--expired"}">
                                        ${p.is_warranty_valid ? `Гарантия до ${fmtDate(p.warranty_until)}` : "Гарантия истекла"}
                                    </span>
                                </div>
                                <a href="#/product/${esc(p.product_id)}" class="order-title">${esc(p.product_name || p.product_id)}</a>
                                <div class="order-info-row">
                                    <button type="button" class="serial-chip" data-copy-sn="${esc(p.serial_number)}" title="Скопировать серийный номер">
                                        <span>${esc(p.serial_number)}</span>
                                        ${ICONS.copy}
                                    </button>
                                    <span>Куплен ${fmtDate(p.purchase_date)}</span>
                                </div>
                                ${
                                    p.is_warranty_valid
                                        ? `<div class="warranty-track" title="Остаток гарантийного срока"><div class="warranty-fill" style="width: ${remainPct}%;"></div></div>`
                                        : ""
                                }
                                ${
                                    latestClaim
                                        ? `<div style="margin-top: 10px; font-size: 13.5px; color: var(--ink-muted);">
                                            Заявка: <a href="#/profile/returns" style="color: #000; text-decoration: underline;">№ ${esc(latestClaim.id)} (${esc(latestClaim.status)})</a>
                                          </div>`
                                        : ""
                                }
                            </div>
                            <div class="order-actions">
                                ${
                                    p.is_warranty_valid
                                        ? `<button type="button" class="btn btn-primary btn-sm" data-return-purchase="${esc(p.id)}">Оформить возврат</button>`
                                        : `<span style="font-size: 13px; color: var(--ink-muted);">Обслуживание недоступно</span>`
                                }
                            </div>
                        </article>
                    `;
                    })
                    .join("")}
            </div>
        `;
    }

    const RETURN_STEPS = [
        { key: "принят", label: "Принят" },
        { key: "товар принят в сервис", label: "В сервисе" },
        { key: "товар на обслуживании", label: "Ремонт" },
        { key: "товар обслужен", label: "Постамат" },
        { key: "товар выдан покупателю", label: "Выдан" },
    ];

    function renderReturnsListHtml(requests, prodMap) {
        if (!requests.length) {
            return `
                <div class="empty-box">
                    <h3>Заявок на возврат нет</h3>
                    <p>Выберите покупку с действующей гарантией на вкладке «История покупок», чтобы создать обращение.</p>
                    <a href="#/profile" class="btn btn-primary btn-sm">К истории покупок</a>
                </div>
            `;
        }

        return `
            <div class="list-stack">
                ${requests
                    .map((r, idx) => {
                        const prod = prodMap[r.product_id];
                        const meta = window.getProductMeta(prod);
                        const isReady = r.status === "товар обслужен";
                        const isDone = r.status === "товар выдан покупателю";
                        const statusClass = isDone ? "status-pill--ok" : isReady ? "status-pill--ready" : "";
                        const showCell = r.cell_code && (isReady || isDone);
                        const stepIndex = Math.max(0, RETURN_STEPS.findIndex((s) => s.key === r.status));

                        return `
                        <article class="return-card" style="--stagger-i: ${idx};">
                            <div class="claim-top">
                                <div class="claim-product">
                                    <a href="${prod ? `#/product/${esc(prod.id)}` : "#/catalog"}">
                                        <img class="claim-thumb" src="${esc(meta.image)}" alt="${esc(prod ? prod.name : r.product_id)}">
                                    </a>
                                    <div>
                                        <div style="font-size: 13px; color: var(--ink-muted);">Заявка <span class="mono">№ ${esc(r.id)}</span> · ${fmtDateTime(r.created_at)}</div>
                                        <div style="font-size: 18px; font-weight: 500; margin-top: 3px;">${esc(prod ? prod.name : r.product_id || "Электротовар")}</div>
                                    </div>
                                </div>
                                <span class="status-pill ${statusClass}">${esc(r.status)}</span>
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
                                <span style="color: var(--ink-muted);">Причина обращения:</span> ${esc(r.problem_description)}
                            </div>

                            ${
                                showCell
                                    ? isReady
                                        ? `
                                        <div class="postamat-pickup">
                                            <div>
                                                <div style="font-weight: 500;">Устройство готово и ждёт вас в постамате</div>
                                                <div style="font-size: 13px; color: #b5b5b5; margin-top: 2px;">ул. Проф. Поздеева, 11 · 08:00-23:00</div>
                                            </div>
                                            <span class="cell-code">${esc(r.cell_code)}</span>
                                        </div>
                                    `
                                        : `
                                        <div class="cell-box">
                                            <span>Товар выдан из ячейки постамата</span>
                                            <span class="mono" style="font-weight: 500;">${esc(r.cell_code)}</span>
                                        </div>
                                    `
                                    : ""
                            }

                            ${
                                r.history && r.history.length
                                    ? `
                                <div>
                                    <div style="font-size: 13.5px; color: var(--ink-muted); margin-bottom: 10px;">История статусов</div>
                                    <ul class="timeline">
                                        ${r.history
                                            .map(
                                                (h) => `
                                            <li>
                                                <strong>${esc(h.status)}</strong>
                                                <span class="timeline-date">${fmtDateTime(h.changed_at)}</span>
                                                ${h.comment ? `<div class="timeline-comment">${esc(h.comment)}</div>` : ""}
                                            </li>
                                        `
                                            )
                                            .join("")}
                                    </ul>
                                </div>
                            `
                                    : ""
                            }
                        </article>
                    `;
                    })
                    .join("")}
            </div>
        `;
    }

    function openReturnModal(purchase, product) {
        const meta = window.getProductMeta(product || { id: purchase.product_id, category: purchase.product_category });
        const presets =
            window.NDS_MEDIA.defectPresets[purchase.product_category] || window.NDS_MEDIA.defectPresets.default;

        openModal(`
            <div class="modal-head">
                <h2 class="modal-title">Оформить возврат</h2>
                <button type="button" class="icon-btn" id="ret-close" aria-label="Закрыть">${ICONS.close}</button>
            </div>

            <div style="display: flex; align-items: center; gap: 14px; padding: 14px; background: var(--bg-search); border-radius: 8px; margin-bottom: 18px;">
                <img src="${esc(meta.image)}" alt="" style="width: 58px; height: 58px; border-radius: 6px; object-fit: cover;">
                <div>
                    <div style="font-size: 15px; font-weight: 500;">${esc(purchase.product_name || purchase.product_id)}</div>
                    <div style="font-size: 13px; color: var(--ink-muted); margin-top: 3px;">
                        SN: <span class="mono" style="color: #000;">${esc(purchase.serial_number)}</span> · Гарантия до ${fmtDate(purchase.warranty_until)}
                    </div>
                </div>
            </div>

            <form id="return-form" class="form-stack">
                <div class="field">
                    <label for="ret-problem">Описание неисправности</label>
                    <textarea class="textarea-clean" id="ret-problem" required maxlength="500" placeholder="Опишите, что произошло с устройством"></textarea>
                    <div class="textarea-footer"><span id="ret-char-count">0 / 500</span></div>
                    <div class="preset-chips">
                        ${presets.map((txt) => `<button type="button" class="preset-chip" data-preset="${esc(txt)}">${esc(txt)}</button>`).join("")}
                    </div>
                </div>
                <div id="ret-err"></div>
                <div style="display: flex; gap: 10px; justify-content: flex-end; margin-top: 6px;">
                    <button type="button" class="btn btn-outline" id="ret-cancel">Отмена</button>
                    <button type="submit" class="btn btn-primary" id="ret-submit">Отправить заявку</button>
                </div>
            </form>
        `);

        const textarea = document.getElementById("ret-problem");
        const charCount = document.getElementById("ret-char-count");
        const chips = Array.from(document.querySelectorAll("[data-preset]"));

        function syncCharCount() {
            if (charCount) charCount.textContent = `${textarea.value.length} / 500`;
            chips.forEach((c) => c.classList.toggle("is-active", textarea.value.trim() === c.dataset.preset));
        }

        textarea.addEventListener("input", syncCharCount);
        document.getElementById("ret-close").onclick = closeModal;
        document.getElementById("ret-cancel").onclick = closeModal;

        for (const chip of chips) {
            chip.onclick = () => {
                textarea.value = chip.dataset.preset;
                syncCharCount();
                textarea.focus();
            };
        }

        document.getElementById("return-form").onsubmit = async (e) => {
            e.preventDefault();
            const errBox = document.getElementById("ret-err");
            const submitBtn = document.getElementById("ret-submit");
            errBox.innerHTML = "";
            const problem_description = textarea.value.trim();
            if (!problem_description) return;

            submitBtn.disabled = true;
            submitBtn.textContent = "Отправляем...";
            try {
                const created = await apiFetch("/api/v1/requests", {
                    method: "POST",
                    body: JSON.stringify({
                        purchase_id: purchase.id,
                        problem_description,
                    }),
                });
                closeModal();
                state.profileCache.requests = null;
                showToast(`Заявка на возврат № ${created.id} создана`);
                navigate("#/profile/returns");
            } catch (err) {
                errBox.innerHTML = `<div class="notice-error">${esc(err.message)}</div>`;
                submitBtn.disabled = false;
                submitBtn.textContent = "Отправить заявку";
            }
        };
    }

    if (typeof window.createNdsCabinets === "function") {
        cabinets = window.createNdsCabinets({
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
            getRouteSeq: () => routeSeq,
        });
    }

    updateHeaderState();
    renderRoute();

    if (state.token) {
        apiFetch("/api/v1/users/me")
            .then((me) => {
                if (!me) return;
                const changed =
                    !state.user ||
                    state.user.id !== me.id ||
                    state.user.role !== me.role ||
                    state.user.full_name !== me.full_name;
                state.user = me;
                localStorage.setItem("nds_user", JSON.stringify(me));
                if (changed) {
                    updateHeaderState();
                    renderRoute();
                }
            })
            .catch(() => {});
    }
})();
