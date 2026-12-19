// 外观 → 正文排版：酒馆阅读字号、行距、字距、自动分段与段首缩进。
// readingFontSize 为 null 时不覆盖当前皮肤字号；用户首次拖动或输入后才生成酒馆阅读偏好。
// 自动分段在渲染前把正文重新分段（features/prose-layout.js）。
// 思路来自 DrifterJD/ZITI。
const TAVERN_TEXT_LAYOUT_KEY = "dsh-tavern-text-layout";
const TAVERN_TEXT_LAYOUT_LIMITS = Object.freeze({
    readingFontSize: [10, 32],
    lineHeight: [1, 3],
    letterSpacing: [-0.1, 0.3]
});
const TAVERN_READING_FONT_FALLBACK = 14;
// 纸感等皮肤以 14px 宿主基准设计自己的固定正文字号；显式酒馆字号只在酒馆阅读作用域内缩放。
const TAVERN_READING_SCALE_BASE = 14;

function clampTavernNumber(raw, range, step) {
    const number = Number(raw);
    if (raw === null || raw === "" || !Number.isFinite(number)) return null;
    const clamped = Math.min(range[1], Math.max(range[0], number));
    const rounded = step ? Math.round(clamped / step) * step : clamped;
    return Math.round(rounded * 1000) / 1000;
}

function normalizeTavernTextLayout(value) {
    const source = value && typeof value === "object" ? value : {};
    return Object.assign({
        readingFontSize: clampTavernNumber(source.readingFontSize, TAVERN_TEXT_LAYOUT_LIMITS.readingFontSize, 1),
        readingBaseFontSize: clampTavernNumber(source.readingBaseFontSize, [8, 48], 0.1),
        readingBaseLineHeight: clampTavernNumber(source.readingBaseLineHeight, [8, 120], 0.1),
        lineHeight: clampTavernNumber(source.lineHeight, TAVERN_TEXT_LAYOUT_LIMITS.lineHeight, 0.05),
        letterSpacing: clampTavernNumber(source.letterSpacing, TAVERN_TEXT_LAYOUT_LIMITS.letterSpacing, 0.01)
    }, normalizeTavernProseLayout(source));
}

function readTavernTextLayout() {
    try { return normalizeTavernTextLayout(JSON.parse(window.localStorage.getItem(TAVERN_TEXT_LAYOUT_KEY) || "null")); }
    catch (_) { return normalizeTavernTextLayout(null); }
}

// 没调过的行距、字距不写变量；自动分段与段首缩进默认开着分段、关着缩进，
// 都记在本机，换一张卡也一样。
function applyTavernTextLayout(layout, root) {
    const element = root || document.documentElement;
    const customSpacing = layout.lineHeight !== null || layout.letterSpacing !== null;
    const customReadingSize = Number.isFinite(layout.readingFontSize);
    element.toggleAttribute("data-dsh-text-layout", customSpacing);
    element.toggleAttribute("data-dsh-tavern-prose-indent", layout.indent === true);
    if (customReadingSize) element.setAttribute("data-dsh-tavern-reading-font", "custom");
    else element.removeAttribute("data-dsh-tavern-reading-font");
    if (layout.lineHeight === null) element.style.removeProperty("--dsh-tavern-line-height");
    else element.style.setProperty("--dsh-tavern-line-height", String(layout.lineHeight));
    if (layout.letterSpacing === null) element.style.removeProperty("--dsh-tavern-letter-spacing");
    else element.style.setProperty("--dsh-tavern-letter-spacing", layout.letterSpacing + "em");
    if (customReadingSize) {
        element.style.setProperty("--dsh-tavern-reading-font-size", layout.readingFontSize + "px");
        element.style.setProperty("--dsh-tavern-reading-scale", String(layout.readingFontSize / TAVERN_READING_SCALE_BASE));
        const proportionalLineHeight = Number.isFinite(layout.readingBaseFontSize)
            && layout.readingBaseFontSize > 0
            && Number.isFinite(layout.readingBaseLineHeight)
            ? layout.readingBaseLineHeight * layout.readingFontSize / layout.readingBaseFontSize
            : null;
        if (proportionalLineHeight !== null) {
            element.style.setProperty("--dsh-tavern-reading-auto-line-height", Math.round(proportionalLineHeight * 100) / 100 + "px");
        } else {
            element.style.removeProperty("--dsh-tavern-reading-auto-line-height");
        }
    } else {
        element.style.removeProperty("--dsh-tavern-reading-font-size");
        element.style.removeProperty("--dsh-tavern-reading-scale");
        element.style.removeProperty("--dsh-tavern-reading-auto-line-height");
    }
    setTavernProseLayout(layout);
}

