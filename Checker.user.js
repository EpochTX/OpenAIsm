// ==UserScript==
// @name        ChatGPT 降智检测
// @namespace   https://github.com/EpochTX/OpenAIsm
// @version     1.8.1
// @description 简洁轻量的 ChatGPT 模型路由检测面板
// @author      epochtx
// @match       https://chatgpt.com/*
// @match       https://chat.openai.com/*
// @run-at      document-start
// @updateURL   https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/Checker.user.js
// @downloadURL https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/Checker.user.js
// @grant       none
// @noframes
// ==/UserScript==

(() => {
    "use strict";

    const VERSION = "1.8.1";

    if (window.top !== window.self) {
        return;
    }
    if (window.__CHATGPT_ROUTE_CHECKER_V6__) {
        return;
    }
    window.__CHATGPT_ROUTE_CHECKER_V6__ = true;

    const nativeFetch = typeof window.fetch === "function" ? window.fetch.bind(window) : null;
    const NativeXHR = window.XMLHttpRequest;
    const nativeXHROpen = NativeXHR ? NativeXHR.prototype.open : null;
    const nativeXHRSend = NativeXHR ? NativeXHR.prototype.send : null;
    const nativeBeacon = navigator.sendBeacon ? navigator.sendBeacon.bind(navigator) : null;
    const NativeWebSocket = window.WebSocket;
    const MAX_SCAN_CHARS = 2 * 1024 * 1024;

    const state = {
        active: false,
        turnSeq: 0,
        turnKey: null,
        requestModel: null,
        thinkingEffort: null,
        serverModel: null,
        serverFromStream: false,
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
            --rc-bg: rgba(255,255,255,.94);
            --rc-text: #202124;
            --rc-muted: #666c76;
            --rc-border: rgba(20,24,33,.12);
            --rc-surface: rgba(20,24,33,.045);
            --rc-accent: #2563eb;
            --rc-good: #087d59;
            --rc-warn: #93610b;
            --rc-bad: #b42336;
            position: fixed;
            right: 16px;
            bottom: 20px;
            z-index: 2147483647;
            box-sizing: border-box;
            width: min(306px, calc(100vw - 16px));
            max-width: calc(100vw - 16px);
            max-height: calc(100vh - 16px);
            overflow: auto;
            background: var(--rc-bg);
            color: var(--rc-text);
            border: 1px solid var(--rc-border);
            border-radius: 16px;
            backdrop-filter: blur(18px) saturate(140%);
            -webkit-backdrop-filter: blur(18px) saturate(140%);
            box-shadow: 0 10px 28px rgba(0,0,0,.12), 0 2px 7px rgba(0,0,0,.045);
            font: 13px/1.5 system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
            touch-action: none;
            user-select: none;
            cursor: grab;
        }
        @media (prefers-color-scheme: dark) {
            #__chatgpt_route_checker_panel__ {
                --rc-bg: rgba(29,30,34,.94);
                --rc-text: #f1f3f5;
                --rc-muted: #a6adb8;
                --rc-border: rgba(255,255,255,.12);
                --rc-surface: rgba(255,255,255,.06);
                --rc-accent: #93b8ff;
                --rc-good: #6ee7b7;
                --rc-warn: #f9cb73;
                --rc-bad: #fda4af;
            }
        }
        :root.dark #__chatgpt_route_checker_panel__,
        :root[data-theme="dark"] #__chatgpt_route_checker_panel__,
        body.dark #__chatgpt_route_checker_panel__ {
            --rc-bg: rgba(29,30,34,.94);
            --rc-text: #f1f3f5;
            --rc-muted: #a6adb8;
            --rc-border: rgba(255,255,255,.12);
            --rc-surface: rgba(255,255,255,.06);
            --rc-accent: #93b8ff;
            --rc-good: #6ee7b7;
            --rc-warn: #f9cb73;
            --rc-bad: #fda4af;
        }
        :root.light #__chatgpt_route_checker_panel__,
        :root[data-theme="light"] #__chatgpt_route_checker_panel__,
        body.light #__chatgpt_route_checker_panel__ {
            --rc-bg: rgba(255,255,255,.94);
            --rc-text: #202124;
            --rc-muted: #666c76;
            --rc-border: rgba(20,24,33,.12);
            --rc-surface: rgba(20,24,33,.045);
            --rc-accent: #2563eb;
            --rc-good: #087d59;
            --rc-warn: #93610b;
            --rc-bad: #b42336;
        }
        #__chatgpt_route_checker_panel__.collapsed {
            width: max-content;
            border-radius: 999px;
            overflow: hidden;
        }
        #__chatgpt_route_checker_panel__.dragging { cursor: grabbing; }
        #__chatgpt_route_checker_panel__ * { box-sizing: border-box; }
        #__chatgpt_route_checker_panel__ .cg-rc-body { padding: 13px 14px 12px; }
        #__chatgpt_route_checker_panel__ .cg-rc-header,
        #__chatgpt_route_checker_panel__ .cg-rc-row,
        #__chatgpt_route_checker_panel__ .cg-rc-footer {
            display: flex; align-items: center; justify-content: space-between; gap: 10px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-header { min-height: 30px; margin-bottom: 11px; }
        #__chatgpt_route_checker_panel__ .cg-rc-heading { font-size: 13px; font-weight: 650; letter-spacing: .1px; }
        #__chatgpt_route_checker_panel__ .cg-rc-verdict {
            display: flex; align-items: center; gap: 8px;
            color: var(--rc-status); font-weight: 600;
            background: var(--rc-surface);
            background: color-mix(in srgb, var(--rc-status) 7%, var(--rc-bg));
            border: 1px solid var(--rc-border);
            border-color: color-mix(in srgb, var(--rc-status) 18%, transparent);
            border-radius: 11px; padding: 9px 10px;
            margin-bottom: 10px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-dot {
            display: inline-block; width: 7px; height: 7px; flex: 0 0 7px;
            background: var(--rc-status); border-radius: 50%;
            box-shadow: 0 0 0 3px color-mix(in srgb, var(--rc-status) 13%, transparent);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-collapse-mini {
            display: grid; place-items: center; width: 27px; height: 27px;
            border: 1px solid var(--rc-border); border-radius: 8px; background: var(--rc-surface);
            color: var(--rc-muted); cursor: pointer; font: inherit; padding: 0;
            transition: background .15s ease, color .15s ease;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-collapse-mini:hover {
            color: var(--rc-text); background: var(--rc-surface);
        }
        #__chatgpt_route_checker_panel__ :focus-visible { outline: 2px solid var(--rc-accent); outline-offset: -3px; }
        #__chatgpt_route_checker_panel__ .cg-rc-card {
            background: var(--rc-surface);
            border: 1px solid var(--rc-border); border-radius: 11px;
            padding: 11px 12px; margin-bottom: 7px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-label {
            font-size: 10px; letter-spacing: .1px; color: var(--rc-muted);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-row-key { font-size: 11px; color: var(--rc-muted); }
        #__chatgpt_route_checker_panel__ .cg-rc-field {
            font: 10px/1.5 ui-monospace, monospace; color: var(--rc-muted);
            overflow-wrap: anywhere; margin-top: 7px; padding-top: 7px; opacity: .85;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-main-model {
            color: var(--rc-text); font: 600 14px/1.55 ui-monospace, Menlo, Consolas, monospace;
            letter-spacing: -.2px; overflow-wrap: anywhere; margin-top: 4px;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-list { padding: 0 3px; }
        #__chatgpt_route_checker_panel__ .cg-rc-row {
            min-height: 35px; padding: 8px 0; border-bottom: 1px solid var(--rc-border);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-row:last-child { border-bottom: 0; }
        #__chatgpt_route_checker_panel__ .cg-rc-row-val {
            min-width: 0; overflow-wrap: anywhere; text-align: right;
            font: 550 11px/1.5 ui-monospace, Menlo, Consolas, monospace;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-footer {
            margin-top: 8px; padding-top: 8px; border-top: 1px solid var(--rc-border);
            font-size: 9px; color: var(--rc-muted);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-status-pill {
            display: flex; align-items: center; gap: 8px; padding: 8px 12px;
            min-height: 38px; max-width: min(280px, calc(100vw - 18px));
            background: var(--rc-bg); border: 1px solid var(--rc-border);
            box-shadow: 0 5px 18px rgba(0,0,0,.10), 0 1px 3px rgba(0,0,0,.04);
            border-radius: inherit; font-size: 11px; font-weight: 600; cursor: grab;
            transition: box-shadow .15s ease, border-color .15s ease;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-status-pill:hover {
            background: var(--rc-bg);
            border-color: color-mix(in srgb, var(--rc-accent) 30%, var(--rc-border));
            box-shadow: 0 7px 22px rgba(0,0,0,.13);
        }
        #__chatgpt_route_checker_panel__ .cg-rc-pill-text {
            color: var(--rc-text); font-weight: 600; letter-spacing: .05px;
            white-space: nowrap; overflow: hidden; text-overflow: ellipsis;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-chevron {
            flex-shrink: 0; color: var(--rc-muted); font-size: 12px; opacity: .8;
        }
        #__chatgpt_route_checker_panel__ .cg-rc-muted { color: var(--rc-muted); font-weight: 400; }
        #__chatgpt_route_checker_panel__ .cg-rc-value { color: var(--rc-accent); }
        @media (prefers-reduced-motion: reduce) {
            #__chatgpt_route_checker_panel__ *,
            #__chatgpt_route_checker_panel__ *::before,
            #__chatgpt_route_checker_panel__ *::after {
                transition-duration: .01ms !important;
            }
        }
    `;

    const panel = document.createElement("div");
    panel.id = "__chatgpt_route_checker_panel__";

    function ensureMounted() {
        const styleHost = document.head || document.documentElement;
        if (styleHost && !styleEl.isConnected) {
            styleHost.appendChild(styleEl);
        }
        const panelHost = document.documentElement;
        if (panelHost && !panel.isConnected) {
            panelHost.appendChild(panel);
        }
    }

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
        if (!panel.isConnected || (!panel.style.left && !panel.style.top)) return;
        const rect = panel.getBoundingClientRect();
        setPanelPosition(rect.left, rect.top);
    }

    panel.addEventListener("pointerdown", event => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        if (event.target instanceof Element && event.target.closest("button")) return;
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
        return String(val == null ? "" : val).replace(/[&<>"']/g, c => ({
            "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
        })[c]);
    }

    function pending(val) {
        return val ? `<span class="cg-rc-value">${esc(val)}</span>` : '<span class="cg-rc-muted">—</span>';
    }

    function modelTier(slug) {
        const s = String(slug || "").toLowerCase();
        if (/(?:^|[-_.])nano(?:$|[-_.])/.test(s)) return "nano";
        if (/(?:^|[-_.])mini(?:$|[-_.])/.test(s)) return "mini";
        if (/(?:^|[-_.])pro(?:$|[-_.])/.test(s)) return "pro";
        return "standard";
    }

    function modelFamily(slug) {
        const s = String(slug || "").trim().toLowerCase();
        if (!s) return null;
        let m = s.match(/^(?:chat)?gpt-(\d+)[.-](\d+)(?:$|[-_.])/);
        if (m) return `gpt-${m[1]}.${m[2]}`;
        m = s.match(/^(?:chat)?gpt-(\d+o)(?:$|[-_.])/);
        if (m) return `gpt-${m[1]}`;
        m = s.match(/^(?:chat)?gpt-(\d+)(?:$|[-_.])/);
        if (m) return `gpt-${m[1]}`;
        m = s.match(/^(o\d+)(?:$|[-_.])/);
        if (m) return m[1];
        return null;
    }

    function isSameSeries(reqModel, srvModel) {
        if (modelTier(reqModel) !== modelTier(srvModel)) return false;
        const reqFam = modelFamily(reqModel);
        const srvFam = modelFamily(srvModel);
        return Boolean(reqFam && srvFam && reqFam === srvFam);
    }

    function verdictInfo() {
        if (!state.active) return { text: "等待发送新消息", short: "待检测", color: "var(--rc-muted)" };
        if (!state.requestModel) return { text: "读取请求中", short: "读取请求", color: "var(--rc-accent)" };
        if (!state.serverModel) return { text: "等待服务端响应", short: "等待响应", color: "var(--rc-warn)" };
        if (state.requestModel.toLowerCase() === state.serverModel.toLowerCase()) {
            return { text: "模型标识一致", short: "一致", color: "var(--rc-good)" };
        }
        if (isSameSeries(state.requestModel, state.serverModel)) {
            return { text: "同系列，模型标识不同", short: "同系列", color: "var(--rc-warn)" };
        }
        return { text: "模型标识不一致", short: "不一致", color: "var(--rc-bad)" };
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
        const target = event.target instanceof Element ? event.target.closest("[data-rc-toggle]") : null;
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
        } else if (state.isCollapsed && event.target instanceof Element && event.target.closest("[data-rc-toggle]") &&
            (event.key === "Enter" || event.key === " ")) {
            event.preventDefault();
            toggleCollapsed();
            panel.querySelector("[data-rc-toggle]")?.focus();
        }
    });

    function render() {
        ensureMounted();
        const v = verdictInfo();
        panel.classList.toggle("collapsed", state.isCollapsed);
        panel.style.setProperty("--rc-status", v.color);
        const model = state.active ? (state.serverModel || state.requestModel) : null;
        const pillLabel = model ? `${v.short} · ${model}` : v.short;
        const html = state.isCollapsed ? `
            <div class="cg-rc-status-pill" role="button" tabindex="0" aria-expanded="false"
                aria-label="${esc(v.text + (model ? "，" + model : "") + "，点击展开")}" title="${esc(pillLabel)} · 点击展开 / 拖动移动" data-rc-toggle>
                <span class="cg-rc-dot" aria-hidden="true"></span>
                <span class="cg-rc-pill-text">${esc(pillLabel)}</span>
                <span class="cg-rc-chevron" aria-hidden="true">⌃</span>
            </div>
        ` : `
            <div class="cg-rc-body">
                <div class="cg-rc-header">
                    <span class="cg-rc-heading">模型检测</span>
                    <button type="button" class="cg-rc-collapse-mini" data-rc-toggle aria-expanded="true" aria-label="收起检测面板" title="收起 (Esc)">−</button>
                </div>
                <div class="cg-rc-verdict" role="status">
                    <span class="cg-rc-dot" aria-hidden="true"></span>
                    <span>${esc(v.text)}</span>
                </div>
                <div class="cg-rc-card">
                    <div class="cg-rc-label">服务端模型</div>
                    <div class="cg-rc-main-model">
                        ${state.serverModel ? esc(state.serverModel) : '<span class="cg-rc-muted">等待捕获…</span>'}
                    </div>
                    <div class="cg-rc-field">server_ste_metadata.model_slug</div>
                </div>
                <div class="cg-rc-list">
                    <div class="cg-rc-row">
                        <span class="cg-rc-row-key" title="request.model">请求模型</span>
                        <span class="cg-rc-row-val">${pending(state.requestModel)}</span>
                    </div>
                    <div class="cg-rc-row">
                        <span class="cg-rc-row-key" title="request.thinking_effort / reasoning_effort">思考强度</span>
                        <span class="cg-rc-row-val">${pending(state.thinkingEffort)}</span>
                    </div>
                </div>
                <div class="cg-rc-footer"><span>仅比较模型标识</span><span>v${VERSION}</span></div>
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
                if (msgs[i]?.author?.role === "user" && msgs[i]?.id) return String(msgs[i].id);
            }
            if (req?.message?.author?.role === "user" && req.message.id) return String(req.message.id);
        } catch {}
        return null;
    }

    function isLikelyTurnPayload(req) {
        if (!req || typeof req !== "object" || Array.isArray(req)) return false;
        if (typeof req.action === "string") return true;
        if (Array.isArray(req.messages) && req.messages.length > 0) return true;
        if (req.message && typeof req.message === "object") return true;
        return typeof req.model === "string" && Boolean(req.conversation_id || req.parent_message_id);
    }

    function resetTurn(key) {
        state.active = true;
        state.turnSeq += 1;
        state.turnKey = key || `turn-${Date.now()}-${state.turnSeq}`;
        state.serverModel = null;
        state.serverFromStream = false;
        state.requestModel = null;
        state.thinkingEffort = null;
    }

    function beginOrUpdateTurn(req) {
        if (!isLikelyTurnPayload(req)) return null;
        const newKey = extractTurnKey(req);
        if (!state.active || (newKey && newKey !== state.turnKey)) {
            resetTurn(newKey);
        }
        if (typeof req.model === "string" && req.model.trim()) {
            state.requestModel = req.model.trim();
        }
        const effort = req.thinking_effort ?? req.reasoning_effort ?? req.metadata?.thinking_effort ?? req.metadata?.reasoning_effort;
        if (typeof effort === "string" && effort.trim()) {
            state.thinkingEffort = effort.trim();
        }
        render();
        return state.turnSeq;
    }

    function applyServerMetadata(meta, parentObj, ctx) {
        if (!meta || typeof meta !== "object") return;
        const slug = typeof meta.model_slug === "string" ? meta.model_slug.trim() : "";
        if (!slug) return;

        const source = ctx?.source || "telemetry";
        if (source === "stream") {
            if (typeof ctx?.turnSeq === "number" && ctx.turnSeq !== state.turnSeq) return;
            if (!state.active) return;
            state.serverFromStream = true;
            if (slug !== state.serverModel) {
                state.serverModel = slug;
                render();
            }
            return;
        }

        // Ignore idle or stale background telemetry from earlier turns.
        if (!state.active || state.serverFromStream) return;
        const msgId = meta.request_message_id || meta.user_message_id || meta.input_message_id
            || parentObj?.request_message_id || parentObj?.user_message_id || parentObj?.input_message_id;
        if (msgId && state.turnKey && !state.turnKey.startsWith("turn-") && String(msgId) !== state.turnKey) {
            return;
        }
        if (slug !== state.serverModel) {
            state.serverModel = slug;
            render();
        }
    }

    function hasModelHint(text) {
        return typeof text === "string"
            && text.length > 0
            && text.length <= MAX_SCAN_CHARS
            && (text.includes("server_ste_metadata") || text.includes("model_slug"));
    }

    function scanObject(obj, depth = 0, seen = new WeakSet(), ctx = null) {
        if (obj == null || depth > 16) return;
        if (typeof obj === "string") {
            const t = obj.trim();
            if ((t.startsWith("{") || t.startsWith("[")) && hasModelHint(t)) {
                try { scanObject(JSON.parse(t), depth + 1, seen, ctx); } catch {}
            }
            return;
        }
        if (typeof obj !== "object" || seen.has(obj)) return;
        seen.add(obj);

        if (obj.type === "server_ste_metadata" && obj.metadata) applyServerMetadata(obj.metadata, obj, ctx);
        if (obj.server_ste_metadata && typeof obj.server_ste_metadata === "object") applyServerMetadata(obj.server_ste_metadata, obj, ctx);
        if (obj.turn_analytics?.server_ste_metadata) applyServerMetadata(obj.turn_analytics.server_ste_metadata, obj.turn_analytics, ctx);

        for (const val of Object.values(obj)) {
            scanObject(val, depth + 1, seen, ctx);
        }
    }

    function parseJSONCandidate(text, ctx = null) {
        if (!text) return;
        const val = text.trim();
        if (!val || val === "[DONE]" || !hasModelHint(val)) return;
        try { scanObject(JSON.parse(val), 0, new WeakSet(), ctx); } catch {}
    }

    function scanWholeText(text, ctx = null) {
        if (!hasModelHint(text)) return;
        const trimmed = text.trim();
        if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
            try {
                scanObject(JSON.parse(trimmed), 0, new WeakSet(), ctx);
                return;
            } catch {}
        }
        for (let line of text.split(/\r?\n/)) {
            line = line.trim();
            if (line.startsWith("data:")) line = line.slice(5).trim();
            parseJSONCandidate(line, ctx);
        }
    }

    async function watchStream(response, turnSeq) {
        const ctx = { source: "stream", turnSeq };
        if (!response?.body) {
            try { scanWholeText(await response.text(), ctx); } catch {}
            return;
        }
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let eventData = [];

        const processLine = rawLine => {
            const line = rawLine.endsWith("\r") ? rawLine.slice(0, -1) : rawLine;
            if (line === "") {
                if (eventData.length) {
                    parseJSONCandidate(eventData.join("\n"), ctx);
                    eventData = [];
                }
                return;
            }
            if (line.startsWith("data:")) {
                eventData.push(line.slice(5).trimStart());
                return;
            }
            const trimmed = line.trim();
            if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
                parseJSONCandidate(trimmed, ctx);
            }
        };

        try {
            while (true) {
                if (turnSeq !== state.turnSeq) {
                    try { await reader.cancel(); } catch {}
                    break;
                }
                const { value, done } = await reader.read();
                if (done) {
                    buffer += decoder.decode();
                    if (buffer) {
                        processLine(buffer);
                        buffer = "";
                    }
                    if (eventData.length) {
                        parseJSONCandidate(eventData.join("\n"), ctx);
                        eventData = [];
                    }
                    break;
                }
                buffer += decoder.decode(value, { stream: true });
                let idx;
                while ((idx = buffer.indexOf("\n")) !== -1) {
                    const line = buffer.slice(0, idx);
                    buffer = buffer.slice(idx + 1);
                    processLine(line);
                }
            }
        } catch {} finally {
            try { reader.releaseLock(); } catch {}
        }
    }

    async function bodyToText(body) {
        try {
            if (body == null) return "";
            if (typeof body === "string") return body.length <= MAX_SCAN_CHARS ? body : "";
            if (body instanceof Blob) {
                if (body.size > MAX_SCAN_CHARS) return "";
                return await body.text();
            }
            if (body instanceof URLSearchParams) return body.toString();
            if (body instanceof FormData) {
                const values = [];
                for (const [key, value] of body.entries()) {
                    values.push(`${key}=${typeof value === "string" ? value : "[blob]"}`);
                }
                return values.join("&");
            }
            if (body instanceof ArrayBuffer) {
                if (body.byteLength > MAX_SCAN_CHARS) return "";
                return new TextDecoder().decode(body);
            }
            if (ArrayBuffer.isView(body)) {
                if (body.byteLength > MAX_SCAN_CHARS) return "";
                return new TextDecoder().decode(body);
            }
        } catch {}
        return "";
    }

    function parseUrlSafe(raw) {
        try {
            return new URL(String(raw || ""), location.href);
        } catch {
            return null;
        }
    }

    function isOpenAIHost(parsed) {
        if (!parsed) return false;
        if (parsed.origin === location.origin) return true;
        return /(?:^|\.)(?:chatgpt|openai)\.com$/i.test(parsed.hostname);
    }

    const isConversation = (u, m) => {
        if (m !== "POST") return false;
        const parsed = parseUrlSafe(u);
        if (!parsed || parsed.origin !== location.origin) return false;
        return /^\/backend-api\/(?:f\/)?conversation\/?$/.test(parsed.pathname)
            || /^\/conversation\/?$/.test(parsed.pathname);
    };

    const isTelemetry = (u, m) => {
        if (m !== "POST") return false;
        const parsed = parseUrlSafe(u);
        if (!parsed || !isOpenAIHost(parsed)) return false;
        return /\/ces\/v\d+\/telemetry\/intake\/?$/.test(parsed.pathname)
            || /\/telemetry\/intake\/?$/.test(parsed.pathname);
    };

    function extractResourceUrl(input) {
        if (typeof input === "string") return input;
        if (input instanceof URL) return input.href;
        if (input && typeof input.url === "string") return input.url;
        return "";
    }

    if (nativeFetch) {
        window.fetch = async function (...args) {
            const [input, init] = args;
            const url = extractResourceUrl(input);
            const method = String(init?.method || (typeof Request !== "undefined" && input instanceof Request ? input.method : "") || "GET").toUpperCase();
            const convReq = isConversation(url, method);
            const teleReq = !convReq && isTelemetry(url, method);
            let capturedTurnSeq = null;

            if (convReq || teleReq) {
                if (typeof init?.body === "string") {
                    if (convReq) {
                        try { capturedTurnSeq = beginOrUpdateTurn(JSON.parse(init.body)); } catch {}
                    } else {
                        scanWholeText(init.body, { source: "telemetry" });
                    }
                } else {
                    const clonedReq = (init?.body == null && typeof Request !== "undefined" && input instanceof Request && !input.bodyUsed)
                        ? (() => { try { return input.clone(); } catch { return null; } })()
                        : null;
                    const bodySource = init?.body != null ? init.body : (clonedReq ? await clonedReq.text().catch(() => "") : "");
                    const text = typeof bodySource === "string" ? bodySource : await bodyToText(bodySource);
                    if (convReq) {
                        try { capturedTurnSeq = beginOrUpdateTurn(JSON.parse(text)); } catch {}
                    } else {
                        scanWholeText(text, { source: "telemetry" });
                    }
                }
            }

            const response = await nativeFetch(...args);

            if (convReq && capturedTurnSeq != null && response && typeof response.clone === "function") {
                try { watchStream(response.clone(), capturedTurnSeq); } catch {}
            }

            return response;
        };
    }

    if (NativeXHR && nativeXHROpen && nativeXHRSend) {
        NativeXHR.prototype.open = function (method, url, ...rest) {
            this.__rcMethod = String(method || "GET").toUpperCase();
            this.__rcUrl = extractResourceUrl(url);
            return nativeXHROpen.call(this, method, url, ...rest);
        };

        NativeXHR.prototype.send = function (body) {
            const url = this.__rcUrl || "";
            const method = this.__rcMethod || "GET";
            const convReq = isConversation(url, method);
            const teleReq = !convReq && isTelemetry(url, method);
            let capturedTurnSeq = null;

            if (convReq || teleReq) {
                if (typeof body === "string") {
                    if (convReq) {
                        try { capturedTurnSeq = beginOrUpdateTurn(JSON.parse(body)); } catch {}
                    } else {
                        scanWholeText(body, { source: "telemetry" });
                    }
                } else {
                    bodyToText(body).then(text => {
                        if (convReq) {
                            try { capturedTurnSeq = beginOrUpdateTurn(JSON.parse(text)); } catch {}
                        } else {
                            scanWholeText(text, { source: "telemetry" });
                        }
                    });
                }

                this.addEventListener("load", () => {
                    try {
                        if (convReq && capturedTurnSeq == null) return;
                        const ctx = convReq ? { source: "stream", turnSeq: capturedTurnSeq } : { source: "telemetry" };
                        if (!this.responseType || this.responseType === "text") scanWholeText(this.responseText, ctx);
                        else if (this.responseType === "json") scanObject(this.response, 0, new WeakSet(), ctx);
                    } catch {}
                });
            }

            return nativeXHRSend.call(this, body);
        };
    }

    if (nativeBeacon) {
        try {
            navigator.sendBeacon = function (url, data) {
                const method = "POST";
                if (isConversation(url, method) || isTelemetry(url, method)) {
                    bodyToText(data).then(text => {
                        if (isConversation(url, method)) {
                            try { beginOrUpdateTurn(JSON.parse(text)); } catch { scanWholeText(text, { source: "telemetry" }); }
                        } else {
                            scanWholeText(text, { source: "telemetry" });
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
                    const parsed = parseUrlSafe(args[0]);
                    if (!parsed || isOpenAIHost(parsed)) {
                        this.addEventListener("message", event => {
                            if (typeof event.data === "string") {
                                scanWholeText(event.data, { source: "telemetry" });
                            } else {
                                bodyToText(event.data).then(t => scanWholeText(t, { source: "telemetry" }));
                            }
                        });
                    }
                }

                send(data) {
                    if (typeof data === "string") {
                        scanWholeText(data, { source: "telemetry" });
                    } else {
                        bodyToText(data).then(t => scanWholeText(t, { source: "telemetry" }));
                    }
                    return super.send(data);
                }
            };
        } catch {}
    }

    const mountAndInit = () => {
        render();
        requestAnimationFrame(restorePanelPosition);
        if (document.documentElement) {
            const rootObserver = new MutationObserver(() => {
                if (!styleEl.isConnected || !panel.isConnected) ensureMounted();
            });
            rootObserver.observe(document.documentElement, { childList: true });
        }
    };

    if (document.documentElement) {
        mountAndInit();
    } else {
        document.addEventListener("DOMContentLoaded", mountAndInit, { once: true });
    }
    console.log(`ChatGPT Route Checker v${VERSION} 已启动`);
})();
