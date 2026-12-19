// 新人高亮引导（spotlight tour）— A 路线浏览器侧独立模块。
//
// 设计约束（见 UI_UX_Design/设计草稿/新人高亮引导-spotlight方案稿-v1.html 与 18 号方案）：
// - 首次不自动遮屏播放：只在右侧工作台对齐一条非模态提示，用户主动点“开始”。
// - 游玩 / 卡片两套步骤；锚点缺失（空库、无会话、插件未启用、窄屏）时降级为居中说明卡，绝不高亮 body。
// - 结束只有“知道了”，不强制跳转；重看入口优先注册到会话头部工具（registerHeaderTool）。
// - 纯原生 DOM + 一次性样式，不依赖 React 渲染业务组件，也不改动任何业务组件结构；
//   锚点只用已核实的稳定公开类名，不使用 DSH 带哈希类名。
// - 偏好写 localStorage（与 card-organization / asset-pack-widgets 等内置 UI 偏好一致），异常静默退化内存。
// - install 返回 cleanup：断开观察器、移除 DOM/样式/监听与头部注册。
var STORAGE_KEY = "dsh-tavern:onboarding:v1";
// v2：修复首版在底部面板/多工作台实例下提示不挂载，且开发期可能已误写 done/skipped；旧 v1 标记作废一次。
// v3：修复“遮罩没有真正挖洞”（全屏 mask 仍压住目标），并支持 ?dshGuide=1 显式唤起；v2 开发期标记再作废一次。
// v4：真实页面出现 install 函数存在、但 start API 始终未挂载（宿主会话 effect 未执行或 apply 后续初始化中断）。
//     改为模块求值后自举，install 幂等；未完成用户直接进入高光，而不是只依赖可能被布局隐藏的提示条。
// v5：修复 dispose/tavernUi 安装异常；首启统一层只高亮当前页面真实存在的骨架/入口，
//     列表行、保存状态等二级页面锚点仅在用户已进入对应页面时优先使用，否则高亮其入口。
// v6：棕色描边在选中的棕色 tab 上对比不足，改为暖白高对比挖洞光环；多工作台实例下按视口与面积选锚点。
// v7：游玩会话中首页网格不存在时兜底页签行/工作台主体；卡片首页聚焦入口网格；结束步直接高亮常驻“引导”按钮。
// v8：同组网格不再按面积误选辅助组；引导按钮固定到三区栏，zonegroup 让第 1 步只框三个 tab。
// v9：对话进行中不再把整个右栏当首页网格；第 3 步高亮“本局资料”，第 4 步高亮“打开人物卡/世界书”。
var VERSION = 9;
// 同一 JS 作用域内的活动实例：宿主 effect 与模块自举可能都尝试安装，只保留一个。
var activeOnboarding = null;

  // 已核实存在的稳定类名。target 为 null 或运行时找不到时，该步以居中卡片呈现。
  var SELECTORS = {
    zonebar: ".dsh-tavern-wb-zonebar",
    zoneGroup: ".dsh-tavern-wb-zonegroup",
    homeView: ".dsh-tavern-wb-homeview",
    homeTab: ".dsh-tavern-wb-home",
    dockHome: ".dsh-tavern-wb-dock-home",
    primary: ".dsh-tavern-wb-body .dsh-tavern-btn.primary",
    row: ".dsh-tavern-wb-body .dsh-tavern-wblib-row",
    saveState: ".dsh-tavern-wb-body .ap-save-state",
    empty: ".dsh-tavern-wb-body .dsh-tavern-wb-empty",
    sideNew: '[data-tour="sidebar-new-chat"], .dsh-tavern-side-new',
    homeCard: ".dsh-tavern-wb-card",
    cardsGrid: ".dsh-tavern-wb-homeview .dsh-tavern-wb-cards",
    tabRow: ".dsh-tavern-wb-tabrow",
    workbenchBody: ".dsh-tavern-wb-body",
    statusResourceBar: ".dsh-tavern-status-resource-links",
    openCardButton: ".fork-status-resource-actions button:first-child:not([disabled])",
    openWorldButton: ".fork-status-resource-actions button:nth-child(2):not([disabled])",
    guideReplay: ".dsh-ob-replay-btn",
    cardLibrary: '[data-wb-page-open="dsh-tavern:cards"]',
    worldLibrary: '[data-wb-page-open="dsh-tavern:worldbooks"]',
    conversationSettings: '[data-wb-page-open="dsh-tavern:conversation-settings"]',
    cardZone: '.dsh-tavern-wb-zone[data-wb-zone="card"]',
    settingsZone: '.dsh-tavern-wb-zone[data-wb-zone="settings"]'
  };

  function buildSteps() {
    return {
      universal: [
        {
          kicker: "基础引导",
          title: "三个工作区",
          body: "顶部是游玩 / 卡片 / 设置三区，功能按区分组；进入具体页面后，页签和返回由工作台统一提供。",
          targets: [SELECTORS.zoneGroup, SELECTORS.zonebar]
        },
        {
          kicker: "基础引导",
          title: "从当前模式的主按钮开始",
          body: "左侧按钮是当前模式的主行动：游玩时选择人物卡并新开对话，卡片模式下新建卡片工作台对话。",
          targets: [SELECTORS.sideNew, SELECTORS.primary]
        },
        {
          kicker: "基础引导",
          title: "功能在首页与页签中切换",
          body: "人物卡、世界书、预设、本局状态等都从工作台首页进入；首页入口固定在页签条左侧，点击直接返回，当前页按钮用于展开已开页签。",
          targets: [SELECTORS.cardsGrid, SELECTORS.homeCard, SELECTORS.statusResourceBar, SELECTORS.dockHome, SELECTORS.homeView, SELECTORS.homeTab, SELECTORS.tabRow]
        },
        {
          kicker: "基础引导",
          title: "进入列表后，点一行查看详情",
          body: "从人物卡库或世界书库进入列表后，点一行即可查看详情，返回时保留搜索与滚动位置。",
          targets: [SELECTORS.row, SELECTORS.cardLibrary, SELECTORS.worldLibrary, SELECTORS.openCardButton, SELECTORS.openWorldButton, SELECTORS.cardZone]
        },
        {
          kicker: "基础引导",
          title: "设置分组折叠，改动自动保存",
          body: "本局设置按模型、功能、工具等分区，设置页顶部会显示保存状态；看不懂的低频选项收在折叠区与说明里。当前先高亮设置入口。",
          targets: [SELECTORS.saveState, SELECTORS.conversationSettings, SELECTORS.settingsZone]
        },
        {
          kicker: "基础引导",
          title: "准备好了",
          body: "基础结构就这些。以后可随时点工作台的“引导”按钮重看；进入具体功能页后，会在对应位置补充操作提示。",
          targets: [SELECTORS.guideReplay],
          last: true
        }
      ],
      play: [
        {
          kicker: "游玩模式",
          title: "三个工作区",
          body: "顶部是游玩 / 卡片 / 设置三区，点这里切换；进入具体功能后，返回与页签由工作台统一提供。",
          target: SELECTORS.zonebar
        },
        {
          kicker: "游玩模式",
          title: "所有库从首页进入",
          body: "人物卡、世界书、预设、Skill 与导入导出都在首页；打开的页签可固定，常用页不会被滚走。",
          target: SELECTORS.homeView,
          fallback: SELECTORS.homeTab
        },
        {
          kicker: "游玩模式",
          title: "每页一个主操作",
          body: "新建、导入或新增等主行动在当前页右上；行内次要操作收在列表右侧或更多菜单里。",
          target: SELECTORS.primary
        },
        {
          kicker: "游玩模式",
          title: "点一行查看详情",
          body: "在世界书或人物卡列表点一行即可就地展开或进入详情，返回时保留搜索与滚动位置；低频设置默认折叠。可先打开一个库再看这一步。",
          target: SELECTORS.row
        },
        {
          kicker: "游玩模式",
          title: "分组折叠，改动自动保存",
          body: "本局设置按模型、功能、工具等分区，顶部显示保存状态；看不懂的低频选项收在折叠区与说明里。",
          target: SELECTORS.saveState
        },
        {
          kicker: "游玩模式",
          title: "准备好了",
          body: "引导到此结束。之后可随时点工作台页签栏右侧的“引导”按钮重看。",
          target: null,
          last: true
        }
      ],
      card: [
        {
          kicker: "卡片模式",
          title: "这里管理卡片与卡片对话",
          body: "顶部切到卡片区后，可选择人物卡、打开卡片工作台或编辑卡内容。",
          target: SELECTORS.zonebar
        },
        {
          kicker: "卡片模式",
          title: "没有对局时不弹窗",
          body: "卡片工作台需要先选卡或新建对话；空态不会自动弹出窗口打断你，按页面提示操作即可。",
          target: SELECTORS.empty
        },
        {
          kicker: "卡片模式",
          title: "从一张卡开始",
          body: "导入或选择一张人物卡后，右侧会出现对应的编辑、记忆与素材功能。",
          target: SELECTORS.primary
        },
        {
          kicker: "卡片模式",
          title: "准备好了",
          body: "引导到此结束。需要时可从顶部工具的“引导”再次播放。",
          target: null,
          last: true
        }
      ]
    };
  }

  var CSS = [
    ".dsh-ob-layer{position:fixed;inset:0;z-index:2147483600;pointer-events:none}",
    // 有锚点时遮罩由 .dsh-ob-hole 的超大扩散阴影承担，mask 本身透明，目标区才会真正“透亮”；
    // 无锚点的居中说明步才由 .dsh-ob-layer.is-centered 给 mask 铺底色。
    ".dsh-ob-mask{position:fixed;inset:0;background:transparent;pointer-events:auto;display:none}",
    ".dsh-ob-layer.is-centered .dsh-ob-mask{background:rgba(38,23,20,.56)}",
    ".dsh-ob-hole{position:fixed;border-radius:12px;border:2px solid #fff4d6;",
    "box-shadow:0 0 0 3px rgba(255,244,214,.72),0 0 0 8px rgba(43,24,20,.28),0 0 0 9999px rgba(38,23,20,.62);pointer-events:none;display:none}",
    ".dsh-ob-pop{position:fixed;width:330px;max-width:calc(100vw - 24px);background:var(--tui-color-elevated,var(--dsw-alias-bg-layer-1,#fffaf6));",
    "color:var(--tui-color-ink,#2b1e1c);border:1px solid var(--tui-color-border,#e3d6d3);",
    "border-radius:14px;box-shadow:var(--tui-shadow-lg,0 18px 48px rgba(54,32,28,.22));padding:16px 16px 13px;display:none;pointer-events:auto;",
    "font:13px/1.6 var(--tui-font-sans,var(--dsh-tavern-font-sans,\"PingFang SC\",\"Microsoft YaHei\",\"Segoe UI\",system-ui,sans-serif))}",
    ".dsh-ob-kicker{font-size:11px;font-weight:700;letter-spacing:.4px;color:var(--tui-color-accent,#82564f);margin-bottom:5px}",
    ".dsh-ob-title{margin:0 0 6px;font-size:14.5px;font-weight:700;color:var(--tui-color-ink,#2b1e1c)}",
    ".dsh-ob-body{margin:0 0 14px;color:var(--tui-color-ink-2,#6a5854);font-size:12.5px}",
    ".dsh-ob-foot{display:flex;align-items:center;gap:8px}",
    ".dsh-ob-dots{display:flex;gap:5px;margin-right:auto}",
    ".dsh-ob-dots i{width:6px;height:6px;border-radius:50%;background:var(--tui-color-border-strong,#d2bfba)}",
    ".dsh-ob-dots i.cur{background:var(--tui-color-accent,#82564f);width:16px;border-radius:99px}",
    ".dsh-ob-btn{border-radius:9px;min-height:36px;padding:7px 14px;font-size:12.5px;cursor:pointer;border:1px solid transparent}",
    ".dsh-ob-skip{background:none;border:0;color:var(--tui-color-ink-3,#9a8883);padding:7px 6px}",
    ".dsh-ob-prev{background:var(--tui-color-surface,#fff);border-color:var(--tui-color-border,#e3d6d3);color:var(--tui-color-ink,#2b1e1c)}",
    ".dsh-ob-next{background:var(--tui-color-accent,#82564f);border-color:var(--tui-color-accent,#82564f);color:var(--tui-color-on-accent,#fff);font-weight:600}",
    ".dsh-ob-next:hover{background:var(--tui-color-accent-active,#6f4741)}",
    ".dsh-ob-hint{position:fixed;z-index:2147483590;display:flex;gap:10px;align-items:flex-start;",
    "background:var(--tui-color-accent-soft,#f6e9e4);border:1px solid var(--tui-color-accent-border,#ddc9c4);",
    "border-radius:12px;padding:10px 12px;box-shadow:var(--tui-shadow-md,0 10px 30px rgba(54,32,28,.14));pointer-events:auto;",
    "font:12.5px/1.55 var(--tui-font-sans,var(--dsh-tavern-font-sans,\"PingFang SC\",\"Microsoft YaHei\",\"Segoe UI\",system-ui,sans-serif));color:var(--tui-color-ink,#2b1e1c)}",
    ".dsh-ob-hint .dsh-ob-hint-i{flex:none;width:20px;height:20px;border-radius:50%;background:var(--tui-color-accent,#82564f);color:var(--tui-color-on-accent,#fff);",
    "font-size:12px;display:grid;place-items:center;margin-top:1px}",
    ".dsh-ob-hint b{display:block;color:var(--tui-color-accent-active,#6f4741);font-size:12.5px}",
    ".dsh-ob-hint p{margin:1px 0 0;color:var(--tui-color-ink-2,#6a5854);font-size:11.5px}",
    ".dsh-ob-hint .dsh-ob-hint-acts{margin-left:auto;display:flex;gap:6px;flex:none}",
    ".dsh-ob-hint .dsh-ob-start{background:var(--tui-color-accent,#82564f);color:var(--tui-color-on-accent,#fff);border:0;border-radius:8px;padding:6px 11px;font-size:12px;min-height:30px;cursor:pointer}",
    ".dsh-ob-hint .dsh-ob-x{background:transparent;border:0;color:var(--tui-color-ink-3,#9a8883);font-size:15px;line-height:1;min-height:30px;padding:0 4px;cursor:pointer}",
    ".dsh-ob-header-btn{display:inline-flex;align-items:center;gap:5px;min-height:30px;padding:4px 10px;border-radius:8px;",
    "border:1px solid var(--tui-color-border,#e3d6d3);background:var(--tui-color-elevated,#fff);",
    "color:var(--tui-color-ink-2,#6a5854);font-size:12px;cursor:pointer}",
    ".dsh-ob-header-btn:hover{color:var(--tui-color-accent-active,#6f4741);border-color:var(--tui-color-accent-border,#ddc9c4)}",
    ".dsh-ob-replay-btn{flex:none;display:inline-flex;align-items:center;gap:4px;min-height:28px;padding:3px 10px;border-radius:8px;",
    "border:1px solid var(--tui-color-border,#e3d6d3);",
    "background:var(--tui-color-elevated,#fff);",
    "color:var(--tui-color-ink-2,#6a5854);font:inherit;font-size:12px;line-height:1.2;cursor:pointer;white-space:nowrap}",
    ".dsh-ob-replay-btn:hover,.dsh-ob-replay-btn:focus-visible{color:var(--tui-color-accent-active,#6f4741);border-color:var(--tui-color-accent-border,#ddc9c4);outline:none}",
    ".dsh-ob-replay-btn:focus-visible{box-shadow:0 0 0 3px var(--tui-color-accent-soft,rgba(130,86,79,.18))}",
    ".dsh-ob-replay-zone{flex:none;align-self:center;min-height:30px;margin-left:2px;padding:5px 10px}",
    "@media(max-width:560px){.dsh-ob-pop{left:12px!important;right:12px;bottom:12px;top:auto!important;width:auto}}",
    "@media(prefers-reduced-motion:reduce){.dsh-ob-pop,.dsh-ob-hole,.dsh-ob-hint{transition:none!important;scroll-behavior:auto!important}}"
  ].join("");

  function readState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      // 版本不符（含首版触发缺陷期可能误写的 done/skipped）按未读处理，避免旧标记永久压制自动提示。
      if (!parsed || typeof parsed !== "object" || parsed.v !== VERSION) return {};
      return parsed;
    } catch (_) { return {}; }
  }
  function writeState(patch) {
    try {
      var next = Object.assign(readState(), patch, { v: VERSION });
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch (_) { /* 隐私模式 / 配额：仅本次内存生效 */ }
  }

  function isVisible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var r = el.getBoundingClientRect();
    if (r.width < 4 || r.height < 4) return false;
    var cs = el.ownerDocument.defaultView && el.ownerDocument.defaultView.getComputedStyle(el);
    if (cs && (cs.display === "none" || cs.visibility === "hidden" || Number(cs.opacity) === 0)) return false;
    return true;
  }

  // 宿主首启公告/设置弹窗存在时，引导遮罩不能抢焦点；只认真实可见的模态层，并排除引导自身。
  function isBlockedByHostModal() {
    if (typeof document === "undefined" || !document.querySelectorAll) return false;
    var nodes = document.querySelectorAll(
      'dialog[open], [role="dialog"][aria-modal="true"], .ap-modal, .dsh-modal, [class*="modal-mask"], [class*="modal-overlay"]'
    );
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i];
      if (node.closest && node.closest(".dsh-ob-layer")) continue;
      if (isVisible(node)) return true;
    }
    return false;
  }

  function isWorkbenchReadyForTour() {
    return isVisible(document.querySelector(SELECTORS.zonebar));
  }

  function activeMode(doc) {
    var zones = Array.prototype.slice.call(doc.querySelectorAll(SELECTORS.zonebar + " .dsh-tavern-wb-zone"));
    var active = zones.filter(function (z) { return z.getAttribute("aria-selected") === "true" || /is-active/.test(z.className); })[0];
    var text = active ? active.textContent || "" : "";
    if (text.indexOf("卡片") !== -1) return "card";
    return "play";
  }

  function installTavernOnboarding(ctx, deps) {
    if (typeof document === "undefined" || !document.createElement) return function () {};
    // 自举与宿主 effect 双调用时复用同一实例；后到的 ctx/React 只用于补注册头部入口。
    if (activeOnboarding) {
      try { activeOnboarding.attach(ctx, deps); } catch (_) {}
      return activeOnboarding.dispose;
    }
    deps = deps || {};
    var React = deps.React || null;
    // 未在当前 Cordis fiber 声明 inject 时，直接读 ctx.tavernUi 会被 Proxy 拒绝；
    // 头部按钮只是增强，取不到时静默降级，不能让整个 install 中断。
    var ui = null;
    try { ui = ctx && ctx.tavernUi; } catch (_) { ui = null; }

    var disposed = false;
    var observer = null;
    var hintEl = null;
    var layer = null, maskEl = null, holeEl = null, popEl = null;
    var mode = "play", idx = 0, playing = false;
    var lastFocus = null;
    var hintClosedThisLoad = false;
    var repositionTimer = 0;
    var headerDispose = null;

    function injectStyle() {
      if (document.getElementById("dsh-ob-style")) return;
      var style = document.createElement("style");
      style.id = "dsh-ob-style";
      style.textContent = CSS;
      document.head.appendChild(style);
    }

    function wbBody() {
      // 右栏 / 底部面板 / 全屏 dock 可能同时挂载多个工作台实例；querySelector 只取第一个，
      // 若它是隐藏实例会让提示条永远不挂载（ws-94 底部面板布局），改为返回第一个真正可见的 body。
      var nodes = document.querySelectorAll(".dsh-tavern-wb-body");
      for (var i = 0; i < nodes.length; i++) {
        if (isVisible(nodes[i])) return nodes[i];
      }
      return null;
    }

    function removeHint() {
      if (hintEl && hintEl.parentNode) hintEl.parentNode.removeChild(hintEl);
      hintEl = null;
    }

    function positionHint() {
      if (!hintEl) return;
      var body = wbBody();
      if (!body) { removeHint(); return; }
      var r = body.getBoundingClientRect();
      var width = Math.min(340, Math.max(240, r.width - 24));
      hintEl.style.width = width + "px";
      hintEl.style.left = Math.max(8, r.right - width - 12) + "px";
      hintEl.style.top = Math.max(8, r.top + 12) + "px";
    }

    function showHint() {
      var state = readState();
      if (hintClosedThisLoad || state.done || state.skipped) return;
      if (!wbBody()) return;
      if (hintEl) { positionHint(); return; }

      hintEl = document.createElement("div");
      hintEl.className = "dsh-ob-hint";
      hintEl.setAttribute("role", "status");
      hintEl.innerHTML =
        '<span class="dsh-ob-hint-i">i</span>' +
        '<div><b>第一次来？30 秒认识工作台</b>' +
        '<p>可随时跳过，之后能从顶部“引导”重看。</p></div>' +
        '<span class="dsh-ob-hint-acts">' +
        '<button type="button" class="dsh-ob-start">开始</button>' +
        '<button type="button" class="dsh-ob-x" aria-label="关闭提示">×</button>' +
        "</span>";
      hintEl.querySelector(".dsh-ob-start").addEventListener("click", function () {
        startTour(activeMode(document));
      });
      hintEl.querySelector(".dsh-ob-x").addEventListener("click", function () {
        // 仅本次页面生命周期关闭；完成/跳过才长期记忆，避免关闭后无重看入口。
        hintClosedThisLoad = true;
        removeHint();
      });
      document.body.appendChild(hintEl);
      positionHint();
    }

    function ensureLayer() {
      if (layer) return;
      layer = document.createElement("div");
      layer.className = "dsh-ob-layer";
      maskEl = document.createElement("div");
      maskEl.className = "dsh-ob-mask";
      holeEl = document.createElement("div");
      holeEl.className = "dsh-ob-hole";
      popEl = document.createElement("div");
      popEl.className = "dsh-ob-pop";
      popEl.setAttribute("role", "dialog");
      popEl.setAttribute("aria-modal", "true");
      popEl.setAttribute("aria-live", "polite");
      layer.appendChild(maskEl);
      layer.appendChild(holeEl);
      layer.appendChild(popEl);
      document.body.appendChild(layer);
      // 点击遮罩不穿透、不推进，避免误改宿主状态；推进只走气泡按钮 / 键盘。
      maskEl.addEventListener("click", function (e) { e.preventDefault(); });
    }

    function currentSteps() {
      // v5：首启统一层不再按启动瞬间的 zone 固定 play/card 步骤；
      // 三区与左侧主按钮在各模式下都存在，二级页面锚点通过候选选择器就近降级。
      return buildSteps().universal;
    }

    function resolveTarget(step) {
      if (!step) return null;
      var selectors = [];
      if (Array.isArray(step.targets)) selectors = selectors.concat(step.targets);
      if (step.target) selectors.push(step.target);
      if (step.fallback) selectors.push(step.fallback);
      for (var i = 0; i < selectors.length; i++) {
        var nodes = document.querySelectorAll(selectors[i]);
        for (var j = 0; j < nodes.length; j++) {
          var el = nodes[j];
          if (!isVisible(el)) continue;
          var r = el.getBoundingClientRect();
          if (r.width < 8 || r.height < 8) continue;
          if (r.bottom < 0 || r.right < 0 || r.top > window.innerHeight || r.left > window.innerWidth) continue;
          // 中心点也必须在视口内，避开被平移/折叠但仍保留尺寸的离屏工作台实例。
          var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
          if (cx < 0 || cy < 0 || cx > window.innerWidth || cy > window.innerHeight) continue;
          // 同一选择器可能对应多个业务分组（如高频核心/辅助工具）；按 DOM 顺序取第一个核心组，
          // 不按面积最大，避免 6 项辅助网格赢过 4 项核心网格。
          return el;
        }
      }
      return null;
    }

    function positionPop(rect) {
      if (!popEl) return;
      if (window.matchMedia && window.matchMedia("(max-width:560px)").matches) {
        popEl.style.top = "auto";
        popEl.style.left = "12px";
        popEl.style.right = "12px";
        popEl.style.bottom = "12px";
        return;
      }
      var pw = popEl.offsetWidth || 330;
      var ph = popEl.offsetHeight || 200;
      var vw = window.innerWidth, vh = window.innerHeight;
      var left, top;
      if (rect) {
        left = Math.min(Math.max(12, rect.left), Math.max(12, vw - pw - 12));
        var below = rect.bottom + 14, above = rect.top - ph - 14;
        if (below + ph < vh - 8) top = below;
        else if (above > 8) top = above;
        else top = Math.max(12, Math.min(below, Math.max(12, vh - ph - 12)));
      } else {
        left = Math.max(12, (vw - pw) / 2);
        top = Math.max(12, (vh - ph) / 2);
      }
      popEl.style.left = left + "px";
      popEl.style.top = top + "px";
      popEl.style.right = "auto";
      popEl.style.bottom = "auto";
    }

    // 与 main.js 首页分组折叠共用持久化键和跨实例事件。引导只临时展开当前折叠组，
    // 结束/跳过后恢复进入引导前的折叠快照，避免把用户整理过的首页全部摊开。
    var HOME_COLLAPSE_KEY = "dsh-tavern:workbench-home-collapsed:v1";
    var HOME_COLLAPSE_EVENT = "dsh-tavern:workbench-group-collapse-changed";
    var collapsedGroupsBeforeTour = null;
    var renderStepToken = 0;

    function readCollapsedHomeGroups() {
      try {
        var raw = window.localStorage.getItem(HOME_COLLAPSE_KEY);
        var parsed = raw ? JSON.parse(raw) : {};
        return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
      } catch (_) { return {}; }
    }

    function writeCollapsedHomeGroups(map) {
      try {
        window.localStorage.setItem(HOME_COLLAPSE_KEY, JSON.stringify(map || {}));
        window.dispatchEvent(new Event(HOME_COLLAPSE_EVENT));
      } catch (_) { /* 隐私模式或存储不可用时，当前 React 实例仍可能已响应事件失败；忽略 */ }
    }

    function expandCollapsedHomeGroupsForStep() {
      // 列表/详情页没有首页分组，不需要改动折叠状态。
      if (!document.querySelector(SELECTORS.homeView)) return Promise.resolve();
      var collapsed = readCollapsedHomeGroups();
      var hasCollapsed = Object.keys(collapsed).some(function (key) { return collapsed[key] === true; });
      if (!hasCollapsed) return Promise.resolve();
      if (collapsedGroupsBeforeTour === null) collapsedGroupsBeforeTour = collapsed;
      writeCollapsedHomeGroups({});
      // 等待 React 分组网格挂载后再解析目标；140ms 只覆盖一帧到两帧的常规重渲染。
      return new Promise(function (resolve) { window.setTimeout(resolve, 140); });
    }

    function restoreCollapsedHomeGroupsAfterTour() {
      if (collapsedGroupsBeforeTour === null) return;
      writeCollapsedHomeGroups(collapsedGroupsBeforeTour);
      collapsedGroupsBeforeTour = null;
    }

    function renderStep() {
      if (!playing) return;
      var steps = currentSteps();
      if (idx >= steps.length) { finish(false); return; }
      var step = steps[idx];
      var renderToken = ++renderStepToken;

      expandCollapsedHomeGroupsForStep().then(function () {
      if (renderToken !== renderStepToken || !playing || idx >= currentSteps().length) return;

      popEl.innerHTML =
        '<div class="dsh-ob-kicker"></div>' +
        '<h3 class="dsh-ob-title"></h3>' +
        '<p class="dsh-ob-body"></p>' +
        '<div class="dsh-ob-foot">' +
        '<span class="dsh-ob-dots"></span>' +
        '<button type="button" class="dsh-ob-skip">跳过</button>' +
        '<button type="button" class="dsh-ob-btn dsh-ob-prev">上一步</button>' +
        '<button type="button" class="dsh-ob-btn dsh-ob-next"></button>' +
        "</div>";
      var targetEl = resolveTarget(step);
      var title = step.title;
      var body = step.body;
      // 对话进行中没有工作台首页宫格：不要用整个右栏冒充“首页”，按真实命中的快捷入口改文案。
      if (idx === 2 && targetEl && targetEl.matches && targetEl.matches(SELECTORS.statusResourceBar)) {
        title = "对局中的常用资料在右栏顶部";
        body = "正在对话时，人物卡、世界书等快捷入口收在“本局资料”这一行；下方还能看到 Guide、记忆和 MVU 等本局状态。完整资料库仍可切到卡片区打开。";
      }
      if (idx === 3 && targetEl && targetEl.matches &&
          (targetEl.matches(SELECTORS.openCardButton) || targetEl.matches(SELECTORS.openWorldButton))) {
        title = "从对局直接打开人物卡或世界书";
        body = "点“打开人物卡”或“打开世界书”会跳到对应详情；进入资料库列表后，点一行可继续查看详情，返回时保留搜索与滚动位置。";
      }

      popEl.querySelector(".dsh-ob-kicker").textContent = (step.kicker || "引导") + " · " + (idx + 1) + " / " + steps.length;
      popEl.querySelector(".dsh-ob-title").textContent = title;
      popEl.querySelector(".dsh-ob-body").textContent = body;
      var dots = popEl.querySelector(".dsh-ob-dots");
      for (var i = 0; i < steps.length; i++) {
        var dot = document.createElement("i");
        if (i === idx) dot.className = "cur";
        dots.appendChild(dot);
      }
      var prevBtn = popEl.querySelector(".dsh-ob-prev");
      var nextBtn = popEl.querySelector(".dsh-ob-next");
      prevBtn.style.visibility = idx === 0 ? "hidden" : "visible";
      nextBtn.textContent = step.last ? "知道了" : "下一步";
      prevBtn.addEventListener("click", function () { if (idx > 0) { idx--; renderStep(); } });
      nextBtn.addEventListener("click", function () {
        if (idx >= steps.length - 1) { finish(false); return; }
        idx++; renderStep();
      });
      popEl.querySelector(".dsh-ob-skip").addEventListener("click", function () { finish(true); });

      if (targetEl) {
        try {
          var vr = targetEl.getBoundingClientRect();
          // 目标已在视口安全区内时不要强制居中，避免右栏内部滚动把刚定位的元素又移走。
          if (vr.top < 72 || vr.bottom > window.innerHeight - 72) {
            targetEl.scrollIntoView({
              block: "center",
              behavior: window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth"
            });
          }
        } catch (_) {}
      }
      window.clearTimeout(repositionTimer);
      repositionTimer = window.setTimeout(function () { placeHole(targetEl); }, 220);
      placeHole(targetEl);
      nextBtn.focus();
      });
    }

    function placeHole(el) {
      if (!playing || !holeEl || !maskEl || !layer) return;
      var rect = null;
      if (el && isVisible(el)) {
        var r = el.getBoundingClientRect(), pad = 6;
        rect = { left: r.left - pad, top: r.top - pad, bottom: r.bottom + pad };
        if (holeEl.dataset) holeEl.dataset.tourTarget = el.getAttribute("data-tour") || "";
        layer.classList.remove("is-centered");
        holeEl.style.display = "block";
        holeEl.style.left = rect.left + "px";
        holeEl.style.top = rect.top + "px";
        holeEl.style.width = r.width + pad * 2 + "px";
        holeEl.style.height = r.height + pad * 2 + "px";
      } else {
        // 无锚点：隐藏挖洞框，改用居中卡片 + 全屏底色。
        layer.classList.add("is-centered");
        if (holeEl.dataset) holeEl.dataset.tourTarget = "";
        holeEl.style.display = "none";
      }
      positionPop(rect);
    }

    function onKeydown(e) {
      if (!playing) return;
      if (e.key === "Escape") { e.preventDefault(); finish(true); return; }
      if (e.key === "Tab" && popEl) {
        var focusables = popEl.querySelectorAll("button");
        if (!focusables.length) return;
        var first = focusables[0], last = focusables[focusables.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    function onReposition() {
      if (!playing) return;
      var step = currentSteps()[idx];
      placeHole(step ? resolveTarget(step) : null);
    }

    function startTour(nextMode) {
      mode = "universal";
      idx = 0; playing = true;
      lastFocus = document.activeElement;
      removeHint();
      ensureLayer();
      maskEl.style.display = "block";
      popEl.style.display = "block";
      renderStep();
      window.addEventListener("keydown", onKeydown, true);
      window.addEventListener("resize", onReposition, true);
      window.addEventListener("scroll", onReposition, true);
    }

    function finish(skipped) {
      if (!playing) return;
      playing = false;
      renderStepToken += 1;
      restoreCollapsedHomeGroupsAfterTour();
      writeState(skipped ? { skipped: true, skippedAt: new Date().toISOString() }
                         : { done: true, doneAt: new Date().toISOString() });
      window.removeEventListener("keydown", onKeydown, true);
      window.removeEventListener("resize", onReposition, true);
      window.removeEventListener("scroll", onReposition, true);
      window.clearTimeout(repositionTimer);
      if (maskEl) maskEl.style.display = "none";
      if (holeEl) holeEl.style.display = "none";
      if (popEl) popEl.style.display = "none";
      if (lastFocus && typeof lastFocus.focus === "function") {
        try { lastFocus.focus(); } catch (_) {}
      }
      lastFocus = null;
    }

    function registerHeaderEntry() {
      // 仅在宿主公开 API 与 React 均可用时注册；任何不符都静默降级（提示条仍可完成首次引导）。
      try {
        if (!ui || typeof ui.registerHeaderTool !== "function" || !React) return;
        headerDispose = ui.registerHeaderTool({
          id: "dsh-onboarding-help",
          render: function (renderProps) {
            var menu = renderProps && renderProps.menu;
            var btn = React.createElement("button", {
              type: "button",
              className: "dsh-ob-header-btn",
              "aria-label": "重看工作台引导",
              title: "重看工作台引导",
              onClick: function () { startTour(activeMode(document)); }
            }, menu ? "工作台引导" : "引导");
            return btn;
          }
        });
      } catch (err) {
        headerDispose = null;
      }
    }

    function attach(nextCtx, nextDeps) {
      try {
        if (nextCtx) {
          ctx = nextCtx;
          try { ui = nextCtx.tavernUi; } catch (_) { ui = null; }
        }
        if (nextDeps && nextDeps.React) React = nextDeps.React;
        if (!headerDispose) registerHeaderEntry();
      } catch (_) { /* 头部入口只是增强，失败不影响引导主体 */ }
    }

    function onDomMutated() {
      if (disposed) return;
      if (!playing) showHint();
      else onReposition();
    }

    function forcedByQuery() {
      try {
        return /[?&](?:dshGuide|tavernOnboarding)=1(?:&|$)/.test(window.location.search || "");
      } catch (_) { return false; }
    }

    function clearForcedQuery() {
      try {
        var url = new URL(window.location.href);
        url.searchParams.delete("dshGuide");
        url.searchParams.delete("tavernOnboarding");
        window.history.replaceState(null, "", url.pathname + url.search + url.hash);
      } catch (_) { /* 地址栏清理失败不影响播放 */ }
    }

    function boot() {
      if (disposed) return;
      injectStyle();
      registerHeaderEntry();
      var state = readState();
      var forced = forcedByQuery();
      if (forced) clearForcedQuery();

      function autoStart(options) {
        var settings = Object.assign({ delay: 500, interval: 500, attempts: 16 }, options || {});
        var remaining = settings.attempts;
        window.setTimeout(function waitForHost() {
          if (disposed || playing) return;
          // 宿主模态未关闭或工作台尚未挂载时继续等待；超时后只保留非模态提示，绝不弹全屏遮罩。
          if (isBlockedByHostModal() || !isWorkbenchReadyForTour()) {
            remaining -= 1;
            if (remaining > 0) {
              window.setTimeout(waitForHost, settings.interval);
            } else {
              showHint();
            }
            return;
          }
          try {
            startTour(activeMode(document));
          } catch (err) {
            try { console.warn("[dsh-tavern] onboarding start failed:", err); } catch (_) {}
            playing = false;
            showHint();
          }
        }, settings.delay);
      }

      if (forced) {
        // 显式验收/支持链接：?dshGuide=1 绕过 done/skipped 与提示条，但仍等待宿主首启弹窗关闭。
        autoStart({ delay: 500, attempts: 40, interval: 500 });
      } else if (!state.done && !state.skipped) {
        // v4：未完成（含版本作废）直接播放高光；宿主公告/模态或工作台未就绪时降级为等待/提示。
        autoStart({ delay: 800, attempts: 16, interval: 500 });
      } else {
        showHint();
      }
      if (typeof MutationObserver === "function") {
        observer = new MutationObserver(function () {
          // React 切页可能重建右栏：提示条是 body 级浮层，只需按新位置对齐；丢失时补回。
          window.clearTimeout(repositionTimer);
          repositionTimer = window.setTimeout(onDomMutated, 120);
        });
        observer.observe(document.body, { childList: true, subtree: true });
      }
      window.addEventListener("resize", positionHint, true);
      window.addEventListener("scroll", positionHint, true);
    }

    // 暴露给控制台 / 后续设置入口；cleanup 时删除。
    window.__dshTavernStartOnboarding = function () { startTour(activeMode(document)); };
    var instanceApi = {
      version: VERSION,
      start: function () { startTour(activeMode(document)); },
      isActive: function () { return playing; },
      attach: attach,
      dispose: dispose
    };
    activeOnboarding = instanceApi;
    try { window.__dshTavernOnboarding = instanceApi; } catch (_) {}

    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", boot, { once: true });
    } else {
      boot();
    }

    // 函数声明会提升到 install 作用域，供 instanceApi 引用；
    // 不能写成 return function dispose(){}：命名函数表达式的名字在外部 instanceApi 中不可见。
    function dispose() {
      disposed = true;
      playing = false;
      window.removeEventListener("resize", positionHint, true);
      window.removeEventListener("scroll", positionHint, true);
      window.removeEventListener("keydown", onKeydown, true);
      window.removeEventListener("resize", onReposition, true);
      window.removeEventListener("scroll", onReposition, true);
      window.clearTimeout(repositionTimer);
      if (observer) { try { observer.disconnect(); } catch (_) {} observer = null; }
      if (headerDispose && typeof headerDispose === "function") {
        try { headerDispose(); } catch (_) {}
      }
      try { delete window.__dshTavernStartOnboarding; } catch (_) { window.__dshTavernStartOnboarding = undefined; }
      removeHint();
      if (layer && layer.parentNode) layer.parentNode.removeChild(layer);
      var style = document.getElementById("dsh-ob-style");
      if (style && style.parentNode) style.parentNode.removeChild(style);
      layer = maskEl = holeEl = popEl = null;
      activeOnboarding = null;
      try { delete window.__dshTavernOnboarding; } catch (_) { window.__dshTavernOnboarding = undefined; }
    }

    return dispose;
  }

// 拼接到 main.js 同一作用域。正常由 apply(ctx) 的 effect 带 React/宿主 API 安装；
// 但真实页面出现过 effect 未执行导致 start API 缺失，因此模块求值后再自举一次（install 内幂等）。
globalThis.installTavernOnboarding = installTavernOnboarding;
(function scheduleTavernOnboardingBootstrap() {
  if (typeof window === "undefined" || typeof document === "undefined") return;
  var run = function () {
    if (activeOnboarding) return;
    try { installTavernOnboarding(null, {}); }
    catch (err) {
      try { console.warn("[dsh-tavern] onboarding bootstrap failed:", err); } catch (_) {}
    }
  };
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", run, { once: true });
  } else {
    run();
  }
})();