// 酒馆原来的行高是 24px + (字号 − 14px)，换算成倍数作为「默认」的显示值。
function defaultTavernLineHeight(fontSize) {
    return Math.round((24 + fontSize - 14) / fontSize * 100) / 100;
}

// 未显式设置酒馆字号时，设置面板显示当前正文节点的实际计算字号（例如纸感皮肤的 15.5px）。
// 这个值只用于展示和预览，不会写回存储，也不会反向覆盖皮肤。
const TAVERN_READING_FONT_SELECTORS = [
    ".dsh-tavern-assistant .fork-stage-paragraph",
    ".dsh-tavern-assistant .fork-bubble-text",
    ".dsh-tavern-assistant .dsh-tavern-story-body.mes_text",
    ".dsh-tavern-assistant [class*=\"_markdown\"] p",
    ".dsh-tavern-assistant [class*=\"_markdown\"]",
    ".dsh-tavern-user-text",
    ".fork-bubble-text"
];

function detectTavernReadingMetrics(root) {
    if (typeof window === "undefined" || typeof window.getComputedStyle !== "function") return null;
    const documentRoot = root || window.document;
    for (const selector of TAVERN_READING_FONT_SELECTORS) {
        const node = documentRoot.querySelector(selector);
        if (!node) continue;
        const style = window.getComputedStyle(node);
        const fontSize = Number.parseFloat(style.fontSize);
        const lineHeight = Number.parseFloat(style.lineHeight);
        if (Number.isFinite(fontSize) && fontSize >= 10 && fontSize <= 32
            && Number.isFinite(lineHeight) && lineHeight >= 10 && lineHeight <= 80) {
            return {
                fontSize: Math.round(fontSize * 10) / 10,
                lineHeight: Math.round(lineHeight * 10) / 10
            };
        }
    }
    return null;
}

function detectTavernReadingFontSize(root) {
    return detectTavernReadingMetrics(root)?.fontSize ?? null;
}

