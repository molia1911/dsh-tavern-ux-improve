// L2 page-level contextual tips for the Tavern workbench.
// Unlike the first-run tour, this layer never centers a text-only instruction when its anchor is missing.
// It appears only after the relevant library has rendered either a usable row/card or its real empty state.
(function () {
  "use strict";

  if (window.__dshTavernContextGuides) return;

  var VERSION = 1;
  var STORE_KEY = "dsh-tavern:context-guide:v1";
  var L1_STORE_KEY = "dsh-tavern:onboarding:v1";
  var DEBOUNCE_MS = 350;

  var SCENES = {
    cards: {
      pageId: "dsh-tavern:cards",
      resolve: resolveCardsStep
    },
    worldbooks: {
      pageId: "dsh-tavern:worldbooks",
      resolve: resolveWorldbooksStep
    },
    settings: {
      pageId: "dsh-tavern:conversation-settings",
      resolve: resolveSettingsStep
    },
    cardMemory: {
      pageId: "dsh-tavern:card-memory",
      resolve: resolveCardMemoryStep
    },
    guideLibrary: {
      pageId: "dsh-tavern:guide-library",
      resolve: resolveGuideLibraryStep
    },
    personas: {
      pageId: "dsh-tavern:player-personas",
      resolve: resolvePersonasStep
    },
    skills: {
      pageId: "dsh-tavern:skills",
      resolve: resolveSkillsStep
    }
  };

  var state = {
    scene: null,
    target: null,
    root: null,
    layer: null,
    ring: null,
    pop: null,
    checkTimer: 0,
    observer: null,
    bootTimers: [],
    sessionDismissed: Object.create(null),
    lastEligibleAt: 0
  };

  function safeParse(raw) {
    if (!raw) return null;
    try { return JSON.parse(raw); } catch (_) { return null; }
  }

  function readStore() {
    var data = safeParse(window.localStorage.getItem(STORE_KEY));
    if (!data || typeof data !== "object") data = {};
    if (data.v !== VERSION) data = { v: VERSION };
    return data;
  }

  function writeStore(data) {
    try { window.localStorage.setItem(STORE_KEY, JSON.stringify(data)); } catch (_) {}
  }

  function isSceneDone(scene) {
    var data = readStore();
    return Boolean(data[scene] && data[scene].doneAt);
  }

  function markSceneDone(scene) {
    var data = readStore();
    data[scene] = { doneAt: new Date().toISOString(), version: VERSION };
    writeStore(data);
  }

  function isL1Done() {
    var data = safeParse(window.localStorage.getItem(L1_STORE_KEY));
    return Boolean(data && (data.done || data.skipped));
  }

  function l1Active() {
    var api = window.__dshTavernOnboarding;
    return Boolean(api && typeof api.isActive === "function" && api.isActive());
  }

  function visible(el) {
    if (!el || !el.getBoundingClientRect) return false;
    var rect = el.getBoundingClientRect();
    if (rect.width < 8 || rect.height < 8) return false;
    var style = window.getComputedStyle(el);
    if (style.display === "none" || style.visibility === "hidden" || (style.opacity && Number(style.opacity) === 0)) return false;
    return rect.bottom > 0 && rect.right > 0 && rect.top < window.innerHeight && rect.left < window.innerWidth;
  }

  function activePage(pageId) {
    var pages = document.querySelectorAll('.dsh-tavern-wb-page[data-wb-page="' + pageId + '"]');
    for (var i = 0; i < pages.length; i += 1) {
      var page = pages[i];
      if (!page.hidden && visible(page)) return page;
    }
    return null;
  }

  function firstVisible(root, selector) {
    var nodes = root.querySelectorAll(selector);
    for (var i = 0; i < nodes.length; i += 1) {
      if (visible(nodes[i])) return nodes[i];
    }
    return null;
  }

  function resolveCardsStep(root) {
    var card = firstVisible(root, ".dsh-tavern-card-grid-open");
    if (card) {
      return {
        target: card,
        title: "从一张人物卡开始",
        body: "点击卡片封面查看详情、开始对话或继续编辑。卡片右上角的菜单用于收藏、更新和更多操作。",
        cta: "知道了"
      };
    }

    var empty = root.querySelector('[data-guide-empty="cards"]');
    var importButton = root.querySelector('[data-guide="card-import"]');
    if (empty && visible(empty) && importButton && visible(importButton)) {
      return {
        target: importButton,
        title: "先导入一张人物卡",
        body: "支持 PNG、JSON、CHARX、DSHCARD 和 ZIP。也可以把卡片文件直接拖进窗口。",
        cta: "知道了"
      };
    }
    return null;
  }

  function resolveWorldbooksStep(root) {
    var row = firstVisible(root, ".dsh-tavern-wblib-row.is-openable");
    if (row) {
      return {
        target: row,
        title: "点开一条世界书",
        body: "单击列表行进入条目编辑；右侧或行内操作可处理启用、导入导出和排序。",
        cta: "知道了"
      };
    }

    var empty = root.querySelector('[data-guide-empty="worldbooks"]');
    var importButton = root.querySelector('[data-guide="world-import"]');
    if (empty && visible(empty) && importButton && visible(importButton)) {
      return {
        target: importButton,
        title: "导入第一本世界书",
        body: "世界书可以补充人物设定、地点和词条。先导入文件，之后再按条目启用或绑定到人物卡。",
        cta: "知道了"
      };
    }
    return null;
  }

  function resolveSettingsStep(root) {
    var unavailable = root.querySelector('[data-guide-empty="conversation-settings-unavailable"]');
    if (unavailable && visible(unavailable)) {
      return {
        target: unavailable,
        title: "先进入一局对话",
        body: "本局设置只对当前游玩会话生效。切回游玩区并打开人物卡对话后，这里会显示模型、预设、玩法和工具设置。",
        cta: "知道了"
      };
    }

    var scope = root.querySelector('[data-guide="settings-scope"]') || root.querySelector(".dsh-session-scope");
    if (scope && visible(scope)) {
      return {
        target: scope,
        title: "本局改动会自动保存",
        body: "这里的设置只影响当前会话；右侧状态会显示保存中或已保存。常用配置稳定后，可用“模板”保存为默认模板或恢复默认。",
        cta: "知道了"
      };
    }
    return null;
  }

  function resolveCardMemoryStep(root) {
    var disabled = root.querySelector('[data-guide-empty="card-memory-disabled"]') || root.querySelector(".dsh-tavern-empty-state");
    if (disabled && visible(disabled)) {
      return {
        target: disabled,
        title: "打开对话后管理改卡记忆",
        body: "改卡记忆按会话读取偏好与修复经验。进入一局人物卡对话后，就可以添加让卡片 Agent 长期遵守的修改习惯。",
        cta: "知道了"
      };
    }

    var addButton = root.querySelector(".dsh-tavern-memory-add-btn");
    if (addButton && visible(addButton)) {
      return {
        target: addButton,
        title: "添加一条改卡偏好",
        body: "例如“状态栏保持紧凑”“优先复用现有 token”。这些偏好会在后续改卡时作为参考，避免每次重复说明。",
        cta: "知道了"
      };
    }

    var emptyExperience = root.querySelector('[data-guide-empty="card-memory-experiences"]');
    if (emptyExperience && visible(emptyExperience)) {
      return {
        target: emptyExperience,
        title: "修复经验会沉淀在这里",
        body: "遇到并验证过的问题可记录为“问题—尝试—修复方法—验证依据”，之后改卡时可检索复用。",
        cta: "知道了"
      };
    }

    var entry = firstVisible(root, ".dsh-tavern-memory-entry");
    if (entry) {
      return {
        target: entry,
        title: "查看或修改已有记忆",
        body: "每条偏好或修复经验都可以继续修改、移除；移除后不再参与后续检索，底层记录仍按插件自身规则保留。",
        cta: "知道了"
      };
    }

    return null;
  }

  function resolveGuideLibraryStep(root) {
    var empty = root.querySelector('[data-guide-empty="guide-library"]');
    if (empty && visible(empty)) {
      return {
        target: empty,
        title: "先从本局 Guide 保存方案",
        body: "在游玩区的酒馆状态里添加 Guide，再点“保存到 Guide 库”。之后可以在这里命名、修改，并加载到其他会话。",
        cta: "知道了"
      };
    }

    var loadButton = firstVisible(root, ".dsh-tavern-guide-library .dsh-tavern-guide-actions .dsh-tavern-btn.primary");
    if (loadButton) {
      return {
        target: loadButton,
        title: "把方案加载到本局",
        body: "加载会追加到当前会话，不会替换已有 Guide。展开条目可先查看方案包含的具体要求。",
        cta: "知道了"
      };
    }

    var intro = root.querySelector('[data-guide="guide-intro"]');
    if (intro && visible(intro)) {
      return {
        target: intro,
        title: "Guide 库的用途",
        body: "Guide 是会注入后续正文、候选与变量结算的写作要求。这里管理可复用方案，本局临时条目仍在酒馆状态中维护。",
        cta: "知道了"
      };
    }
    return null;
  }

  function resolvePersonasStep(root) {
    var searchInput = root.querySelector(".ap-pack-toolbar input");
    var isSearching = !!(searchInput && String(searchInput.value || "").trim());
    var firstRow = firstVisible(root, ".ap-pack-row.is-openable");

    if (firstRow) {
      return {
        target: firstRow,
        title: "点开一条玩家设定",
        body: "在这里编辑名字、身份和背景。列表中的“绑定 N 张人物卡”表示该设定会在对应卡片开局时使用。",
        cta: "知道了"
      };
    }

    if (isSearching) return null;

    var empty = root.querySelector('[data-guide-empty="player-personas"]');
    if (empty && visible(empty)) {
      return {
        target: empty.querySelector('[data-guide="player-persona-create"]') || empty,
        title: "创建你的玩家设定",
        body: "玩家设定记录你的名字、身份与背景；开始游玩时可以绑定到不同人物卡。先新建一条，之后仍可按会话或卡片切换。",
        cta: "知道了"
      };
    }

    var createButton = root.querySelector('[data-guide="player-persona-create"]');
    if (createButton && visible(createButton)) {
      return {
        target: createButton,
        title: "新建玩家设定",
        body: "如果列表为空，可以从这里创建名字、身份与背景。",
        cta: "知道了"
      };
    }
    return null;
  }

  function resolveSkillsStep(root) {
    var firstSkill = firstVisible(root, ".dsh-tavern-skill-row .dsh-tavern-resource-open");
    if (firstSkill) {
      return {
        target: firstSkill,
        title: "查看或调整 Skill",
        body: "点开 Skill 名称可查看内容；展开后能调整它服务于卡片 Agent、前台还是后台，也可以删除自建或导入的 Skill。",
        cta: "知道了"
      };
    }

    var empty = root.querySelector('[data-guide-empty="skills"]');
    if (empty && visible(empty)) {
      return {
        target: empty.querySelector('[data-guide="skill-import"]') || empty,
        title: "导入 Skill",
        body: "Skill 是可复用的任务说明。可以导入单个 SKILL.md，或包含参考文件的 zip 包；内置 Skill 不需要手动导入。",
        cta: "知道了"
      };
    }

    var intro = root.querySelector('[data-guide="skills-intro"]');
    if (intro && visible(intro)) {
      return {
        target: intro,
        title: "Skill 库的用法",
        body: "按卡片 Agent、前台和后台分组管理；拖动条目即可调整用途，不需要的 Skill 可以删除。",
        cta: "知道了"
      };
    }
    return null;
  }

  function ensureStyle() {
    if (document.getElementById("dsh-context-guide-style")) return;
    var style = document.createElement("style");
    style.id = "dsh-context-guide-style";
    style.textContent = [
      ".dsh-cx-ring{position:fixed;z-index:2147483490;pointer-events:none;border-radius:12px;box-shadow:0 0 0 2px var(--tui-color-accent,#a0693a),0 0 0 7px var(--tui-color-accent-soft,rgba(160,105,58,.16));transition:opacity .16s ease-out;}",
      ".dsh-cx-pop{position:fixed;z-index:2147483491;width:min(310px,calc(100vw - 24px));box-sizing:border-box;padding:14px 14px 12px;border:1px solid var(--tui-color-border,#e4d3c0);border-radius:14px;background:var(--tui-color-elevated,#fffaf4);color:var(--tui-color-ink,#3f3025);box-shadow:var(--tui-shadow-lg,0 18px 48px rgba(64,42,24,.20));font:13px/1.6 var(--tui-font-sans,var(--dsh-tavern-font-sans,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif));}",
      ".dsh-cx-head{display:flex;align-items:flex-start;gap:10px;margin-bottom:6px;}",
      ".dsh-cx-title{flex:1;margin:0;font-size:14px;line-height:1.35;font-weight:700;color:var(--tui-color-ink,#3f3025);}",
      ".dsh-cx-close{width:28px;height:28px;margin:-5px -6px 0 0;border:0;border-radius:8px;background:transparent;color:var(--tui-color-ink-3,#8a7563);font-size:18px;line-height:1;cursor:pointer;}",
      ".dsh-cx-close:hover{background:var(--tui-color-accent-soft,rgba(138,90,52,.10));}",
      ".dsh-cx-close:focus-visible,.dsh-cx-cta:focus-visible{outline:2px solid var(--tui-color-accent,#a0693a);outline-offset:2px;}",
      ".dsh-cx-body{margin:0 0 12px;color:var(--tui-color-ink-2,#6f5d4d);}",
      ".dsh-cx-actions{display:flex;justify-content:flex-end;}",
      ".dsh-cx-cta{min-height:34px;padding:0 14px;border:1px solid transparent;border-radius:10px;background:var(--tui-color-accent,#8a5a34);color:var(--tui-color-on-accent,#fff);font:inherit;font-weight:650;cursor:pointer;}",
      ".dsh-cx-cta:hover{background:var(--tui-color-accent-active,#70472a);filter:none;}",
      ".dsh-tavern-context-replay{flex:0 0 auto;min-height:30px;padding:0 12px;font-size:12px;}",
      ".dsh-tavern-status-head:has(.dsh-tavern-context-replay){display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;}",
      ".dsh-tavern-status-head:has(.dsh-tavern-context-replay) .dsh-tavern-context-replay{margin-left:auto;}",
      ".dsh-tavern-card-memory > .dsh-tavern-status-head .dsh-tavern-question-sub{flex:1 1 240px;margin:0;}",
      "@media (prefers-reduced-motion:reduce){.dsh-cx-ring{transition:none;}}"
    ].join("\n");
    document.head.appendChild(style);
  }

  function ensureDom() {
    ensureStyle();
    if (state.pop) return;

    state.ring = document.createElement("div");
    state.ring.className = "dsh-cx-ring";
    state.ring.setAttribute("aria-hidden", "true");

    state.pop = document.createElement("section");
    state.pop.className = "dsh-cx-pop";
    state.pop.setAttribute("role", "dialog");
    state.pop.setAttribute("aria-modal", "false");
    state.pop.setAttribute("aria-label", "页面提示");
    state.pop.innerHTML =
      '<div class="dsh-cx-head"><h3 class="dsh-cx-title"></h3>' +
      '<button type="button" class="dsh-cx-close" aria-label="关闭提示">×</button></div>' +
      '<p class="dsh-cx-body"></p><div class="dsh-cx-actions">' +
      '<button type="button" class="dsh-cx-cta"></button></div>';

    state.pop.querySelector(".dsh-cx-close").addEventListener("click", function () {
      dismissSession();
    });
    state.pop.querySelector(".dsh-cx-cta").addEventListener("click", function () {
      completeScene();
    });

    document.body.appendChild(state.ring);
    document.body.appendChild(state.pop);
  }

  function targetRect() {
    if (!state.target || !state.target.getBoundingClientRect) return null;
    var rect = state.target.getBoundingClientRect();
    if (rect.width < 4 || rect.height < 4) return null;
    return rect;
  }

  function position() {
    if (!state.pop || !state.ring || !state.target) return;
    var rect = targetRect();
    if (!rect || !state.target.isConnected) { dismissSession(); return; }

    var pad = 5;
    state.ring.style.left = Math.max(0, rect.left - pad) + "px";
    state.ring.style.top = Math.max(0, rect.top - pad) + "px";
    state.ring.style.width = Math.max(0, rect.width + pad * 2) + "px";
    state.ring.style.height = Math.max(0, rect.height + pad * 2) + "px";

    var popRect = state.pop.getBoundingClientRect();
    var gap = 12;
    var margin = 12;
    var below = rect.bottom + gap;
    var above = rect.top - gap - popRect.height;
    var top = below;
    if (below + popRect.height > window.innerHeight - margin && above > margin) top = above;
    top = Math.max(margin, Math.min(top, window.innerHeight - popRect.height - margin));

    var left = rect.left;
    left = Math.max(margin, Math.min(left, window.innerWidth - popRect.width - margin));
    state.pop.style.left = left + "px";
    state.pop.style.top = top + "px";
  }

  function onReposition() {
    if (state.scene) window.requestAnimationFrame(position);
  }

  function onKeyDown(event) {
    if (event.key === "Escape" && state.scene) dismissSession();
  }

  function attachTargetAction() {
    if (!state.target || !state.target.addEventListener) return;
    state.target.addEventListener("click", completeScene, { once: true, capture: true });
  }

  function detachTargetAction() {
    if (state.target && state.target.removeEventListener) {
      state.target.removeEventListener("click", completeScene, { capture: true });
    }
  }

  function show(scene, step) {
    ensureDom();
    state.scene = scene;
    state.target = step.target;
    state.root = activePage(SCENES[scene].pageId);

    state.pop.querySelector(".dsh-cx-title").textContent = step.title;
    state.pop.querySelector(".dsh-cx-body").textContent = step.body;
    state.pop.querySelector(".dsh-cx-cta").textContent = step.cta || "知道了";
    state.ring.style.display = "block";
    state.pop.style.display = "block";

    attachTargetAction();
    window.addEventListener("resize", onReposition, { passive: true });
    window.addEventListener("scroll", onReposition, true);
    document.addEventListener("keydown", onKeyDown, true);
    window.requestAnimationFrame(function () {
      position();
      var cta = state.pop && state.pop.querySelector(".dsh-cx-cta");
      if (cta) cta.focus({ preventScroll: true });
    });
  }

  function teardownDomState() {
    detachTargetAction();
    window.removeEventListener("resize", onReposition);
    window.removeEventListener("scroll", onReposition, true);
    document.removeEventListener("keydown", onKeyDown, true);
    if (state.ring) state.ring.style.display = "none";
    if (state.pop) state.pop.style.display = "none";
    state.target = null;
    state.root = null;
  }

  function completeScene() {
    var scene = state.scene;
    if (scene) markSceneDone(scene);
    state.sessionDismissed[scene] = true;
    state.scene = null;
    teardownDomState();
  }

  function dismissSession() {
    var scene = state.scene;
    if (scene) state.sessionDismissed[scene] = true;
    state.scene = null;
    teardownDomState();
  }

  function checkScene(scene, options) {
    var config = SCENES[scene];
    if (!config) return;
    if (state.scene === scene) { onReposition(); return; }
    if (state.scene) return;
    if (!options || !options.force) {
      if (state.sessionDismissed[scene] || isSceneDone(scene)) return;
      if (!isL1Done() || l1Active()) return;
    }

    var root = activePage(config.pageId);
    if (!root) return;
    var step = config.resolve(root);
    if (!step || !step.target || !visible(step.target)) return;
    state.lastEligibleAt = Date.now();
    show(scene, step);
  }

  function detect(options) {
    if (state.scene) { onReposition(); return; }
    if (l1Active()) return;
    var scenes = Object.keys(SCENES);
    for (var i = 0; i < scenes.length; i += 1) {
      checkScene(scenes[i], options || {});
      if (state.scene) break;
    }
  }

  function scheduleDetect() {
    if (state.checkTimer) window.clearTimeout(state.checkTimer);
    state.checkTimer = window.setTimeout(function () {
      state.checkTimer = 0;
      detect({});
    }, DEBOUNCE_MS);
  }

  function startObserver() {
    if (state.observer || !("MutationObserver" in window)) return;
    state.observer = new MutationObserver(scheduleDetect);
    state.observer.observe(document.documentElement, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["hidden", "class", "style", "aria-selected"]
    });
  }

  function normalizeScene(name) {
    if (name === "memory") return "cardMemory";
    if (name === "conversation-settings") return "settings";
    if (name === "guide") return "guideLibrary";
    if (name === "player-personas") return "personas";
    if (name === "skill") return "skills";
    return SCENES[name] ? name : "";
  }

  function readQueryScene() {
    try {
      var params = new URLSearchParams(window.location.search);
      var forced = normalizeScene(params.get("dshL2") || params.get("dshContextGuide") || "");
      if (forced) {
        params.delete("dshL2");
        params.delete("dshContextGuide");
        var query = params.toString();
        var url = window.location.pathname + window.location.hash + (query ? "?" + query : "");
        window.history.replaceState(null, "", url);
        return forced;
      }
    } catch (_) {}
    return null;
  }

  function boot() {
    if (!document.body) { window.setTimeout(boot, 120); return; }
    ensureStyle();
    startObserver();

    var forced = readQueryScene();
    if (forced) {
      var tries = 0;
      var timer = window.setInterval(function () {
        tries += 1;
        var root = activePage(SCENES[forced].pageId);
        var step = root && SCENES[forced].resolve(root);
        if (step) {
          window.clearInterval(timer);
          show(forced, step);
        } else if (tries >= 20) {
          window.clearInterval(timer);
        }
      }, 300);
      state.bootTimers.push(timer);
    }

    [500, 1500, 3500, 7000].forEach(function (delay) {
      var timer = window.setTimeout(function () { detect({}); }, delay);
      state.bootTimers.push(timer);
    });
  }

  window.__dshTavernContextGuides = {
    version: VERSION,
    start: function (sceneName) {
      var scene = normalizeScene(sceneName);
      if (!scene) return false;
      state.sessionDismissed[scene] = false;
      var root = activePage(SCENES[scene].pageId);
      var step = root && SCENES[scene].resolve(root);
      if (!step) return false;
      if (state.scene && state.scene !== scene) dismissSession();
      show(scene, step);
      return true;
    },
    reset: function (sceneName) {
      var scene = sceneName ? normalizeScene(sceneName) : "";
      if (scene) {
        var data = readStore();
        delete data[scene];
        writeStore(data);
        state.sessionDismissed[scene] = false;
      } else {
        writeStore({ v: VERSION });
        state.sessionDismissed = Object.create(null);
      }
    },
    detect: detect
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
