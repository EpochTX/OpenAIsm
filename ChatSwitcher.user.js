// ==UserScript==
// @name         ChatGPT / Gemini 右键快捷入口
// @namespace    https://github.com/EpochTX/OpenAIsm
// @version      1.0.1
// @description  右键 ChatGPT 侧栏“新聊天”按钮，快速打开 ChatGPT 或 Gemini
// @author       epochtx
// @match        https://chatgpt.com/*
// @match        https://chat.openai.com/*
// @run-at       document-idle
// @updateURL   https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/ChatSwitcher.user.js
// @downloadURL https://raw.githubusercontent.com/EpochTX/OpenAIsm/main/ChatSwitcher.user.js
// @grant       none
// @noframes
// ==/UserScript==

(() => {
    "use strict";

    const VERSION = "1.0.1";
    const MENU_ID = "__openaism_chat_switcher_menu__";
    const STYLE_ID = "__openaism_chat_switcher_style__";
    const GUARD_KEY = "__OPENAISM_CHAT_SWITCHER_V1__";
    const ALLOWED_DESTINATIONS = new Set([
        "https://chatgpt.com/",
        "https://gemini.google.com/app"
    ]);
    const CONTAINER_TAGS = new Set([
        "NAV", "ASIDE", "MAIN", "HEADER", "FOOTER", "SECTION",
        "ARTICLE", "UL", "OL", "TABLE", "FORM", "BODY", "HTML"
    ]);
    const INTERACTIVE_SELECTOR = "a, button, [role='button'], [role='link'], [role='menuitem']";
    const NEW_CHAT_LABEL_RE = /^(新聊天|新建聊天|新建对话|新對話|開啟新對話|new chat|new conversation)(?:[\s·(（)]*(?:[⌘⌃⇧⌥]|ctrl|cmd|alt|opt|shift|\+|[a-z0-9]){0,6}[)）]*)?$/i;

    if (window.top !== window.self) return;
    if (window[GUARD_KEY]) return;
    window[GUARD_KEY] = true;

    let menu = null;

    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
        "#__openaism_chat_switcher_menu__ {",
        "  --cs-bg: rgba(255,255,255,.96); --cs-text: #202124; --cs-muted: #777d87;",
        "  --cs-border: rgba(25,30,40,.11); --cs-hover: rgba(35,42,55,.055);",
        "  position: fixed; z-index: 2147483647; width: 232px; padding: 7px;",
        "  border: 1px solid var(--cs-border); border-radius: 15px;",
        "  background: var(--cs-bg); color: var(--cs-text);",
        "  box-shadow: 0 14px 42px rgba(0,0,0,.18), 0 3px 10px rgba(0,0,0,.08);",
        "  -webkit-backdrop-filter: blur(22px) saturate(150%); backdrop-filter: blur(22px) saturate(150%);",
        "  font: 13px/1.4 Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;",
        "  user-select: none; animation: oscm-in .12s ease-out;",
        "}",
        "@keyframes oscm-in { from { opacity: 0; transform: translateY(4px) scale(.985); } to { opacity: 1; transform: translateY(0) scale(1); } }",
        "#__openaism_chat_switcher_menu__ .oscm-heading { padding: 5px 9px 7px; color: var(--cs-muted); font-size: 10px; font-weight: 650; letter-spacing: .075em; text-transform: uppercase; }",
        "#__openaism_chat_switcher_menu__ .oscm-item { display: flex; width: 100%; min-height: 52px; align-items: center; gap: 11px; padding: 7px 9px; border: 0; border-radius: 10px; background: transparent; color: inherit; text-align: left; cursor: pointer; font: inherit; transition: background .12s ease,transform .12s ease; }",
        "#__openaism_chat_switcher_menu__ .oscm-item:hover, #__openaism_chat_switcher_menu__ .oscm-item:focus-visible { outline: none; background: var(--cs-hover); }",
        "#__openaism_chat_switcher_menu__ .oscm-item:active { transform: scale(.985); }",
        "#__openaism_chat_switcher_menu__ .oscm-icon { display: grid; width: 34px; height: 34px; flex: 0 0 34px; place-items: center; border: 1px solid var(--cs-border); border-radius: 10px; background: rgba(128,128,128,.07); }",
        "#__openaism_chat_switcher_menu__ .oscm-icon svg { display: block; width: 21px; height: 21px; }",
        "#__openaism_chat_switcher_menu__ .oscm-copy { display: flex; min-width: 0; flex: 1; flex-direction: column; gap: 2px; }",
        "#__openaism_chat_switcher_menu__ .oscm-name { font-size: 13px; font-weight: 650; line-height: 1.25; }",
        "#__openaism_chat_switcher_menu__ .oscm-note { color: var(--cs-muted); font-size: 10px; line-height: 1.25; }",
        "#__openaism_chat_switcher_menu__ .oscm-arrow { color: var(--cs-muted); font-size: 15px; opacity: .75; }",
        "#__openaism_chat_switcher_menu__ .oscm-separator { height: 1px; margin: 5px 7px; background: var(--cs-border); }",
        "@media (prefers-color-scheme: dark) { #__openaism_chat_switcher_menu__ { --cs-bg: rgba(35,36,40,.96); --cs-text: #f3f4f6; --cs-muted: #a3a8b2; --cs-border: rgba(255,255,255,.12); --cs-hover: rgba(255,255,255,.075); box-shadow: 0 16px 48px rgba(0,0,0,.42),0 3px 10px rgba(0,0,0,.2); } }",
        ":root.dark #__openaism_chat_switcher_menu__, :root[data-theme='dark'] #__openaism_chat_switcher_menu__, body.dark #__openaism_chat_switcher_menu__ { --cs-bg: rgba(35,36,40,.96); --cs-text: #f3f4f6; --cs-muted: #a3a8b2; --cs-border: rgba(255,255,255,.12); --cs-hover: rgba(255,255,255,.075); }",
        ":root.light #__openaism_chat_switcher_menu__, :root[data-theme='light'] #__openaism_chat_switcher_menu__, body.light #__openaism_chat_switcher_menu__ { --cs-bg: rgba(255,255,255,.96); --cs-text: #202124; --cs-muted: #777d87; --cs-border: rgba(25,30,40,.11); --cs-hover: rgba(35,42,55,.055); }"
    ].join("\n");

    function ensureStyle() {
        const host = document.head || document.documentElement;
        if (host && !style.isConnected) host.appendChild(style);
    }
    ensureStyle();

    function normalize(value) {
        return String(value || "").replace(/\s+/g, " ").trim().toLowerCase();
    }

    function isExistingConversationLink(element) {
        const anchor = element.tagName === "A" ? element : element.closest("a[href]");
        if (!anchor) return false;
        const href = anchor.getAttribute("href");
        if (!href) return false;
        try {
            const parsed = new URL(href, location.href);
            return /^\/(?:c|g\/[^/]+\/c|share)\//i.test(parsed.pathname);
        } catch {
            return false;
        }
    }

    function isNewChatElement(element) {
        if (!(element instanceof Element) || CONTAINER_TAGS.has(element.tagName)) return false;
        if (isExistingConversationLink(element)) return false;

        const testId = normalize(element.getAttribute("data-testid"));
        if (/(^|[-_])(new[-_]?chat|create[-_]?new[-_]?chat)([-_]|$)/i.test(testId)) {
            return true;
        }

        const attrCandidates = [
            element.getAttribute("aria-label"),
            element.getAttribute("title"),
            element.getAttribute("data-tooltip")
        ].map(normalize).filter(v => v && v.length <= 64);

        if (attrCandidates.some(label => NEW_CHAT_LABEL_RE.test(label))) {
            return true;
        }

        if (element.matches(INTERACTIVE_SELECTOR) && element.children.length <= 6) {
            const rawText = element.textContent || "";
            if (rawText.length <= 48 && NEW_CHAT_LABEL_RE.test(normalize(rawText))) {
                return true;
            }
        }

        return false;
    }

    function findNewChatElement(node) {
        let element = node instanceof Element ? node : node && node.parentElement;
        for (let depth = 0; element && depth < 8; depth++, element = element.parentElement) {
            if (CONTAINER_TAGS.has(element.tagName)) return null;
            if (isExistingConversationLink(element)) return null;
            if (isNewChatElement(element)) return element;
            if (element.matches(INTERACTIVE_SELECTOR)) return null;
        }
        return null;
    }

    function closeMenu() {
        if (menu) {
            menu.remove();
            menu = null;
        }
        document.removeEventListener("pointerdown", handleOutsidePointer, true);
        document.removeEventListener("keydown", handleMenuKeys, true);
        document.removeEventListener("scroll", closeMenu, true);
        window.removeEventListener("resize", closeMenu);
        window.removeEventListener("blur", closeMenu);
        window.removeEventListener("popstate", closeMenu);
    }

    function handleOutsidePointer(event) {
        if (menu && !(event.target instanceof Node && menu.contains(event.target))) closeMenu();
    }

    function handleMenuKeys(event) {
        if (!menu) return;

        if (event.key === "Escape" || event.key === "Tab") {
            if (event.key === "Escape") event.preventDefault();
            closeMenu();
            return;
        }

        const items = Array.from(menu.querySelectorAll("button"));
        if (!items.length) return;

        if (event.key === "Home") {
            event.preventDefault();
            items[0].focus();
            return;
        }
        if (event.key === "End") {
            event.preventDefault();
            items[items.length - 1].focus();
            return;
        }

        if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            const current = items.indexOf(document.activeElement);
            const direction = event.key === "ArrowDown" ? 1 : -1;
            const next = current < 0
                ? (direction > 0 ? 0 : items.length - 1)
                : (current + direction + items.length) % items.length;
            items[next].focus();
        }
    }

    function openDestination(url) {
        if (ALLOWED_DESTINATIONS.has(url)) {
            window.open(url, "_blank", "noopener,noreferrer");
        }
        closeMenu();
    }

    function showMenu(x, y) {
        closeMenu();
        ensureStyle();

        menu = document.createElement("div");
        menu.id = MENU_ID;
        menu.setAttribute("role", "menu");
        menu.setAttribute("aria-label", "打开 AI 服务");
        menu.innerHTML =
            '<div class="oscm-heading">快速打开</div>' +
            '<button class="oscm-item" type="button" role="menuitem" data-url="https://chatgpt.com/">' +
                '<span class="oscm-icon" aria-hidden="true">' +
                    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' +
                        '<path d="M12 3.2a4.2 4.2 0 0 0-4 2.9 4.1 4.1 0 0 0-3.5 6.1 4.2 4.2 0 0 0 1.2 5.8 4.2 4.2 0 0 0 6.1 2.2 4.2 4.2 0 0 0 6.8-3.1 4.2 4.2 0 0 0 1.2-6.5 4.2 4.2 0 0 0-4.3-6.8A4.2 4.2 0 0 0 12 3.2Z"/>' +
                        '<path d="m8.1 6.1 7.8 4.5M5.1 12.2l7.8 4.5m-6.1 1.3 7.8-4.5m2.1-8.1-7.8 4.5m10 2.1-7.8 4.5"/>' +
                    '</svg>' +
                '</span>' +
                '<span class="oscm-copy"><span class="oscm-name">ChatGPT</span><span class="oscm-note">在新标签页打开</span></span>' +
                '<span class="oscm-arrow" aria-hidden="true">↗</span>' +
            '</button>' +
            '<div class="oscm-separator" aria-hidden="true"></div>' +
            '<button class="oscm-item" type="button" role="menuitem" data-url="https://gemini.google.com/app">' +
                '<span class="oscm-icon" aria-hidden="true">' +
                    '<svg viewBox="0 0 24 24" fill="none">' +
                        '<path d="M12 1.8c1.25 5.35 4.85 8.95 10.2 10.2-5.35 1.25-8.95 4.85-10.2 10.2C10.75 16.85 7.15 13.25 1.8 12 7.15 10.75 10.75 7.15 12 1.8Z" fill="url(#oscm-gemini-gradient)"/>' +
                        '<defs><linearGradient id="oscm-gemini-gradient" x1="3" y1="3" x2="21" y2="21" gradientUnits="userSpaceOnUse"><stop stop-color="#4285F4"/><stop offset=".48" stop-color="#9B72CB"/><stop offset="1" stop-color="#D96570"/></linearGradient></defs>' +
                    '</svg>' +
                '</span>' +
                '<span class="oscm-copy"><span class="oscm-name">Gemini</span><span class="oscm-note">在新标签页打开</span></span>' +
                '<span class="oscm-arrow" aria-hidden="true">↗</span>' +
            '</button>';

        (document.body || document.documentElement).appendChild(menu);

        const width = menu.offsetWidth || 232;
        const height = menu.offsetHeight || 138;
        const left = Math.max(8, Math.min(x, window.innerWidth - width - 8));
        const top = Math.max(8, Math.min(y, window.innerHeight - height - 8));
        menu.style.left = left + "px";
        menu.style.top = top + "px";

        menu.querySelectorAll("[data-url]").forEach(button => {
            button.addEventListener("click", () => openDestination(button.getAttribute("data-url")));
        });

        document.addEventListener("pointerdown", handleOutsidePointer, true);
        document.addEventListener("keydown", handleMenuKeys, true);
        document.addEventListener("scroll", closeMenu, true);
        window.addEventListener("resize", closeMenu);
        window.addEventListener("blur", closeMenu);
        window.addEventListener("popstate", closeMenu);

        const firstItem = menu.querySelector("button");
        if (firstItem) firstItem.focus({ preventScroll: true });
    }

    document.addEventListener("contextmenu", event => {
        if (event.shiftKey) return;
        const target = findNewChatElement(event.target);
        if (!target) return;

        event.preventDefault();
        event.stopPropagation();
        event.stopImmediatePropagation();
        showMenu(event.clientX, event.clientY);
    }, true);

    console.log("OpenAIsm Chat Switcher v" + VERSION + " 已启动");
})();