function createTavernTextLayoutFeature() {
    let layout = readTavernTextLayout();
    const listeners = new Set();
    function update(patch) {
        layout = normalizeTavernTextLayout(Object.assign({}, layout, patch));
        try { window.localStorage.setItem(TAVERN_TEXT_LAYOUT_KEY, JSON.stringify(layout)); } catch (_) {}
        applyTavernTextLayout(layout);
        listeners.forEach(function (listener) { listener(layout); });
        // 行距、字距是 CSS，改完立刻生效；自动分段要重画正文，通知已经挂着的消息重取文本。
        try {
            const EventCtor = window.CustomEvent || window.Event;
            window.dispatchEvent(new EventCtor("dsh-tavern-prose-layout"));
        } catch (_) {}
    }

    function updateReadingFontSize(value) {
        const patch = { readingFontSize: value };
        if (layout.readingFontSize === null
            && !Number.isFinite(layout.readingBaseFontSize)
            && !Number.isFinite(layout.readingBaseLineHeight)) {
            const metrics = detectTavernReadingMetrics(window.document);
            if (metrics) {
                patch.readingBaseFontSize = metrics.fontSize;
                patch.readingBaseLineHeight = metrics.lineHeight;
            }
        }
        update(patch);
    }

    function EditableNumber(props) {
        const h = React.createElement;
        const [draft, setDraft] = React.useState(null);
        const cancelledRef = React.useRef(false);
        const editing = draft !== null;
        function start() {
            cancelledRef.current = false;
            setDraft(props.displayValue);
        }
        function commit() {
            if (!editing) return;
            if (cancelledRef.current || draft.trim() === "") {
                setDraft(null);
                return;
            }
            const parsed = Number(draft);
            if (!Number.isFinite(parsed)) {
                setDraft(null);
                return;
            }
            if (parsed === Number(props.displayValue)) {
                setDraft(null);
                return;
            }
            const rounded = props.step ? Math.round(parsed / props.step) * props.step : parsed;
            const clamped = Math.min(props.max, Math.max(props.min, rounded));
            props.onCommit(Number(clamped.toFixed(4)));
            setDraft(null);
        }
        if (!editing) {
            return h("button", {
                type: "button",
                className: "dsh-tavern-text-layout-value is-editable",
                "aria-label": props.editLabel,
                onClick: start
            }, props.displayValue + props.unit);
        }
        return h("input", {
            type: "number",
            className: "dsh-tavern-text-layout-number-input",
            min: props.min,
            max: props.max,
            step: props.step,
            value: draft,
            "aria-label": props.editLabel,
            autoFocus: true,
            onChange: function (event) { setDraft(event.target.value); },
            onBlur: commit,
            onKeyDown: function (event) {
                if (event.key === "Enter") {
                    event.preventDefault();
                    event.currentTarget.blur();
                } else if (event.key === "Escape") {
                    event.preventDefault();
                    cancelledRef.current = true;
                    event.currentTarget.blur();
                }
            }
        });
    }

    function TextLayoutRow(props) {
        const h = React.createElement;
        const [current, setCurrent] = React.useState(layout);
        const [skinFontSize, setSkinFontSize] = React.useState(null);
        const readingUntouched = current.readingFontSize === null;

        React.useEffect(function () {
            listeners.add(setCurrent);
            return function () { listeners.delete(setCurrent); };
        }, []);

        React.useEffect(function () {
            if (!readingUntouched) return undefined;
            let frame = 0;
            let timer = 0;
            const refresh = function () { setSkinFontSize(detectTavernReadingFontSize(document)); };
            frame = window.requestAnimationFrame(refresh);
            timer = window.setTimeout(refresh, 160);
            return function () {
                window.cancelAnimationFrame(frame);
                window.clearTimeout(timer);
            };
        }, [readingUntouched, current.readingFontSize]);

        React.useEffect(function () {
            if (typeof props.onThemeChange !== "function") return undefined;
            return props.onThemeChange(function () {
                if (layout.readingFontSize !== null) return;
                window.setTimeout(function () { setSkinFontSize(detectTavernReadingFontSize(document)); }, 120);
            });
        }, []);

        const effectiveFontSize = Number.isFinite(current.readingFontSize)
            ? current.readingFontSize
            : (skinFontSize || TAVERN_READING_FONT_FALLBACK);
        const fontSizeDisplay = Number.isInteger(effectiveFontSize)
            ? String(effectiveFontSize)
            : effectiveFontSize.toFixed(1);
        const lineHeight = current.lineHeight === null ? defaultTavernLineHeight(effectiveFontSize) : current.lineHeight;
        const letterSpacing = current.letterSpacing === null ? 0 : current.letterSpacing;
        const spacingTouched = current.lineHeight !== null || current.letterSpacing !== null;
        const proseDefault = current.paragraphs === TAVERN_PROSE_DEFAULTS.paragraphs
            && current.indent === false
            && current.sentences === TAVERN_PROSE_DEFAULTS.sentences;
        const resetDisabled = readingUntouched && !spacingTouched && proseDefault;

        // the one shared slider, not a native range. Line and letter spacing follow the drag.
        function field(label, hint, value, displayValue, min, max, step, unit, editLabel, onChange, options) {
            const editable = !options || options.editable !== false;
            const live = !options || options.live !== false;
            const valueNode = editable
                ? h(EditableNumber, {
                    value: value,
                    displayValue: displayValue,
                    min: min,
                    max: max,
                    step: step,
                    unit: unit,
                    editLabel: editLabel,
                    onCommit: onChange
                })
                : h("span", { className: "dsh-tavern-text-layout-value" }, displayValue + unit);
            return h("div", { className: "dsh-tavern-text-layout-field" },
                h("span", { className: "dsh-tavern-text-layout-label" },
                    label,
                    hint ? h("small", null, hint) : null),
                h(Slider, { label: label, min: min, max: max, step: step, value: value, valueText: function (shown) { return shown + unit; },
                    onChange: live ? onChange : undefined, onCommit: onChange }),
                valueNode);
        }
        function toggle(label, description, checked, onChange) {
            return h("div", { className: "dsh-tavern-text-layout-switch" },
                h("span", { className: "dsh-tavern-text-layout-switch-copy" },
                    h("b", null, label),
                    h("small", null, description)),
                h(Switch, { checked: checked === true, onChange: onChange, label: label }));
        }
        const preview = layoutTavernProseText((globalThis.__dshTavernT?.("textLayout.3d5109c3") ?? "夜色从窗棂上滑下来，落在她的发梢。她抬起头，轻声说：「雨停了，我们走吧。」窗外的水声一层层退下去，像有人在很远的地方翻书。她没有等到回答，只是把伞往他那边斜了斜，自己半边肩膀湿在雨里。"), current);
        return h("section", { className: "dsh-tavern-text-layout" },
            h("div", { className: "dsh-tavern-text-layout-head" },
                h("strong", null, (globalThis.__dshTavernT?.("textLayout.29378cde") ?? "正文排版")),
                h("button", {
                    type: "button",
                    className: "dsh-tavern-btn tui-btn",
                    disabled: resetDisabled,
                    onClick: function () {
                        update({
                            readingFontSize: null,
                            readingBaseFontSize: null,
                            readingBaseLineHeight: null,
                            lineHeight: null,
                            letterSpacing: null,
                            paragraphs: TAVERN_PROSE_DEFAULTS.paragraphs,
                            indent: false,
                            sentences: TAVERN_PROSE_DEFAULTS.sentences
                        });
                    }
                }, (globalThis.__dshTavernT?.("common.a191935b") ?? "恢复默认"))),
            field(
                (globalThis.__dshTavernT?.("common.576ccdb1") ?? "字号"),
                null,
                effectiveFontSize,
                fontSizeDisplay,
                TAVERN_TEXT_LAYOUT_LIMITS.readingFontSize[0],
                TAVERN_TEXT_LAYOUT_LIMITS.readingFontSize[1],
                1,
                "px",
                (globalThis.__dshTavernT?.("common.576ccdb1") ?? "字号"),
                updateReadingFontSize
            ),
            field((globalThis.__dshTavernT?.("textLayout.e017835f") ?? "行间距"), (globalThis.__dshTavernT?.("textLayout.a1f58208") ?? "倍"), lineHeight, lineHeight.toFixed(2), 1, 3, 0.05, "×", (globalThis.__dshTavernT?.("textLayout.a1f58208") ?? "行间距"), function (value) { update({ lineHeight: value }); }),
            field((globalThis.__dshTavernT?.("textLayout.a9a180f1") ?? "字间距"), "em", letterSpacing, letterSpacing.toFixed(2), -0.1, 0.3, 0.01, "em", (globalThis.__dshTavernT?.("textLayout.a9a180f1") ?? "字间距"), function (value) { update({ letterSpacing: value }); }),
            toggle((globalThis.__dshTavernT?.("textLayout.2766e2fb") ?? "自动分段"), (globalThis.__dshTavernT?.("textLayout.19205ba7") ?? "正文生成完成后，按句子重新分段；代码块、列表和台词行原样保留。只改显示，不改存档。"), current.paragraphs, function (value) { update({ paragraphs: value }); }),
            field((globalThis.__dshTavernT?.("textLayout.0b0ba213") ?? "每段"), (globalThis.__dshTavernT?.("textLayout.27df1ce6") ?? "句"), current.sentences, String(current.sentences), TAVERN_PROSE_SENTENCE_RANGE[0], TAVERN_PROSE_SENTENCE_RANGE[1], 1, (globalThis.__dshTavernT?.("textLayout.27df1ce6") ?? "句"), (globalThis.__dshTavernT?.("textLayout.0b0ba213") ?? "每段"), function (value) { update({ sentences: value }); }, { editable: false, live: false }),
            toggle((globalThis.__dshTavernT?.("textLayout.d57fde53") ?? "段首缩进"), (globalThis.__dshTavernT?.("textLayout.23b722c0") ?? "正文每一段缩进两个字，像纸书排版。"), current.indent, function (value) { update({ indent: value }); }),
            h("p", {
                className: "dsh-tavern-text-layout-preview",
                style: { fontSize: effectiveFontSize + "px", lineHeight: lineHeight, letterSpacing: letterSpacing + "em", textIndent: current.indent ? "2em" : undefined }
            }, preview));
    }

    function register(ctx) {
        applyTavernTextLayout(layout);
        // 外观页由内置的 dsh-dream-skin 提供；没有它时这一行不出现，已保存的排版照样生效。
        return ctx.slots.inject("settings.dreamSkin.item", function () {
            return ctx.slots.register({
                name: "settings.dreamSkin.item",
                id: "dsh-tavern-text-layout",
                order: 15,
                inject: function () {
                    return { onThemeChange: function (listener) { return ctx.on("theme/change", listener); } };
                }
            }, TextLayoutRow);
        });
    }

    return Object.freeze({ register: register, update: update, normalize: normalizeTavernTextLayout, defaultLineHeight: defaultTavernLineHeight, apply: applyTavernTextLayout });
}

const tavernTextLayoutFeature = createTavernTextLayoutFeature();
