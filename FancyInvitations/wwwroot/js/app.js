/* ============================================================
   РОМАНТИЧНАЯ ОТКРЫТКА-ПРИГЛАШЕНИЕ — vanilla JS
   ============================================================ */
(() => {
    'use strict';

    document.addEventListener('contextmenu', (e) => e.preventDefault());

    /* ---------- Глобальное состояние ---------- */
    const state = {
        selectedDate: null,      // Date | null
        selectedActivity: null,  // string | null
        currentState: 0
    };

    const STORAGE_KEY = 'invitationState.v1';

    function saveStateToStorage() {
        try {
            const payload = {
                state: state.currentState,
                selectedDate: state.selectedDate
                    ? `${state.selectedDate.getFullYear()}-${String(state.selectedDate.getMonth() + 1).padStart(2, '0')}-${String(state.selectedDate.getDate()).padStart(2, '0')}`
                    : null,
                selectedActivity: state.selectedActivity
            };
            localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
        } catch (_) { /* приватный режим / квота */ }
    }

    function loadStateFromStorage() {
        try {
            const raw = localStorage.getItem(STORAGE_KEY);
            if (!raw) return null;
            const data = JSON.parse(raw);
            if (!data || typeof data !== 'object') return null;
            return data;
        } catch (_) {
            return null;
        }
    }

    function clearStateStorage() {
        try { localStorage.removeItem(STORAGE_KEY); } catch (_) { }
    }

    /* ---------- Утилиты ---------- */
    const $ = (sel) => document.querySelector(sel);
    const $$ = (sel) => Array.from(document.querySelectorAll(sel));

    const MONTHS_SHORT = [
        'янв.', 'февр.', 'мар.', 'апр.', 'мая', 'июн.',
        'июл.', 'авг.', 'сент.', 'окт.', 'нояб.', 'дек.'
    ];

    /** Формат «25 нояб. 2026 г» */
    function formatDateRu(date) {
        if (!date) return '—';
        const d = date.getDate();
        const m = MONTHS_SHORT[date.getMonth()];
        const y = date.getFullYear();
        return `${d} ${m} ${y} г`;
    }

    /** Показать тост */
    let toastTimer = null;
    function showToast(text, duration = 2600) {
        const el = $('#toast');
        if (!el) return;
        el.textContent = text;
        el.classList.add('is-visible');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => el.classList.remove('is-visible'), duration);
    }

    /* ---------- Переключение состояний ---------- */
    const screens = $$('.screen');

    function goToState(n) {
        state.currentState = n;
        if (n !== 1) { const no = document.querySelector('#btnNo.is-teleported'); if (no) no.style.display = 'none'; }
        screens.forEach((screen) => {
            const isTarget = Number(screen.dataset.state) === n;
            screen.classList.toggle('is-active', isTarget);
        });

        // Сохраняем прогресс (только финал и промежуточные > 0)
        if (n > 0) saveStateToStorage();

        if (n === 5) {
            initFinalState();
        }
    }

    /* ============================================================
       СОСТОЯНИЕ 0 — СЕРДЦЕ
       ============================================================ */
    const heartBtn = $('#heartBtn');
    const HOLD_DURATION = 1700; // мс до 100%
    let holdStart = 0;
    let holdRaf = null;
    let isHolding = false;

    function setHeartFill(v) {
        // v: 0..1
        heartBtn.style.setProperty('--fill', Math.max(0, Math.min(1, v)));
    }

    function holdTick() {
        if (!isHolding) return;
        const elapsed = performance.now() - holdStart;
        const progress = Math.min(1, elapsed / HOLD_DURATION);
        setHeartFill(progress);

        if (progress >= 1) {
            stopHolding();
            burstHeart();
            return;
        }
        holdRaf = requestAnimationFrame(holdTick);
    }

    function startHolding(e) {
        if (e) e.preventDefault();
        if (isHolding) return;
        isHolding = true;
        holdStart = performance.now();
        holdRaf = requestAnimationFrame(holdTick);
    }

    function stopHolding() {
        isHolding = false;
        if (holdRaf) {
            cancelAnimationFrame(holdRaf);
            holdRaf = null;
        }
    }

    /** Плавный сброс к 0, если отпустили раньше */
    function resetHeartSmoothly() {
        stopHolding();
        const current = parseFloat(getComputedStyle(heartBtn).getPropertyValue('--fill')) || 0;
        if (current <= 0) return;

        const startVal = current;
        const startTime = performance.now();
        const duration = 320;

        function step(now) {
            const t = Math.min(1, (now - startTime) / duration);
            const val = startVal * (1 - t);
            setHeartFill(val);
            if (t < 1) {
                requestAnimationFrame(step);
            } else {
                setHeartFill(0);
            }
        }
        requestAnimationFrame(step);
    }

    function burstHeart() {
        heartBtn.classList.add('is-burst');
        // После анимации — переход в состояние 1
        setTimeout(() => {
            goToState(1);
        }, 520);
    }

    if (heartBtn) {
        heartBtn.addEventListener('pointerdown', startHolding);
        heartBtn.addEventListener('pointerup', () => {
            if (isHolding) resetHeartSmoothly();
        });
        heartBtn.addEventListener('pointercancel', () => {
            if (isHolding) resetHeartSmoothly();
        });
        heartBtn.addEventListener('pointerleave', () => {
            if (isHolding) resetHeartSmoothly();
        });
        // Запрет контекстного меню на сердце
        heartBtn.addEventListener('contextmenu', (e) => e.preventDefault());
    }

    /* ============================================================
       СОСТОЯНИЕ 1 — КНОПКА «НЕТ» (телепорт)
       ============================================================ */
    const btnNo = $('#btnNo');
    const btnYes = $('#btnYes');

    let teleportLock = false;

    function teleportNoButton(pointerX = null, pointerY = null) {
        if (!btnNo) return;
        if (teleportLock) return;
        teleportLock = true;
        setTimeout(() => { teleportLock = false; }, 120);

        const rect = btnNo.getBoundingClientRect();
        const btnW = rect.width || 120;
        const btnH = rect.height || 48;

        // Зона телепорта — текущая активная карточка (или экран)
        const zone = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };

        const pad = 12;
        const minX = zone.left + pad;
        const maxX = Math.max(minX, zone.right - btnW - pad);
        const minY = zone.top + pad;
        const maxY = Math.max(minY, zone.bottom - btnH - pad);

        // Запретные зоны — заголовок, гифка, «Да», дата, чипсы
        const forbidden = [];
        const activeScreen = document.querySelector('.screen.is-active');
        if (activeScreen) {
            activeScreen.querySelectorAll(
                '.card__title, .card__subtitle, .card__gif, #btnYes, .date-field, .chips, .btn--primary'
            ).forEach((el) => {
                const r = el.getBoundingClientRect();
                if (r.width > 0 && r.height > 0) {
                    forbidden.push({
                        x1: r.left - 10, y1: r.top - 10,
                        x2: r.right + 10, y2: r.bottom + 10
                    });
                }
            });
        }

        function collides(x, y) {
            const bx1 = x, by1 = y, bx2 = x + btnW, by2 = y + btnH;
            for (const f of forbidden) {
                if (bx1 < f.x2 && bx2 > f.x1 && by1 < f.y2 && by2 > f.y1) return true;
            }
            return false;
        }

        let x = minX, y = minY, found = false;
        for (let i = 0; i < 100; i++) {
            x = minX + Math.random() * (maxX - minX);
            y = minY + Math.random() * (maxY - minY);

            const farFromPointer = pointerX === null ||
                Math.hypot(x + btnW / 2 - pointerX, y + btnH / 2 - pointerY) >= 130;

            if (farFromPointer && !collides(x, y)) {
                found = true;
                break;
            }
        }

        // Не нашли — ставим в правый нижний угол карточки (гарантированно в зоне)
        if (!found) {
            x = maxX;
            y = maxY;
        }

        if (!btnNo.classList.contains('is-teleported')) {
            btnNo.classList.add('is-teleported');
            // внутри .card (backdrop-filter) position: fixed считается от карточки
            document.body.appendChild(btnNo);
            btnNo.style.left = `${rect.left}px`;
            btnNo.style.top = `${rect.top}px`;
            btnNo.style.position = 'fixed';
            btnNo.style.zIndex = '50';
            btnNo.style.margin = '0';
            btnNo.style.position = 'fixed';
            void btnNo.offsetWidth;
            btnNo.style.transition = 'left 420ms cubic-bezier(0.22,1,0.36,1), top 420ms cubic-bezier(0.22,1,0.36,1)';
        }

        btnNo.style.left = `${x}px`;
        btnNo.style.top = `${y}px`;
        btnNo.style.right = 'auto';
        btnNo.style.bottom = 'auto';
    }

    if (btnNo) {
        // Desktop — при наведении
        btnNo.addEventListener('mouseenter', (e) => {
            teleportNoButton(e.clientX, e.clientY);
        });

        // Touch / click — при pointerdown (до click)
        btnNo.addEventListener('pointerdown', (e) => {
            e.preventDefault();
            teleportNoButton(e.clientX, e.clientY);
        });

        // На всякий случай — click тоже телепортирует
        btnNo.addEventListener('click', (e) => {
            e.preventDefault();
            teleportNoButton(e.clientX, e.clientY);
        });
    }

    if (btnYes) {
        btnYes.addEventListener('click', () => {
            goToState(2);
        });
    }

    /* ============================================================
       СОСТОЯНИЕ 2 — ПОДТВЕРЖДЕНИЕ
       ============================================================ */
    const btnConfirmYes = $('#btnConfirmYes');
    if (btnConfirmYes) {
        btnConfirmYes.addEventListener('click', () => goToState(3));
    }

    /* ============================================================
       СОСТОЯНИЕ 3 — ВЫБОР ДАТЫ
       ============================================================ */
    const dateInput = $('#dateInput');
    const dateTrigger = $('#dateTrigger');
    const dateText = $('#dateText');
    const btnDateConfirm = $('#btnDateConfirm');

    function openNativePicker() {
        if (!dateInput) return;
        // showPicker() — современные браузеры
        if (typeof dateInput.showPicker === 'function') {
            try {
                dateInput.showPicker();
                return;
            } catch (_) { /* fallback ниже */ }
        }
        // Fallback: фокус + клик
        dateInput.focus();
        dateInput.click();
    }

    if (dateTrigger) {
        dateTrigger.addEventListener('click', openNativePicker);
    }

    if (dateInput) {
        // Минимальная дата — сегодня
        const today = new Date();
        today.setDate(today.getDate() + 1); // с завтрашнего дня: отсчёт идёт до 00:00
        const yyyy = today.getFullYear();
        const mm = String(today.getMonth() + 1).padStart(2, '0');
        const dd = String(today.getDate()).padStart(2, '0');
        dateInput.min = `${yyyy}-${mm}-${dd}`;

        dateInput.addEventListener('click', openNativePicker);
        dateInput.addEventListener('change', () => {
            if (!dateInput.value) {
                state.selectedDate = null;
                dateText.textContent = '';
                dateTrigger.classList.remove('is-set');
                btnDateConfirm.disabled = true;
                return;
            }
            // Парсим YYYY-MM-DD как локальную дату
            const [yy, mm2, dd2] = dateInput.value.split('-').map(Number);
            const d = new Date(yy, mm2 - 1, dd2);
            state.selectedDate = d;
            dateText.textContent = formatDateRu(d);
            dateTrigger.classList.add('is-set');
            btnDateConfirm.disabled = false;
        });
    }

    if (btnDateConfirm) {
        btnDateConfirm.addEventListener('click', () => {
            if (!state.selectedDate) return;
            goToState(4);
        });
    }

    /* ============================================================
   СОСТОЯНИЕ 4 — ВЫБОР АКТИВНОСТИ (мультивыбор)
   ============================================================ */
    const chips = $$('.chip');
    const btnActivityNext = $('#btnActivityNext');

    // state.selectedActivity — массив строк
    if (!Array.isArray(state.selectedActivity)) state.selectedActivity = [];

    chips.forEach((chip) => {
        chip.addEventListener('click', () => {
            const value = chip.dataset.activity;
            const idx = state.selectedActivity.indexOf(value);

            if (idx === -1) {
                state.selectedActivity.push(value);
                chip.classList.add('is-selected');
                chip.setAttribute('aria-checked', 'true');
            } else {
                state.selectedActivity.splice(idx, 1);
                chip.classList.remove('is-selected');
                chip.setAttribute('aria-checked', 'false');
            }

            if (btnActivityNext) {
                btnActivityNext.disabled = state.selectedActivity.length === 0;
            }
        });
    });

    if (btnActivityNext) {
        btnActivityNext.addEventListener('click', () => {
            if (!state.selectedActivity || state.selectedActivity.length === 0) return;
            goToState(5);
        });
    }

    /* ============================================================
       СОСТОЯНИЕ 5 — ФИНАЛ + ТАЙМЕР + ОТПРАВКА НА СЕРВЕР
       ============================================================ */
    const finalDateEl = $('#finalDate');
    const summaryDateEl = $('#summaryDate');
    const summaryActivityEl = $('#summaryActivity');
    const timerDone = $('#timerDone');
    const timerEl = $('#timer');

    let timerInterval = null;
    let targetDate = null;

    function initFinalState() {
        const formatted = formatDateRu(state.selectedDate);
        if (finalDateEl) finalDateEl.textContent = formatted;
        if (summaryDateEl) summaryDateEl.textContent = formatted;

        const activities = Array.isArray(state.selectedActivity)
            ? state.selectedActivity
            : (state.selectedActivity ? [state.selectedActivity] : []);
        if (summaryActivityEl) {
            summaryActivityEl.textContent = activities.length ? activities.join(', ') : '—';
        }

        if (state.selectedDate) {
            const d = new Date(state.selectedDate);
            d.setHours(0, 0, 0, 0);
            targetDate = d;
            startTimer();
        }

        saveStateToStorage();
        sendInvitation();
    }

    function startTimer() {
        if (timerInterval) clearInterval(timerInterval);
        if (!targetDate) return;

        function tick() {
            const now = Date.now();
            const diff = targetDate.getTime() - now;

            if (diff <= 0) {
                if (timerEl) timerEl.style.display = 'none';
                if (timerDone) timerDone.hidden = false;
                clearInterval(timerInterval);
                timerInterval = null;
                return;
            }

            if (timerEl) timerEl.style.display = '';
            if (timerDone) timerDone.hidden = true;

            const totalSeconds = Math.floor(diff / 1000);
            const days = Math.floor(totalSeconds / 86400);
            const hours = Math.floor((totalSeconds % 86400) / 3600);
            const minutes = Math.floor((totalSeconds % 3600) / 60);
            const seconds = totalSeconds % 60;

            setTimerValue('#tDays', days);
            setTimerValue('#tHours', hours);
            setTimerValue('#tMinutes', minutes);
            setTimerValue('#tSeconds', seconds);
        }

        tick();
        timerInterval = setInterval(tick, 1000);
    }

    function setTimerValue(sel, val) {
        const el = $(sel);
        if (el) el.textContent = String(val).padStart(2, '0');
    }

    function showTelegram(url) {
        if (!url) return;
        const link = $('#tgLink');
        link.href = url;
        link.hidden = false;
    }

    async function sendInvitation() {
        if (!state.selectedDate) return;
        const activities = Array.isArray(state.selectedActivity)
            ? state.selectedActivity
            : (state.selectedActivity ? [state.selectedActivity] : []);
        if (activities.length === 0) return;

        const d = state.selectedDate;
        const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

        const payload = {
            date: iso,
            activities: activities      // ← массив
        };

        const body = JSON.stringify(payload);
        try { if (localStorage.getItem('invitationSent') === body) { showTelegram(localStorage.getItem('invitationTgLink')); return; } } catch (_) { }
        try {
            const res = await fetch('/api/invitation', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload)
            });

            if (res.ok) {
                try { localStorage.setItem('invitationSent', body); } catch (_) { }
                const { telegramUrl } = await res.json();
                showTelegram(telegramUrl);
                try { localStorage.setItem('invitationTgLink', telegramUrl || ''); } catch (_) { }
                showToast('Приглашение сохранено 💜');
                console.log('[invitation] Сохранено:', payload);
            } else {
                const err = await res.json().catch(() => ({}));
                console.warn('[invitation] Ошибка сервера:', err);
                showToast('Не удалось сохранить 😔');
            }
        } catch (e) {
            console.error('[invitation] Сетевая ошибка:', e);
            showToast('Нет связи с сервером 😔');
        }
    }

    /* ============================================================
       ФОНОВЫЕ ЧАСТИЦЫ (canvas)
       ============================================================ */
    const canvas = $('#bgCanvas');
    if (canvas) {
        const ctx = canvas.getContext('2d');
        let particles = [];
        let w = 0, h = 0;
        let rafId = null;

        function resize() {
            const dpr = Math.min(window.devicePixelRatio || 1, 2);
            w = window.innerWidth;
            h = window.innerHeight;
            canvas.width = Math.floor(w * dpr);
            canvas.height = Math.floor(h * dpr);
            canvas.style.width = w + 'px';
            canvas.style.height = h + 'px';
            ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        }

        function makeParticles() {
            const count = Math.min(60, Math.floor((w * h) / 18000));
            particles = [];
            for (let i = 0; i < count; i++) {
                particles.push({
                    x: Math.random() * w,
                    y: Math.random() * h,
                    r: Math.random() * 2.2 + 0.6,
                    vx: (Math.random() - 0.5) * 0.25,
                    vy: -Math.random() * 0.35 - 0.05,
                    alpha: Math.random() * 0.5 + 0.15,
                    hue: Math.random() > 0.5 ? '199,125,255' : '255,110,199'
                });
            }
        }

        function draw() {
            ctx.clearRect(0, 0, w, h);
            for (const p of particles) {
                p.x += p.vx;
                p.y += p.vy;
                if (p.y < -10) { p.y = h + 10; p.x = Math.random() * w; }
                if (p.x < -10) p.x = w + 10;
                if (p.x > w + 10) p.x = -10;

                ctx.beginPath();
                ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
                ctx.fillStyle = `rgba(${p.hue}, ${p.alpha})`;
                ctx.shadowColor = `rgba(${p.hue}, 0.8)`;
                ctx.shadowBlur = 12;
                ctx.fill();
            }
            rafId = requestAnimationFrame(draw);
        }

        function initCanvas() {
            resize();
            makeParticles();
            if (rafId) cancelAnimationFrame(rafId);
            draw();
        }

        initCanvas();
        window.addEventListener('resize', () => {
            resize();
            makeParticles();
        });
    }

    /* ============================================================
       ИНИЦИАЛИЗАЦИЯ
       ============================================================ */
    // Гарантируем, что на старте активен экран 0
    (function restore() {
        const saved = loadStateFromStorage();

        if (saved && saved.state === 5 && saved.selectedDate) {
            // Пользователь уже прошёл всё — показываем финал
            const [yy, mm, dd] = saved.selectedDate.split('-').map(Number);
            state.selectedDate = new Date(yy, mm - 1, dd);
            state.selectedActivity = Array.isArray(saved.selectedActivity)
                ? saved.selectedActivity
                : (saved.selectedActivity ? [saved.selectedActivity] : []);
            state.currentState = 5;

            // Прячем все экраны, показываем 5
            screens.forEach((s) => s.classList.toggle('is-active', Number(s.dataset.state) === 5));
            initFinalState();
            return;
        }

        // Иначе — старт с нуля
        goToState(0);
    })();

})();
