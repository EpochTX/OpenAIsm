// ==UserScript==
// @name        ChatGPT 降智检测
// @namespace   https://github.com/EpochTX/OpenAIsm
// @version     1.6
// @description ChatGPT 模型路由监测：请求与服务端模型标识对照，默认轻量悬浮胶囊
// @author      epochtx
// @match       https://chatgpt.com/*
// @match       https://chat.openai.com/*
// @updateURL   https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/Checker.user.js
// @downloadURL https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/Checker.user.js
// @grant       none
// ==/UserScript==

(() => {
    "use strict";

    const VERSION = "1.6";

    if (window.__CHATGPT_ROUTE_CHECKER_V6__) {
        return;
    }
    window.__CHATGPT_ROUTE_CHECKER_V6__ = true;

    const nativeFetch = window.fetch.bind(window);
    const NativeXHR = window.XMLHttpRequest;
    const nativeXHROpen = NativeXHR.prototype.open;
    const nativeXHRSend = NativeXHR.prototype.send;
    const nativeBeacon = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null;
    const NativeWebSocket = window.WebSocket;

    const state = {
        active: false,
        turnKey: null,
        requestModel: null,
        thinkingEffort: null,
        serverModel: null,
        isCollapsed: true
    };

    const oldPanel = document.getElementById("__chatgpt_route_checker_panel__");
    if (oldPanel) oldPanel.remove();

    const oldStyle = document.getElementById("__chatgpt_route_checker_style__");
    if (oldStyle) oldStyle.remove();

    const styleEl = document.createElement("style");
    styleEl.id = "__chatgpt_route_checker_style__";
    styleEl.textContent = `
        #__chatgpt_route_checker_panel__ {
            --rc-bg: rgba(255,255,255,.96);
            --rc-card: rgba(248,250,255,.92);
            --rc-text: #202638;
            --rc-muted: #7b8497;
            --rc-border: rgba(93,108,143,.15);
            --rc-surface: rgba(104,119,158,.075);
            --rc-accent: #6558e8;
            --rc-good: #138568;
            --rc-warn: #b77a19;
            --rc-bad: #d34d65;
            position: fixed;
            right: 16px;
            bottom: 20px;
            z-index: 2147483647;
            box-sizing: border-box;
            width: min(346px, calc(100vw - 16px));
            max-width: calc(100vw - 16px);
            max-height: calc(100vh - 16px);
            padding: 1px;
            overflow: auto;
            color: var(--rc-text);
            background: linear-gradient(145deg, rgba(112,105,255,.72), rgba(53,190,205,.42) 48%, rgba(255,255,255,.5));
            border: 1px solid transparent;
            border-radius: 23px;
            background-clip: padding-box, border-box;
            box-shadow: 0 18px 48px rgba(38,48,86,.18), 0 3px 10px rgba(38,48,86,.08);
            backdrop-filter: blur(22px) saturate(155%);
            -webkit-backdrop-filter: blur(22px) saturate(155%);
            font: 13px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            touch-action: none;
            user-select: none;
            cursor: grab;
            transition: border-radius .22s ease, box-shadow .22s ease;
        }
        @media (prefers-color-scheme: dark) {
            #__chatgpt_route_checker_panel__ {
                --rc-bg: rgba(24,26,34,.97);
                --rc-card: rgba(34,37,48,.88);
                --rc-text: #f1f3fb;
                --rc-muted: #9da6ba;
                --rc-border: rgba(197,207,238,.13);
                --rc-surface: rgba(220,228,255,.075);
                --rc-accent: #a69cff;
                --rc-good: #6cdbb8;
                --rc-warn: #f2c477;
                --rc-bad: #ff9aaa;
                box-shadow: 0 20px 55px rgba(0,0,0,.42), 0 3px 12px rgba(0,0,0,.22);
            }
        }
        :root.dark #__chatgpt_route_checker_panel__,
        html.dark #__chatgpt_route_checker_panel__,
        body.dark #__chatgpt_route_checker_panel__,
        :root[data-theme="dark"] #__chatgpt_route_checker_panel__,
        :root[data-color-scheme="dark"] #__chatgpt_route_checker_panel__ {
            --rc-bg: rgba(24,26,34,.97);
            --rc-card: rgba(34,37,48,.88);
            --rc-text: #f1f3fb;
            --rc-muted: #9da6ba;
            --rc-border: rgba(197,207,238,.13);
            --rc-surface: rgba(220,228,255,.075);
            --rc-accent: #a69cff;
            --rc-good: #6cdbb8;
            --rc-warn: #f2c477;
            --rc-bad: #ff9aaa;
        }
        :root.light #__chatgpt_route_checker_panel__,
        html.light #__chatgpt_route_checker_panel__,
        :root[data-theme="light"] #__chatgpt_route_checker_panel__,
        :root[data-color-scheme="light"] #__chatgpt_route_checker_panel__ {
            --rc-bg: rgba(255,255,255,.96);
            --rc-card: rgba(248,250,255,.92);
            --rc-text: #202638;
            --rc-muted: #7b8497;
            --rc-border: rgba(93,108,143,.15);
            --rc-surface: rgba(104,119,158,.075);
            --rc-accent: #6558e8;
            --rc-good: #138568;
            --rc-warn: #b77a19;
            --rc-bad: #d34d65;
        }
        #__chatgpt_route_checker_panel__.collapsed {
            width: max-content;
            border-radius: 999px;
            overflow: hidden;
        }
        #__chatgpt_route_checker_panel__.dragging {
            cursor: grabbing;
            transition: none !important;
            box-shadow: 0 24px 58px rgba(38,48,86,.24);
        }
        #__chatgpt_route_checker_panel__ * { box-sizing: border-box; }
        #__chatgpt_route_checker_panel__ .cg-rc-shell {
            position: relative;
            width: 100%;
            overflow: hidden;
            color: var(--rc-text);
            background: var(--rc-bg);
            border-radius: inherit;
            isolation: isolate;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-shell-expanded::before {
            content: "";
            position: absolute;
            z-index: -1;
            top: -76px;
            right: -55px;
            width: 190px;
            height: 150px;
            border-radius: 50%;
            background: radial-gradient(ellipse, rgba(112,105,255,.13), transparent 70%);
            pointer-events: none;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-body { padding: 16px; }
        #__chatgpt_route_checker_panel__ .cg-rc-header,
        #__chatgpt_route_checker_panel__ .cg-rc-brand,
        #__chatgpt_route_checker_panel__ .cg-rc-header-actions,
        #__chatgpt_route_checker_panel__ .cg-rc-status,
        #__chatgpt_route_checker_panel__ .cg-rc-status-copy,
        #__chatgpt_route_checker_panel__ .cg-rc-section-heading,
        #__chatgpt_route_checker_panel__ .cg-rc-server-top,
        #__chatgpt_route_checker_panel__ .cg-rc-info-top,
        #__chatgpt_route_checker_panel__ .cg-rc-footer {
            display: flex;
            align-items: center;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-header,
        #__chatgpt_route_checker_panel__ .cg-rc-section-heading,
        #__chatgpt_route_checker_panel__ .cg-rc-info-top,
        #__chatgpt_route_checker_panel__ .cg-rc-footer {
            justify-content: space-between;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-header { gap: 12px; margin-bottom: 15px; }
        #__chatgpt_route_checker_panel__ .cg-rc-brand { gap: 10px; min-width: 0; }
        #__chatgpt_route_checker_panel__ .cg-rc-mark {
            display: grid;
            place-items: center;
            flex: 0 0 auto;
            width: 36px;
            height: 36px;
            color: #fff;
            border-radius: 12px;
            background: linear-gradient(145deg, #7568f6, #4d8fe9 58%, #39b9c3);
            box-shadow: 0 5px 13px rgba(94,104,224,.28), inset 0 1px 0 rgba(255,255,255,.3);
            font-size: 11px;
            font-weight: 800;
            letter-spacing: -.5px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-brand-copy { min-width: 0; }
        #__chatgpt_route_checker_panel__ .cg-rc-heading {
            color: var(--rc-text);
            font-size: 14px;
            font-weight: 750;
            letter-spacing: -.25px;
            line-height: 1.35;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-kicker {
            margin-top: 3px;
            color: var(--rc-muted);
            font-size: 9px;
            font-weight: 650;
            letter-spacing: 1px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-header-actions { gap: 7px; }
        #__chatgpt_route_checker_panel__ .cg-rc-live {
            display: inline-flex;
            align-items: center;
            gap: 6px;
            padding: 5px 8px;
            color: var(--rc-muted);
            background: var(--rc-surface);
            border: 1px solid var(--rc-border);
            border-radius: 999px;
            font-size: 9px;
            font-weight: 750;
            letter-spacing: .55px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-live-dot,
        #__chatgpt_route_checker_panel__ .cg-rc-mini-dot {
            width: 7px;
            height: 7px;
            flex: 0 0 7px;
            border-radius: 50%;
            background: var(--rc-status);
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--rc-status) 15%, transparent);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-collapse-mini {
            display: grid;
            place-items: center;
            width: 28px;
            height: 28px;
            padding: 0;
            color: var(--rc-muted);
            background: var(--rc-surface);
            border: 1px solid var(--rc-border);
            border-radius: 9px;
            cursor: pointer;
            font: 18px/1 system-ui, sans-serif;
            transition: color .15s ease, background .15s ease, transform .15s ease;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-collapse-mini:hover {
            color: var(--rc-text);
            background: color-mix(in srgb, var(--rc-accent) 12%, var(--rc-surface));
            transform: translateY(-1px);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-status {
            gap: 10px;
            padding: 11px 12px;
            color: var(--rc-status);
            background: color-mix(in srgb, var(--rc-status) 8%, var(--rc-bg));
            border: 1px solid color-mix(in srgb, var(--rc-status) 23%, transparent);
            border-radius: 14px;
            margin-bottom: 15px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-status-icon {
            display: grid;
            place-items: center;
            flex: 0 0 auto;
            width: 30px;
            height: 30px;
            border-radius: 10px;
            background: color-mix(in srgb, var(--rc-status) 14%, transparent);
            font-size: 16px;
            font-weight: 750;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-status-copy {
            flex: 1;
            min-width: 0;
            align-items: flex-start;
            flex-direction: column;
            gap: 2px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-status-title {
            font-size: 12px;
            font-weight: 750;
            line-height: 1.4;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-status-subtitle {
            color: var(--rc-muted);
            font-size: 10px;
            line-height: 1.35;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-status-tag {
            flex: 0 0 auto;
            padding: 4px 7px;
            color: var(--rc-status);
            background: color-mix(in srgb, var(--rc-status) 12%, transparent);
            border-radius: 7px;
            font: 750 9px/1.3 ui-monospace, SFMono-Regular, Menlo, monospace;
            letter-spacing: .3px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-section-heading {
            gap: 8px;
            margin: 0 2px 8px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-section-title {
            color: var(--rc-text);
            font-size: 11px;
            font-weight: 750;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-section-meta {
            color: var(--rc-muted);
            font-size: 9px;
            font-weight: 650;
            letter-spacing: .8px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-server-card {
            padding: 12px;
            background: var(--rc-card);
            border: 1px solid var(--rc-border);
            border-radius: 14px;
            box-shadow: inset 0 1px 0 rgba(255,255,255,.28);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-server-top { gap: 10px; min-width: 0; }
        #__chatgpt_route_checker_panel__ .cg-rc-server-icon {
            display: grid;
            place-items: center;
            flex: 0 0 auto;
            width: 31px;
            height: 31px;
            color: var(--rc-accent);
            background: color-mix(in srgb, var(--rc-accent) 12%, transparent);
            border-radius: 10px;
            font-size: 12px;
            font-weight: 800;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-server-copy { min-width: 0; flex: 1; }
        #__chatgpt_route_checker_panel__ .cg-rc-server-label {
            color: var(--rc-muted);
            font-size: 10px;
            margin-bottom: 3px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-main-model {
            color: var(--rc-text);
            font: 650 14px/1.45 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
            overflow-wrap: anywhere;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-model-empty {
            color: var(--rc-muted);
            font: 450 12px/1.5 system-ui, sans-serif;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-field {
            margin-top: 8px;
            padding-top: 8px;
            color: var(--rc-muted);
            border-top: 1px solid var(--rc-border);
            font: 9px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
            overflow-wrap: anywhere;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-request-section { margin-top: 14px; }
        #__chatgpt_route_checker_panel__ .cg-rc-info-grid {
            display: grid;
            grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
            gap: 8px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-info-card {
            min-width: 0;
            padding: 10px;
            background: var(--rc-surface);
            border: 1px solid var(--rc-border);
            border-radius: 12px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-info-top { gap: 5px; }
        #__chatgpt_route_checker_panel__ .cg-rc-info-label {
            color: var(--rc-muted);
            font-size: 10px;
            font-weight: 600;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-info-meta {
            color: var(--rc-muted);
            font: 8px ui-monospace, SFMono-Regular, Menlo, monospace;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-info-value {
            margin-top: 7px;
            color: var(--rc-accent);
            font: 650 11px/1.45 ui-monospace, SFMono-Regular, Menlo, monospace;
            overflow-wrap: anywhere;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-muted {
            color: var(--rc-muted);
            font: 450 11px/1.45 system-ui, sans-serif;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-footer {
            gap: 8px;
            margin-top: 13px;
            padding-top: 10px;
            color: var(--rc-muted);
            border-top: 1px solid var(--rc-border);
            font-size: 9px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-footer-note {
            display: inline-flex;
            align-items: center;
            gap: 6px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-footer-dot {
            width: 5px;
            height: 5px;
            border-radius: 50%;
            background: var(--rc-accent);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-shell-mini {
            display: flex;
            align-items: center;
            gap: 9px;
            width: auto;
            max-width: min(320px, calc(100vw - 18px));
            min-height: 47px;
            padding: 7px 12px 7px 7px;
            cursor: pointer;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-mark-mini {
            width: 31px;
            height: 31px;
            border-radius: 11px;
            font-size: 10px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-pill-copy {
            display: flex;
            flex-direction: column;
            gap: 1px;
            min-width: 0;
            line-height: 1.35;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-pill-title {
            color: var(--rc-text);
            font-size: 11px;
            font-weight: 750;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-pill-model {
            max-width: 230px;
            overflow: hidden;
            color: var(--rc-muted);
            font: 9px/1.4 ui-monospace, SFMono-Regular, Menlo, monospace;
            text-overflow: ellipsis;
            white-space: nowrap;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-mini-dot {
            margin-left: 2px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-chevron {
            margin-left: 1px;
            color: var(--rc-muted);
            font-size: 13px;
            transition: transform .18s ease;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-shell-mini:hover .cg-rc-chevron {
            transform: translateY(-2px);
        }
        #__chatgpt_route_checker_panel__ :focus-visible {
            outline: 2px solid var(--rc-accent);
            outline-offset: -3px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-shell-expanded {
            animation: cg-rc-enter .2s cubic-bezier(.2,.75,.25,1) both;
        }
        @keyframes cg-rc-enter {
            from { opacity: .65; transform: translateY(5px) scale(.985); }
            to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @media (max-width: 380px) {
            #__chatgpt_route_checker_panel__ .cg-rc-body { padding: 13px; }
            #__chatgpt_route_checker_panel__ .cg-rc-info-card { padding: 8px; }
        }
        @media (prefers-reduced-motion: reduce) {
            #__chatgpt_route_checker_panel__ *,
            #__chatgpt_route_checker_panel__ *::before,
            #__chatgpt_route_checker_panel__ *::after {
                animation-duration: .01ms !important;
                transition-duration: .01ms !important;
            }
        }
    `;
    document.head.appendChild(styleEl);

    const panel = document.createElement("div");
    panel.id = "__chatgpt_route_checker_panel__";
    document.documentElement.appendChild(panel);

    const POSITION_STORAGE_KEY = "__chatgpt_route_checker_position_v1__";
    const dragState = {
        active: false,
        pointerId: null,
        startX: 0,
        startY: 0,
        originLeft: 0,
        originTop: 0,
        moved: false,
        suppressClick: false
    };

    function clampPanelPosition(left, top) {
        const gap = 8;
        const width = panel.offsetWidth || 0;
        const height = panel.offsetHeight || 0;
        const maxLeft = Math.max(gap, window.innerWidth - width - gap);
        const maxTop = Math.max(gap, window.innerHeight - height - gap);
        return {
            left: Math.min(Math.max(left, gap), maxLeft),
            top: Math.min(Math.max(top, gap), maxTop)
        };
    }

    function setPanelPosition(left, top, persist = false) {
        const next = clampPanelPosition(left, top);
        panel.style.left = `${next.left}px`;
        panel.style.top = `${next.top}px`;
        panel.style.right = "auto";
        panel.style.bottom = "auto";

        if (persist) {
            try {
                localStorage.setItem(POSITION_STORAGE_KEY, JSON.stringify(next));
            } catch {}
        }
    }

    function restorePanelPosition() {
        try {
            const saved = JSON.parse(localStorage.getItem(POSITION_STORAGE_KEY) || "null");
            if (Number.isFinite(saved?.left) && Number.isFinite(saved?.top)) {
                setPanelPosition(saved.left, saved.top);
            }
        } catch {}
    }

    function keepPanelInViewport() {
        if (!panel.style.left && !panel.style.top) return;
        const rect = panel.getBoundingClientRect();
        setPanelPosition(rect.left, rect.top);
    }

    panel.addEventListener("pointerdown", event => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        if (event.target.closest("button")) return;
        dragState.suppressClick = false;

        const rect = panel.getBoundingClientRect();
        dragState.active = true;
        dragState.pointerId = event.pointerId;
        dragState.startX = event.clientX;
        dragState.startY = event.clientY;
        dragState.originLeft = rect.left;
        dragState.originTop = rect.top;
        dragState.moved = false;

        panel.classList.add("dragging");
        try { panel.setPointerCapture(event.pointerId); } catch {}
    });

    panel.addEventListener("pointermove", event => {
        if (!dragState.active || event.pointerId !== dragState.pointerId) return;

        const dx = event.clientX - dragState.startX;
        const dy = event.clientY - dragState.startY;

        if (!dragState.moved && Math.hypot(dx, dy) < 4) return;
        dragState.moved = true;
        event.preventDefault();
        setPanelPosition(dragState.originLeft + dx, dragState.originTop + dy);
    });

    function finishDrag(event) {
        if (!dragState.active || event.pointerId !== dragState.pointerId) return;

        if (dragState.moved) {
            const rect = panel.getBoundingClientRect();
            setPanelPosition(rect.left, rect.top, true);
            dragState.suppressClick = true;
            setTimeout(() => { dragState.suppressClick = false; }, 350);
        }

        dragState.active = false;
        dragState.pointerId = null;
        panel.classList.remove("dragging");
        try { panel.releasePointerCapture(event.pointerId); } catch {}
    }

    panel.addEventListener("pointerup", finishDrag);
    panel.addEventListener("pointercancel", finishDrag);
    window.addEventListener("resize", () => requestAnimationFrame(keepPanelInViewport));

    function esc(val) {
        return String(val).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[c]);
    }

    function pending(val) {
        return val ? `<span>${esc(val)}</span>` : '<span class="cg-rc-muted">等待捕获</span>';
    }

    function modelFamily(slug) {
        const m = String(slug || "").match(/^gpt-(\\d+)-(\\d+)/i);
        return m ? `gpt-${m[1]}-${m[2]}` : null;
    }

    function verdictInfo() {
        if (!state.active) return { text: "等待发送新消息", short: "待检测", symbol: "·", tag: "READY", color: "var(--rc-muted)" };
        if (!state.requestModel) return { text: "正在读取请求信息", short: "读取请求", symbol: "↻", tag: "REQUEST", color: "var(--rc-accent)" };
        if (!state.serverModel) return { text: "等待服务端返回模型信息", short: "等待响应", symbol: "…", tag: "PENDING", color: "var(--rc-warn)" };
        if (state.requestModel === state.serverModel) return { text: "请求与服务端模型标识一致", short: "模型一致", symbol: "✓", tag: "MATCH", color: "var(--rc-good)" };
        const reqFam = modelFamily(state.requestModel);
        const srvFam = modelFamily(state.serverModel);
        if (reqFam && srvFam && reqFam === srvFam) {
            return { text: "同系列，但具体模型标识不同", short: "同系列", symbol: "!", tag: "CHECK", color: "var(--rc-warn)" };
        }
        return { text: "请求与服务端模型标识不一致", short: "标识不同", symbol: "≠", tag: "DIFF", color: "var(--rc-bad)" };
    }

    function toggleCollapsed() {
        const old = panel.getBoundingClientRect();
        const positioned = Boolean(panel.style.left || panel.style.top);
        state.isCollapsed = !state.isCollapsed;
        render();
        if (positioned) {
            const alignRight = old.left + old.width / 2 > window.innerWidth / 2;
            const alignBottom = old.top + old.height / 2 > window.innerHeight / 2;
            setPanelPosition(alignRight ? old.right - panel.offsetWidth : old.left,
                alignBottom ? old.bottom - panel.offsetHeight : old.top);
        }
    }

    panel.addEventListener("click", event => {
        const target = event.target.closest("[data-rc-toggle]");
        // Pointer capture retargets a pill tap to the panel itself.
        if (!(target && panel.contains(target)) && !(state.isCollapsed && event.target === panel)) return;
        if (dragState.suppressClick) {
            dragState.suppressClick = false;
            return;
        }
        toggleCollapsed();
        if (event.detail === 0) panel.querySelector("[data-rc-toggle]")?.focus();
    });

    panel.addEventListener("keydown", event => {
        if (event.key === "Escape" && !state.isCollapsed) {
            event.preventDefault();
            toggleCollapsed();
            panel.querySelector("[data-rc-toggle]")?.focus();
        } else if (state.isCollapsed && event.target.closest("[data-rc-toggle]") &&
            (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            toggleCollapsed();
            panel.querySelector("[data-rc-toggle]")?.focus();
        }
    });

    function render() {
        const v = verdictInfo();
        panel.classList.toggle("collapsed", state.isCollapsed);
        panel.style.setProperty("--rc-status", v.color);

        const model = state.serverModel || state.requestModel;
        const pillTitle = v.short;
        const pillModel = model || v.text;
        const subtitle = state.active
            ? "本轮对话 · 正在监听服务端响应"
            : "发送消息后自动检测";
        const serverValue = state.serverModel
            ? esc(state.serverModel)
            : '<span class="cg-rc-model-empty">等待服务端返回…</span>';

        const html = state.isCollapsed ? `
            <div class="cg-rc-shell cg-rc-shell-mini" role="button" tabindex="0" aria-expanded="false"
                aria-label="${esc(v.text + (model ? "，" + model : "") + "，点击展开")}"
                title="${esc(pillTitle + " · " + pillModel + " · 点击展开 / 拖动移动")}" data-rc-toggle>
                <span class="cg-rc-mark cg-rc-mark-mini" aria-hidden="true">MR</span>
                <span class="cg-rc-pill-copy">
                    <span class="cg-rc-pill-title">${esc(pillTitle)}</span>
                    <span class="cg-rc-pill-model">${esc(pillModel)}</span>
                </span>
                <span class="cg-rc-mini-dot" aria-hidden="true"></span>
                <span class="cg-rc-chevron" aria-hidden="true">⌃</span>
            </div>
        ` : `
            <div class="cg-rc-shell cg-rc-shell-expanded">
                <div class="cg-rc-body">
                    <div class="cg-rc-header">
                        <div class="cg-rc-brand">
                            <span class="cg-rc-mark" aria-hidden="true">MR</span>
                            <div class="cg-rc-brand-copy">
                                <div class="cg-rc-heading">模型路由监测</div>
                                <div class="cg-rc-kicker">MODEL ROUTE · CHATGPT</div>
                            </div>
                        </div>
                        <div class="cg-rc-header-actions">
                            <span class="cg-rc-live"><span class="cg-rc-live-dot"></span>MONITOR</span>
                            <button type="button" class="cg-rc-collapse-mini" data-rc-toggle
                                aria-expanded="true" aria-label="收起检测面板" title="收起 (Esc)">−</button>
                        </div>
                    </div>

                    <div class="cg-rc-status" role="status">
                        <span class="cg-rc-status-icon" aria-hidden="true">${esc(v.symbol)}</span>
                        <span class="cg-rc-status-copy">
                            <span class="cg-rc-status-title">${esc(v.text)}</span>
                            <span class="cg-rc-status-subtitle">${esc(subtitle)}</span>
                        </span>
                        <span class="cg-rc-status-tag">${esc(v.tag)}</span>
                    </div>

                    <div class="cg-rc-section-heading">
                        <span class="cg-rc-section-title">服务端实际返回</span>
                        <span class="cg-rc-section-meta">SERVER RESPONSE</span>
                    </div>
                    <div class="cg-rc-server-card">
                        <div class="cg-rc-server-top">
                            <span class="cg-rc-server-icon" aria-hidden="true">S</span>
                            <span class="cg-rc-server-copy">
                                <span class="cg-rc-server-label">模型标识 · model_slug</span>
                                <span class="cg-rc-main-model">${serverValue}</span>
                            </span>
                        </div>
                        <div class="cg-rc-field">server_ste_metadata.model_slug</div>
                    </div>

                    <div class="cg-rc-section-heading cg-rc-request-section">
                        <span class="cg-rc-section-title">请求参数</span>
                        <span class="cg-rc-section-meta">REQUEST</span>
                    </div>
                    <div class="cg-rc-info-grid">
                        <div class="cg-rc-info-card">
                            <div class="cg-rc-info-top">
                                <span class="cg-rc-info-label">请求模型</span>
                                <span class="cg-rc-info-meta">MODEL</span>
                            </div>
                            <div class="cg-rc-info-value">${pending(state.requestModel)}</div>
                        </div>
                        <div class="cg-rc-info-card">
                            <div class="cg-rc-info-top">
                                <span class="cg-rc-info-label">思考强度</span>
                                <span class="cg-rc-info-meta">EFFORT</span>
                            </div>
                            <div class="cg-rc-info-value">${pending(state.thinkingEffort)}</div>
                        </div>
                    </div>

                    <div class="cg-rc-footer">
                        <span class="cg-rc-footer-note"><span class="cg-rc-footer-dot"></span>仅对比模型标识，不代表能力评级</span>
                        <span>v${VERSION}</span>
                    </div>
                </div>
            </div>
        `;

        // Avoid rebuilding identical DOM on repeated telemetry.
        if (panel.__rcRenderedHTML !== html) {
            const focused = panel.contains(document.activeElement);
            panel.innerHTML = html;
            panel.__rcRenderedHTML = html;
            if (focused) panel.querySelector("[data-rc-toggle]")?.focus({ preventScroll: true });
        }
        if (!dragState.active) requestAnimationFrame(keepPanelInViewport);
    }

    function extractTurnKey(req) {
        try {
            const msgs = Array.isArray(req?.messages) ? req.messages : [];
            for (let i = msgs.length - 1; i >= 0; i--) {
                if (msgs[i]?.author?.role === "user" && msgs[i]?.id) return msgs[i].id;
            }
            if (req?.message?.author?.role === "user") return req.message.id || null;
        } catch {}
        return null;
    }

    function resetTurn(key) {
        state.active = true;
        state.turnKey = key || `turn-${Date.now()}`;
        state.serverModel = null;
        state.requestModel = null;
        state.thinkingEffort = null;
    }

    function beginOrUpdateTurn(req) {
        const newKey = extractTurnKey(req);
        if (!state.active || (newKey && newKey !== state.turnKey)) {
            resetTurn(newKey);
        }
        if (typeof req?.model === "string") state.requestModel = req.model;
        if (typeof req?.thinking_effort === "string") state.thinkingEffort = req.thinking_effort;
        render();
    }

    function applyServerMetadata(meta) {
        if (!meta || typeof meta !== "object") return;
        if (typeof meta.model_slug === "string" && meta.model_slug !== state.serverModel) {
            state.serverModel = meta.model_slug;
            render();
        }
    }

    function scanObject(obj, depth = 0, seen = new WeakSet()) {
        if (obj == null || depth > 16) return;
        if (typeof obj === "string") {
            const t = obj.trim();
            if ((t.startsWith("{") || t.startsWith("[")) && (t.includes("model_slug") || t.includes("server_ste_metadata"))) {
                try { scanObject(JSON.parse(t), depth + 1, seen); } catch {}
            }
            return;
        }
        if (typeof obj !== "object" || seen.has(obj)) return;
        seen.add(obj);

        if (obj.type === "server_ste_metadata" && obj.metadata) applyServerMetadata(obj.metadata);
        if (obj.server_ste_metadata && typeof obj.server_ste_metadata === "object") applyServerMetadata(obj.server_ste_metadata);
        if (obj.turn_analytics?.server_ste_metadata) applyServerMetadata(obj.turn_analytics.server_ste_metadata);

        for (const val of Object.values(obj)) {
            scanObject(val, depth + 1, seen);
        }
    }

    function parseJSONCandidate(text) {
        if (!text) return;
        const val = text.trim();
        if (!val || val === "[DONE]") return;
        try { scanObject(JSON.parse(val)); } catch {}
    }

    function scanWholeText(text) {
        if (!text || typeof text !== "string") return;
        try { scanObject(JSON.parse(text)); } catch {}
        for (let line of text.split(/\r?\n/)) {
            line = line.trim();
            if (line.startsWith("data:")) line = line.slice(5).trim();
            parseJSONCandidate(line);
        }
    }

    async function watchStream(response) {
        if (!response?.body) {
            try { scanWholeText(await response.text()); } catch {}
            return;
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let eventData = [];

        try {
            while (true) {
                const { value, done } = await reader.read();
                if (done) break;
                buffer += decoder.decode(value, { stream: true });
                let idx;
                while ((idx = buffer.indexOf("\n")) !== -1) {
                    let line = buffer.slice(0, idx);
                    buffer = buffer.slice(idx + 1);
                    if (line.endsWith("\r")) line = line.slice(0, -1);
                    if (line === "") {
                        if (eventData.length) {
                            parseJSONCandidate(eventData.join("\n"));
                            eventData = [];
                        }
                        continue;
                    }
                    if (line.startsWith("data:")) {
                        eventData.push(line.slice(5).trimStart());
                        continue;
                    }
                    const trimmed = line.trim();
                    if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
                        parseJSONCandidate(trimmed);
                    }
                }
            }
        } catch {}
    }

    async function bodyToText(body) {
        try {
            if (body == null) return "";
            if (typeof body === "string") return body;
            if (body instanceof Blob) return await body.text();
            if (body instanceof URLSearchParams) return body.toString();
            if (body instanceof FormData) {
                const values = [];
                for (const [key, value] of body.entries()) {
                    values.push(`${key}=${typeof value === "string" ? value : "[blob]"}`);
                }
                return values.join("&");
            }
            if (body instanceof ArrayBuffer) return new TextDecoder().decode(body);
            if (ArrayBuffer.isView(body)) return new TextDecoder().decode(body);
        } catch {}
        return "";
    }

    async function getRequestText(input, init) {
        if (init?.body != null) return await bodyToText(init.body);
        if (input instanceof Request) {
            try { return await input.clone().text(); } catch {}
        }
        return "";
    }

    function urlPath(url) {
        try { return new URL(String(url || ""), location.href).pathname; } catch { return String(url || "").split("?")[0]; }
    }

    const isConversation = (u, m) => {
        if (m !== "POST") return false;
        const path = urlPath(u);
        return /\/backend-api\/(?:f\/)?conversation(?:\/|$)/.test(path)
            || /\/conversation(?:\/|$)/.test(path);
    };

    const isTelemetry = (u, m) => {
        if (m !== "POST") return false;
        const path = urlPath(u);
        return /\/ces\/v\d+\/telemetry\/intake(?:\/|$)/.test(path)
            || /\/telemetry\/intake(?:\/|$)/.test(path);
    };

    window.fetch = async function(input, init = {}) {
        const url = typeof input === "string" ? input : input?.url || "";
        const method = String(init.method || input?.method || "GET").toUpperCase();

        if (isConversation(url, method) || isTelemetry(url, method)) {
            const text = await getRequestText(input, init);
            if (isConversation(url, method)) {
                try { beginOrUpdateTurn(JSON.parse(text)); } catch {}
            } else {
                scanWholeText(text);
            }
        }

        const response = await nativeFetch(input, init);

        if (isConversation(url, method)) {
            try { watchStream(response.clone()); } catch {}
        }

        return response;
    };

    NativeXHR.prototype.open = function(method, url, ...rest) {
        this.__rcMethod = String(method || "GET").toUpperCase();
        this.__rcUrl = String(url || "");
        return nativeXHROpen.call(this, method, url, ...rest);
    };

    NativeXHR.prototype.send = function(body) {
        const url = this.__rcUrl || "";
        const method = this.__rcMethod || "GET";

        bodyToText(body).then(text => {
            if (isConversation(url, method)) {
                try { beginOrUpdateTurn(JSON.parse(text)); } catch {}
            } else if (isTelemetry(url, method)) {
                scanWholeText(text);
            }
        });

        if (isConversation(url, method) || isTelemetry(url, method)) {
            this.addEventListener("load", () => {
                try {
                    if (!this.responseType || this.responseType === "text") scanWholeText(this.responseText);
                    else if (this.responseType === "json") scanObject(this.response);
                } catch {}
            });
        }

        return nativeXHRSend.call(this, body);
    };

    if (nativeBeacon) {
        try {
            navigator.sendBeacon = function(url, data) {
                const method = "POST";
                if (isConversation(url, method) || isTelemetry(url, method)) {
                    bodyToText(data).then(text => {
                        if (isConversation(url, method)) {
                            try { beginOrUpdateTurn(JSON.parse(text)); } catch { scanWholeText(text); }
                        } else {
                            scanWholeText(text);
                        }
                    });
                }
                return nativeBeacon(url, data);
            };
        } catch {}
    }

    if (NativeWebSocket) {
        try {
            window.WebSocket = class RouteCheckerWebSocket extends NativeWebSocket {
                constructor(...args) {
                    super(...args);
                    this.addEventListener("message", event => {
                        bodyToText(event.data).then(scanWholeText);
                    });
                }

                send(data) {
                    bodyToText(data).then(scanWholeText);
                    return super.send(data);
                }
            };
        } catch {}
    }

    render();
    requestAnimationFrame(restorePanelPosition);
    console.log(`ChatGPT Route Checker v${VERSION} 已启动`);
})();
