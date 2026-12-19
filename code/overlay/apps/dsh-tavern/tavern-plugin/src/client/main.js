// @include android-web-polyfills.js
window.__ModuleLoader__.load({
	id: "dsh-tavern-plugin",
	// Parenthesized: V8 compiles this 6 MB factory with the off-thread streamed script instead of
	// lazily re-parsing all of it on the main thread when the loader first calls it (~57 ms per load).
	factory: ((require) => {
		var module = { exports: {} };
		var exports = module.exports;
			Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
			let React = require("react");
			let DshUi = require("@deepseek-ai/dsh-client-ui-primitives");
			// portals the sidebar theme menu into the host logo row.
			let ReactDOM = (function () { try { return require("react-dom"); } catch (_) { return null; } })();

		// @include i18n.js

		// @include crypto-digest.js
		// http on a LAN address is not a secure context: no crypto.subtle, no crypto.randomUUID.
		if (typeof window !== "undefined") installTavernCryptoSubtlePolyfill(window);
		// @include-protocol random-id.cjs
		// @include stylesheet.js
        // @include surfaces.cjs
		// @include hscroll.js
		if (typeof document !== "undefined") { installTavernStylesheet(document, __TAVERN_BUNDLED_CSS__, __TAVERN_FEATURE_CSS__);  }
		// @include hidden-confirms.js
		// @include spinner.js
		// @include panel-loading.cjs
		// @include wait-lines.js
		// @include jump-latest.js
		// @include inline-field.js
		// @include image-viewer.js
		// @include data-picker.js
		// @include mod-config-ui.js
		// @include spine-runtime-entry.js

		// `dsh-tavern-shell-active` gates every Tavern rule that touches host chrome.
		// It used to be added only when the left sidebar mounted. On a phone that
		// sidebar is a drawer, so the class never appeared: the header cell fell back
		// to the host's `display: none` and the whole top bar vanished, while the
		// host's own corner buttons stayed. Mark the document as soon as the Tavern
		// client loads, independently of which panels are mounted.
		function markTavernShellActive() {
			if (typeof document === "undefined") return;
			const mark = function () {
				if (document.body && !document.body.classList.contains("dsh-tavern-shell-active")) {
					document.body.classList.add("dsh-tavern-shell-active");
				}
			};
			if (document.body) mark();
			else document.addEventListener("DOMContentLoaded", mark, { once: true });
		}
		markTavernShellActive();


		// @include foreground.js
		// @include-domain mvu-visibility.js
		// @include tab-icons.js
		// @include settings-nav-icons.js
		// @include variable-bindings.cjs
		// @include pack-transport.js
		// @include asset-pack-binding.js
		// @include-shared canvas-empty.cjs
		// @include asset-pack-ui.js
		// @include figure-color-contrast.js

		function isPlayMode(mode) {
			return mode === "story" || mode === "script";
		}
		function groupOfMode(mode) {
			return isPlayMode(mode || "story") ? "play" : "card";
		}
		function playModeOfCard(card) {
			return card && card.script ? "script" : "story";
		}
		function modeLabel(mode) {
			return mode === "script" ? (globalThis.__dshTavernT?.("common.16d62386") ?? "剧本") : mode === "card" ? (globalThis.__dshTavernT?.("common.46b64b21") ?? "卡片") : (globalThis.__dshTavernT?.("main.b8bfe646") ?? "故事");
		}

		function ascii(bytes, off, len) {
			let s = "";
			for (let i = 0; i < len; i++) s += String.fromCharCode(bytes[off + i]);
			return s;
		}

		// A card's cover. The page keeps an image it has shown under its address, so a cover changed here
		// (new picture, card updated) gets a fresh address: noteTavernCardCoverChanged(path).
		const tavernCardCoverRevisions = new Map();
		function tavernCardImageUrl(path) {
			const revision = tavernCardCoverRevisions.get(path);
			return "/api/dsh-tavern/card-image?path=" + encodeURIComponent(path) + (revision ? "&v=" + revision : "");
		}
		function noteTavernCardCoverChanged(path) { tavernCardCoverRevisions.set(path, (tavernCardCoverRevisions.get(path) || 0) + 1); }

		function bytesToBase64(bytes) {
			let binary = "";
			for (let offset = 0; offset < bytes.length; offset += 32768) {
				binary += String.fromCharCode.apply(null, bytes.subarray(offset, Math.min(bytes.length, offset + 32768)));
			}
			return btoa(binary);
		}

		// @include interaction-diagnostics.js
		const tavernInteractionDiagnostics = createInteractionDiagnostics(window);

		// @include text-resource-file.js
		// @include download.js
		// @include clipboard.js

		// @include modules/card-password.js
		// @include modules/task-poll.js
		/** Upload card files as raw bytes. A card carrying another version of an installed pack asks first. */
		async function importTavernCardFile(file, call, onProgress = () => {}) {
			let progress = beginTavernCardImportProgress(file.name);
			const report = value => { progress?.update(value); onProgress(value); };
			try {
				if (!isTavernCardPackArchive(file)) return await commitTavernCardFile(file, null, call, { report });
				const staged = await previewTavernCardArchive(file, call, report);
				let packDecisions = {};
				if (staged.packs.length || staged.packNotices?.length || staged.scriptPacks?.length) {
					progress.close(); progress = null;
					const way = await askTavernCardPackWay(file, staged);
					if (!way) {
						await call("discardCardUpload", { uploadId: staged.uploadId }).catch(() => {});
						throw Object.assign(new Error((globalThis.__dshTavernT?.("common.598c9bb5") ?? "已取消人物卡导入")), { code: 'TAVERN_CARD_IMPORT_CANCELLED' });
					}
					packDecisions = tavernCardPackDecisions(staged.packs, way);
					progress = beginTavernCardImportProgress(file.name);
				}
				report((globalThis.__dshTavernT?.("main.5f3c2183") ?? "正在导入素材…"));
				return await commitTavernCardFile(file, staged, call, { packDecisions });
			} finally { progress?.close(); }
		}
		/** CHARX and DSH cards: archives that can carry packs, read by the server before they are imported. */
		function isTavernCardPackArchive(file) { return /\.(dshcard|charx)$/i.test(String(file.name || "")); }
		async function uploadTavernCardFile(file, report, call) {
			report(isTavernCardPackArchive(file) ? (globalThis.__dshTavernT?.("main.dddd822b") ?? "正在上传卡包…") : (globalThis.__dshTavernT?.("main.430d269e") ?? "正在上传人物卡…"));
			const route = '/api/dsh-tavern/card-upload';
			async function upload(url, body) {
				const response = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body });
				let reply = null;
				try { reply = await response.json(); } catch (_error) {}
				if (!reply?.ok) throw new Error(reply?.error || (globalThis.__dshTavernT ? globalThis.__dshTavernT("common.4de32a66", { p0: response.status }) : ('上传失败（HTTP ' + response.status + '）')));
				return reply;
			}
			if (!isTavernCardPackArchive(file) || !(file.size > 1024 ** 3)) return (await upload(route, file)).uploadId;
			const chunkSize = 16 * 1024 ** 2;
			let uploadId;
			try {
				for (let offset = 0; offset < file.size; offset += chunkSize) {
					const end = Math.min(offset + chunkSize, file.size);
					const query = new URLSearchParams({ purpose: 'card-archive', size: file.size, offset });
					if (uploadId) query.set('uploadId', uploadId);
					const reply = await upload(route + '?' + query, file.slice(offset, end));
					uploadId = reply.uploadId;
					if (reply.size !== end) throw new Error((globalThis.__dshTavernT?.("main.b41a3b95") ?? "卡包上传进度不一致，请重新导入"));
					report((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.eab98942", { p0: Math.floor(end / file.size * 100) }) : ('正在上传卡包… ' + Math.floor(end / file.size * 100) + '%')));
				}
				return uploadId;
			} catch (error) {
				if (uploadId) await call('discardCardUpload', { uploadId }).catch(() => {});
				throw error;
			}
		}
		/** A CHARX or DSH card uploaded and read before it is imported or replaces a card: {uploadId, password?, card: {name,
		 * version, cover}, packs: the installed packs it carries another version of}. The upload is discarded on failure or cancel. */
		async function previewTavernCardArchive(file, call, report = () => {}) {
			const uploadId = await uploadTavernCardFile(file, report, call);
			let password;
			try {
				const preview = await importTavernPasswordCard(value => {
					password = value;
					report(value === undefined ? (globalThis.__dshTavernT?.("main.8fb8e8ef") ?? "正在读取卡包…") : (globalThis.__dshTavernT?.("main.001df323") ?? "正在校验密码…"));
					return call("previewCardUpload", { uploadId, name: file.name, ...(value === undefined ? {} : { password: value }) });
				}, file.name, null, options => {
					report((globalThis.__dshTavernT?.("main.fb52e53d") ?? "等待输入密码…"));
					return askTavernCardPassword(options);
				});
				return { uploadId, ...(password === undefined ? {} : { password }), card: preview.card, packs: preview.packs, packNotices: preview.packNotices, scriptPacks: preview.scriptPacks };
			} catch (error) { await call("discardCardUpload", { uploadId }).catch(() => {}); throw error; }
		}
		/** Import a new upload, or commit an archive already uploaded for preview. */
		async function commitTavernCardFile(file, staged, call, { replacePath, packDecisions, report = () => {} } = {}) {
			if (/\.(dshcard|charx)\.png$/i.test(String(file.name || ''))) throw new Error((globalThis.__dshTavernT?.("main.b5d098b9") ?? "卡包请使用 .dshcard 文件"));
			const uploadId = staged?.uploadId ?? await uploadTavernCardFile(file, report, call);
			if (!staged) report((globalThis.__dshTavernT?.("common.cd74f096") ?? "正在导入…"));
			try {
				return await call("importCardUpload", { uploadId, name: file.name, ...(replacePath ? { replacePath } : {}), ...(staged?.password === undefined ? {} : { password: staged.password }), packDecisions: packDecisions || {}, previewed: Boolean(staged?.card), acceptMissingPacks: Boolean(staged?.packNotices?.length), acceptScripts: Boolean(staged?.scriptPacks?.length) });
			} catch (error) {
				if (!staged) await call("discardCardUpload", { uploadId }).catch(() => {});
				throw error;
			}
		}
		/** What a card file brought into its character material, for the import notice. */
		function tavernCardAssetNotice(assets, card) {
			const extra = [];
			if (card && card.plugins && card.plugins.length) extra.push(card.pluginError ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.82d76de3", { p0: card.pluginError }) : ("卡内插件没有启用：" + card.pluginError)) : (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.7266bac2", { p0: card.plugins.map(function (plugin) { return plugin.name; }).join("、") }) : ("卡内插件 " + card.plugins.map(function (plugin) { return plugin.name; }).join("、") + " 已启用")));
			if (card && card.startDefaults) extra.push((globalThis.__dshTavernT?.("main.6d174b48") ?? "用这张卡开新局时默认") + (card.startDefaults.preset ? (globalThis.__dshTavernT?.("main.ed738bc8") ?? "使用卡里的预设「") + card.startDefaults.preset.replace(/\.json$/i, "") + "」" + (card.startDefaults.settings ? (globalThis.__dshTavernT?.("main.f5a6cb03") ?? "和推荐设置") : "") : (globalThis.__dshTavernT?.("main.981959f8") ?? "使用卡里的推荐设置")) + (globalThis.__dshTavernT?.("main.aed2293e") ?? "，开局后可在本局设置里改"));
			if (card && card.packs && card.packs.length) extra.push((globalThis.__dshTavernT?.("main.a252b27e") ?? "素材包 ") + card.packs.map(function (pack) { return pack.title || pack.id; }).join("、") + (card.packs.some(function (pack) { return pack.reused; }) ? (globalThis.__dshTavernT?.("main.67ddbd7e") ?? "（已有的包直接复用）") : ""));
			// What could not go into the asset library (the stage reads packs from there).
			if (card && card.libraryNotices && card.libraryNotices.length) extra.push(card.libraryNotices.join("；"));
			const base = tavernCardAssetText(assets);
			return [base].concat(extra).filter(Boolean).join("；");
		}
		function tavernCardAssetText(assets) {
			if (!assets) return "";
			if (assets.error) return (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.9678f278", { p0: assets.error }) : ("角色素材导入失败：" + assets.error));
			const parts = [];
			if (assets.sprites) parts.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.e99a5452", { p0: assets.sprites }) : (assets.sprites + " 张立绘")));
			if (assets.backgrounds) parts.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.c442d3af", { p0: assets.backgrounds }) : (assets.backgrounds + " 张背景")));
			if (assets.avatars) parts.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.76f998a8", { p0: assets.avatars }) : (assets.avatars + " 个头像")));
			const notes = parts.length ? [(globalThis.__dshTavernT ? globalThis.__dshTavernT("main.8cb162e2", { p0: parts.join("、") }) : ("带入" + parts.join("、")))] : [];
			const unmatched = assets.unmatched || [];
			if (unmatched.length) notes.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.68c60fed", { p0: unmatched.length, p1: unmatched.slice(0, 5).join("、"), p2: unmatched.length > 5 ? "…" : "" }) : (unmatched.length + " 个表情名未识别（" + unmatched.slice(0, 5).join("、") + (unmatched.length > 5 ? "…" : "") + "），已保留，导出 CHARX 时写回")));
			else if (assets.kept) notes.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.925ec5b8", { p0: assets.kept }) : ("另有 " + assets.kept + " 个素材原样保留，导出 CHARX 时写回")));
			if (assets.skipped) notes.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.0d0d760e", { p0: assets.skipped }) : (assets.skipped + " 个素材读不到，已跳过")));
			return notes.join("；");
		}

		// Drop and the file input enter the same preview, password and import flow.
		function tavernCardDropHandlers(importFiles) {
			return {
				onDragOver(event) { if (event.dataTransfer.types.includes('Files')) event.preventDefault(); },
				onDrop(event) {
					if (!event.dataTransfer.types.includes('Files')) return;
					event.preventDefault();
					void importFiles(Array.from(event.dataTransfer.files));
				}
			};
		}
		function useTavernCardDrop(importFiles, enabled = true) {
			const [dragging, setDragging] = React.useState(false);
			const depthRef = React.useRef(0);
			const reset = React.useCallback(function () {
				depthRef.current = 0;
				setDragging(false);
			}, []);
			React.useEffect(function () {
				if (!enabled) reset();
			}, [enabled, reset]);
			React.useEffect(function () {
				if (!dragging || typeof window === 'undefined') return;
				function onKeyDown(event) { if (event.key === 'Escape') reset(); }
				function onWindowDragLeave(event) { if (!event.relatedTarget) reset(); }
				window.addEventListener('blur', reset);
				window.addEventListener('dragend', reset);
				window.addEventListener('drop', reset);
				window.addEventListener('dragleave', onWindowDragLeave);
				window.addEventListener('keydown', onKeyDown);
				return function () {
					window.removeEventListener('blur', reset);
					window.removeEventListener('dragend', reset);
					window.removeEventListener('drop', reset);
					window.removeEventListener('dragleave', onWindowDragLeave);
					window.removeEventListener('keydown', onKeyDown);
				};
			}, [dragging, reset]);
			function hasFiles(event) {
				const types = event && event.dataTransfer && event.dataTransfer.types;
				return Boolean(types && typeof types.includes === 'function' ? types.includes('Files') : types && Array.prototype.indexOf.call(types, 'Files') >= 0);
			}
			const handlers = enabled ? {
				onDragEnter(event) {
					if (!hasFiles(event)) return;
					event.preventDefault();
					depthRef.current += 1;
					if (depthRef.current === 1) setDragging(true);
				},
				onDragOver(event) {
					if (!hasFiles(event)) return;
					event.preventDefault();
					if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy';
					if (!dragging) { depthRef.current = Math.max(1, depthRef.current); setDragging(true); }
				},
				onDragLeave(event) {
					if (!hasFiles(event)) return;
					if (!event.relatedTarget) { reset(); return; }
					depthRef.current = Math.max(0, depthRef.current - 1);
					if (depthRef.current === 0) setDragging(false);
				},
				onDrop(event) {
					if (!hasFiles(event)) return;
					event.preventDefault();
					reset();
					const files = Array.from(event.dataTransfer.files || []);
					if (files.length) void importFiles(files);
				}
			} : {};
			const h = React.createElement;
			const overlay = dragging && enabled ? h('div', { className: 'dsh-tavern-drop-overlay', 'aria-hidden': true },
				h('div', { className: 'dsh-tavern-drop-card' },
					h('span', { className: 'dsh-tavern-drop-icon' }, typeof dshCardIcon === 'function' ? dshCardIcon('download', 26) : null),
					h('span', { className: 'dsh-tavern-drop-title' }, (globalThis.__dshTavernT?.("cardDrop.title") ?? "松开导入人物卡")),
					h('span', { className: 'dsh-tavern-drop-sub' }, (globalThis.__dshTavernT?.("cardDrop.sub") ?? "支持 PNG、JSON、CHARX、DSHCARD 与卡片 ZIP，可一次拖入多个文件")))) : null;
			return { dragging: dragging && enabled, handlers, overlay };
		}
		function tavernCardImportError(error) {
			const message = String(error?.message || error);
			if (error?.code === 'TAVERN_ZIP_INVALID' || /\p{Script=Han}/u.test(message)) return message;
			return playerErrorText(error, {codes:{ENOSPC:(globalThis.__dshTavernT?.("main.c89d7c8e") ?? "磁盘空间不够，未能导入；请腾出空间后再试"), EACCES:(globalThis.__dshTavernT?.("main.ee3eb808") ?? "无法读取或写入卡片文件，请检查文件和酒馆目录的权限")}, fallback:(globalThis.__dshTavernT?.("main.92fa855f") ?? "无法读取人物卡，请确认文件类型正确，或重新获取完整文件后再试。")});
		}

		async function importTavernCardSelection(picked, call, { cardZip, onProgress, onTransfer } = {}) {
			const failures = [], notices = [];
			const misplaced = picked.filter(function (file) { return misplacedFileHint(file, false); });
			for (const file of misplaced) failures.push({ name: file.name, plain: true, message: misplacedFileHint(file, false) });
			picked = picked.filter(function (file) { return misplaced.indexOf(file) < 0; });
			const { cards, zips } = cardZip ? await splitCardFiles(picked) : { cards: picked, zips: [] };
			let imported = 0, existing = 0, incomplete = 0, lastPath = "";
			for (const [index, file] of cards.entries()) {
				onProgress?.((globalThis.__dshTavernT ? globalThis.__dshTavernT("common.f0026272", { p0: index + 1, p1: cards.length, p2: file.name }) : ("正在导入 " + (index + 1) + "/" + cards.length + "：" + file.name)));
				try {
					const { card } = await importTavernCardFile(file, call, onTransfer);
					lastPath = card.path;
					if (card.status === "partial") {
						incomplete++;
						notices.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.3b4ea314", { p0: file.name, p1: card.libraryNotices.join("\n") }) : (file.name + "：素材未完整导入\n" + card.libraryNotices.join("\n"))));
					} else if (card.duplicate) {
						existing++;
						notices.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.1aa2730b", { p0: file.name, p1: card.name }) : (file.name + "：已在卡库中（「" + card.name + "」）")));
					} else {
						imported++;
						const notice = tavernCardAssetNotice(card.assets, card);
						if (notice) notices.push((cards.length > 1 ? file.name + "：" : "") + notice);
					}
				} catch (error) {
					if (error?.code === 'TAVERN_CARD_IMPORT_CANCELLED') notices.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.d3a129ec", { p0: file.name }) : (file.name + "：已取消")));
					else failures.push({ name: file.name, message: tavernCardImportError(error) });
				}
			}
			if (zips.length) {
				// The interactive ZIP sheet handles one archive at a time, after any password prompts.
				try { await cardZip.openFile(zips[0]); }
				catch (error) { failures.push({ name: zips[0].name, message: String(error?.message || error) }); }
				if (zips.length > 1) notices.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.3bbec773", { p0: zips.length - 1 }) : ("卡片 ZIP 每次处理一个，其余 " + (zips.length - 1) + " 个请单独选择。")));
			}
			const summary = cards.length || failures.length ? (globalThis.__dshTavernT?.("main.b3099af7") ?? "已导入 ") + imported + (globalThis.__dshTavernT?.("common.972cc4b6") ?? " 张")
				+ (existing ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.0fd7cd6c", { p0: existing }) : ("，" + existing + " 张已在卡库中")) : "")
				+ (incomplete ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.3ab1d21f", { p0: incomplete }) : ("，" + incomplete + " 张素材未完整导入")) : "")
				+ (failures.length ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.ab1efd63", { p0: failures.length }) : ("，" + failures.length + " 个文件失败")) : "") : "";
			if (failures.length) notices.unshift((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.fabe80c1", { p0: failures.map(file => file.name).join("、") }) : ("失败文件：" + failures.map(file => file.name).join("、"))));
			return { lastPath, failures: failures.map(file => file.plain ? file.message : file.name + "：" + file.message), summary: [summary, ...notices].filter(Boolean).join("\n") };
		}

		// A save or chat log picked in 「导入人物卡」 (and a card in 「导入存档」, sidebar.js) is told where it belongs, in one plain line.
		function misplacedFileHint(file, wantsSave) {
			const name = String(file && file.name || "").toLowerCase();
			if (wantsSave) return /\.(png|json|charx|dshcard|zip)$/.test(name) ? (globalThis.__dshTavernT?.("main.f7ea2cd0") ?? "这是人物卡文件，不是存档。请关闭后点「导入人物卡」导入。") : "";
			if (name.endsWith(".dshsave") || name.endsWith(".jsonl")) return (globalThis.__dshTavernT?.("main.6b6208cb") ?? "这是存档或聊天记录，不是人物卡。请改用「导入存档」导入。");
			if (name.endsWith(".dshtransfer")) return (globalThis.__dshTavernT?.("main.e2805513") ?? "这是备份包，不是人物卡。请在侧栏「导出与导入」里导入。");
			return "";
		}
		// No file filter on card import: macOS file dialogs (Chrome, Safari) grey out .dshcard and
		// .charx however the accept list names them, since the system knows no type for them.
		// The import checks the format and says what it accepts.
		const TAVERN_CARD_FILE_ACCEPT = undefined;

		async function inflatePngDeflate(compressed, maxBytes = 32 * 1024 * 1024) {
			if (typeof DecompressionStream !== "function") return null;
			const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("deflate"));
			const reader = stream.getReader();
			const chunks = [];
			let total = 0;
			try {
				while (true) {
					const { done, value } = await reader.read();
					if (done) break;
					total += value.byteLength;
					if (total > maxBytes) {
						await reader.cancel().catch(() => {});
						return null;
					}
					chunks.push(value);
				}
			} catch (_) {
				return null;
			} finally {
				try { reader.releaseLock(); } catch (_) {}
			}
			const out = new Uint8Array(total);
			let offset = 0;
			for (const chunk of chunks) {
				out.set(chunk, offset);
				offset += chunk.byteLength;
			}
			return out;
		}

		function normalizeBrowserCardChunkBase64(bytes) {
			try {
				const decoder = new TextDecoder("utf-8");
				let text = decoder.decode(bytes);
				if (!text.trimStart().startsWith("{")) {
					const compact = text.replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
					const raw = atob(compact.padEnd(Math.ceil(compact.length / 4) * 4, "="));
					const bin = new Uint8Array(raw.length);
					for (let i = 0; i < raw.length; i++) bin[i] = raw.charCodeAt(i);
					text = decoder.decode(bin);
				}
				const parsed = JSON.parse(text);
				if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return bytesToBase64(new TextEncoder().encode(text));
			} catch (_) {}
			return null;
		}

		function parseCardFile(file) {
			const name = String(file.name || "");
			if (name.toLowerCase().endsWith(".json")) {
				return file.text().then(function (text) { return { kind: "text", name: name, text: text }; });
			}
			// a card bundle ZIP picked here gets pointed at its own importer.
			const ZIP_CARD_HINT = (globalThis.__dshTavernT?.("main.85e4af42") ?? "这是卡 ZIP，请用「导入卡 ZIP」打开");
			if (name.toLowerCase().endsWith(".zip")) return Promise.reject(new Error(ZIP_CARD_HINT));
			return file.arrayBuffer().then(async function (buf) {
				const bytes = new Uint8Array(buf);
				if (bytes.length > 4 && ascii(bytes, 0, 4) === "PK\x03\x04") throw new Error(ZIP_CARD_HINT);
				if (bytes.length <= 8 || ascii(bytes, 0, 8) !== "\x89PNG\r\n\x1a\n") {
					throw new Error((globalThis.__dshTavernT?.("main.ca68c1fa") ?? "无法识别的人物卡文件（需要 PNG、JSON、CHARX 或 DSH 人物卡 .dshcard）"));
				}
				let b64 = null, hasV3 = false;
				let off = 8;
				while (off + 12 <= bytes.length) {
					const len = (((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3])) >>> 0;
					const type = ascii(bytes, off + 4, 4);
					const dataOff = off + 8;
					const dataEnd = dataOff + len;
					if (dataEnd + 4 > bytes.length) throw new Error((globalThis.__dshTavernT?.("main.92fa855f") ?? "无法读取人物卡，请确认文件类型正确，或重新获取完整文件后再试。"));
					if (type === "tEXt" || type === "zTXt" || type === "iTXt") {
						let nul = -1;
						const kwLimit = Math.min(dataEnd, dataOff + 80);
						for (let i = dataOff; i < kwLimit; i++) {
							if (bytes[i] === 0) { nul = i - dataOff; break; }
						}
						if (nul > 0) {
							const lower = ascii(bytes, dataOff, nul).toLowerCase();
							if (lower === "ccv3" || (!hasV3 && lower === "chara")) {
								let chunkBytes = null;
								const pos = dataOff + nul + 1;
								if (type === "tEXt") {
									chunkBytes = bytes.subarray(pos, dataEnd);
								} else if (type === "zTXt") {
									if (pos < dataEnd && bytes[pos] === 0) chunkBytes = await inflatePngDeflate(bytes.subarray(pos + 1, dataEnd));
								} else if (type === "iTXt") {
									if (pos + 2 <= dataEnd) {
										const compFlag = bytes[pos], compMethod = bytes[pos + 1];
										let langSep = -1;
										for (let i = pos + 2; i < dataEnd; i++) if (bytes[i] === 0) { langSep = i; break; }
										if (langSep >= 0) {
											let transSep = -1;
											for (let i = langSep + 1; i < dataEnd; i++) if (bytes[i] === 0) { transSep = i; break; }
											if (transSep >= 0) {
												const textSlice = bytes.subarray(transSep + 1, dataEnd);
												if (compFlag === 0) chunkBytes = textSlice;
												else if (compFlag === 1 && compMethod === 0) chunkBytes = await inflatePngDeflate(textSlice);
											}
										}
									}
								}
								const candidate = chunkBytes && normalizeBrowserCardChunkBase64(chunkBytes);
								if (candidate) {
									b64 = candidate;
									hasV3 = lower === "ccv3";
								}
							}
						}
					}
					if (type === "IEND") break;
					off = dataEnd + 4;
				}
				if (b64) return { kind: "png", name: name, b64: b64 };
				throw new Error((globalThis.__dshTavernT?.("main.9e6ae9ab") ?? "PNG 中未找到角色卡数据（chara/ccv3 文本块）"));
			});
		}

		const MOBILE_IMPORT_SORTS = Object.freeze([
			{ id: "modified-desc", label: (globalThis.__dshTavernT?.("main.ae437a46") ?? "修改时间 新→旧") },
			{ id: "modified-asc", label: (globalThis.__dshTavernT?.("main.5db61d85") ?? "修改时间 旧→新") },
			{ id: "name-asc", label: (globalThis.__dshTavernT?.("main.0c84905a") ?? "文件名 A→Z") },
			{ id: "name-desc", label: (globalThis.__dshTavernT?.("main.fb1bc16d") ?? "文件名 Z→A") },
			{ id: "size-desc", label: (globalThis.__dshTavernT?.("main.a5c9f295") ?? "大小 大→小") },
			{ id: "size-asc", label: (globalThis.__dshTavernT?.("main.6ab0f460") ?? "大小 小→大") },
			{ id: "png-first", label: (globalThis.__dshTavernT?.("main.fd084f56") ?? "PNG 优先") },
			{ id: "json-first", label: (globalThis.__dshTavernT?.("main.78f7c450") ?? "JSON 优先") }
		]);
		const MOBILE_IMPORT_SORT_STORAGE = "dsh-tavern-mobile-import-sort";
		const MOBILE_IMPORT_SORT_DEFAULT = "modified-desc";

		function mobileImportNameOf(file) {
			return String(file && file.name || "");
		}

		function mobileImportSizeText(bytes) {
			const size = Number(bytes);
			if (size >= 1024 ** 3) return (size / 1024 ** 3).toFixed(1) + " GB";
			if (size >= 1024 ** 2) return Math.ceil(size / 1024 ** 2) + " MB";
			return Math.ceil(size / 1024) + " KB";
		}

		/** What importing a pack ZIP did: the packs now in the asset library, and what is left for the player to decide there. */
		function mobileImportPackNote(name, result) {
			const packs = Array.isArray(result && result.packs) ? result.packs : [];
			const titles = function (status) { return packs.filter(function (pack) { return pack.status === status; }).map(function (pack) { return "「" + pack.title + "」"; }).join("、"); };
			const lines = [];
			if (titles("installed")) lines.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.2144d5a8", { p0: name, p1: titles("installed") }) : (name + "：已装入素材库 " + titles("installed"))));
			if (titles("existing")) lines.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.0cd77dad", { p0: name, p1: titles("existing") }) : (name + "：素材库里已有 " + titles("existing"))));
			return lines.concat((result && result.notices) || []).join("\n");
		}

		function isMobileImportImage(name) {
			return /\.png$/i.test(String(name || ""));
		}

		function readMobileImportSort() {
			try {
				const stored = window.localStorage.getItem(MOBILE_IMPORT_SORT_STORAGE);
				if (MOBILE_IMPORT_SORTS.some(function (option) { return option.id === stored; })) return stored;
			} catch (_error) {}
			return MOBILE_IMPORT_SORT_DEFAULT;
		}

		function saveMobileImportSort(value) {
			try { window.localStorage.setItem(MOBILE_IMPORT_SORT_STORAGE, value); } catch (_error) {}
		}

		let mobileImportCollator = null;
		function mobileImportNameCompare(left, right) {
			const leftName = mobileImportNameOf(left);
			const rightName = mobileImportNameOf(right);
			if (mobileImportCollator === null) {
				try { mobileImportCollator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" }); }
				catch (_error) { mobileImportCollator = false; }
			}
			return mobileImportCollator ? mobileImportCollator.compare(leftName, rightName) : (leftName < rightName ? -1 : (leftName > rightName ? 1 : 0));
		}

		function sortMobileImportFiles(files, sort) {
			const items = files.slice();
			const byName = mobileImportNameCompare;
			const byExtension = function (jsonFirst) {
				return function (left, right) {
					const leftRank = isMobileImportImage(left.name) === jsonFirst ? 1 : 0;
					const rightRank = isMobileImportImage(right.name) === jsonFirst ? 1 : 0;
					return leftRank - rightRank || byName(left, right);
				};
			};
			if (sort === "modified-asc") items.sort(function (left, right) { return Number(left.modifiedAt) - Number(right.modifiedAt) || byName(left, right); });
			else if (sort === "name-asc") items.sort(byName);
			else if (sort === "name-desc") items.sort(function (left, right) { return byName(right, left); });
			else if (sort === "size-desc") items.sort(function (left, right) { return Number(right.size) - Number(left.size) || byName(left, right); });
			else if (sort === "size-asc") items.sort(function (left, right) { return Number(left.size) - Number(right.size) || byName(left, right); });
			else if (sort === "png-first") items.sort(byExtension(false));
			else if (sort === "json-first") items.sort(byExtension(true));
			else items.sort(function (left, right) { return Number(right.modifiedAt) - Number(left.modifiedAt) || byName(left, right); });
			return items;
		}

		function MobileCardImportButton(props) {
			const [catalog, setCatalog] = React.useState(null);
			const [open, setOpen] = React.useState(false);
			const [busy, setBusy] = React.useState(false);
			const [error, setError] = React.useState("");
			const [notice, setNotice] = React.useState("");
			const [filter, setFilter] = React.useState("");
			const [sort, setSort] = React.useState(readMobileImportSort);
			const [selecting, setSelecting] = React.useState(false);
			const [selected, setSelected] = React.useState(function () { return new Set(); });
			const [progress, setProgress] = React.useState(null);
			function load() {
				return rpcWithTimeout("listMobileCardImports", {}).then(function (result) { setCatalog(result); return result; }, function () { setCatalog({ available: false, files: [] }); return { available: false, files: [] }; });
			}
			React.useEffect(function () { load(); }, []);
			async function activate() {
				const current = catalog || await load();
				if (current.available) { setSelecting(props.batch === true); setOpen(true); load(); }
				else if (props.inputRef.current) props.inputRef.current.click();
			}
			function close() {
				setOpen(false); setSelecting(false); setSelected(new Set()); setProgress(null); setError(""); setNotice("");
			}
			function toggle(file) {
				setSelected(function (previous) {
					const next = new Set(previous);
					if (next.has(file.id)) next.delete(file.id); else next.add(file.id);
					return next;
				});
			}
			async function importQueue(queue) {
				if (!queue.length) return;
				setBusy(true); setError(""); setNotice("");
				const failures = [], notes = [];
				let last = null;
				for (let index = 0; index < queue.length; index += 1) {
					setProgress({ done: index + 1, total: queue.length });
					try {
						const id = queue[index].id, name = mobileImportNameOf(queue[index]);
						const result = await importTavernPasswordCard(async password => {
							const args = { id, ...(password === undefined ? {} : { password }) };
							const reply = await rpc("importMobileCard", { ...args, preview: true });
							const stage = reply.preview;
							if (!stage) return reply;
							const needsChoice = stage.packs.length || stage.packNotices?.length || stage.scriptPacks?.length;
							const way = needsChoice ? await askTavernCardPackWay(null, stage) : 'update';
							if (!way) {
								await rpc("importMobileCard", { id, discard: true });
								throw Object.assign(new Error((globalThis.__dshTavernT?.("common.598c9bb5") ?? "已取消人物卡导入")), { code: 'TAVERN_CARD_IMPORT_CANCELLED' });
							}
							return rpc("importMobileCard", { ...args, previewed: true, acceptMissingPacks: Boolean(stage.packNotices?.length), acceptScripts: Boolean(stage.scriptPacks?.length), packDecisions: tavernCardPackDecisions(stage.packs, way) });
						}, name);
						if (result.card) {
							last = result.card;
							if (last.status === "partial") notes.push((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.3b4ea314", { p0: name, p1: last.libraryNotices.join("\n") }) : (name + "：素材未完整导入\n" + last.libraryNotices.join("\n"))));
						} else notes.push(mobileImportPackNote(name, result));
					}
					catch (err) { if (err?.code !== 'TAVERN_CARD_IMPORT_CANCELLED') failures.push(mobileImportNameOf(queue[index]) + "：" + String(err && err.message || err)); }
				}
				setBusy(false); setProgress(null);
				if (notes.length) setNotice(notes.join("\n"));
				if (last) { if (!failures.length && !notes.length) close(); await props.onImported(last); }
				if (failures.length) {
					setError((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.7ce70f4d", { p0: failures.length, p1: failures.slice(0, 4).join("\n"), p2: failures.length > 4 ? "\n…" : "" }) : (failures.length + " 个文件导入失败：\n" + failures.slice(0, 4).join("\n") + (failures.length > 4 ? "\n…" : ""))));
					await load();
				}
			}
			async function importFile(file) { await importQueue([file]); }
			const h = React.createElement;
			const allFiles = catalog && Array.isArray(catalog.files) ? catalog.files : [];
			const needle = filter.trim().toLowerCase();
			const matched = needle ? allFiles.filter(function (file) { return mobileImportNameOf(file).toLowerCase().indexOf(needle) >= 0; }) : allFiles;
			const files = sortMobileImportFiles(matched, sort);
			const selectedFiles = sortMobileImportFiles(allFiles.filter(function (file) { return selected.has(file.id); }), sort);
			const everyVisibleSelected = files.length > 0 && files.every(function (file) { return selected.has(file.id); });
			function selectAllVisible() {
				const ids = files.map(function (file) { return file.id; });
				const every = everyVisibleSelected;
				setSelected(function (previous) {
					const next = new Set(previous);
					for (const id of ids) { if (every) next.delete(id); else next.add(id); }
					return next;
				});
			}
			function thumbnailOf(file) {
				return h("span", { className: "dsh-tavern-mobile-import-thumb" + (isMobileImportImage(file.name) ? "" : " placeholder"), "aria-hidden": "true" },
					h("span", { className: "dsh-tavern-mobile-import-thumb-fallback" }, mobileImportNameOf(file).replace(/^.*\./, "").toUpperCase()),
					isMobileImportImage(file.name) ? h("img", { src: "/api/dsh-tavern/mobile-card-thumbnail?id=" + encodeURIComponent(file.id), alt: "", loading: "lazy", decoding: "async", onError: function (event) { event.currentTarget.hidden = true; } }) : null);
			}
			function rowOf(file) {
				const picked = selected.has(file.id);
				return h("button", {
					key: file.id,
					className: "dsh-tavern-mobile-import-file" + (picked ? " selected" : ""),
					disabled: busy,
					"aria-pressed": selecting ? picked : undefined,
					onClick: function () { if (selecting) toggle(file); else importFile(file); }
				},
					selecting ? h("span", { className: "dsh-tavern-mobile-import-mark", "aria-hidden": "true" }, "✓") : null,
					thumbnailOf(file),
					h("span", { className: "dsh-tavern-mobile-import-meta" },
						h("b", { title: mobileImportNameOf(file) }, mobileImportNameOf(file)),
						h("span", null, file.directory + " · " + mobileImportSizeText(file.size))));
			}
			function emptyState() {
				if (needle) return h(EmptyState, { query: filter, onClear: function () { setFilter(""); } });
				return catalog && catalog.storageAccessible === false ? h("div", { className: "dsh-tavern-empty" }, (globalThis.__dshTavernT?.("main.8727e23f") ?? "DSHA 无法读取下载目录。请在系统设置中允许 DSHA ‘访问所有文件’，然后点刷新；也可尝试系统文件选择器。")) : h(EmptyState, { text: (globalThis.__dshTavernT?.("main.ccbb6f3d") ?? "下载目录里还没有人物卡或素材包") });
			}
			const countText = (globalThis.__dshTavernT?.("common.497064be") ?? "共 ") + allFiles.length + (globalThis.__dshTavernT?.("main.753bd807") ?? " 个文件")
				+ (needle ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.14c301b9", { p0: files.length }) : ("，匹配 " + files.length + " 个")) : "")
				+ (selected.size ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.e5a46832", { p0: selected.size }) : ("，已选 " + selected.size + " 个")) : "")
				+ (progress ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.db314331", { p0: progress.done, p1: progress.total }) : ("，正在导入 " + progress.done + "/" + progress.total)) : "");
			// activateRef: a caller with its own entry (人物卡库's 「导入」 menu) starts it there and the button is not drawn.
			if (props.activateRef) props.activateRef.current = activate;
			return h(React.Fragment, null,
				props.activateRef ? null : dshCardButton({ variant: "primary", size: "sm", icon: dshCardIcon("download", 14), disabled: props.disabled || busy, onClick: activate }, props.batch ? (globalThis.__dshTavernT?.("main.14b1962e") ?? "批量导入") : (globalThis.__dshTavernT?.("common.0d4948c9") ?? "导入人物卡")),
				open ? h("div", { className: "dsh-tavern-mobile-import", role: "dialog", "aria-modal": "true", "aria-label": (globalThis.__dshTavernT?.("main.d8ad3ae6") ?? "从手机下载目录导入人物卡") }, h("div", { className: "dsh-tavern-mobile-import-shell" }, h("div", { className: "dsh-tavern-mobile-import-panel" },
					h("div", { className: "dsh-tavern-mobile-import-title" }, (globalThis.__dshTavernT?.("main.4a4b088c") ?? "从手机下载目录导入")),
					h("div", { className: "dsh-tavern-question-sub" }, (globalThis.__dshTavernT?.("main.32a8a112") ?? "把人物卡（PNG、JSON、卡包）或素材包 ZIP 放进手机 Download，回到这里点选；大文件也能直接导入。")),
					h("div", { className: "dsh-tavern-mobile-import-count", role: 'status', 'aria-busy': !!progress }, progress ? h(Spinner) : null, countText),
					error ? h("div", { className: "dsh-tavern-dock-error", role: "alert" }, error) : null,
					notice ? h("div", { className: "dsh-tavern-question-sub dsh-tavern-mobile-import-notice", role: "status" }, notice) : null,
					h("div", { className: "dsh-tavern-mobile-import-tools" },
						h("input", { className: "dsh-tavern-mobile-import-search", type: "search", value: filter, placeholder: (globalThis.__dshTavernT?.("main.ab99db5a") ?? "筛选文件名"), disabled: busy, onChange: function (event) { setFilter(event.target.value); } }),
						h("select", { className: "dsh-tavern-mobile-import-sort", value: sort, disabled: busy, "aria-label": (globalThis.__dshTavernT?.("main.3bf3689a") ?? "排序方式"), onChange: function (event) { const value = event.target.value; setSort(value); saveMobileImportSort(value); } },
							MOBILE_IMPORT_SORTS.map(function (option) { return h("option", { key: option.id, value: option.id }, option.label); }))),
					selecting ? h("div", { className: "dsh-tavern-mobile-import-selection" },
						h("span", { className: "dsh-tavern-mobile-import-selection-copy" }, selected.size ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.3b19a9ae", { p0: selected.size }) : ("已选 " + selected.size + " 个（可跨筛选累计）")) : (globalThis.__dshTavernT?.("main.1c99e64a") ?? "点条目勾选，可跨筛选累计")),
						h("button", { className: "dsh-tavern-btn tui-btn", disabled: busy || !files.length, onClick: selectAllVisible }, everyVisibleSelected ? (globalThis.__dshTavernT?.("common.78fe5b03") ?? "取消全选") : (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.8a4ef8c6", { p0: files.length }) : ("全选 " + files.length + " 项"))),
						h("button", { className: "dsh-tavern-btn tui-btn", disabled: busy || !selected.size, onClick: function () { setSelected(new Set()); } }, (globalThis.__dshTavernT?.("main.a6d3de0e") ?? "清空选择")),
						h("button", { className: "dsh-tavern-btn primary dsh-tavern-mobile-import-selection-primary tui-btn tui-btn--primary", disabled: busy || !selectedFiles.length, onClick: function () { importQueue(selectedFiles); } }, (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.e49bcd35", { p0: selectedFiles.length }) : ("导入选中 " + selectedFiles.length + " 个")))
					) : null,
					h("div", { className: "dsh-tavern-mobile-import-list" }, files.length ? files.map(rowOf) : emptyState()),
					h("div", { className: "dsh-tavern-library-head-actions dsh-tavern-mobile-import-actions" },
						h("button", { className: "dsh-tavern-btn tui-btn", disabled: busy, onClick: load }, (globalThis.__dshTavernT?.("common.38108eaa") ?? "刷新")),
						h("button", { className: "dsh-tavern-btn tui-btn", disabled: busy, onClick: function () { close(); if (props.inputRef.current) props.inputRef.current.click(); } }, (globalThis.__dshTavernT?.("main.ca2de87f") ?? "使用系统文件选择器")),
						h("button", { className: "dsh-tavern-btn tui-btn", disabled: busy || !allFiles.length, onClick: function () { setSelecting(!selecting); } }, selecting ? (globalThis.__dshTavernT?.("common.c194fdd6") ?? "退出多选") : (globalThis.__dshTavernT?.("common.83c68005") ?? "多选")),
						h("button", { className: "dsh-tavern-btn tui-btn", disabled: busy, onClick: close }, (globalThis.__dshTavernT?.("common.6c14bd7f") ?? "关闭")))
				))) : null
			);
		}

		// @include modules/runtime-generation-monitor.js
		// @include modules/plugin-loading-watchdog.js

		function reloadTavernClient() {
			const script = Array.from(document.scripts || []).find(function (item) {
				return String(item && item.src || "").includes("/plugins/dsh-tavern-plugin/client.js");
			});
			const warm = script && script.src
				? fetch(script.src, { cache: "reload" }).catch(function () {})
				: Promise.resolve();
			return warm.then(function () { window.location.reload(); });
		}

		const tavernRuntimeGenerationMonitor = createTavernRuntimeGenerationMonitor({
			load: function () {
				return fetch("/api/dsh-tavern/runtime-generation", { cache: "no-store" }).then(readTavernJsonResponse);
			},
			refresh: reloadTavernClient
		});

		async function readTavernJsonResponse(response, onBody) {
			function failure(message, retryable) {
				const error = new Error(message);
				error.status = response.status;
				error.retryable = retryable;
				return error;
			}
			if (response.status === 401) throw failure((globalThis.__dshTavernT?.("main.aed42e7e") ?? "连接认证已失效，请通过服务启动时提供的地址重新打开页面"), false);
			if (response.status === 403) throw failure((globalThis.__dshTavernT?.("main.f4bce2f8") ?? "请求被拒绝，请检查访问地址和权限"), false);
			if (!response.ok) throw failure((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.d8882b67", { p0: response.status }) : ("服务请求失败（HTTP " + response.status + "），请稍后重试")), [404, 408, 429, 502, 503, 504].includes(response.status));
			const body = await response.text();
            if (onBody) onBody(body);
			if (!body.trim()) throw failure((globalThis.__dshTavernT?.("main.8baf8516") ?? "服务返回空响应，可能仍在启动或重启，请稍后重试"), true);
			try { return JSON.parse(body); }
			catch (_error) { throw failure((globalThis.__dshTavernT?.("common.a8ec907d") ?? "服务返回非 JSON 或不完整的响应，请稍后重试"), true); }
		}

        // Bounded, metadata-only startup trace, persisted by the read-only scenario collector.
        const roundLoadRows = [], roundLoadCounts = new Map();
        const roundLoadTrace = window.__dshRoundLoadTrace = {
            mark(phase, detail = {}) {
                if (roundLoadRows.length < 200) roundLoadRows.push({phase, at:Date.now(), pageMs:typeof performance === 'undefined' ? null : Math.round(performance.now()), ...detail});
            },
            read: () => roundLoadRows.slice()
        };
        roundLoadTrace.mark('client.module', {navigationAt:typeof performance === 'undefined' ? null : Math.round(performance.timeOrigin)});
		// @include opening-performance.js
		const pagePerformance = { observedMs: 0, longTaskCount: 0, longTaskTotalMs: 0, longTaskMaxMs: 0, slowRpcCount: 0, slowRpcMaxMs: 0, longTaskSupported: false };
		const pagePerformanceStarted = Date.now();
		let performanceReportAt = 0;
		let performanceActiveRequests = 0;
		const performanceRequests = [];
		if (typeof window !== "undefined" && typeof PerformanceObserver !== "undefined") {
			try {
				if (window.__dshTavernPerformanceObserver) window.__dshTavernPerformanceObserver.disconnect();
				if (PerformanceObserver.supportedEntryTypes.includes("longtask")) {
					const observer = new PerformanceObserver(function (list) {
						for (const entry of list.getEntries()) {
							if (entry.duration < 100) continue;
							pagePerformance.longTaskCount++;
							pagePerformance.longTaskTotalMs += Math.round(entry.duration);
							pagePerformance.longTaskMaxMs = Math.max(pagePerformance.longTaskMaxMs, Math.round(entry.duration));
						}
					});
					observer.observe({ type: "longtask" });
					window.__dshTavernPerformanceObserver = observer;
					pagePerformance.longTaskSupported = true;
				}
			} catch (_) {}
		}

		// @include-domain indexed-array.js
		// @include-domain ordered-numeric-index.js
		// @include modules/session-view-sync.js
		// @include modules/session-compat.js
		const beginSessionViewRead = createSessionViewReader();

        // @include rpc-transport.cjs
        const presentationRequest = createPresentationQueue();
        let tavernWsRpc = null;
        const TTS_ENABLED_FEED_KEY = Symbol.for("dsh.tts.enabledFeed");
        function createTtsEnabledFeedBridge() {
            const subscribers = new Set();
            let wsClient = null;
            let stopSub = null;
            let latestEnabled;
            let unavailable = false;
            let fallbackMode = false;
            function syncSubscription() {
                if (!wsClient || typeof wsClient.subscribe !== "function" || subscribers.size === 0) {
                    if (stopSub) { stopSub(); stopSub = null; }
                    return;
                }
                if (stopSub) return;
                stopSub = wsClient.subscribe("tts-enabled", {
                    onEvent(data) {
                        fallbackMode = false;
                        unavailable = false;
                        latestEnabled = Boolean(data && data.enabled);
                        for (const sub of Array.from(subscribers)) {
                            try { if (typeof sub.onEnabled === "function") sub.onEnabled(latestEnabled); } catch (_) {}
                        }
                    },
                    onUnavailable() {
                        unavailable = true;
                        latestEnabled = false;
                        for (const sub of Array.from(subscribers)) {
                            try { if (typeof sub.onClosed === "function") sub.onClosed(); } catch (_) {}
                        }
                    },
                    onFallback() {
                        fallbackMode = true;
                        for (const sub of Array.from(subscribers)) {
                            try { if (typeof sub.onFallback === "function") sub.onFallback(); } catch (_) {}
                        }
                    },
                    onReconnected() {
                        fallbackMode = false;
                        for (const sub of Array.from(subscribers)) {
                            try { if (typeof sub.onReconnected === "function") sub.onReconnected(); } catch (_) {}
                        }
                    }
                });
            }
            return {
                attach(nextClient) {
                    if (wsClient === nextClient) return;
                    if (stopSub) { stopSub(); stopSub = null; }
                    wsClient = nextClient || null;
                    syncSubscription();
                },
                detach(prevClient) {
                    if (prevClient && wsClient !== prevClient) return;
                    if (stopSub) { stopSub(); stopSub = null; }
                    wsClient = null;
                },
                subscribe(handlers) {
                    const entry = typeof handlers === "function" ? { onEnabled: handlers } : (handlers || {});
                    subscribers.add(entry);
                    syncSubscription();
                    if (fallbackMode && typeof entry.onFallback === "function") {
                        try { entry.onFallback(); } catch (_) {}
                    } else if (latestEnabled !== undefined && !unavailable && typeof entry.onEnabled === "function") {
                        Promise.resolve().then(function () {
                            if (subscribers.has(entry) && latestEnabled !== undefined && !unavailable) {
                                try { entry.onEnabled(latestEnabled); } catch (_) {}
                            }
                        });
                    }
                    return function unsubscribe() {
                        if (!subscribers.delete(entry)) return;
                        if (subscribers.size === 0) syncSubscription();
                    };
                }
            };
        }
        const ttsEnabledFeedBridge = (typeof window !== "undefined" && !window.__dshTavernHeadless && window.location?.hostname !== "clip-export.invalid")
            ? createTtsEnabledFeedBridge() : null;
        if (ttsEnabledFeedBridge && typeof window !== "undefined") {
            window[TTS_ENABLED_FEED_KEY] = ttsEnabledFeedBridge;
        }
        function openTavernWsSocket(connectionService) {
            if (connectionService && typeof connectionService.openWebSocket === "function") {
                return connectionService.openWebSocket(TAVERN_WS_RPC_PATH);
            }
            if (typeof window === "undefined" || typeof window.WebSocket !== "function") return null;
            const base = (typeof document !== "undefined" && document.baseURI) || (window.location && window.location.href) || "";
            if (!/^https?:/i.test(base)) return null;
            const url = new URL(TAVERN_WS_RPC_PATH, base);
            url.protocol = url.protocol === "https:" ? "wss:" : "ws:";
            return new window.WebSocket(url.href);
        }
        // The isolated clip export page answers every request from its frozen export snapshot (clipReplayCore below).
        let clipExportTransport = null;
		// A save whose session log cannot be upgraded may not open at all, so this works from the
		// conversation menu too: the structure goes to the developer, the story text stays home.
		async function downloadSessionDiagnostics(args, sessionId) {
			const result = await rpc("exportSessionDiagnostics", args, sessionId);
			downloadTavernBlob(new Blob([result.text], { type: "application/json;charset=utf-8" }), result.filename);
		}

		function rpc(method, args, sessionId, requestOptions) {
            if (clipExportTransport) return clipExportTransport(method, {...args,sessionId:sessionId || args?.sessionId});
			// While DSH restarts (after an update) it accepts requests a moment before Tavern's
			// routes and auth are mounted: they answer 404/401/5xx without running the handler.
			// Wait that window out instead of reporting it; a lasting failure still surfaces.
			const RESTART_STATUSES = [401, 404, 502, 503, 504];
			async function fetchThroughRestart(url, request) {
				const deadline = Date.now() + 8000;
				for (let delay = 250; ; delay = Math.min(delay * 2, 2000)) {
					const response = await fetch(url, request);
					if (!RESTART_STATUSES.includes(response.status) || Date.now() + delay > deadline || request.signal?.aborted) return response;
					await new Promise(function (resolve) { window.setTimeout(resolve, delay); });
				}
			}
			const runtimeControl = ["claimTavernScriptWork", "startTavernScriptWork", "getTavernScriptWorkState", "heartbeatTavernScriptRuntime", "completeTavernHelperEvent", "releaseTavernHelperRuntime"].includes(method);
            // Only small/light reads ride the mux: getStageDirection without readOnly may run and save the director,
            // and getStoryTranscript carries MB-scale story windows whose double-JSON frame stalls the 2s mux heartbeat.
            const multiplexedRead = ['syncSession', 'pluginTurnState', 'pluginState', 'getStageModHistory', 'getDialogueBubbles'].includes(method) || method === 'getStageDirection' && args?.readOnly === true;
			const controlChannel = (runtimeControl || multiplexedRead) && typeof tavernSessionSignals !== "undefined" && typeof tavernSessionSignals.control === "function" ? tavernSessionSignals : null;
			const started = Date.now();
            const clockStart = performance.now();
            const roundKey = method + ':' + (sessionId || args?.sessionId || '');
            const roundTrace = ['getSession','getStageDirection','getDialogueBubbles','getAssetPackPresentation','getStageMusicTracks','getStageBackgrounds'].includes(method)
                && roundLoadCounts.size < 64 && (roundLoadCounts.get(roundKey) || 0) < 3;
            if (roundTrace) {
                roundLoadCounts.set(roundKey, (roundLoadCounts.get(roundKey) || 0) + 1);
                const previewChannel = controlChannel
                    ? 'mux'
                    : (typeof tavernWsRpc !== "undefined" && tavernWsRpc && typeof tavernWsRpc.canCarry === "function" && tavernWsRpc.canCarry(method, 0, requestOptions) ? 'ws' : 'http');
                roundLoadTrace.mark('rpc.begin', {method, sessionId:sessionId || args?.sessionId, channel:previewChannel});
            }
            const traced = ["getSession", "syncSession", "getCardOpenings", "initializeOpeningTemplate", "preparePlayStart", "startChat"].includes(method);
            const trace = traced ? { id: window.crypto?.randomUUID?.() || "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const n = Math.floor(Math.random() * 16); return (c === "x" ? n : (n & 3) | 8).toString(16); }), method, sentAt: started, active: ++performanceActiveRequests } : null;
            const payload = Object.assign({}, args || {});
			if (!runtimeControl && window.crypto?.getRandomValues) {
				const pageKey = Symbol.for("dsh-tavern.session-patch-page");
				if (!window[pageKey]) {
					const bytes = window.crypto.getRandomValues(new Uint8Array(16));
					window[pageKey] = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
				}
				payload._sessionPatchPage = window[pageKey];
			}
			if (!runtimeControl && (started - performanceReportAt >= 60000 || /diagnostic|export/i.test(method))) {
				pagePerformance.observedMs = started - pagePerformanceStarted;
				payload._performance = Object.assign({}, pagePerformance, {
					requests: performanceRequests.slice(),
					openingRequests: typeof openingPerformance !== "undefined" ? openingPerformance.requests() : [],
					openings: typeof openingPerformance !== "undefined" ? openingPerformance.read() : [],
					...(typeof tavernWsRpc !== "undefined" && tavernWsRpc && typeof tavernWsRpc.stats === "function" ? { wsRpc: tavernWsRpc.stats() } : {})
				});
				performanceReportAt = started;
			}
			if (trace) payload._traceId = trace.id;
			if (sessionId) payload.sessionId = sessionId;
			const viewRead = method === "getSession" ? beginSessionViewRead(payload.sessionId) : null;
			if (viewRead) { payload.viewSync = 1; payload.resourceSync = 1; payload.helperWorldbookSync = 1; payload.openingWindow = 1; if (historyFromSessions.has(payload.sessionId)) payload.historyFrom = historyFromSessions.get(payload.sessionId); payload.viewCursor = viewRead.cursor; if (viewRead.receiptSync) payload.receiptSync = 1; }
			if (method === "getStoryTranscript") { payload.resourceSync = 1; payload.helperWorldbookSync = 1; }
			if (method === "getTavernHelperContext" && !payload.eventId && !payload.fullView) payload.openingWindow = 1;
			const requestBody = JSON.stringify(payload);
			if (trace) {
				try { trace.requestBytes = typeof TextEncoder === "function" ? new TextEncoder().encode(requestBody).length : requestBody.length; }
				catch (_error) { trace.requestBytes = requestBody.length; }
			}
			const request = {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: requestBody,
                priority: rpcFetchPriority(method)
			};
			if (requestOptions && requestOptions.signal) request.signal = requestOptions.signal;
			// Release ownership even when a cancelled carrier never settles.
			const releaseViewRead = viewRead ? () => viewRead.release() : null;
			if (releaseViewRead && request.signal) {
				if (request.signal.aborted) releaseViewRead();
				else request.signal.addEventListener("abort", releaseViewRead, { once: true });
			}
			if (requestOptions && requestOptions.keepalive === true) request.keepalive = true;

            const httpRead = () => {
                if (roundTrace) roundLoadTrace.mark('rpc.dispatch', {method, sessionId:payload.sessionId, priority:request.priority});
                return fetchThroughRestart("/api/dsh-tavern/" + method, request).then(async function (response) {
                if (trace) trace.headersMs = Math.round(performance.now() - clockStart);
                const result = await readTavernJsonResponse(response, trace ? body => { trace.bodyChars = body.length; } : undefined);
                if (trace) {
					trace.parsedMs = Math.round(performance.now() - clockStart);
					try {
						const header = response.headers && typeof response.headers.get === "function" ? response.headers.get("content-length") : null;
						if (header) trace.responseBytes = Number(header);
						// bodyChars measures the decoded body without serializing the large result again.
					} catch (_error) {}
				}
                return result;
                });
            };
            // The authenticated Remote mux carries small control reads; Tavern's own /api/dsh-tavern/ws
            // channel multiplexes general JSON RPCs with relaxed keepalive outside the 6-socket HTTP/1.1 pool.
            // Projections mint origin-bound media leases, so retain their HTTP authority checks.
            const wsChannel = !controlChannel
                && typeof tavernWsRpc !== "undefined"
                && tavernWsRpc
                && typeof tavernWsRpc.canCarry === "function"
                && tavernWsRpc.canCarry(method, requestBody.length, requestOptions)
                ? tavernWsRpc : null;
            const httpFallback = () => ['getAssetPackPresentation', 'getStagePhonePresentation'].includes(method)
                ? presentationRequest(httpRead, request.signal) : httpRead();
            const responsePromise = controlChannel
                ? Promise.resolve().then(() => controlChannel.control(method, JSON.parse(requestBody), requestOptions && requestOptions.signal))
                : wsChannel
                    ? wsChannel.call(method, requestBody, {
                        signal: request.signal,
                        fallback: httpFallback,
                        onBody: trace ? function (body) {
                            trace.transport = "ws";
                            trace.headersMs = Math.round(performance.now() - clockStart);
                            trace.bodyChars = body.length;
                        } : undefined,
                        onParsed: trace ? function () {
                            trace.parsedMs = Math.round(performance.now() - clockStart);
                        } : undefined
                    })
                    : httpFallback();
			function checkCancelled() {
				if (request.signal && request.signal.aborted) {
					if (typeof request.signal.throwIfAborted === "function") request.signal.throwIfAborted();
					const error = new Error((globalThis.__dshTavernT?.("common.919e68b8") ?? "会话读取已取消"));
					error.name = "AbortError";
					throw error;
				}
			}
			return responsePromise.then(function (result) {
				checkCancelled();
				result = viewRead && viewRead.current() || result;
				tavernRuntimeGenerationMonitor.observe(result && result.runtimeGeneration);
				if (!result || !result.ok) {
					const detail = result?.error && typeof result.error === "object" ? result.error : null;
					const error = new Error(detail?.message || result?.error || (globalThis.__dshTavernT?.("main.09e424b5") ?? "操作失败"));
					if (detail) { error.code = detail.code; error.retryable = detail.retryable === true; error.mayHaveCharged = detail.mayHaveCharged === true; }
					if (typeof result?.errorCode === "string" && result.errorCode) error.code = result.errorCode;
					// the cycle ids / conflicting mods the player message names (UI-CONTRACT.md 错误).
					if (result?.errorDetails) error.details = result.errorDetails;
					if (result?.failure) error.failure = result.failure;
					throw error;
				}
                if (method === 'regenBody') tavernPlayEvents.emit('regenerate', payload.sessionId);
				const accepted = viewRead ? viewRead.accept(result) : result;
				if (viewRead) rememberHistoryWindow(payload.sessionId, accepted.view);
                return accepted.view && accepted.view.historyWindow ? {...accepted,view:expandTavernOpeningWindow(accepted.view)} : accepted;
			}).catch(function (error) {
				checkCancelled();
				const newer = viewRead && viewRead.current();
				if (newer) return newer.view && newer.view.historyWindow ? {...newer,view:expandTavernOpeningWindow(newer.view)} : newer;
                if (trace) trace.failed = true;
				throw error;
			}).finally(function () {
				if (viewRead) viewRead.release();
				if (releaseViewRead && request.signal) request.signal.removeEventListener("abort", releaseViewRead);
				const elapsed = Date.now() - started;
                if (roundTrace) roundLoadTrace.mark('rpc.end', {method, sessionId:sessionId || args?.sessionId, durationMs:Math.round(performance.now() - clockStart)});
                if (trace) {
                    performanceActiveRequests--;
                    trace.durationMs = Math.round(performance.now() - clockStart);
                    performanceRequests.push(trace);
                    if (!["getSession", "syncSession"].includes(method) && typeof openingPerformance !== "undefined") openingPerformance.recordRequest(trace);
                    if (performanceRequests.length > 60) performanceRequests.shift();
                }
                if (elapsed >= 1000) { pagePerformance.slowRpcCount++; pagePerformance.slowRpcMaxMs = Math.max(pagePerformance.slowRpcMaxMs, elapsed); }
			});
		}

		function rpcWithTimeout(method, args, sessionId) {
			const controller = new AbortController();
			const timer = window.setTimeout(function () { controller.abort(); }, 15000);
			return rpc(method, args, sessionId, { signal: controller.signal }).catch(function (error) {
				if (controller.signal.aborted) throw new Error((globalThis.__dshTavernT?.("main.9ac7fd86") ?? "读取超时，请重新读取"));
				throw error;
			}).finally(function () { window.clearTimeout(timer); });
		}

		function worldBookCatalogDiagnostic(result) {
			const diagnostics = result && Array.isArray(result.diagnostics) ? result.diagnostics : [];
			if (!diagnostics.length) return "";
			return (globalThis.__dshTavernT?.("main.04c7018c") ?? "已跳过 ") + diagnostics.length + (globalThis.__dshTavernT?.("main.f3e24d58") ?? " 个损坏资源：\n") + diagnostics.map(function (item) { return String(item.path || (globalThis.__dshTavernT?.("main.099d8850") ?? "未知资源")) + "：" + String(item.message || (globalThis.__dshTavernT?.("main.0bc1dc2c") ?? "无法读取")); }).join("\n");
		}

		function notifyTavernDataChanged(kinds, source) {
			const changedKinds = Array.isArray(kinds) ? kinds.filter(Boolean) : [];
			window.dispatchEvent(new CustomEvent("dsh-tavern-data-changed", { detail: { kinds: changedKinds, source: String(source || "") } }));
		}

		function tavernDataChangeAffects(event, kinds, owner) {
			const detail = event && event.detail && typeof event.detail === "object" ? event.detail : null;
			if (!detail || !Array.isArray(detail.kinds) || detail.kinds.length === 0) return true;
			if (owner && detail.source === owner) return false;
			const expected = Array.isArray(kinds) ? kinds : [];
			return detail.kinds.indexOf("*") >= 0 || expected.some(function (kind) { return detail.kinds.indexOf(kind) >= 0; });
		}

		// @include modules/library-refresh.js

		// 右侧栏三区工作台（v2.5）：所有酒馆页面按分区归类，统一由工作台内部页签承载。
		const TAVERN_WORKBENCH_ZONE_ORDER = ["play", "card", "settings"];
		const TAVERN_WORKBENCH_ZONE_LABELS = { play: "游玩区", card: "卡片区", settings: "设置区" };
		const TAVERN_WORKBENCH_PAGES = [
			{ pageId: "dsh-tavern:status", label: "酒馆状态", hint: "当前局状态与快捷操作", zone: "play", group: "core" },
			{ pageId: "dsh-tavern:conversation-settings", label: "本局设置", hint: "本局参数与规则", zone: "play", group: "core" },
			{ pageId: "dsh-tavern:bubbles", label: "舞台设置", hint: "舞台布局与对话气泡", zone: "play", group: "core" },
			{ pageId: "dsh-asset-library:library", label: "舞台素材", hint: "立绘、背景与素材包", zone: "play", group: "aux" },
			{ pageId: "dsh-tavern:story-graph", label: "剧情图", hint: "人物关系与剧情走向", zone: "play", group: "aux" },
			{ pageId: "dsh-tavern:cards", label: "人物卡库", hint: "角色卡与详情", zone: "card", group: "core" },
			{ pageId: "dsh-tavern:worldbooks", label: "世界书库", hint: "设定与条目", zone: "card", group: "core" },
			{ pageId: "dsh-tavern:presets", label: "酒馆预设库", hint: "生成预设、提示词顺序与导入导出", zone: "play", group: "core", hostPageId: "dsh-tavern:presets", defaultMeta: { section: "preset", source: "workbench" } },
			{ pageId: "dsh-tavern:resources", label: "剧本库", hint: "剧本与参考素材", zone: "card", group: "core" },
			{ pageId: "dsh-tavern:player-personas", label: "人设管理", hint: "玩家身份与人设", zone: "play", group: "aux" },
			{ pageId: "dsh-tavern:guide-library", label: "Guide 库", hint: "设计规范与阅读", zone: "card", group: "aux" },
			{ pageId: "dsh-tavern:card-memory", label: "改卡记忆", hint: "修改结论与验证", zone: "card", group: "aux" },
			{ pageId: "dsh-tavern:regex-library", label: "正则库", hint: "清洗与替换规则", zone: "card", group: "aux" },
			{ pageId: "dsh-tavern:skills", label: "Skill 库", hint: "卡片 Agent 技能", zone: "card", group: "aux" },
			{ pageId: "dsh-tavern:card-scripts", label: "卡片脚本", hint: "卡片辅助脚本", zone: "card", group: "aux" },
			{ pageId: "dsh-tavern:card-persona-center", label: "卡片工作台性格", hint: "卡片 Agent 的工作指令", zone: "card", group: "aux", hostPageId: "dsh-tavern:presets", defaultMeta: { section: "cardPersonas", source: "workbench" } },
			{ pageId: "dsh-tavern:stage-config", label: "舞台引擎", hint: "舞台与演出配置", zone: "settings", group: "core" },
			{ pageId: "dsh-tavern:system-prompt-center", label: "系统提示词", hint: "所有游戏共用的生成规则", zone: "settings", group: "core", hostPageId: "dsh-tavern:presets", defaultMeta: { section: "systemPrompts", source: "workbench" } },
			{ pageId: "dsh-tavern:transfer", label: "导出与导入", hint: "高级迁移与换机包", zone: "settings", group: "data" }
		];
		const TAVERN_WORKBENCH_PAGE_BY_ID = {};
		TAVERN_WORKBENCH_PAGES.forEach(function (page) { TAVERN_WORKBENCH_PAGE_BY_ID[page.pageId] = page; });
		function tavernWorkbenchHostPageId(pageId) {
			const def = TAVERN_WORKBENCH_PAGE_BY_ID[pageId];
			return def && typeof def.hostPageId === "string" && def.hostPageId ? def.hostPageId : pageId;
		}
		// 游玩区内允许在无活动对局时打开的全局页面（素材、玩家人设等不依赖当前会话数据）。
		const TAVERN_WORKBENCH_SHARED_PLAY_PAGES = {
			"dsh-asset-library:library": true,
			"dsh-tavern:player-personas": true
		};
		function tavernWorkbenchPageNeedsPlay(def) {
			if (!def || def.zone !== "play") return false;
			if (def.pageId && TAVERN_WORKBENCH_SHARED_PLAY_PAGES[def.pageId]) return false;
			return true;
		}
		function tavernWorkbenchPageAvailable(def, mode) {
			return !tavernWorkbenchPageNeedsPlay(def) || isPlayMode(mode);
		}
		// 侧边卡片设置里的「侧边栏内容」开关是宿主侧的唯一真相：缺少 isTabEnabled
		// 的旧宿主视为启用，避免升级前把页面全部隐藏。
		function tavernWorkbenchTabEnabled(svc, id) {
			if (typeof id !== "string" || !id) return false;
			try { if (svc && typeof svc.isTabEnabled === "function") return svc.isTabEnabled(id) !== false; } catch (_) { return true; }
			return true;
		}
		function tavernWorkbenchDisabledText(def) {
			const label = def && def.label ? "「" + def.label + "」" : "该页面";
			return label + "已在「设置 → 侧边卡片 → 侧边栏内容」中关闭；重新启用后才会回到工作台入口。";
		}
		function tavernWorkbenchPlayBlockedText(def) {
			const label = def && def.label ? "「" + def.label + "」" : "该页面";
			return label + "需要游玩上下文，请先在左侧切换到游玩模式并进入一局对话。";
		}
		function isTavernWorkbenchPageId(pageId) {
			if (typeof pageId !== "string" || !pageId || pageId === "dsh-tavern:workbench") return false;
			return Boolean(TAVERN_WORKBENCH_PAGE_BY_ID[pageId]) || pageId.indexOf("dsh-tavern:") === 0 || pageId.indexOf("tavern-plugin:") === 0 || pageId.indexOf("dsh-asset-library:") === 0;
		}
		function tavernWorkbenchDynamicDef(pageId, label) {
			const text = String(label || "").trim() || String(pageId || "").replace(/^dsh-tavern:/, "");
			const id = String(pageId || "").toLowerCase();
			const playHint = tavernWorkbenchDynamicPlayHint(id);
			if (pageId.indexOf("tavern-plugin:") === 0) return { pageId: pageId, label: text || "功能面板", hint: playHint, zone: "play", group: "aux", dynamic: true };
			if (pageId.indexOf("dsh-asset-library:") === 0) return { pageId: pageId, label: text || "舞台素材", hint: "立绘、背景与素材包", zone: "play", group: "aux", dynamic: true };
			return { pageId: pageId, label: text || "设置页", hint: "插件或宿主提供的设置面板", zone: "settings", group: "aux", dynamic: true };
		}

		function tavernWorkbenchDynamicPlayHint(id) {
			if (/memory-book|memory-spaces|mnemon/.test(id)) return "长期记忆、记忆簿与检索条目";
			if (/plot-compass/.test(id)) return "剧情线索、走向与节奏辅助";
			if (/stcontext|context/.test(id)) return "当前对话上下文与注入状态";
			if (/story-director|director/.test(id)) return "剧情推进与导演辅助";
			if (/style-recall/.test(id)) return "文风参考与相关片段回忆";
			if (/fate-dice|dice/.test(id)) return "骰子与随机判定";
			if (/narrative-damper|damper/.test(id)) return "叙事节奏与输出幅度调节";
			if (/audiobook|tts|voice/.test(id)) return "朗读、配音与有声播放";
			if (/achievement/.test(id)) return "成就与游玩记录";
			if (/image|draw|paint/.test(id)) return "生图、立绘与图片素材";
			return "对局辅助面板";
		}

		// 文件树/Git 与任务/Side Chat 一样直接挂载宿主 descriptor，由工作台适配层承接
		// tab meta 和跨页签跳转；终端仍属于宿主底部进程面板，保留原生桥接。
		const TAVERN_WORKBENCH_BRIDGE_TOOLS = [
			{ pageId: "subagent", label: "任务管理", hint: "在 Tavern 工作台内查看任务图谱、子代理进度与跳转", zone: "play", homeGroup: "play-agents", bridgeKind: "embeddedSidebar", embed: true },
			{ pageId: "sidechat", label: "并行对话", hint: "不离开 Tavern 工作台，围绕当前会话开 Side Chat", zone: "play", homeGroup: "play-agents", bridgeKind: "embeddedSidebar", embed: true, defaultMeta: { autoCreate: true } },
			{ pageId: "editor", label: "文件编辑器", hint: "在 Tavern 工作台内浏览文件树并编辑代码", zone: "settings", homeGroup: "settings-dev", bridgeKind: "embeddedSidebar", embed: true },
			{ pageId: "git", label: "Git 面板", hint: "在 Tavern 工作台内查看改动、Diff、暂存与提交", zone: "settings", homeGroup: "settings-dev", bridgeKind: "embeddedSidebar", embed: true },
			{ pageId: "terminal-bottom", label: "底部终端", hint: "宿主底部终端，保留进程与多标签状态", zone: "settings", homeGroup: "settings-dev", bridgeKind: "sidebar" }
		];
		const TAVERN_WORKBENCH_INTERNAL_EMBEDDED_PAGES = {
			diff: { pageId: "diff", label: "代码差异", hint: "查看 Git 文件差异", zone: "settings", homeGroup: "settings-dev", bridgeKind: "embeddedSidebar", embed: true, internal: true }
		};
		const TAVERN_WORKBENCH_EMBEDDED_OPEN_TYPES = new Set(["editor", "git", "diff"]);
		// 通用宿主设置与左下角原生设置入口完全同目的地，不再在工作台复制一张同构卡片；
		// 这里只保留需要深链到具体分区的入口。
		const TAVERN_WORKBENCH_HOST_LINKS = [
			{ pageId: "dsh-tavern:host-settings-model", label: "模型与供应商", hint: "直达宿主模型服务、密钥与路由设置", zone: "settings", homeGroup: "settings-host", bridgeKind: "hostSettings", hostSection: "模型" },
			{ pageId: "dsh-tavern:host-settings-cards", label: "侧边卡片管理", hint: "配置右侧栏、底部工作台与预览插件", zone: "settings", homeGroup: "settings-host", bridgeKind: "hostSettings", hostSection: "侧边卡片" }
		];
		function tavernWorkbenchHasWebTerminals(ctx) {
			try {
				const service = ctx && typeof ctx.get === "function" ? ctx.get("webTerminals") : (ctx && ctx.webTerminals);
				return Boolean(service) && typeof service.view === "function" && typeof service.close === "function" && typeof service.recover === "function";
			} catch (_) { return false; }
		}
		function tavernWorkbenchBridgeDefs(ctx, svc, descriptorById) {
			const tools = TAVERN_WORKBENCH_BRIDGE_TOOLS.filter(function (def) {
				if (!tavernWorkbenchTabEnabled(svc, def.pageId)) return false;
				const descriptor = descriptorById && descriptorById[def.pageId];
				if (descriptor && descriptor.hidden === true) return false;
				if (descriptor && typeof descriptor.available === "function") {
					try { if (descriptor.available({}) === false) return false; } catch (_) { /* 旧描述符不接受空上下文时按可用处理 */ }
				}
				return true;
			}).map(function (def) {
				const next = Object.assign({ bridge: true }, def);
				if (def.pageId === "terminal-bottom" && !tavernWorkbenchHasWebTerminals(ctx)) {
					next.unavailableReason = "当前宿主未提供终端能力；可使用系统终端，或启用宿主终端服务后再打开。";
				}
				return next;
			});
			const links = TAVERN_WORKBENCH_HOST_LINKS
				.filter(function () { return typeof openSettingsSection === "function"; })
				.map(function (def) { return Object.assign({ bridge: true }, def); });
			return tools.concat(links);
		}

		// 首页分组按“入口管理的对象/使用时机”划分，而不是按使用频率划分。
		// 第三方动态面板没有显式归属时，游玩插件进入“玩法扩展”，设置插件进入“扩展设置”。
		const TAVERN_WORKBENCH_HOME_GROUPS = {
			play: [
				{ id: "session-stage", label: "对局与舞台" },
				{ id: "story-identity", label: "剧情与身份" },
				{ id: "play-agents", label: "任务与并行对话" },
				{ id: "play-extensions", label: "玩法扩展" }
			],
			card: [
				{ id: "card-assets", label: "卡片资产" },
				{ id: "card-runtime", label: "规则与能力" },
				{ id: "card-guidance", label: "规范与记录" }
			],
			settings: [
				{ id: "settings-general", label: "创作规则与舞台" },
				{ id: "settings-extensions", label: "Tavern 扩展" },
				{ id: "settings-host", label: "宿主与模型" },
				{ id: "settings-data", label: "数据与维护" },
				{ id: "settings-dev", label: "文件 / Git / 终端", defaultCollapsed: true }
			]
		};
		const TAVERN_WORKBENCH_HOME_GROUP_BY_PAGE = {
			"dsh-tavern:status": "session-stage",
			"dsh-tavern:conversation-settings": "session-stage",
			"dsh-tavern:bubbles": "session-stage",
			"dsh-asset-library:library": "session-stage",
			"dsh-tavern:presets": "session-stage",
			"dsh-tavern:story-graph": "story-identity",
			"dsh-tavern:virtual-skills": "story-identity",
			"dsh-tavern:player-personas": "story-identity",
			"tavern-plugin:dsh-tavern-STcontext:st-context": "play-extensions",
			"dsh-tavern:cards": "card-assets",
			"dsh-tavern:worldbooks": "card-assets",
			"dsh-tavern:resources": "card-assets",
			"dsh-tavern:card-persona-center": "card-runtime",
			"dsh-tavern:regex-library": "card-runtime",
			"dsh-tavern:skills": "card-runtime",
			"dsh-tavern:card-scripts": "card-runtime",
			"dsh-tavern:guide-library": "card-guidance",
			"dsh-tavern:card-memory": "card-guidance",
			"dsh-tavern:stage-config": "settings-general",
			"dsh-tavern:system-prompt-center": "settings-general",
			"dsh-tavern:transfer": "settings-data",
			"subagent": "play-agents",
			"sidechat": "play-agents",
			"editor": "settings-dev",
			"git": "settings-dev",
			"diff": "settings-dev",
			"terminal-bottom": "settings-dev",
			"dsh-tavern:host-settings-model": "settings-host",
			"dsh-tavern:host-settings-cards": "settings-host"
		};
		const TAVERN_WORKBENCH_STORY_GROUP_PATTERN = /(memory-book|story-graph|plot-compass|story-director|style-recall|stcontext|player-personas|virtual-skills)/i;
		function tavernWorkbenchHomeGroupId(def) {
			if (!def) return "";
			if (def.homeGroup) return def.homeGroup;
			if (TAVERN_WORKBENCH_HOME_GROUP_BY_PAGE[def.pageId]) return TAVERN_WORKBENCH_HOME_GROUP_BY_PAGE[def.pageId];
			const pageId = String(def.pageId || "");
			if (def.zone === "play") {
				if (/^(subagent|sidechat)$/i.test(pageId)) return "play-agents";
				if (TAVERN_WORKBENCH_STORY_GROUP_PATTERN.test(pageId)) return "story-identity";
				if (/asset-library|bubbles|stage|background/i.test(pageId)) return "session-stage";
				return "play-extensions";
			}
			if (def.zone === "card") return "card-runtime";
			if (/transfer|backup|export|import|storage|maintenance|data/i.test(pageId)) return "settings-data";
			if (/editor|git|terminal|file-explorer|files/i.test(pageId)) return "settings-dev";
			if (/model|provider|host-settings|appearance|theme|shortcut|sidebar-card/i.test(pageId)) return "settings-host";
			return "settings-extensions";
		}
		function tavernWorkbenchIsGroupCollapsed(collapsedGroups, zoneId, group) {
			const key = zoneId + ":" + (group && group.id);
			const saved = collapsedGroups ? collapsedGroups[key] : undefined;
			if (typeof saved === "boolean") return saved;
			return Boolean(group && group.defaultCollapsed === true);
		}
		function tavernWorkbenchGroupHomePages(zoneId, pages) {
			const groups = TAVERN_WORKBENCH_HOME_GROUPS[zoneId] || [{ id: "home-more", label: "更多" }];
			let sequence = 0;
			return groups.map(function (group) {
				const items = [];
				(pages || []).forEach(function (page) {
					if (tavernWorkbenchHomeGroupId(page) !== group.id) return;
					sequence += 1;
					items.push({ page: page, order: sequence });
				});
				return { id: group.id, label: group.label, defaultCollapsed: group.defaultCollapsed === true, items: items };
			}).filter(function (group) { return group.items.length > 0; });
		}
		const TAVERN_WORKBENCH_COLLAPSED_GROUPS_KEY = "dsh-tavern:workbench-home-collapsed:v1";
		const TAVERN_WORKBENCH_COLLAPSED_GROUPS_EVENT = "dsh-tavern:workbench-group-collapse-changed";
		function readTavernWorkbenchCollapsedGroups() {
			try {
				const raw = window.localStorage.getItem(TAVERN_WORKBENCH_COLLAPSED_GROUPS_KEY);
				const parsed = raw ? JSON.parse(raw) : {};
				return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
			} catch (_) { return {}; }
		}
		function useTavernWorkbenchCollapsedGroups() {
			const [collapsed, setCollapsed] = React.useState(readTavernWorkbenchCollapsedGroups);
			React.useEffect(function () {
				function sync() { setCollapsed(readTavernWorkbenchCollapsedGroups()); }
				window.addEventListener("storage", sync);
				window.addEventListener(TAVERN_WORKBENCH_COLLAPSED_GROUPS_EVENT, sync);
				return function () {
					window.removeEventListener("storage", sync);
					window.removeEventListener(TAVERN_WORKBENCH_COLLAPSED_GROUPS_EVENT, sync);
				};
			}, []);
			const toggle = React.useCallback(function (groupKey, currentlyCollapsed) {
				setCollapsed(function (previous) {
					const wasCollapsed = typeof currentlyCollapsed === "boolean"
						? currentlyCollapsed
						: previous[groupKey] === true;
					const next = Object.assign({}, previous);
					next[groupKey] = !wasCollapsed;
					try { window.localStorage.setItem(TAVERN_WORKBENCH_COLLAPSED_GROUPS_KEY, JSON.stringify(next)); } catch (_) {}
					try { window.dispatchEvent(new Event(TAVERN_WORKBENCH_COLLAPSED_GROUPS_EVENT)); } catch (_) {}
					return next;
				});
			}, []);
			return [collapsed, toggle];
		}

		const tavernWorkbenchHosts = new Map();
		const tavernWorkbenchPending = new Map();

        const tavernSidebarOpens = new Map();
        function openTavernSidebarTab(ctx, seed, scope) {
            const pageId = seed && seed.type;
            const sessionId = scope && scope.sessionId;
            const hostPageId = tavernWorkbenchHostPageId(pageId);
            if (pageId && (pageId === "dsh-tavern:workbench" || isTavernWorkbenchPageId(pageId)) && !tavernWorkbenchTabEnabled(ctx.betterSidebar, hostPageId)) return Promise.resolve(false);
            if (pageId && isTavernWorkbenchPageId(pageId) && ctx.betterSidebar && typeof ctx.betterSidebar.getTab === "function" && ctx.betterSidebar.getTab(hostPageId)) {
                const host = sessionId ? tavernWorkbenchHosts.get(sessionId) : null;
                if (host && typeof host.openPage === "function") {
                    try { host.openPage(pageId, seed.meta || null); } catch (_) {}
                    try {
                        if (ctx.betterSidebar && typeof ctx.betterSidebar.activateTab === "function" && host.tabId) ctx.betterSidebar.activateTab(host.tabId, { sessionId: sessionId });
                        else if (ctx.betterSidebar && typeof ctx.betterSidebar.openTab === "function") ctx.betterSidebar.openTab({ type: "dsh-tavern:workbench", meta: null }, { sessionId: sessionId });
                    } catch (_) {}
                    return Promise.resolve(true);
                }
                if (sessionId) {
                    const queue = tavernWorkbenchPending.get(sessionId) || [];
                    queue.push({ pageId: pageId, meta: seed.meta || null });
                    tavernWorkbenchPending.set(sessionId, queue);
                    seed = { type: "dsh-tavern:workbench", meta: null };
                }
            }
            const key = JSON.stringify([scope.sessionId, seed]);
            if (tavernSidebarOpens.has(key)) return tavernSidebarOpens.get(key);
            const operation = (async function () {
                const deadline = Date.now() + 10000;
                for (;;) {
                    try { ctx.betterSidebar.openTab(seed, scope); return true; }
                    catch (error) {
                        // The session list can restore before DSH mounts its native
                        // sidebar seat. Retry this specific readiness error only.
                        if (!/sidebarRight: no session surface is mounted/.test(String(error.message || error)) || Date.now() >= deadline) throw error;
                        await new Promise(resolve => window.setTimeout(resolve, 100));
                        // 0.2.0 没有顶层 current，主会话只在 byId 行上以 mainView retain
                        // 表示；0.1.5 才用快照的 current。会话已切换则这次重试打开的 tab
                        // 不再属于它。
                        const snapshotNow = ctx.sessions.list.getSnapshot();
                        const main = Object.values(snapshotNow.byId || {}).find(function (row) { return row && row.retainedBy && (row.retainedBy.mainView ?? 0) > 0; });
                        if (main ? main.id !== scope.sessionId : snapshotNow.current !== scope.sessionId) return false;
                    }
                }
            })().catch(error => { tavernErrorHub.report((globalThis.__dshTavernT?.("main.795a5f51") ?? "打开酒馆侧栏"), error); return false; }).finally(() => tavernSidebarOpens.delete(key));
            tavernSidebarOpens.set(key, operation);
            return operation;
        }

		function openTavernWorkbenchBridge(def, ctx, sessionId) {
			if (!def || def.bridge !== true) return Promise.resolve(false);
			if (def.bridgeKind === "hostSettings") {
				try {
					if (typeof openSettingsSection !== "function") return Promise.resolve(false);
					openSettingsSection(def.hostSection || "");
					return Promise.resolve(true);
				} catch (error) {
					try { tavernErrorHub.report("打开宿主设置", error); } catch (_) {}
					return Promise.resolve(false);
				}
			}
			const seed = {
				type: def.bridgeTabId || def.pageId,
				meta: def.bridgeMeta && typeof def.bridgeMeta === "object" ? def.bridgeMeta : null
			};
			return openTavernSidebarTab(ctx, seed, { sessionId: sessionId || undefined });
		}

		// 这些页面已由 Tavern 工作台承接（或仍是点击卡片时的临时原生桥接）。
		// 宿主右侧 dock 会按 session 持久化并在重启后恢复它们，造成“明明合并过又回到旧页签”。
		// 启动时只清理本次页面加载前已经落盘的旧 tab id，不关闭用户启动后新开的桥接页。
		const TAVERN_RESTORED_DOCK_BRIDGE_KINDS = new Set([
			"subagent", "sidechat", "git", "files", "editor", "terminal", "terminal-bottom"
		]);
		const TAVERN_HOST_RIGHT_DOCK_PREFIX = "dsh.sidebar-right.v1.";
		function readTavernRestoredDockBridgeTabs() {
			const restored = new Map();
			try {
				for (let i = 0; i < window.localStorage.length; i += 1) {
					const key = window.localStorage.key(i);
					if (!key || key.indexOf(TAVERN_HOST_RIGHT_DOCK_PREFIX) !== 0) continue;
					const fallbackSessionId = key.slice(TAVERN_HOST_RIGHT_DOCK_PREFIX.length);
					let raw = null;
					try { raw = JSON.parse(window.localStorage.getItem(key) || "null"); } catch (_) { continue; }
					const surfaces = raw && raw.bySession && typeof raw.bySession === "object"
						? Object.entries(raw.bySession)
						: [[fallbackSessionId, raw]];
					for (const [sessionId, surface] of surfaces) {
						const tabs = surface && surface.layout && surface.layout.tabs;
						if (!tabs || typeof tabs !== "object") continue;
						for (const tab of Object.values(tabs)) {
							if (!tab || typeof tab.id !== "string" || !TAVERN_RESTORED_DOCK_BRIDGE_KINDS.has(tab.kind)) continue;
							restored.set(tab.id, { sessionId: sessionId || fallbackSessionId, kind: tab.kind });
						}
					}
				}
			} catch (_) {}
			return restored;
		}
		function persistedDockTabStillExists(tabId, sessionId) {
			try {
				const key = TAVERN_HOST_RIGHT_DOCK_PREFIX + sessionId;
				const raw = JSON.parse(window.localStorage.getItem(key) || "null");
				const surface = raw && raw.bySession && raw.bySession[sessionId] ? raw.bySession[sessionId] : raw;
				return Boolean(surface && surface.layout && surface.layout.tabs && surface.layout.tabs[tabId]);
			} catch (_) {
				return false;
			}
		}
		function purgeTavernPersistedDockBridgeSession(sessionId) {
			if (!sessionId) return 0;
			const key = TAVERN_HOST_RIGHT_DOCK_PREFIX + sessionId;
			let raw = null;
			try { raw = JSON.parse(window.localStorage.getItem(key) || "null"); } catch (_) { return 0; }
			if (!raw) return 0;
			const surface = raw.bySession && raw.bySession[sessionId] ? raw.bySession[sessionId] : raw;
			const layout = surface && surface.layout;
			const tabs = layout && layout.tabs;
			if (!tabs || typeof tabs !== "object") return 0;
			const removed = new Set();
			for (const [tabId, tab] of Object.entries(tabs)) {
				if (tab && TAVERN_RESTORED_DOCK_BRIDGE_KINDS.has(tab.kind)) {
					delete tabs[tabId];
					removed.add(tabId);
				}
			}
			if (!removed.size) return 0;
			const nodes = layout.nodes && typeof layout.nodes === "object" ? Object.values(layout.nodes) : [];
			for (const node of nodes) {
				if (!node || !Array.isArray(node.tabs)) continue;
				node.tabs = node.tabs.filter(function (tabId) { return !removed.has(tabId); });
				if (removed.has(node.activeTabId)) node.activeTabId = node.tabs[0] || null;
			}
			try { window.localStorage.setItem(key, JSON.stringify(raw)); } catch (_) {}
			return removed.size;
		}
		function closeTavernRestoredDockBridgeTabs(ctx, pending) {
			let right = null;
			let activeSessionId = "";
			const sidebarSessions = new Set();
			try {
				right = ctx && typeof ctx.get === "function" ? ctx.get("sidebarRight") : null;
				const screen = right && typeof right.screen === "function" ? right.screen() : null;
				activeSessionId = screen && screen.sessionId;
			} catch (_) {}
			try {
				const snapshot = ctx && ctx.sessions && ctx.sessions.list && ctx.sessions.list.getSnapshot();
				if (!activeSessionId && snapshot) activeSessionId = snapshot.current;
				for (const row of Object.values((snapshot && snapshot.byId) || {})) {
					if (row && row.id && row.retainedBy && (row.retainedBy.sidebarView ?? 0) > 0) sidebarSessions.add(row.id);
				}
			} catch (_) {}
			for (const [tabId, info] of [...pending.entries()]) {
				if (!persistedDockTabStillExists(tabId, info.sessionId)) {
					pending.delete(tabId);
					continue;
				}
				// 未挂载的旧会话不会响应 closeIn；在宿主切换并 adopt 它之前直接清理持久化布局。
				// 当前/仍保留 sidebar surface 的会话走公开关闭 API，避免与内存 store 互相覆盖。
				const canCloseInMemory = info.sessionId === activeSessionId || sidebarSessions.has(info.sessionId);
				if (!canCloseInMemory) {
					try {
						purgeTavernPersistedDockBridgeSession(info.sessionId);
						pending.delete(tabId);
					} catch (_) {}
					continue;
				}
				try {
					if (right && typeof right.closeIn === "function") {
						right.closeIn(info.sessionId, tabId);
					} else if (ctx && ctx.betterSidebar && typeof ctx.betterSidebar.closeTab === "function") {
						ctx.betterSidebar.closeTab(tabId, { sessionId: info.sessionId });
					}
				} catch (_) {}
			}
		}

		function openPlayChatDebugWorkspace(sourceSessionId, turn) {
			return new Promise(function (resolve, reject) {
				let settled = false;
				const timer = window.setTimeout(function () {
					if (settled) return;
					settled = true;
					reject(new Error((globalThis.__dshTavernT?.("main.c5b711f0") ?? "卡片工作台没有响应，请重试")));
				}, 15000);
				function finish(callback, value) {
					if (settled) return;
					settled = true;
					window.clearTimeout(timer);
					callback(value);
				}
				window.dispatchEvent(new CustomEvent("dsh-tavern-debug-play-chat", { detail: {
					sourceSessionId: sourceSessionId,
					turn: Number(turn),
					resolve: function (value) { finish(resolve, value); },
					reject: function (error) { finish(reject, error); }
				} }));
			});
		}

		// @include modules/session-refresh-controller.js
		// @include modules/live-tavern-view.js

		function isMissingTavernCardError(value) {
			return /^人物卡不存在:\s*/.test(String(value && value.message || value || ""));
		}

        // @include helper-history.js
        // @include helper-resources.js
        // @include helper-model.js

        function expandTavernOpeningWindow(view) {
            const range=view && view.historyWindow, helper=view && view.tavernHelper;
            if (!range || !helper || !Array.isArray(helper.messages)) return view;
            const messages=Array.from({length:range.messageCount},function (_,message_id) { return {message_id:message_id,stub:true}; });
            for (const row of helper.messages) messages[row.message_id]=row;
            return {...view,tavernHelper:{...helper,messages:messages}};
        }

		function applyTavernHelperMessageHydration(view, payload) {
			if (!view || !view.tavernHelper || !Array.isArray(view.tavernHelper.messages) || !payload || !Array.isArray(payload.messages)) return view;
			const messages = view.tavernHelper.messages.slice();
			for (const message of payload.messages) {
				const index = Number(message && message.message_id);
				if (!Number.isSafeInteger(index) || index < 0 || index >= messages.length) continue;
				messages[index] = message;
			}
			const nextHelper = Object.assign({}, view.tavernHelper, { messages: messages });
			delete nextHelper.messagesPending;
			return Object.assign({}, view, { tavernHelper: nextHelper });
		}

		async function hydrateLiveTavernHelperMessages(sessionId, view, request) {
            // First paint is independent of compatibility/history preparation.
            // A window must not be promoted to a complete view by filling only
            // Helper rows: historical display projections need their full read.
            if (view && view.historyWindow) return (await rpc("getSession", {fullView:true}, sessionId, request)).view;
			const pending = view && view.tavernHelper && view.tavernHelper.messagesPending;
			if (!pending) return view;
			const payload = await rpc("hydrateTavernHelperMessages", {
                chatId: view.tavernHelper.chatId,
                revision: view.tavernHelper.stateRevision,
				from: pending.from,
				to: pending.to
			}, sessionId, request);
			return applyTavernHelperMessageHydration(view, payload);
		}

		const liveTavernView = createLiveTavernViewModule({
			deduplicateViews: true,
			deferUntilVisible: !window.__dshTavernHeadless,
			loadTimeoutMs: 10000,
			cacheRetentionMs: 10 * 60 * 1000,
			timeoutRetryDelayMs: 5000,
			load: function (sessionId, request) { return rpc("getSession", {}, sessionId, request); },
			hydrateHelperMessages: hydrateLiveTavernHelperMessages,
			shouldPoll: function (view) { return !!(view && view.activity && view.activity.busy); },
			pollWhileBusy: false,
			isTerminalError: isMissingTavernCardError
		});
		// Side panels read the session view too. Started together with the conversation's own
		// first read they had no delta cursor yet, so each downloaded the whole view (a few MB
		// for heavy cards). Waiting for the conversation's view makes theirs a delta read.
		function readSessionViewAfterLive(sessionId) {
			const ready = function (state) { return state.phase === "ready" || state.phase === "unavailable" || state.phase === "retrying"; };
			const wait = ready(liveTavernView.getSnapshot(sessionId)) ? Promise.resolve() : new Promise(function (resolve) {
				let stop = null, done = false;
				const timer = window.setTimeout(finish, 10000);
				function finish() { if (done) return; done = true; window.clearTimeout(timer); if (stop) stop(); resolve(); }
				stop = liveTavernView.subscribe(sessionId, function (state) { if (ready(state)) finish(); });
				if (done) stop();
			});
			return wait.then(function () { return rpc("getSession", { sessionId: sessionId }, sessionId); });
		}
		function coordinationView(result, sessionId) {
			const sync = result && result.sync ? result.sync : (result || {});
			const tasks = sync.tasks && typeof sync.tasks === "object" ? sync.tasks : {};
			const background = tasks.background || null;
			return {
				runtimeGeneration: String(sync.runtimeGeneration || ""),
				liveSession: sync.liveSession === true,
				requestMode: sync.requestMode === "sillytavern" ? "sillytavern" : "dsh",
				cardPath: String(sync.cardPath || ""),
				cardName: String(sync.cardName || ""),
				activity: background ? { ...sync.activity, phase: background.status === "queued" ? "pending" : (background.status === "succeeded" ? "idle" : background.status), busy: background.busy === true, role: background.kind, operationId: background.operationId, updatedAt: background.updatedAt } : (sync.activity || null),
				task: tasks.candidate || sync.task || null,
				tasks: tasks,
				mailboxVersion: Number(sync.mailboxVersion) || 0,
				projectionRevision: Number(sync.projectionRevision) || 0,
				storageRevision: Number(sync.storageRevision) || 0
			};
		}

		let tavernSessionSignals;

		// @include modules/tavern-coordination.js

		const coordinatedCardPaths = new Map();
		const tavernCoordination = createTavernCoordinationEventModule({
			onView: function (sessionId, view) {
				liveTavernView.invalidate(sessionId);
				const cardPath = String(view && view.cardPath || "");
				const observed = coordinatedCardPaths.has(sessionId);
				const previous = observed ? coordinatedCardPaths.get(sessionId) : cardPath;
				coordinatedCardPaths.set(sessionId, cardPath);
				if (observed && previous === "" && cardPath !== "") notifyTavernDataChanged(["cards", "sessions"], "coordination");
			},
			connect: function (sessionId, handlers) {
				return createTavernCoordinationConnection({
					load: request => rpc("syncSession", { kind: "candidate" }, sessionId, request),
					subscribe: (message, error, connected) => tavernSessionSignals.subscribe(sessionId, "tavern-state", message, error, connected),
					view: result => coordinationView(result, sessionId),
					handlers
				});
			}
		});

		function describeTavernActivity(value) {
			const activity = value && typeof value === "object" ? value : {};
			const role = String(activity.role || "");
			// Next-turn preparation (worldbook prefilter, style reference) yields to any other task, so it never blocks the player.
			const busy = activity.busy === true && role !== "worldbook-filter" && role !== "style-reference";
			let label = (globalThis.__dshTavernT?.("common.255b4811") ?? "生成候选项");
			let blockReason = "";
			if (busy && role === "candidate") { label = (globalThis.__dshTavernT?.("common.3a98deb0") ?? "生成中…"); blockReason = (globalThis.__dshTavernT?.("main.2590f1a6") ?? "正在生成候选项，请稍候…"); }
			else if (busy) { label = (globalThis.__dshTavernT?.("common.a9df036b") ?? "后台结算中…"); blockReason = (globalThis.__dshTavernT?.("main.2d246344") ?? "后台结算中，请稍候…"); }
			return { phase: String(activity.phase || "idle"), busy: busy, role: role, label: label, blockReason: blockReason };
		}


		function useLiveTavernView(sessionId, revision, paths, subscribeOptions) {
            const dependencyKey = JSON.stringify(paths);
            const deferLoad = subscribeOptions && subscribeOptions.deferLoad === true;
			const subscribe = React.useCallback(function (notify) { return liveTavernView.subscribe(sessionId, notify, paths, { deferLoad: deferLoad }); }, [sessionId, dependencyKey, deferLoad]);
			const snapshot = React.useCallback(function () { return liveTavernView.getSnapshot(sessionId); }, [sessionId]);
			const state = React.useSyncExternalStore(subscribe, snapshot, snapshot);
			const previous = React.useRef({ sessionId: sessionId, revision: revision });
			React.useEffect(function () {
				const last = previous.current;
				previous.current = { sessionId: sessionId, revision: revision };
				if (last.sessionId === sessionId && last.revision !== revision) liveTavernView.invalidate(sessionId);
			}, [sessionId, revision]);
			return state;
		}

        // Scrolling into older floors extends the session's history window by one
        // page; later view syncs keep that range instead of a complete history.
        const TAVERN_HISTORY_PAGE = 120;
        const historyFromSessions = new Map();
        const historyLoads = new Map();
        // The first window's start stays: later syncs keep every floor already on the page and
        // only append new rounds. A window that slid forward with each reply dropped floors the
        // page still showed, which then asked for older history again and again, down to the
        // first floor, turning every later view into the complete history.
        function rememberHistoryWindow(sessionId, view) {
            const from = view && view.historyWindow && view.historyWindow.from;
            if (sessionId && Number.isSafeInteger(from) && from > 0 && !historyFromSessions.has(sessionId)) historyFromSessions.set(sessionId, from);
        }
        // Older floors load because the player scrolls up to them, not because a layout change
        // brought one into view on its own.
        let lastScrollIntentAt = 0;
        const scrollIntentWaiters = new Set();
        const scrollKeys = new Set(["PageUp", "PageDown", "Home", "End", "ArrowUp", "ArrowDown"]);
        // Hosts without a page (tests loading the bundle in a bare context) have no events.
        if (typeof window !== "undefined" && typeof window.addEventListener === "function") for (const type of ["wheel", "touchmove", "keydown", "pointerdown"]) window.addEventListener(type, function (event) {
            // Typing in the composer is not scrolling.
            if (type === "keydown" && (!scrollKeys.has(event.key) || event.target && event.target.closest && event.target.closest("input, textarea, [contenteditable]:not([contenteditable=\"false\"])"))) return;
            lastScrollIntentAt = Date.now();
            for (const waiter of [...scrollIntentWaiters]) waiter();
        }, { capture: true, passive: true });
        function whenScrolledByPlayer(callback) {
            if (Date.now() - lastScrollIntentAt < 3000) { callback(); return function () {}; }
            const waiter = function () { scrollIntentWaiters.delete(waiter); callback(); };
            scrollIntentWaiters.add(waiter);
            return function () { scrollIntentWaiters.delete(waiter); };
        }
        function requestOlderHistory(sessionId, windowFrom) {
            if(historyLoads.has(sessionId))return historyLoads.get(sessionId);
            const current=historyFromSessions.get(sessionId);
            historyFromSessions.set(sessionId,Math.max(0,Math.min(current ?? windowFrom,windowFrom)-TAVERN_HISTORY_PAGE));
            const task=rpc("getSession",{},sessionId).then(result=>liveTavernView.setView(sessionId,result.view)).finally(()=>historyLoads.delete(sessionId));
            historyLoads.set(sessionId,task);
            return task;
        }

		function useScopedLiveTavernView(sessionId, revision, paths) {
			const key = JSON.stringify(paths);
			const selection = React.useMemo(function () { return liveTavernView.select(sessionId, paths); }, [sessionId, key]);
			const state = React.useSyncExternalStore(selection.subscribe, selection.getSnapshot, selection.getSnapshot);
			const previous = React.useRef({ sessionId: sessionId, revision: revision });
			React.useEffect(function () {
				const last = previous.current;
				previous.current = { sessionId: sessionId, revision: revision };
				if (last.sessionId === sessionId && last.revision !== revision) liveTavernView.invalidate(sessionId);
			}, [sessionId, revision]);
			return state;
		}

		function useTavernCoordination(sessionId, revision) {
			const [state, setState] = React.useState(function () { return tavernCoordination.getSnapshot(sessionId); });
			React.useEffect(function () { return tavernCoordination.subscribe(sessionId, setState); }, [sessionId]);
			React.useEffect(function () { tavernCoordination.invalidate(sessionId); }, [sessionId, revision]);
			return state;
		}

// @include-esm runtime/conversation-lifecycle.js as conversationLifecycleClient
        const { createPlayWorkspaceResolver, createSessionListRecoveryModule, createConversationHostAdapter,
            createConversationAttemptStore, createConversationLifecycleModule, createConversationPrewarmModule,
            createStartChatRequest } = conversationLifecycleClient;

// @include-esm st-compat/virtual-dom-host.js as stVirtualDomClient
        const {
            ST_VIRTUAL_DOM_CATEGORIES,
            ST_VIRTUAL_DOM_SPECS,
            ST_VIRTUAL_DOM_SPEC_BY_ID,
            installStVirtualDomHost,
            syncStVirtualDomState,
            notifyStVirtualDomNewChat,
            subscribeStExtensionsMenuItems,
            getStExtensionsMenuItems,
            uninstallStVirtualDomHost,
            isStVirtualDomNode,
            resolveStVirtualSendButton
        } = stVirtualDomClient;
// @include st-compat/index.js
        const stCompatHostBridge = registerStCompatHostBridge({ window: typeof window !== "undefined" ? window : null, virtualDom: stVirtualDomClient });
        // 宿主侧 LWB 兼容桥改为按需惰性激活（仅在打开含 ST/LWB 特征的卡片、启动脚本沙箱
        // 或渲染使用 LWB 接口的消息 iframe 时由 ensureHostInstalled() 挂载），避免纯 DSH 原生卡空转。

// @include features/reasoning-stream.js

// @include features/disable-enter-send.js

// @include features/composer-selection-guard.js

// @include features/play-events.js

// @include ui/error-center.js

// @include ui/lazy-details.js

// @include ui/visible-refresh.js


// @include runtime/host-artifacts.js

// @include runtime/helper-public-api.js
// @include runtime/helper-prompt-api.js
// @include runtime/helper-message-generation.js
// @include runtime/helper-compat-api.js
// @include runtime/helper-macro-api.js
// @include runtime/helper-display-api.js
// @include runtime/helper-generation-api.js
// @include runtime/helper-event-api.js
// @include-domain tavern-regex-engine.js
const tavernReasoningRegexEngine = createTavernRegexEngine();
function formatTavernReasoningText(text, options = {}) {
    const source = String(text ?? "");
    const view = options && options.view;
    const scripts = Array.isArray(options?.scripts) ? options.scripts : (Array.isArray(view?.reasoningRegexScripts) ? view.reasoningRegexScripts : null);
    if (!source || !scripts || scripts.length === 0) return source;
    const charName = options.charName ?? view?.tavernHelper?.characterName ?? view?.card?.name ?? "";
    const userName = options.userName ?? view?.playerName ?? view?.tavernHelper?.playerName ?? "";
    const rawDepth = Number(options.depth);
    return tavernReasoningRegexEngine.applyTavernRegexText(source, scripts, {
        placement: 6,
        isMarkdown: true,
        isEdit: false,
        depth: Number.isFinite(rawDepth) && rawDepth >= 0 ? rawDepth : 0,
        charName: String(charName || ""),
        userName: String(userName || "")
    }).text;
}
// @include-domain tavern-helper-regex-api.js
// @include-domain response-classification.js
// @include-domain chat-import-batch.js
// @include refusal-notice.js
// @include runtime/embedded-card-images.js
// @include runtime/frame-document.js

// @include modules/host-theme.js

// @include runtime/helper-facade.js

        // Bounded, value-free timings shared by every card's initialization.
// @include runtime/helper-bootstrap.js

		// Only downloading is repeatable. Once evaluation starts, its effects are unknown.
// @include runtime/helper-loader.js

		// jQuery captures its owning document. Sharing the iframe's instance with
		// the host would still send $('body') into the hidden script iframe.
// @include runtime/helper-host.js

// @include runtime/helper-script-runtime.js

		// The execution owner holds the lease, signal subscription and sandbox as one lifetime.
		// A new session (including A -> B -> A) gets a distinct lease identity.
// @include runtime/script-execution.js

		// Guard pathological card resize loops without constraining normal long content.
// @include runtime/message-frame-lifecycle.js

		// Canvas text layout for floors that must reserve height before they mount.
// @include modules/floor-text-measure.js

// @include features/plugin-extensions.js

// @include features/reply-observer.js

// @include features/speech.js

// @include features/music.js

// @include features/cast-stage.js

// @include ui/message-frame.js

// @include modules/optimistic-story-transitions.js
// @include features/message-deletion.js
// @include features/debug-prefix-commands.js
// @include features/assistant-renderer.js

// @include features/narrative-damper-status.js
// @include features/story-transcript-data.js
// @include modules/story-external-history.js
// @include host/chat-flow.js
// @include modules/turn-rail.js
// @include features/story-transcript-list.js

// @include features/card-list.js

// @include-domain update-status-controller.js
// @include features/opening-setup-form.js
// @include features/opening-setup-template.js
// @include modules/card-update-dialog.js
// @include modules/script-card-update.js
// @include modules/about-dialog.js
// @include features/sidebar.js

// @include-image-source masonry-grid.js
// @include features/scene-images.js
// @include modules/view-tabs.js
// @include features/settings.js
// @include features/vertex-region.js
// @include features/decision-models.js
// @include features/provider-routing.js

// @include features/prose-layout.js
// @include features/text-layout.js

// @include features/player-personas.js

// @include features/guide-library.js
// @include features/regex-library.js

// @include features/system-prompts.js
// @include features/card-personas.js

// @include features/resources-library.js

        // @include card-memory.js

// @include features/skills.js


// @include features/preset-library.js
// @include features/preset-hub.js


// @include features/worldbook-library.js

// @include features/worldbook-switcher.js

// @include features/transfer.js

// @include features/card-plugins.js

// @include features/card-library.js

// @include features/story-graph-panel.js

// @include features/turn-history.js

// @include modules/conversation-settings.js
// @include modules/onboarding-tour.js
// @include modules/context-guides.js
// 旧 workbench-coach 已由 onboarding-tour + context-guides 替代；保留源文件供追溯，但不再打包。
// modules/workbench-coach.js
// @include ui/header-menu-portal.js
// @include features/conversation-header.js
// @include features/subagent-header-menu.js
// @include-domain play-interaction-flow.js
// @include features/play-interaction-panels.js
// @include features/play-controls.js

// @include-domain system-prompt-sections.cjs
// @include modules/context-window-model.js
// @include features/request-context.js
// @include features/polish-compare.js

// @include stage-session-binding.js
// @include stage-client-loader.cjs

// Clip export: the stage client replays a round on the isolated export page (dsh-tavern-stage clip-render.cjs) over
// these core names; the setters replace the core bindings the export page swaps out.
function clipReplayCore() {
    return {React, ReactDOM, avatarCache, bgManual, bgmPlayer, bindStageNavigation, bindStageViews, bubbleCharacter, bubbleMediaDescriptor, bubbleMoodList, bubbleStore,
        forkStageAudio, galEnter, galStageLifetime, segmentSpeechInput, spineRuntimeState, STAGE_HISTORY_SETTLE_MS, stageBlockPages, stagePageCards, stageReading, voicePlayer,
        get stageViews() {return stageViews;},
        set tavernSessionSignals(value) {tavernSessionSignals = value;}, set forkTtsScope(value) {forkTtsScope = value;},
        set clipExportTransport(value) {clipExportTransport = value;}, set packTransport(value) {packTransport = value;}};
}



		const storyTranscriptFeature = createTavernStoryTranscriptFeature({
			useCompactionState: playControlsFeature.useCompactionState,
			compactionProgressTitle: playControlsFeature.compactionProgressTitle,
			replyActions: {
				Receipt: playControlsFeature.TurnReceiptButton,
				Latest: playControlsFeature.LatestReplyActions,
				Menu: playControlsFeature.TurnMenu,
				RollbackTo: playControlsFeature.RollbackToTurnButton,
				Illustrate: assistantRendererFeature.IllustrateTurnAction,
				IllustrationDraft: TavernIllustrationDraft,
				PluginActions: TavernPluginMessageActions
			}
		});
		const inject = ["slots", "sessions", "workspaces", "layout", "connection", "conversation", "commandUi", "inputTriggers", "betterSidebar", "locale", "remote", "remote.commands", "remote.session", "tavernSessionSignals", "theme", "modelDirectories", "remote.settings"]; // host theme, shared model directory, settings writes (「能看图」)

		// @include tavern-presentation.js

		function installTavernComposerPlaceholder(locale) {
			const translate = locale.translate;
			const label = { zh: "下一步行动", en: "Next action" };
			// The native composer uses the same locale key for the hint and the textbox's accessible name.
			function translateWithTavernPlaceholder(namespace, key, params) {
				if (namespace === "conversation" && key === "placeholder.default") return locale.resolveText(label);
				return translate.call(this, namespace, key, params);
			}
			locale.translate = translateWithTavernPlaceholder;
			return function () {
				if (locale.translate === translateWithTavernPlaceholder) locale.translate = translate;
			};
		}

		function apply(ctx) {
			// The Tavern profile switch page names itself by side from this flag.
			window.__dshTavernLoaded = true;
			const syncLocale = typeof ctx.get === "function" ? ctx.get("locale") : ctx.locale;
			if (syncLocale) ctx.effect(() => attachTavernLocale(syncLocale), "dsh-tavern: i18n locale (sync)");
			ctx.inject(["locale"], child => {
				if (child.locale !== syncLocale) child.effect(() => attachTavernLocale(child.locale), "dsh-tavern: i18n locale");
				child.effect(() => installTavernComposerPlaceholder(child.locale), "dsh-tavern: composer placeholder");
			});
            installTavernPresentation(ctx);
            followTavernPagePlugins(ctx);
            // Stage registration is deferred until its optional client plugin mounts.
            const stageRegistrations = [];
            const stageEffect = run => stageRegistrations.push(run);
            stageEffect(({createNavigation}) => bindStageNavigation(createNavigation, ctx));
            stageEffect(({createViews}) => bindStageViews(createViews));
            // Local debug capture delegates to the same session and stage routes as the UI.
            // No endpoint, cursor writer or replay protocol: live never installs this adapter.
            // Registered in the core (not with the stage client): opening the session is what makes the
            // on-demand loader start the stage, so the route must exist before the stage does.
            ctx.effect(() => {
                // Debug launch fills this marker only in its isolated code copy; normal builds stay null. A string, not a
                // comment: the minified client keeps a string the builder cannot fold away (scripts/debug/install-capture-slot.mjs).
                const captureSlotMarker = "__DSH_DEBUG_CAPTURE_SLOT__";
                const captureSlot = captureSlotMarker.startsWith("{") ? JSON.parse(captureSlotMarker) : null;
                if (!captureSlot) return;
                const until = async (ready, tries) => { for (let wait = 0; wait < tries && !ready(); wait++) await new Promise(resolve => setTimeout(resolve, 50)); return ready(); };
                // plain: only open the session (the transcript as a player sees it), never entering its stage — also for a
                // card whose stage would first offer its setup wizard.
                const navigate = async ({ sessionId, turn, para = 1, plain = false }) => {
                    if (!sessionId || !Number.isSafeInteger(turn) || turn < 1 || !Number.isSafeInteger(para) || para < 1) throw new Error('Debug capture target refused');
                    await createSessionCompat(ctx.sessions, ctx.get("uiWorkspace")).open(sessionId);
                    // A card without a stage is not entered: the transcript hides under its session's stage
                    // (bubbles.js), so entering one that never mounts would leave the chat blank. The host decides
                    // this per card (view.stage); the stage client then loads for the open session.
                    if (!await until(() => liveTavernView.getSnapshot(sessionId)?.view, 200)) return { loaded: false, available: false };
                    if (plain) {
                        // A stage still entered (an earlier capture, or the player) is left as F12 「回聊天」 does.
                        if (galActive.get()) { galLeave(); await until(() => !galActive.get(), 200); }
                        return { loaded: true, available: false, plain: true };
                    }
                    if (!stageWantedOf(liveTavernView.getSnapshot(sessionId))) return { loaded: true, available: false };
                    if (!await until(() => stageNavigation && stageSessions.owner, 600)) throw new Error('Stage client did not start for the capture session');
                    bubbleStore.load(sessionId);
                    await until(() => bubbleStore.get(sessionId), 200);
                    const card = bubbleStore.get(sessionId);
                    if (!card?.cardPath || !card.config?.enabled) return { loaded: Boolean(card), available: false };
                    galEnter(sessionId, { turn, para });
                    // A round before the conversation's loaded window is not indexed, so the stage's navigation skipped it and the
                    // stage stayed on the previous round. Pull earlier pages through the backlog's 「加载更早」 route, then enter it.
                    const index = () => stageSessions.get(sessionId)?.getSnapshot().textIndex;
                    for (let wait = 0; wait < 200 && !index()?.size; wait++) await new Promise(resolve => setTimeout(resolve, 50));
                    if (index()?.size && !index().has(turn)) {
                        while (!index().has(turn) && stageSessions.owner.hasOlder(sessionId) && await stageSessions.owner.loadOlder(sessionId));
                        galEnter(sessionId, { turn, para });
                    }
                    const data = bubbleStore.get(sessionId);
                    return { loaded: Boolean(data), available: Boolean(data?.cardPath && data?.config?.enabled) };
                };
                window.forkCaptureNavigate = navigate;
                return () => { if (window.forkCaptureNavigate === navigate) delete window.forkCaptureNavigate; };
            }, 'dsh-tavern: debug capture navigation');
			ctx.effect(() => installFrameStorageBridge(window), "dsh-tavern: frame storage bridge");
			ctx.effect(() => {
				try {
					const starter = typeof installTavernOnboarding === "function"
						? installTavernOnboarding
						: globalThis.installTavernOnboarding;
					return typeof starter === "function" ? starter(ctx, { React }) : undefined;
				} catch (err) {
					try { console.warn("[dsh-tavern] onboarding install failed:", err); } catch (_) {}
					return undefined;
				}
			}, "dsh-tavern: onboarding tour");
			ctx.effect(() => forkStageAudio.install(window), "dsh-tavern: audio resume gesture");
			ctx.effect(() => installForkFonts(ctx), "dsh-tavern: layered local fonts");
			ctx.effect(function () { return tavernTextLayoutFeature.register(ctx); }, "dsh-tavern: text layout in appearance settings");
			// 每个模型服务自己的最大并行数，放在「模型」页该服务点「编辑」后展开的设置里（「自定义设置」上方）；
			// 服务端 provider-concurrency.js 对发往该服务的所有请求生效。宿主只给每行一个行内位置（按设置命名空间分发，
			// 所以按服务目录里的命名空间各登记一次），这里只放一个不占位的锚点，编辑器出现时把字段放进编辑器，样式沿用它自己的字段。
			ctx.inject(["remote.llm"], scope => {
				const { ProviderRouting, mountProviderEditorExtension } = createProviderRoutingFeature({ React, ReactDOM, rpc, HelpTip });
				// The editor is a direct child of the row; its 「自定义设置」 section is a direct <details> (0.2.2) or last FoldSection (0.3.0+).
				function parallelismMount(row) {
					return mountProviderEditorExtension(row, "dsh-tavern-provider-parallelism");
				}
				function ProviderParallelism(props) {
					const h = React.createElement, provider = props.provider.provider, anchor = React.useRef(null);
					const [mount, setMount] = React.useState(null), [value, setValue] = React.useState(null);
					const [error, setError] = React.useState(""), [busy, setBusy] = React.useState(false);
					const read = settings => setValue(settings.providerParallelism[provider] ?? 4);
					React.useEffect(() => {
						const row = anchor.current?.closest("li");
						if (!row) return;
						// Only the row's own children: opening or closing the editor. Our field lives deeper and never retriggers this.
						const update = () => { const next = parallelismMount(row); setMount(current => current?.node === next?.node ? current : next); };
						update();
						const observer = new MutationObserver(update);
						observer.observe(row, { childList: true });
						return () => observer.disconnect();
					}, []);
					React.useEffect(() => {
						if (!mount) return;
						setError("");
						rpc("getTavernSettings").then(({settings}) => read(settings), error => setError("读取失败：" + error.message));
						return () => mount.node.remove();
					}, [mount, provider]);
					const field = mount && value !== null ? ReactDOM.createPortal(h(InlineField, { kind: "number", label: "最大并行数", integer: true, min: 1, max: 16, value, disabled: busy, error,
						help: h(HelpTip, { label: "最大并行数说明" }, "同时发给这个服务的请求最多这么多：正文、导演、后台任务和玩法卡都算在内，超出的排队。服务返回请求太多时会自动暂停一会并少发一些。改完立即生效，不用点应用。"),
						onCommit: async limit => {
							setBusy(true); setError("");
							try { read((await rpc("updateTavernSettings", { patch: { providerParallelism: { provider, limit } } })).settings); }
							catch (error) { setError(error.message); }
							finally { setBusy(false); }
						}
					}), mount.node) : null;
					return h(React.Fragment, null, h("span", { ref: anchor, hidden: true }), field);
				}
				// settings.models.provider-card 是 keyed 槽位：同一个 settingsNs 只能登记一个同优先级条目
				// （不同优先级会互相遮蔽，只渲染优先级最低者），因此所有渠道卡片扩展必须在同一组件内组合渲染。
				function ProviderCardExtras(props) {
					return React.createElement(
						React.Fragment,
						null,
						React.createElement(ProviderParallelism, props),
						React.createElement(ProviderRouting, props)
					);
				}
				const registered = new Set();
				function sync() {
					scope.remote.llm.listConfigurableProviders().then(result => {
						if (!result.ok) return;
						for (const { settingsNs } of result.value) {
							if (registered.has(settingsNs)) continue;
							registered.add(settingsNs);
							scope.effect(() => scope.slots.inject("settings.models.provider-card", () => scope.slots.register({
								name: "settings.models.provider-card", id: "dsh-tavern-provider-card-extras", key: settingsNs
							}, ProviderCardExtras)), "dsh-tavern: provider card extras for " + settingsNs);
						}
					}).catch(() => {});
				}
				sync();
				scope.effect(() => scope.remote.$on("llm/adapters-updated", sync), "dsh-tavern: provider card extras refresh");
			});
			ctx.effect(() => displayPreferences.start(), "dsh-tavern: global display preferences");
			ctx.effect(() => tavernInteractionDiagnostics.start(), "dsh-tavern: interaction diagnostics");
			if (!window.__dshTavernHeadless && window.location?.hostname !== "clip-export.invalid") {
				ctx.effect(() => createPluginLoadingWatchdog().start(), "dsh-tavern: plugin loading watchdog");
			}
			if (!window.__dshTavernHeadless && window.location?.hostname !== "clip-export.invalid") {
				if (ttsEnabledFeedBridge && typeof ctx.provide === "function") {
					ctx.provide("ttsEnabledFeed", ttsEnabledFeedBridge);
				}
				ctx.effect(() => {
					const client = createTavernWsRpcClient({
						openSocket: () => openTavernWsSocket(ctx.connection)
					});
					if (typeof document === "undefined" || document.visibilityState !== "hidden") client.start();
					tavernWsRpc = client;
					if (ttsEnabledFeedBridge) ttsEnabledFeedBridge.attach(client);
					const onWake = () => {
						if (typeof document === "undefined" || document.visibilityState !== "hidden") client.poke();
					};
					if (typeof window.addEventListener === "function") window.addEventListener("online", onWake);
					if (typeof document !== "undefined" && typeof document.addEventListener === "function") {
						document.addEventListener("visibilitychange", onWake);
					}
					return () => {
						if (typeof window.removeEventListener === "function") window.removeEventListener("online", onWake);
						if (typeof document !== "undefined" && typeof document.removeEventListener === "function") {
							document.removeEventListener("visibilitychange", onWake);
						}
						if (ttsEnabledFeedBridge) ttsEnabledFeedBridge.detach(client);
						if (tavernWsRpc === client) tavernWsRpc = null;
						client.dispose();
					};
				}, "dsh-tavern: dedicated websocket rpc");
			}
			ctx.effect(() => syncTavernSubagentCatalogs(ctx.sessions, ctx.tavernSessionSignals), "dsh-tavern: subagent catalog synchronization");
			ctx.effect(() => syncTavernCardAgentResources(ctx.sessions), "dsh-tavern: card Agent resource refresh");
			// Public browser API for third-party plugins (docs/plugin-api.md). Provided before the
			// slot-renderer guard: on a host without the slot service this apply returns early, and
			// every client plugin that injects `tavernUi` (worldbook panel, runninghub, …) then stays
			// pending forever — one pending entry fails the whole web boot audit and the page dies
			// with "Failed to load plugins".
			tavernUiExtensions.service.ctx = ctx;
			tavernUiExtensions.attachHost(ctx);
			tavernUiExtensions.attachPanelOpener(function (tabId, sessionId, meta) {
				const seed = meta && typeof meta === "object" ? { type: tabId, meta: meta } : { type: tabId };
				return openTavernSidebarTab(ctx, seed, { sessionId: sessionId }).then(function (opened) {
					if (opened && typeof ctx.betterSidebar?.getSnapshot === "function" && typeof ctx.betterSidebar?.updateTab === "function" && meta && typeof meta === "object") {
						try {
							const snap = ctx.betterSidebar.getSnapshot();
							const existing = (snap?.tabs || []).find(function (t) { return t && t.type === tabId; });
							if (existing) ctx.betterSidebar.updateTab(existing.id, { meta: Object.assign({}, meta, { _openNonce: Date.now() }) });
						} catch (_) {}
					}
					if (opened) {
						try {
							const column = typeof ctx.get === "function" ? ctx.get("sidebarRight") : null;
							if (column && typeof column.isExpanded === "function" && column.isExpanded() === false && typeof column.toggleExpanded === "function") column.toggleExpanded();
						} catch (_) {}
					}
					return opened;
				});
			});
			if (typeof ctx.provide === "function") ctx.provide("tavernUi", tavernUiExtensions.service);
			// The asset workbench is a plain render endpoint this plugin owns (the library tab body).
			// Provide it here as well: `dsh-asset-library` injects it, and when only the play session
			// registered it the library stayed pending until a chat was opened — a pending client entry
			// fails the whole web boot audit.
			if (typeof ctx.provide === "function") provideAssetPackWorkbench(ctx);
			const slots = ctx.slots;
			if (slots === undefined) return;
			if (ctx.betterSidebar) {
				ctx.effect(() => registerTab(ctx.betterSidebar, {
					id: "dsh-tavern:stage-config", title: (globalThis.__dshTavernT?.("common.62fff889") ?? "舞台引擎"), order: 9.75, single: true,
					component: TavernStageConfigTab
				}), "dsh-tavern: stage config tab");
				tavernUiExtensions.service.registerStartGroup({ title: (globalThis.__dshTavernT?.("main.c488f281") ?? "舞台装置"), tabs: ["dsh-tavern:bubbles", "dsh-tavern:stage-config"] });
			}
			// Registered with the core, not with the optional stage client: its page holds and waits for the client itself
			// (StageClientWait), so a tab left open while the client is unloaded keeps its view.
			if (ctx.betterSidebar) ctx.effect(() => registerTab(ctx.betterSidebar, {
				// the tab reads 「舞台设置」 (「Tavern 舞台」 was cut off).
				id: "dsh-tavern:bubbles", title: (globalThis.__dshTavernT?.("common.cdac55c5") ?? "舞台设置"), order: 9, single: true,
				icon: function (size) { const s = size || 16; return React.createElement("svg", { width: s, height: s, viewBox: "0 0 16 16", fill: "none", "aria-hidden": true },
					React.createElement("rect", { x: 1.5, y: 2.5, width: 4, height: 4, rx: 1.2, stroke: "currentColor", strokeWidth: 1.2 }),
					React.createElement("path", { d: "M7.5 3.5h6.5M7.5 6h4.5M1.5 10.5h13M1.5 13h9", stroke: "currentColor", strokeWidth: 1.2, strokeLinecap: "round" })); },
				component: props => React.createElement(TavernStageTab, props)
			}), "dsh-tavern: dialogue bubbles tab");
			if (ctx.betterSidebar) ctx.effect(() => registerTab(ctx.betterSidebar, {
				id: "dsh-tavern:card-scripts", title: (globalThis.__dshTavernT?.("common.e885e041") ?? "卡片脚本"), order: 10, single: true,
				component: props => React.createElement(CardScriptsTab, props)
			}), "dsh-tavern: card helper scripts tab");
            const registerLocalizedViewSlot = function (id, order, key, fallback, injectFn, Component) {
                return slots.inject("conversation.view", () => {
                    const currentLabel = () => (globalThis.__dshTavernT?.(key) ?? fallback);
                    let label = currentLabel();
                    let disposeSlot = slots.register({ name: "conversation.view", id, order, label, inject: injectFn }, Component);
                    if (typeof subscribeTavernLocale !== "function") return disposeSlot;
                    let disposed = false;
                    const unsub = subscribeTavernLocale(() => {
                        if (disposed) return;
                        const next = currentLabel();
                        if (next === label) return;
                        label = next;
                        if (typeof disposeSlot === "function") { try { disposeSlot(); } catch (_) {} }
                        disposeSlot = slots.register({ name: "conversation.view", id, order, label, inject: injectFn }, Component);
                    });
                    return () => {
                        disposed = true;
                        try { unsub(); } catch (_) {}
                        if (typeof disposeSlot === "function") { try { disposeSlot(); } catch (_) {} }
                    };
                });
            };
            ctx.effect(() => registerLocalizedViewSlot("dsh-tavern:full-context", 11, "common.b05d4d87", (globalThis.__dshTavernT?.("common.b05d4d87") ?? "完整上下文"), sessionId => ({ contextSessionId: sessionId }), FullRequestContextView), "dsh-tavern: full request context");
            ctx.effect(() => registerLocalizedViewSlot("dsh-tavern:gallery", 12, "common.7032f8c7", (globalThis.__dshTavernT?.("common.7032f8c7") ?? "画廊"), sessionId => ({ gallerySessionId: sessionId }), SceneImageGallery), "dsh-tavern: picture gallery");
            registerTavernCardImageMenu(ctx);
            ctx.effect(() => registerLocalizedViewSlot("dsh-tavern:polish", 13, "common.9b35f7e7", (globalThis.__dshTavernT?.("common.9b35f7e7") ?? "精修"), sessionId => ({ polishSessionId: sessionId }), PolishComparisonView), "dsh-tavern: polish comparison");
            // 顶部标签（对话/轨迹/完整上下文/画廊/精修）的设置：设置页读这份
            // 目录，标签行由 installTavernViewTabLayout 按保存的顺序显示或隐藏。
            ctx.effect(function () {
                const publish = function () { tavernViewTabCatalog.publish(tavernViewTabEntries(slots)); };
                const dispose = typeof slots.subscribe === "function" ? slots.subscribe("conversation.view", publish) : function () { };
                publish();
                return dispose;
            }, "dsh-tavern: view tab catalog");
            ctx.effect(function () { return installTavernHostSessionHeaderViewTabs({ slots: slots, ui: DshUi, reactDom: ReactDOM }); }, "dsh-tavern: host session header view tabs");
            ctx.effect(function () { return installTavernViewTabLayout({ document: document, slots: slots }); }, "dsh-tavern: view tab layout");
			const signals = ctx.tavernSessionSignals;
			if (!signals || typeof signals.subscribe !== "function") throw new Error((globalThis.__dshTavernT?.("main.38b601a9") ?? "DSH Tavern Remote 状态流不可用"));
			tavernSessionSignals = signals;
			ctx.effect(function () { return function () { if (tavernSessionSignals === signals) tavernSessionSignals = undefined; }; }, "dsh-tavern: remote session signals");
			ctx.effect(function () { return tavernRuntimeGenerationMonitor.start(); }, "dsh-tavern: runtime generation monitor");
			ctx.effect(function () {
				function resolveSessionId(detail) {
					if (detail && typeof detail.sessionId === "string" && detail.sessionId) return detail.sessionId;
					try {
						const snapshot = ctx.sessions && ctx.sessions.list && ctx.sessions.list.getSnapshot();
						if (snapshot && snapshot.current) return snapshot.current;
						if (snapshot && snapshot.byId) {
							const retained = Object.values(snapshot.byId).find(function (row) {
								return row && row.retainedBy && (row.retainedBy.mainView ?? 0) > 0;
							});
							if (retained && retained.id) return retained.id;
						}
					} catch (_) {}
					try {
						const prefix = TAVERN_WORKBENCH_STORAGE_PREFIX;
						const key = Object.keys(window.localStorage).find(function (name) { return name.indexOf(prefix) === 0; });
						if (key) return key.slice(prefix.length);
					} catch (_) {}
					return "";
				}
				function onOpenWorkbenchPage(event) {
					const detail = event && event.detail && typeof event.detail === "object" ? event.detail : {};
					const pageId = typeof detail.pageId === "string" ? detail.pageId : "subagent";
					const sessionId = resolveSessionId(detail);
					if (!sessionId) return;
					const host = tavernWorkbenchHosts.get(sessionId);
					try {
						if (host && typeof host.openPage === "function") {
							if (host.tabId && ctx.betterSidebar && typeof ctx.betterSidebar.activateTab === "function") {
								ctx.betterSidebar.activateTab(host.tabId, { sessionId: sessionId });
							}
							host.openPage(pageId, detail.meta || null);
							return;
						}
					} catch (_) {}
					Promise.resolve(openTavernSidebarTab(ctx, { type: pageId, meta: detail.meta || null }, { sessionId: sessionId }))
						.catch(function (error) { console.warn("[DSH Tavern] 打开 Tavern 工作台失败", error); });
				}
				window.addEventListener("dsh-tavern:open-workbench-page", onOpenWorkbenchPage);
				return function () { window.removeEventListener("dsh-tavern:open-workbench-page", onOpenWorkbenchPage); };
			}, "dsh-tavern: open embedded workbench page event");
			ctx.effect(function () {
				const pending = readTavernRestoredDockBridgeTabs();
				if (!pending.size) return function () {};
				let attempts = 0;
				const timer = window.setInterval(function () {
					attempts += 1;
					closeTavernRestoredDockBridgeTabs(ctx, pending);
					if (!pending.size || attempts >= 120) window.clearInterval(timer);
				}, 1000);
				let unsubscribeSessions = null;
				try {
					if (ctx.sessions && ctx.sessions.list && typeof ctx.sessions.list.subscribe === "function") {
						unsubscribeSessions = ctx.sessions.list.subscribe(function () {
							closeTavernRestoredDockBridgeTabs(ctx, pending);
						});
					}
				} catch (_) {}
				return function () {
					window.clearInterval(timer);
					if (typeof unsubscribeSessions === "function") unsubscribeSessions();
				};
			}, "dsh-tavern: reconcile restored host dock bridge tabs");
            ctx.effect(() => installStCompatClientHttpLayer({
                window,
                rpc,
                onCardMutated: sessionId => { liveTavernView.invalidate(sessionId); notifyTavernDataChanged(["cards"], "st-compat-http"); },
                onCardUpdated: sessionId => { liveTavernView.invalidate(sessionId); notifyTavernDataChanged(["cards"], "script-card-update"); }
            }), "dsh-tavern: st-compat http layer & card script update");
            // Host shortcuts and exit registration; the plugin starts its own session runtime.
            stageEffect(() => galStageShortcut(ctx), "dsh-tavern: stage keyboard shortcut");
            stageEffect(() => galStageLifetime(), "dsh-tavern: stage visibility lifetime");
            installStageFrontend(ctx, signals, stageRegistrations);
			function reconcileLibraryTabTitles() {
				if (!ctx.betterSidebar || typeof ctx.betterSidebar.getSnapshot !== "function" || typeof ctx.betterSidebar.updateTab !== "function") return;
				const snapshot = ctx.betterSidebar.getSnapshot();
				const state = snapshot.state;
				if (!state) return;
				const retiredTabs = [];
				// A single page's title is its registered type's (the panel registry), so a renamed panel's open tab follows it.
				function expectedTitle(type) {
					const descriptor = typeof ctx.betterSidebar.getTab === "function" ? ctx.betterSidebar.getTab(type) : undefined;
					if (!descriptor || descriptor.single !== true) return undefined;
					return typeof descriptor.title === "function" ? descriptor.title() : descriptor.title;
				}
				function visit(node) {
					if (!node) return;
					if (node.kind === "split") {
						(node.children || []).forEach(visit);
						return;
					}
					(node.tabs || []).forEach(function (tab) {
						// 已下线或并入“预设”标签页的旧标签页自动关闭。
						if (tab.type === "dsh-tavern:boundary-prompts" || tab.type === "dsh-tavern:bypass-plans" || tab.type === "dsh-tavern:system-prompts" || tab.type === "dsh-tavern:user-profile") { retiredTabs.push(tab.id); return; }
						if (tab.title === "开始" && typeof isTavernZh === "function" && !isTavernZh()) { ctx.betterSidebar.updateTab(tab.id, { title: "Start" }); return; }
						if (tab.title === "Start" && typeof isTavernZh === "function" && isTavernZh()) { ctx.betterSidebar.updateTab(tab.id, { title: (globalThis.__dshTavernT?.("common.79cc871c") ?? "开始") }); return; }
						const title = expectedTitle(tab.type);
						if (title && tab.title !== title) ctx.betterSidebar.updateTab(tab.id, { title: title });
					});
				}
				visit(state.splits);
				visit(state.bottomSplits);
				if (typeof ctx.betterSidebar.closeTab === "function") retiredTabs.forEach(function (tabId) { ctx.betterSidebar.closeTab(tabId, snapshot.sessionId ? { sessionId: snapshot.sessionId } : undefined); });
			}
			function resourceMention(kind, path, label) {
				const safePath = String(path || "").replace(/\\/g, "/").replace(/["\r\n]/g, "");
				const safeLabel = String(label || safePath.split("/").pop() || (globalThis.__dshTavernT?.("common.fb67f57f") ?? "世界书")).replace(/[\]\r\n]/g, "");
				return kind === "worldbook" ? "@[" + safeLabel + "](tavern-worldbook:" + encodeURIComponent(safePath) + ")" : "@\"" + safePath + "\"";
			}
			function withMention(draft, mention) {
				if (!mention) return draft;
				return draft.trim() === "" ? mention : draft + (/\s$/.test(draft) ? "" : " ") + mention;
			}
			function appendMention(sessionId, kind, path, label) {
				try {
					const actx = ctx.sessions.scope(sessionId);
					const conversation = ctx.get("conversation");
					if (!actx || !conversation) throw new Error((globalThis.__dshTavernT?.("common.55a6bee6") ?? "当前对话输入框不可用"));
					const input = conversation.input.for(actx);
					input.setDraft(withMention(input.state.getSnapshot().draft, resourceMention(kind, path, label)));
				} catch (err) {
					console.warn("dsh-tavern: resource mention failed", err);
					tavernErrorHub.report((globalThis.__dshTavernT?.("common.93c71c2e") ?? "在对话中引用"), err);
				}
			}
			function appendDraftBlock(sessionId, text) {
				try {
					const block = String(text || "").trim();
					if (!block) return;
					const actx = ctx.sessions.scope(sessionId);
					const conversation = ctx.get("conversation");
					if (!actx || !conversation) throw new Error((globalThis.__dshTavernT?.("common.55a6bee6") ?? "当前对话输入框不可用"));
					const input = conversation.input.for(actx);
					const current = String(input.state.getSnapshot().draft || "");
					input.setDraft(current.trim() === "" ? block : current.trimEnd() + "\n\n" + block);
				} catch (err) {
					console.warn("dsh-tavern: append draft block failed", err);
					tavernErrorHub.report((globalThis.__dshTavernT?.("main.3a31f6ec") ?? "填充游玩记录引用"), err);
				}
			}
			function cleanWorkspaceDraft(sessionId) {
				const input = ctx.get("conversation").input.for(ctx.sessions.scope(sessionId));
				let busy = false, stopped = false;
				async function clean() {
					const draft = String(input.state.getSnapshot().draft || "");
					// Drafts saved before the tags begin the task with the original heading.
					const taskStart = [draft.indexOf("<card_task>"), draft.indexOf("【卡片任务：")].find(index => index >= 0) ?? -1;
					if (busy || stopped || !(draft.startsWith("<card_workspace>\n") || draft.startsWith("【当前 Tavern 资源工作区】")) || taskStart < 0) return;
					busy = true;
					try {
						const result = await rpc("getCardTaskPrompt", { task: "edit" }, sessionId);
						const normalize = text => String(text || "").replace(/\s+/g, " ").trim();
						if (!stopped && result.legacyWorkspaceText && normalize(draft.slice(0, taskStart)) === normalize(result.legacyWorkspaceText) && input.state.getSnapshot().draft === draft) input.setDraft(draft.slice(taskStart));
					} catch (error) { tavernErrorHub.report((globalThis.__dshTavernT?.("main.f31e47e0") ?? "整理工作区说明"), error); }
					finally { busy = false; }
				}
				const unsubscribe = input.state.subscribe(clean);
				void clean();
				return function () { stopped = true; unsubscribe(); };
			}
			// The selected resources are written into the task text: inside its <edit_target> /
			// <initial_script> / <reference_materials> block, otherwise at the end as before.
			async function injectTaskPrompt(sessionId, task, label, card, resources, taskSupplement) {
				const actx = ctx.sessions.scope(sessionId);
				const conversation = ctx.get("conversation");
				if (!actx || !conversation) throw new Error((globalThis.__dshTavernT?.("common.55a6bee6") ?? "当前对话输入框不可用"));
				const input = conversation.input.for(actx);
				const targetPath = card && card.path ? String(card.path).replace(/\\/g, "/").replace(/["\r\n]/g, "") : "";
				const mentions = (resources || []).map(function (resource) { return resourceMention(resource.kind, resource.path, resource.title); }).join(" ");
				const tagged = function (tag, text) { return "<" + tag + ">\n" + text + "\n</" + tag + ">"; };
				const appendMentions = function () { if (mentions) input.setDraft(withMention(String(input.state.getSnapshot().draft || ""), mentions)); };
				// Slash commands are skill IDs, not translatable prompt text.
				if (task === "writing-skill") {
					const references = String(input.state.getSnapshot().draft || "");
					const materials = tagged("reference_materials", withMention(references, mentions));
					input.setDraft("/create-writing-skill\n\n" + (globalThis.__dshTavernT?.("main.a661ffcb", { p0: materials }) ?? ("请根据引用的素材创建前台写作 Skill。\n\n" + materials)));
					return;
				}
				if (task === "mvu") {
					if (!targetPath) throw new Error((globalThis.__dshTavernT?.("main.f0c1a3ef") ?? "MVU 转换缺少目标人物卡"));
					const target = tagged("target_card", "@\"" + targetPath + "\"");
					input.setDraft("/card-to-mvu\n\n" + (globalThis.__dshTavernT?.("main.0777b8cb", { p0: target }) ?? (target + "\n\n请为这张卡制作 MVU 副本，并改用 DSH Tavern 内置候选项。")));
					appendMentions();
					return;
				}
				if (task === "create") {
					input.setDraft("/create-card\n\n" + (globalThis.__dshTavernT?.("main.afb9fe7a") ?? "我想新建一张人物卡。\n\n我的初步想法："));
					appendMentions();
					return;
				}
				const result = await rpc("getCardTaskPrompt", { task: task }, sessionId);
				if (result?.workbench) {
					if (result.text) input.setDraft(result.text);
					return;
				}
				const taskPrompt = String(result && result.text || "").trim();
				const draft = String(input.state.getSnapshot().draft || "");
				const supplement = [draft, taskSupplement].filter(Boolean).join("\n\n");
				const targetSection = targetPath ? "\n\n" + tagged("target_card", "@\"" + targetPath + "\"") : "";
				const resourceSection = mentions ? "\n\n" + tagged(task === "worldbook" || task === "preset" || task === "script" ? "edit_target" : "initial_script", mentions) : "";
				if (task === "debug-play") {
					input.setDraft((globalThis.__dshTavernT ? globalThis.__dshTavernT("main.2802ca60", { p0: taskPrompt + targetSection, p1: supplement.trim() }) : (taskPrompt + targetSection + "\n\n" + supplement.trim() + "\n\n请排查引用的游玩记录，说明异常原因和修改建议。")));
					appendMentions();
					return;
				}
				if (task === "edit") {
					const target = targetPath ? (globalThis.__dshTavernT ? globalThis.__dshTavernT("main.e39898b7", { p0: targetPath }) : ("\n\n目标卡：@\"" + targetPath + "\"")) : "";
					input.setDraft(taskPrompt.replace("/edit-card", "/edit-card" + target) + resourceSection + (supplement ? "\n\n" + supplement : ""));
					return;
				}
				const taskText = "<card_task>" + label + "</card_task>" + targetSection + "\n\n" + taskPrompt + resourceSection;
				input.setDraft(taskText + (supplement ? "\n\n" + supplement : ""));
			}
			registerTavernStartPage(ctx, slots);
			registerTavernPhonePanel(ctx);
			playControlsFeature.register({ ctx: ctx, slots: slots });
			messageDeletionFeature.register({ ctx: ctx, slots: slots });
			debugPrefixCommandsFeature.register({ ctx: ctx });
			assistantRendererFeature.register({ ctx: ctx, slots: slots });
			storyTranscriptFeature.register({ ctx: ctx, slots: slots });
			tavernReplyObserverFeature.register({ ctx: ctx, slots: slots });
			ctx.effect(function () {
				return slots.inject("conversation.input.right", function () { return slots.register({
					name: "conversation.input.right",
					id: "dsh-tavern-background-model",
					order: 100
				}, function (props) { return React.createElement(TavernBackgroundModelLabel, Object.assign({}, props, { sessions: ctx.sessions })); }); });
			}, "dsh-tavern: background model label");
			ctx.effect(function () {
				return slots.inject("settings.section", function () { return slots.register({
					name: "settings.section",
					id: "dsh-tavern",
					order: 110,
					label: function () { return "DSH Tavern"; },
                    children: { "settings.tavern.appearance": { kind: "list", scope: "root" } }
				}, function (props) { return React.createElement(TavernSettingsSection, Object.assign({}, props, { sessions: ctx.sessions })); }); });
			}, "dsh-tavern: settings section");
			if (typeof document !== "undefined") ctx.effect(() => installSettingsNavIcons(slots, document), "dsh-tavern: settings navigation icons");
			createVertexRegionFeature({ React: React, rpc: rpc, SearchBox: SearchBox, InlineField: InlineField }).register(ctx);
			// The voice plugin's 配音 page lists browser speech as a 语音服务 row; the 🔊 line button speaks through the voice
			// service, so the Tavern has no speech settings of its own.
			ctx.provide("ttsBrowserSpeech", browserSpeechService);
            // 叙事阻尼器的设置面板不在这里：它是内置插件 dsh-tavern-narrative-damper 的侧栏面板，
            // 宿主设置里不再有这一页（宿主只管引擎，面板随插件启停）。
            ctx.effect(function () {
                return slots.inject("settings.section", function () { return slots.register({ name:"settings.section", id:"dsh-tavern-plugins", order:113, label:() => (globalThis.__dshTavernT?.("common.18b29b1e") ?? "酒馆插件") }, TavernPluginsSettingsSection); });
            }, "dsh-tavern: plugins settings section");
            ctx.effect(function () {
                return slots.inject("settings.section", function () { return slots.register({
                    name: "settings.section",
                    id: "dsh-tavern-about",
                    order: 115,
                    label: function () { return globalThis.__dshTavernI18n?.isZh?.() === false ? "About" : "关于"; }
                }, TavernAboutSection); });
            }, "dsh-tavern: about settings section");
			// 系统提示词与卡片工作台性格在「预设」标签页（preset-hub.js）。

			presetLibraryFeature.register({ ctx: ctx, appendMention: appendMention });
			ctx.effect(() => registerTab(ctx.betterSidebar, { id: "dsh-tavern:player-personas", title: (globalThis.__dshTavernT?.("common.3a7693f9") ?? "人设管理"), order: 5, single: true,
				component: props => React.createElement(PlayerPersonaTab, { sessionId: props.scope.sessionId, invalidateView: liveTavernView.invalidate }) }), "dsh-tavern: player personas tab");
			resourcesLibraryFeature.register({ ctx: ctx, appendMention: appendMention });
            ctx.effect(() => registerTab(ctx.betterSidebar, { id: "dsh-tavern:guide-library", title: (globalThis.__dshTavernT?.("common.75f5f0a8") ?? "Guide 库"), order: 9, single: true, component: GuideLibraryTab }), "dsh-tavern: guide library");
			ctx.effect(() => registerTab(ctx.betterSidebar, { id: "dsh-tavern:skills", title: (globalThis.__dshTavernT?.("common.7b0eeec8") ?? "Skill 库"), order: 8, single: true, component: props => React.createElement(TavernSkillsTab, { sessionId: props.scope.sessionId }) }), "dsh-tavern: Skill library");
            ctx.effect(() => registerTab(ctx.betterSidebar, { id: "dsh-tavern:card-memory", title: (globalThis.__dshTavernT?.("common.d8bab27c") ?? "改卡记忆"), order: 9, single: true, component: props => React.createElement(TavernCardMemoryTab, { sessionId: props.scope.sessionId }) }), "dsh-tavern: card memory");
            ctx.effect(() => registerTab(ctx.betterSidebar, { id: "dsh-tavern:regex-library", title: (globalThis.__dshTavernT?.("common.195e738d") ?? "正则库"), order: 9, single: true, component: RegexLibraryTab }), "dsh-tavern: regex library");
			worldBookLibraryFeature.register({ ctx: ctx, appendMention: appendMention });
			ctx.effect(function () {
				return worldBookSwitcherFeature.register({
					ctx: ctx,
					openLibrary: function (source, sessionId) {
						return openTavernSidebarTab(ctx, { type: "dsh-tavern:worldbooks", meta: source ? { worldBookSource: source } : null }, { sessionId: sessionId });
					}
				});
			}, "dsh-tavern: worldbook switcher panel");
cardLibraryFeature.register({ ctx: ctx, appendMention: appendMention });
// 卡片工作区 · 三区工作台（v2.5）：第一行分区顶栏 + 第二行分区内页签 + 内容区保活。
			const TAVERN_WORKBENCH_STORAGE_PREFIX = "dsh-tavern:workbench-workspace:v1:";
			const TAVERN_WORKBENCH_DOCK_PIN_KEY = "dsh-tavern:workbench-tabdock-pinned:v1";
			const TAVERN_WORKBENCH_DOCK_HOVER_DELAY_MS = 500;
			const TAVERN_WORKBENCH_DOCK_CLICK_RACE_GUARD_MS = 220;
			const TAVERN_WORKBENCH_DOCK_POINTER_FOCUS_GUARD_MS = 300;
			function tavernWorkbenchCoarsePointer() {
				try {
					return Boolean(typeof window !== "undefined" && window.matchMedia && window.matchMedia("(hover: none), (pointer: coarse)").matches);
				} catch (_) { return false; }
			}
			function readTavernWorkbenchDockPinned() {
				try {
					const saved = window.localStorage.getItem(TAVERN_WORKBENCH_DOCK_PIN_KEY);
					if (saved === "1") return true;
					if (saved === "0") return false;
				} catch (_) {}
				// 触屏没有 hover，自动隐藏无法靠鼠标唤出，默认常驻；鼠标设备默认收起为细条滑盖。
				return tavernWorkbenchCoarsePointer();
			}
			function tavernWorkbenchEmptyState() {
				return {
					version: 1,
					lastZone: null,
					zones: {
						play: { tabs: [], activePageId: null },
						card: { tabs: [], activePageId: null },
						settings: { tabs: [], activePageId: null }
					}
				};
			}
			function tavernWorkbenchStorageKey(sessionId) {
				return TAVERN_WORKBENCH_STORAGE_PREFIX + String(sessionId || "default");
			}
			function readTavernWorkbenchState(sessionId) {
				const base = tavernWorkbenchEmptyState();
				if (!sessionId) return base;
				try {
					const raw = window.localStorage.getItem(tavernWorkbenchStorageKey(sessionId));
					if (!raw) return base;
					const parsed = JSON.parse(raw);
					if (!parsed || typeof parsed !== "object") return base;
					if (parsed.lastZone && TAVERN_WORKBENCH_ZONE_ORDER.indexOf(parsed.lastZone) >= 0) base.lastZone = parsed.lastZone;
					const seenAcrossZones = {};
					TAVERN_WORKBENCH_ZONE_ORDER.forEach(function (zoneId) {
						const source = parsed.zones && parsed.zones[zoneId];
						if (!source || typeof source !== "object") return;
						const tabs = [];
						const seen = {};
						(Array.isArray(source.tabs) ? source.tabs : []).forEach(function (item) {
							const pageId = item && typeof item.pageId === "string" ? item.pageId : "";
							if (!isTavernWorkbenchPageId(pageId) || pageId === "dsh-tavern:virtual-skills" || seen[pageId] || seenAcrossZones[pageId]) return;
							seen[pageId] = true;
							seenAcrossZones[pageId] = true;
							tabs.push({ pageId: pageId, meta: item.meta && typeof item.meta === "object" ? item.meta : null, title: typeof item.title === "string" ? item.title : "" });
						});
						base.zones[zoneId].tabs = tabs;
						base.zones[zoneId].activePageId = typeof source.activePageId === "string" && tabs.some(function (tab) { return tab.pageId === source.activePageId; }) ? source.activePageId : null;
					});
				} catch (_) {}
				return base;
			}
			class TavernWorkbenchErrorBoundary extends React.Component {
				constructor(props) {
					super(props);
					this.state = { error: null };
				}
				static getDerivedStateFromError(error) {
					return { error: error };
				}
				render() {
					if (this.state.error) {
						return React.createElement("div", { className: "dsh-tavern-wb-missing" },
							React.createElement("b", null, "页面加载失败"),
							React.createElement("span", null, String(this.state.error && this.state.error.message || this.state.error || "")),
							React.createElement("button", { type: "button", className: "dsh-tavern-btn tui-btn", onClick: () => this.setState({ error: null }) }, "重试"));
					}
					return this.props.children;
				}
			}
			function findVisibleCompactStrip() {
				let list = [];
				try { list = document.querySelectorAll("[data-dockkit-compact-host] [data-dockkit-strip]"); } catch (_) { list = []; }
				for (let i = 0; i < list.length; i++) {
					const rect = list[i].getBoundingClientRect();
					if (rect.width > 0 && rect.height > 0) return list[i];
				}
				return null;
			}
			function useDockkitStripReserve() {
				const [reserve, setReserve] = React.useState(0);
				React.useEffect(function () {
					let frame = 0;
					let observed = null;
					let observer = null;
					function measure() {
						const strip = findVisibleCompactStrip();
						const next = strip ? Math.ceil(strip.getBoundingClientRect().width) + 16 : 0;
						setReserve(function (prev) { return prev === next ? prev : next; });
					}
					function schedule() {
						if (frame) return;
						frame = window.requestAnimationFrame(function () { frame = 0; measure(); });
					}
					function wireObserver() {
						const strip = findVisibleCompactStrip();
						if (!strip || strip === observed || typeof ResizeObserver !== "function") return;
						if (observer) observer.disconnect();
						observed = strip;
						observer = new ResizeObserver(schedule);
						observer.observe(strip);
					}
					measure();
					wireObserver();
					window.addEventListener("resize", schedule);
					const timers = [window.setTimeout(function () { wireObserver(); schedule(); }, 120), window.setTimeout(function () { wireObserver(); schedule(); }, 500)];
					return function () {
						window.removeEventListener("resize", schedule);
						if (observer) observer.disconnect();
						timers.forEach(function (timer) { window.clearTimeout(timer); });
						if (frame) window.cancelAnimationFrame(frame);
					};
				}, []);
				return reserve;
			}
			function TavernCardWorkbenchTab(props) {
				const h = React.createElement;
				const scope = props.scope || {};
				const sessionId = scope.sessionId || "";
				const visible = props.visible !== false;
				const mode = typeof useTavernSessionMode === "function" ? useTavernSessionMode(sessionId) : ((typeof tavernSessionModes !== "undefined" && tavernSessionModes.values && tavernSessionModes.values[sessionId]) || "");
				const [workspace, setWorkspace] = React.useState(function () { return readTavernWorkbenchState(sessionId); });
				const [registryVersion, setRegistryVersion] = React.useState(0);
				const [pickerOpen, setPickerOpen] = React.useState(false);
				const [compact, setCompact] = React.useState(false);
				const [collapsedHomeGroups, toggleHomeGroup] = useTavernWorkbenchCollapsedGroups();
				const [workbenchNotice, setWorkbenchNotice] = React.useState("");
				const stripReserve = useDockkitStripReserve();
				const coarsePointerRef = React.useRef(tavernWorkbenchCoarsePointer());
				const [dockPinned, setDockPinned] = React.useState(readTavernWorkbenchDockPinned);
				const [dockPeek, setDockPeek] = React.useState(false);
				const [tabMenuOpen, setTabMenuOpen] = React.useState(false);
				const dockCloseTimer = React.useRef(null);
				const dockOpenTimer = React.useRef(null);
				const dockAutoOpenedAtRef = React.useRef(0);
				const dockPointerDownAtRef = React.useRef(0);
				const dockHitRef = React.useRef(null);
				const dockBarRef = React.useRef(null);
				const dockSuppressFocusOpenRef = React.useRef(false);
				const rootRef = React.useRef(null);
				const tabStripRef = React.useRef(null);
				const pageRefs = React.useRef(new Map());
				const scrollMemory = React.useRef(new Map());
				const openPageRef = React.useRef(null);

				const svc = ctx.betterSidebar;
				let allDescriptors = [];
				try { if (svc && typeof svc.getTabs === "function") allDescriptors = svc.getTabs() || []; } catch (_) { allDescriptors = []; }
				const descriptorById = {};
				allDescriptors.forEach(function (descriptor) { if (descriptor && typeof descriptor.id === "string") descriptorById[descriptor.id] = descriptor; });

				const pageDefsAll = [];
				const seenPageIds = {};
				TAVERN_WORKBENCH_PAGES.forEach(function (def) {
					if (def.hidden === true) return;
					const hostPageId = def.hostPageId || def.pageId;
					if (!descriptorById[hostPageId]) return;
					if (!tavernWorkbenchTabEnabled(svc, hostPageId)) return;
					seenPageIds[def.pageId] = true;
					seenPageIds[hostPageId] = true;
					pageDefsAll.push(def);
				});
				allDescriptors.forEach(function (descriptor) {
					const id = descriptor && descriptor.id;
					if (typeof id !== "string" || seenPageIds[id] || descriptor.hidden === true || !isTavernWorkbenchPageId(id)) return;
					if (!tavernWorkbenchTabEnabled(svc, id)) return;
					seenPageIds[id] = true;
					const title = typeof descriptor.title === "function" ? descriptor.title() : (descriptor.title || id);
					pageDefsAll.push(tavernWorkbenchDynamicDef(id, title));
				});
				tavernWorkbenchBridgeDefs(ctx, svc, descriptorById).forEach(function (def) {
					if (seenPageIds[def.pageId]) return;
					seenPageIds[def.pageId] = true;
					pageDefsAll.push(def);
				});
				const pageDefs = pageDefsAll.filter(function (def) { return tavernWorkbenchPageAvailable(def, mode); });
				const blockedZoneCounts = { play: 0, card: 0, settings: 0 };
				pageDefsAll.forEach(function (def) {
					if (def.zone && blockedZoneCounts[def.zone] !== undefined && !tavernWorkbenchPageAvailable(def, mode)) blockedZoneCounts[def.zone] += 1;
				});
				const pageDefById = {};
				pageDefsAll.forEach(function (def) { pageDefById[def.pageId] = def; });
				const zonePages = { play: [], card: [], settings: [] };
				pageDefs.forEach(function (def) { if (zonePages[def.zone]) zonePages[def.zone].push(def); });
				const workbenchSelfDisabled = !tavernWorkbenchTabEnabled(svc, "dsh-tavern:workbench");

				function resolvePageDef(pageId) {
					return pageDefById[pageId]
						|| TAVERN_WORKBENCH_PAGE_BY_ID[pageId]
						|| TAVERN_WORKBENCH_INTERNAL_EMBEDDED_PAGES[pageId]
						|| { pageId: pageId, label: String(pageId || "").replace(/^dsh-tavern:/, ""), hint: "酒馆扩展页面", zone: "settings", group: "aux" };
				}

				const defaultZone = isPlayMode(mode) ? "play" : "card";
				const activeZone = workspace.lastZone && TAVERN_WORKBENCH_ZONE_ORDER.indexOf(workspace.lastZone) >= 0 ? workspace.lastZone : defaultZone;
				const currentZoneState = workspace.zones[activeZone] || { tabs: [], activePageId: null };
				const currentZoneTabs = (currentZoneState.tabs || []).filter(function (tab) { return tavernWorkbenchPageAvailable(resolvePageDef(tab.pageId), mode); });
				const activePageId = currentZoneState.activePageId && currentZoneTabs.some(function (tab) { return tab.pageId === currentZoneState.activePageId; }) ? currentZoneState.activePageId : null;
				const activeZoneLabel = TAVERN_WORKBENCH_ZONE_LABELS[activeZone];
				const modeInitRef = React.useRef(false);
				React.useEffect(function () {
					if (!mode || modeInitRef.current) return;
					modeInitRef.current = true;
					if (!isPlayMode(mode) && workspace.lastZone === "play") {
						setWorkspace(function (prev) { return prev.lastZone === "play" ? Object.assign({}, prev, { lastZone: "card" }) : prev; });
					}
				}, [mode]);

				function openPage(pageId, meta) {
					const def = resolvePageDef(pageId);
					if (!def || !def.pageId) return false;
					if (!tavernWorkbenchPageAvailable(def, mode)) {
						setWorkbenchNotice(tavernWorkbenchPlayBlockedText(def));
						setPickerOpen(false);
						return false;
					}
					if (def.bridge === true && def.embed !== true) {
						setPickerOpen(false);
						if (def.unavailableReason) {
							setWorkbenchNotice(def.unavailableReason);
							return false;
						}
						setWorkbenchNotice("");
						Promise.resolve(openTavernWorkbenchBridge(def, ctx, sessionId)).then(function (opened) {
							if (!opened) setWorkbenchNotice("宿主面板暂不可用，可在「设置 → 侧边卡片」确认该入口已启用。");
						});
						return true;
					}
					if (!tavernWorkbenchTabEnabled(svc, def.pageId)) {
						setWorkbenchNotice(tavernWorkbenchDisabledText(def));
						setPickerOpen(false);
						return false;
					}
					setWorkbenchNotice("");
					const zoneId = TAVERN_WORKBENCH_ZONE_ORDER.indexOf(def.zone) >= 0 ? def.zone : "settings";
					setWorkspace(function (prev) {
						const zone = prev.zones[zoneId] || { tabs: [], activePageId: null };
						const index = zone.tabs.findIndex(function (tab) { return tab.pageId === pageId; });
						const incomingMeta = meta && typeof meta === "object" ? meta : null;
						let tabs;
						if (index >= 0) {
							tabs = zone.tabs.slice();
							tabs[index] = Object.assign({}, tabs[index], { meta: Object.assign({}, def.defaultMeta || {}, tabs[index].meta || {}, incomingMeta || {}) });
						} else {
							tabs = zone.tabs.concat([{ pageId: pageId, meta: Object.assign({}, def.defaultMeta || {}, incomingMeta || {}) }]);
						}
						const nextZones = Object.assign({}, prev.zones);
						Object.keys(nextZones).forEach(function (otherZoneId) {
							if (otherZoneId === zoneId) return;
							const other = nextZones[otherZoneId];
							if (!other || !Array.isArray(other.tabs) || !other.tabs.some(function (tab) { return tab.pageId === pageId; })) return;
							const remaining = other.tabs.filter(function (tab) { return tab.pageId !== pageId; });
							nextZones[otherZoneId] = Object.assign({}, other, {
								tabs: remaining,
								activePageId: other.activePageId === pageId ? ((remaining[0] && remaining[0].pageId) || null) : other.activePageId
							});
						});
						nextZones[zoneId] = Object.assign({}, zone, { tabs: tabs, activePageId: pageId });
						return Object.assign({}, prev, { lastZone: zoneId, zones: nextZones });
					});
					setPickerOpen(false);
					return true;
				}
				openPageRef.current = openPage;

				function closeTab(zoneId, pageId) {
					scrollMemory.current.delete(zoneId + ":" + pageId);
					setWorkspace(function (prev) {
						const zone = prev.zones[zoneId];
						if (!zone) return prev;
						const index = zone.tabs.findIndex(function (tab) { return tab.pageId === pageId; });
						if (index < 0) return prev;
						const tabs = zone.tabs.filter(function (tab) { return tab.pageId !== pageId; });
						let active = zone.activePageId;
						if (active === pageId) {
							if (!tabs.length) active = null;
							else active = (tabs[index] || tabs[index - 1]).pageId;
						}
						const nextZones = Object.assign({}, prev.zones);
						nextZones[zoneId] = Object.assign({}, zone, { tabs: tabs, activePageId: active });
						return Object.assign({}, prev, { zones: nextZones });
					});
				}
				const embeddedHostAdapters = React.useRef(new Map());
				function patchEmbeddedHostTab(pageId, patch) {
					if (!patch || typeof patch !== "object") return;
					setWorkspace(function (prev) {
						let changed = false;
						const zones = Object.assign({}, prev.zones);
						Object.keys(zones).forEach(function (zoneId) {
							const zone = zones[zoneId];
							if (!zone || !Array.isArray(zone.tabs) || !zone.tabs.some(function (tab) { return tab.pageId === pageId; })) return;
							const tabs = zone.tabs.map(function (tab) {
								if (tab.pageId !== pageId) return tab;
								changed = true;
								const nextTab = Object.assign({}, tab);
								if (patch.meta && typeof patch.meta === "object") nextTab.meta = Object.assign({}, tab.meta || {}, patch.meta);
								if (typeof patch.title === "string") nextTab.title = patch.title;
								return nextTab;
							});
							zones[zoneId] = Object.assign({}, zone, { tabs: tabs });
						});
						return changed ? Object.assign({}, prev, { zones: zones }) : prev;
					});
				}
				function embeddedHostContext(tab) {
					const pageId = tab.pageId;
					const cached = embeddedHostAdapters.current.get(pageId);
					if (cached) return cached;
					const updateHostTab = function (_hostTabId, patch) { patchEmbeddedHostTab(pageId, patch); };
					const openEmbeddedTab = function (seed, openScope) {
						const type = seed && typeof seed === "object" ? seed.type : "";
						if (TAVERN_WORKBENCH_EMBEDDED_OPEN_TYPES.has(type) && openPageRef.current) {
							const incoming = seed.meta && typeof seed.meta === "object" ? seed.meta : {};
							const meta = Object.assign({}, incoming);
							Object.keys(seed || {}).forEach(function (key) {
								if (key !== "type" && key !== "meta") meta[key] = seed[key];
							});
							try {
								openPageRef.current(type, meta);
								return Promise.resolve(true);
							} catch (error) {
								console.warn("[DSH Tavern] 工作台内打开宿主面板失败", error);
							}
						}
						const real = ctx && ctx.betterSidebar;
						return real && typeof real.openTab === "function"
							? real.openTab(seed, openScope)
							: Promise.resolve(false);
					};
					const sidebarProxy = new Proxy({}, {
						get: function (_target, property) {
							if (property === "updateTab") return updateHostTab;
							if (property === "openTab") return openEmbeddedTab;
							const real = ctx && ctx.betterSidebar;
							const value = real ? real[property] : undefined;
							return typeof value === "function" ? value.bind(real) : value;
						}
					});
					// 不能用 Object.create(ctx) 后覆盖属性：Cordis 的 locale 等服务 getter
					// 依赖原始 context 作为 receiver，派生对象会触发 “without inject”。
					// Proxy 只拦截 betterSidebar/get，其余属性仍以原始 ctx 为 receiver 读取。
					const hostCtx = new Proxy(ctx || {}, {
						get: function (target, property, receiver) {
							if (property === "betterSidebar") return sidebarProxy;
							if (property === "get") {
								return function (name) {
									if (name === "betterSidebar") return sidebarProxy;
									if (target && typeof target.get === "function") return target.get.call(target, name);
									return target ? target[name] : undefined;
								};
							}
							let value;
							try {
								value = Reflect.get(target, property, target);
							} catch (error) {
								// Tavern 主插件未静态 inject 的宿主服务（如 locale），属性 getter
								// 会被 Cordis 拦截；显式 get 可取得运行时服务实例。
								if (
									typeof property === "string" &&
									error && /without inject/i.test(String(error.message || error)) &&
									typeof target.get === "function"
								) {
									value = target.get(property);
								} else {
									throw error;
								}
							}
							return typeof value === "function" ? value.bind(target) : value;
						}
					});
					embeddedHostAdapters.current.set(pageId, hostCtx);
					return hostCtx;
				}
				function clearDockCloseTimer() {
					if (dockCloseTimer.current) { clearTimeout(dockCloseTimer.current); dockCloseTimer.current = null; }
				}
				function clearDockOpenTimer() {
					if (dockOpenTimer.current) { clearTimeout(dockOpenTimer.current); dockOpenTimer.current = null; }
				}
				function clearDockTimers() {
					clearDockOpenTimer();
					clearDockCloseTimer();
				}
				function openDockPeek() {
					if (dockPinned || coarsePointerRef.current) return;
					if (dockSuppressFocusOpenRef.current) return;
					// 鼠标/触摸按下会先触发 focus，随后 click 再切换一次；短时间内的指针 focus 不自动展开，避免首次点击被双重切换收回。
					if (Date.now() - dockPointerDownAtRef.current <= TAVERN_WORKBENCH_DOCK_POINTER_FOCUS_GUARD_MS) return;
					dockAutoOpenedAtRef.current = 0;
					clearDockTimers();
					setDockPeek(true);
				}
				function scheduleDockOpen() {
					if (dockPinned || coarsePointerRef.current) return;
					clearDockCloseTimer();
					if (dockPeek) return;
					clearDockOpenTimer();
					dockOpenTimer.current = setTimeout(function () {
						dockOpenTimer.current = null;
						dockAutoOpenedAtRef.current = Date.now();
						setDockPeek(true);
					}, TAVERN_WORKBENCH_DOCK_HOVER_DELAY_MS);
				}
				function scheduleDockClose() {
					clearDockOpenTimer();
					if (dockPinned || coarsePointerRef.current) return;
					clearDockCloseTimer();
					dockCloseTimer.current = setTimeout(function () { setDockPeek(false); setTabMenuOpen(false); }, 180);
				}
				function cancelScheduledDockOpen() {
					if (!dockPeek) clearDockOpenTimer();
				}
				function handleDockPointerDown() {
					// 点击按下时先撤销悬停/延迟关闭计时，避免松手前定时器触发后与 click 竞争；同时标记指针 focus，防止 focus 与 click 双重切换。
					dockPointerDownAtRef.current = Date.now();
					clearDockTimers();
				}
				function toggleDockPeek() {
					if (dockPinned) return;
					clearDockTimers();
					setTabMenuOpen(false);
					const autoOpenedAt = dockAutoOpenedAtRef.current;
					const isClickRace = Boolean(autoOpenedAt) && Date.now() - autoOpenedAt <= TAVERN_WORKBENCH_DOCK_CLICK_RACE_GUARD_MS;
					dockAutoOpenedAtRef.current = 0;
					setDockPeek(function (value) {
						// 自动展开后的极短时间内发生的点击，通常与“想点开”的点击重合；保留展开态，避免一闪即收。
						if (value && isClickRace) return true;
						return !value;
					});
				}
				function toggleDockPin() {
					clearDockTimers();
					setDockPinned(function (prev) {
						const next = !prev;
						try { window.localStorage.setItem(TAVERN_WORKBENCH_DOCK_PIN_KEY, next ? "1" : "0"); } catch (_) {}
						return next;
					});
					setDockPeek(false);
					setTabMenuOpen(false);
				}
				function closeOtherTabs(zoneId, keepId) {
					setTabMenuOpen(false);
					const zone = workspace.zones[zoneId];
					if (zone && Array.isArray(zone.tabs)) {
						zone.tabs.forEach(function (tab) { if (tab.pageId !== keepId) scrollMemory.current.delete(zoneId + ":" + tab.pageId); });
					}
					setWorkspace(function (prev) {
						const z = prev.zones[zoneId] || { tabs: [], activePageId: null };
						const tabs = (z.tabs || []).filter(function (tab) { return tab.pageId === keepId; });
						const nextZones = Object.assign({}, prev.zones);
						nextZones[zoneId] = Object.assign({}, z, { tabs: tabs, activePageId: keepId });
						return Object.assign({}, prev, { zones: nextZones });
					});
				}
				function closeAllTabs(zoneId) {
					setTabMenuOpen(false);
					const zone = workspace.zones[zoneId];
					if (zone && Array.isArray(zone.tabs)) {
						zone.tabs.forEach(function (tab) { scrollMemory.current.delete(zoneId + ":" + tab.pageId); });
					}
					setWorkspace(function (prev) {
						const z = prev.zones[zoneId] || { tabs: [], activePageId: null };
						const nextZones = Object.assign({}, prev.zones);
						nextZones[zoneId] = Object.assign({}, z, { tabs: [], activePageId: null });
						return Object.assign({}, prev, { zones: nextZones });
					});
				}
				function dockKeyDown(event) {
					if (event.key === "Escape" && !dockPinned && dockPeek) {
						event.stopPropagation();
						clearDockTimers();
						setTabMenuOpen(false);
						setDockPeek(false);
						// 焦点归还到细条会触发 onFocus 自动展开，这里短暂抑制，避免 Esc 无效。
						dockSuppressFocusOpenRef.current = true;
						if (dockBarRef.current && typeof dockBarRef.current.focus === "function") dockBarRef.current.focus();
						window.setTimeout(function () { dockSuppressFocusOpenRef.current = false; }, 0);
					}
				}
				React.useEffect(function () {
					return function () { clearDockTimers(); };
				}, []);
				// 纯悬停展开时焦点可能还在正文输入框，dock 容器自身的 onKeyDown 收不到 Esc；
				// 仅在非固定 peek 打开期间挂捕获监听，关闭后立即移除。
				React.useEffect(function () {
					if (!dockPeek || dockPinned) return undefined;
					function onWindowKeyDown(event) { dockKeyDown(event); }
					window.addEventListener("keydown", onWindowKeyDown, true);
					return function () { window.removeEventListener("keydown", onWindowKeyDown, true); };
				}, [dockPeek, dockPinned]);
				React.useEffect(function () {
					const raf = window.requestAnimationFrame(function () { try { window.dispatchEvent(new Event("resize")); } catch (_) {} });
					return function () { window.cancelAnimationFrame(raf); };
				}, [dockPinned]);
				React.useEffect(function () {
					if (!tabMenuOpen) return undefined;
					function onPointerDown(event) {
						if (dockHitRef.current && !dockHitRef.current.contains(event.target)) setTabMenuOpen(false);
					}
					document.addEventListener("mousedown", onPointerDown, true);
					return function () { document.removeEventListener("mousedown", onPointerDown, true); };
				}, [tabMenuOpen]);
				function setActivePage(zoneId, pageId) {
					setWorkbenchNotice("");
					setWorkspace(function (prev) {
						const zone = prev.zones[zoneId] || { tabs: [], activePageId: null };
						const nextZones = Object.assign({}, prev.zones);
						nextZones[zoneId] = Object.assign({}, zone, { activePageId: pageId });
						return Object.assign({}, prev, { lastZone: zoneId, zones: nextZones });
					});
				}
				function goDockHome() {
					clearDockTimers();
					setActivePage(activeZone, null);
					setTabMenuOpen(false);
					if (!dockPinned) setDockPeek(false);
				}
				function selectZone(zoneId) {
					if (TAVERN_WORKBENCH_ZONE_ORDER.indexOf(zoneId) < 0) return;
					clearDockTimers();
					setWorkbenchNotice("");
					setTabMenuOpen(false);
					if (!dockPinned) setDockPeek(false);
					setWorkspace(function (prev) { return Object.assign({}, prev, { lastZone: zoneId }); });
					setPickerOpen(false);
				}

				function zoneKeyDown(event) {
					const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
					if (keys.indexOf(event.key) < 0) return;
					event.preventDefault();
					const count = TAVERN_WORKBENCH_ZONE_ORDER.length;
					const current = TAVERN_WORKBENCH_ZONE_ORDER.indexOf(activeZone);
					const next = event.key === "Home" ? 0 : event.key === "End" ? count - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + count) % count;
					const id = TAVERN_WORKBENCH_ZONE_ORDER[next];
					selectZone(id);
					const button = event.currentTarget.querySelector('[data-wb-zone="' + id + '"]');
					if (button && typeof button.focus === "function") button.focus();
				}
				function tabStripKeyDown(event) {
					if (!event.target || typeof event.target.getAttribute !== "function" || event.target.getAttribute("role") !== "tab") return;
					const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
					if (keys.indexOf(event.key) < 0) return;
					const tabs = currentZoneTabs;
					if (!tabs.length) return;
					event.preventDefault();
					let current = tabs.findIndex(function (tab) { return tab.pageId === event.target.getAttribute("data-wb-tab"); });
					if (current < 0) current = 0;
					const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
					const nextId = tabs[next].pageId;
					setActivePage(activeZone, nextId);
					const strip = tabStripRef.current;
					const button = strip && strip.querySelector('[data-wb-tab="' + nextId + '"]');
					if (button && typeof button.focus === "function") button.focus();
				}

				React.useEffect(function () {
					if (!sessionId) return;
					const controller = {
						tabId: props.tab && props.tab.id,
						openPage: function (pageId, meta) { if (typeof openPageRef.current === "function") openPageRef.current(pageId, meta); }
					};
					tavernWorkbenchHosts.set(sessionId, controller);
					const pending = tavernWorkbenchPending.get(sessionId);
					if (pending && pending.length) {
						tavernWorkbenchPending.delete(sessionId);
						pending.forEach(function (item) { if (typeof openPageRef.current === "function") openPageRef.current(item.pageId, item.meta); });
					}
					return function () {
						if (tavernWorkbenchHosts.get(sessionId) === controller) tavernWorkbenchHosts.delete(sessionId);
					};
				}, [sessionId, props.tab && props.tab.id]);

				React.useEffect(function () {
					try { window.localStorage.setItem(tavernWorkbenchStorageKey(sessionId), JSON.stringify(workspace)); } catch (_) {}
				}, [workspace, sessionId]);

				React.useEffect(function () {
					const sidebar = ctx.betterSidebar;
					if (!sidebar) return;
					const bump = function () { setRegistryVersion(function (value) { return value + 1; }); };
					const unsubs = [];
					try { if (typeof sidebar.subscribe === "function") unsubs.push(sidebar.subscribe(bump)); } catch (_) {}
					try { if (typeof sidebar.subscribeState === "function") unsubs.push(sidebar.subscribeState(bump)); } catch (_) {}
					return function () { unsubs.forEach(function (fn) { try { if (typeof fn === "function") fn(); } catch (_) {} }); };
				}, []);

				// 侧边卡片设置里关掉某个页面后，工作台自己的页签状态也要跟着收口：
				// 页面已不在「已注册且启用」清单里就把它从分区页签中移除，
				// 否则关掉的页面会以旧页签的形式继续留在工作台里。
				React.useEffect(function () {
					if (!sessionId) return;
					const live = {};
					pageDefsAll.forEach(function (def) { live[def.pageId] = true; });
					setWorkspace(function (prev) {
						let changed = false;
						const nextZones = {};
						TAVERN_WORKBENCH_ZONE_ORDER.forEach(function (zoneId) {
							const zone = prev.zones[zoneId] || { tabs: [], activePageId: null };
							const tabs = zone.tabs || [];
							const kept = tabs.filter(function (tab) { return live[tab.pageId]; });
							if (kept.length === tabs.length) { nextZones[zoneId] = zone; return; }
							changed = true;
							const active = kept.some(function (tab) { return tab.pageId === zone.activePageId; }) ? zone.activePageId : (kept.length ? kept[0].pageId : null);
							nextZones[zoneId] = Object.assign({}, zone, { tabs: kept, activePageId: active });
						});
						return changed ? Object.assign({}, prev, { zones: nextZones }) : prev;
					});
				}, [sessionId, registryVersion]);

				React.useEffect(function () {
					const node = rootRef.current;
					if (!node || typeof ResizeObserver !== "function") return;
					const observer = new ResizeObserver(function (entries) {
						const width = entries[0] && entries[0].contentRect ? entries[0].contentRect.width : 0;
						setCompact(width > 0 && width < 340);
					});
					observer.observe(node);
					return function () { observer.disconnect(); };
				}, []);

				React.useEffect(function () {
					const root = rootRef.current;
					if (!root || typeof root.addEventListener !== "function") return;
					function onCapturedScroll(event) {
						const target = event.target;
						if (!target || typeof target.closest !== "function") return;
						const pageEl = target.matches && target.matches("[data-wb-page]") ? target : target.closest("[data-wb-page]");
						if (!pageEl) return;
						const zoneId = pageEl.getAttribute("data-wb-zone");
						const pageId = pageEl.getAttribute("data-wb-page");
						if (!zoneId || !pageId) return;
						const key = zoneId + ":" + pageId;
						let memory = scrollMemory.current.get(key);
						if (!memory) { memory = new Map(); scrollMemory.current.set(key, memory); }
						memory.set(target, target.scrollTop);
					}
					root.addEventListener("scroll", onCapturedScroll, true);
					return function () { root.removeEventListener("scroll", onCapturedScroll, true); };
				}, []);

				React.useEffect(function () {
					if (!visible || activePageId === null) return;
					const key = activeZone + ":" + activePageId;
					const node = pageRefs.current.get(key);
					if (!node) return;
					const raf = window.requestAnimationFrame(function () {
						const memory = scrollMemory.current.get(key);
						if (memory) memory.forEach(function (top, element) {
							if (!element || !element.isConnected) return;
							try { if (Math.abs(element.scrollTop - top) > 1) element.scrollTop = top; } catch (_) {}
						});
						try { window.dispatchEvent(new Event("resize")); } catch (_) {}
					});
					return function () { window.cancelAnimationFrame(raf); };
				}, [activeZone, activePageId, visible]);

				React.useEffect(function () {
					const strip = tabStripRef.current;
					if (!strip) return;
					const active = strip.querySelector('[data-wb-tab-active="true"]');
					if (!active) return;
					const left = active.offsetLeft;
					const right = left + active.offsetWidth;
					if (left < strip.scrollLeft) strip.scrollLeft = left;
					else if (right > strip.scrollLeft + strip.clientWidth) strip.scrollLeft = right - strip.clientWidth;
				}, [activeZone, activePageId, currentZoneTabs.length]);

				React.useEffect(function () {
					if (!pickerOpen) return;
					function onPointerDown(event) {
						if (rootRef.current && !rootRef.current.contains(event.target)) setPickerOpen(false);
					}
					function onKeyDown(event) {
						if (event.key !== "Escape") return;
						setPickerOpen(false);
						const button = rootRef.current && rootRef.current.querySelector(".dsh-tavern-wb-plus");
						if (button && typeof button.focus === "function") button.focus();
					}
					document.addEventListener("mousedown", onPointerDown, true);
					document.addEventListener("keydown", onKeyDown);
					return function () {
						document.removeEventListener("mousedown", onPointerDown, true);
						document.removeEventListener("keydown", onKeyDown);
					};
				}, [pickerOpen]);

				function renderZoneCards(zoneId) {
					const pages = zonePages[zoneId] || [];
					const blocked = blockedZoneCounts[zoneId] || 0;
					const modeHint = blocked > 0 ? h("div", { className: "dsh-tavern-wb-modehint", role: "note" },
						"当前为卡片工作台，酒馆状态、本局设置等 " + blocked + " 个页面需要游玩上下文；切换到游玩模式后可使用。") : null;
					if (!pages.length) return h("div", { className: "dsh-tavern-wb-homeview" }, modeHint, h("div", { className: "dsh-tavern-wb-empty" }, blocked > 0 ? "当前分区没有可在卡片工作台使用的页面。" : "当前分区暂无可用页面。可在插件里启用对应功能后重试。"));
					const homeGroups = tavernWorkbenchGroupHomePages(zoneId, pages);
					function renderGroup(group) {
						if (!group.items.length) return null;
						const collapseKey = zoneId + ":" + group.id;
						const isCollapsed = tavernWorkbenchIsGroupCollapsed(collapsedHomeGroups, zoneId, group);
						return h("section", { className: "dsh-tavern-wb-group" + (isCollapsed ? " is-collapsed" : ""), key: group.id },
							h("button", {
								type: "button",
								className: "dsh-tavern-wb-group-toggle",
								"aria-expanded": isCollapsed ? "false" : "true",
								onClick: function () { toggleHomeGroup(collapseKey, isCollapsed); }
							},
								h("span", { className: "dsh-tavern-wb-group-name" }, group.label),
								h("span", { className: "dsh-tavern-wb-group-meta" },
									h("span", null, group.items.length + " 项"),
									h("span", { className: "dsh-tavern-wb-group-chevron", "aria-hidden": "true" }))),
							isCollapsed ? null : h("div", { className: "dsh-tavern-wb-cards" },
								group.items.map(function (item) {
									const page = item.page;
									return h("button", { key: page.pageId, type: "button", className: "dsh-tavern-wb-card" + (page.bridge ? " is-bridge" : "") + (page.unavailableReason ? " is-unavailable" : ""), "data-wb-page-open": page.pageId, "data-wb-bridge": page.bridge ? page.bridgeKind || "host" : undefined, "aria-disabled": page.unavailableReason ? "true" : undefined, onClick: function () { openPage(page.pageId, page.defaultMeta || null); } },
										h("span", { className: "dsh-tavern-wb-card-mark", "aria-hidden": "true" }, String(item.order).padStart(2, "0")),
										h("span", { className: "dsh-tavern-wb-card-copy" }, h("b", null, page.label), h("small", null, page.hint)));
								})));
					}
					return h("div", { className: "dsh-tavern-wb-homeview" },
						modeHint,
						homeGroups.map(renderGroup));
				}

				const pageNodes = [];
				TAVERN_WORKBENCH_ZONE_ORDER.forEach(function (zoneId) {
					const zone = workspace.zones[zoneId];
					if (!zone || !Array.isArray(zone.tabs)) return;
					zone.tabs.forEach(function (tab) {
						const def = resolvePageDef(tab.pageId);
						const hostPageId = def.hostPageId || tab.pageId;
						const effectiveMeta = tab.meta && typeof tab.meta === "object" ? tab.meta : (def.defaultMeta || null);
						if (!tavernWorkbenchTabEnabled(svc, hostPageId)) return;
						if (!tavernWorkbenchPageAvailable(def, mode)) return;
						const key = zoneId + ":" + tab.pageId;
						const isActive = zoneId === activeZone && tab.pageId === activePageId;
						const descriptor = descriptorById[hostPageId] || (svc && typeof svc.getTab === "function" ? svc.getTab(hostPageId) : null);
						let content;
						if (descriptor && typeof descriptor.component === "function") {
							const embedded = def.embed === true;
							const componentCtx = embedded ? embeddedHostContext(tab) : ctx;
							const virtualTab = Object.assign(
								{},
								effectiveMeta && typeof effectiveMeta === "object" ? effectiveMeta : null,
								{
									id: "dsh-tavern:workbench-tab:" + tab.pageId,
									type: hostPageId,
									title: tab.title || def.label,
									meta: effectiveMeta
								}
							);
							const hostProps = {
								ctx: componentCtx,
								scope: scope,
								tab: virtualTab,
								visible: visible && isActive,
								store: props.store
							};
							if (embedded && hostPageId === "subagent") {
								hostProps.onSubagentJump = function (childSessionId) {
									if (!childSessionId) return;
									window.dispatchEvent(new CustomEvent("dsh-tavern:open-session", { detail: { sessionId: childSessionId } }));
								};
							}
							if (embedded && hostPageId === "git") {
								hostProps.onOpenDiff = function (diffSeed) {
									// ChangesTab 回传的是 diffTabOf() 生成的完整 tab（真正的
									// SidebarDiffRef 在其 .diff 字段）。统一走 openTab 适配层，
									// 避免把整个 tab 当成 diff ref 后出现 undefined 标题/空 Diff。
									const seed = diffSeed && diffSeed.type === "diff"
										? diffSeed
										: { type: "diff", diff: diffSeed };
									componentCtx.betterSidebar.openTab(seed, { sessionId: scope && scope.sessionId });
								};
							}
							content = h(TavernWorkbenchErrorBoundary, { key: "boundary:" + key },
								h(descriptor.component, Object.assign({}, props, hostProps)));
						} else {
							content = h("div", { className: "dsh-tavern-wb-missing" },
								h("b", null, def.label + " 暂不可用"),
								h("span", null, "对应功能页尚未注册或已被停用。"));
						}
						const tuiMigrated = tab.pageId === "dsh-tavern:conversation-settings" || tab.pageId === "dsh-tavern:presets" || tab.pageId === "dsh-tavern:system-prompt-center" || tab.pageId === "dsh-tavern:transfer" || tab.pageId === "dsh-tavern:regex-library" || tab.pageId === "dsh-tavern:card-persona-center";
						pageNodes.push(h("div", {
							key: key,
							hidden: !isActive,
							ref: function (node) { const map = pageRefs.current; if (node) map.set(key, node); else map.delete(key); },
							className: "dsh-tavern-wb-page" + (tuiMigrated ? " tui-page tui-page--embedded" : "") + (def.embed === true ? " is-host-embedded" : ""),
							"data-wb-zone": zoneId,
							"data-wb-page": tab.pageId,
							role: "tabpanel",
							"aria-label": def.label
						}, content));
					});
				});

				const pickerItems = zonePages[activeZone] || [];
				const dockCount = currentZoneTabs.length;
				const dockCurrentLabel = activePageId
					? resolvePageDef(activePageId).label
					: (dockCount ? "已开页签" : "");
				const dockHasSwitcher = Boolean(activePageId || dockCount);
				const dockZoneClass = "dsh-tavern-wb-tabzone is-" + (dockPinned ? "pinned" : "auto") + (dockPeek ? " is-peek" : "");
				function renderPinButton() {
					return h("button", {
						type: "button",
						className: "dsh-tavern-wb-iconbtn dsh-tavern-wb-pin" + (dockPinned ? " is-on" : ""),
						"aria-pressed": dockPinned ? "true" : "false",
						"aria-label": dockPinned ? "取消固定页签栏" : "固定页签栏",
						title: dockPinned ? "自动隐藏页签栏" : "固定页签栏",
						onClick: function (event) { event.stopPropagation(); toggleDockPin(); }
					}, h("svg", { viewBox: "0 0 24 24", width: "15", height: "15", fill: "none", stroke: "currentColor", strokeWidth: "2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
						h("path", { d: "M12 17v5" }),
						h("path", { d: "M9 10.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24V16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V7a1 1 0 0 1 1-1 2 2 0 0 0 0-4H8a2 2 0 0 0 0 4 1 1 0 0 1 1 1z" })));
				}
				function renderHomeButton(variant) {
					const className = variant === "dock" ? "dsh-tavern-wb-dock-home" : "dsh-tavern-wb-home";
					const isHome = activePageId === null;
					return h("button", {
						type: "button",
						className: className + (isHome ? " is-active" : ""),
						"aria-label": "回到" + activeZoneLabel + "首页",
						"aria-current": isHome ? "page" : undefined,
						title: activeZoneLabel + "首页",
						onClick: goDockHome,
						onMouseEnter: scheduleDockClose,
						onFocus: scheduleDockClose
					}, "首页");
				}
				const dockBarNode = !dockPinned ? h("div", { className: "dsh-tavern-wb-dockbar" },
					renderHomeButton("dock"),
					dockHasSwitcher ? h("button", {
						ref: dockBarRef,
						type: "button",
						className: "dsh-tavern-wb-dock-main",
						"aria-expanded": dockPeek ? "true" : "false",
						"aria-controls": "dsh-tavern-wb-tabrow",
						onClick: toggleDockPeek,
						onPointerDown: handleDockPointerDown,
						onMouseEnter: scheduleDockOpen,
						onMouseLeave: cancelScheduledDockOpen,
						onFocus: openDockPeek
					},
						h("span", { className: "dsh-tavern-wb-dock-label" }, dockCurrentLabel),
						dockCount > 0 ? h("span", { className: "dsh-tavern-wb-dock-count" }, String(dockCount)) : null,
						h("span", { className: "dsh-tavern-wb-dock-caret", "aria-hidden": "true" }, "▾")) : null,
					renderPinButton()) : null;
				const dockTrailingPin = dockPinned ? renderPinButton() : null;
				const dockScrimNode = (!dockPinned && dockPeek && coarsePointerRef.current)
					? h("button", { type: "button", className: "dsh-tavern-wb-scrim", "aria-label": "关闭页签列表", onClick: function () { clearDockTimers(); setDockPeek(false); } })
					: null;
				return h("div", { className: "dsh-tavern-workbench dsh-tavern-workspace", ref: rootRef, "data-active-zone": activeZone, "data-compact": compact ? "true" : "false" },
					h("div", { className: "dsh-tavern-wb-zonebar", style: stripReserve ? { paddingRight: stripReserve + "px" } : undefined },
						h("div", { className: "dsh-tavern-wb-zonegroup", role: "tablist", "aria-label": "右侧栏功能分区", onKeyDown: zoneKeyDown, style: { display: "flex", flex: "1 1 auto", minWidth: "0", gap: "4px" } },
							TAVERN_WORKBENCH_ZONE_ORDER.map(function (zoneId) {
								const selected = zoneId === activeZone;
								return h("button", {
									key: zoneId,
									type: "button",
									role: "tab",
									"aria-selected": selected ? "true" : "false",
									tabIndex: selected ? 0 : -1,
									"data-wb-zone": zoneId,
									className: "dsh-tavern-wb-zone" + (selected ? " is-active" : ""),
									title: TAVERN_WORKBENCH_ZONE_LABELS[zoneId],
									onClick: function () { selectZone(zoneId); }
								}, TAVERN_WORKBENCH_ZONE_LABELS[zoneId]);
							})
						),
						h("button", {
							type: "button",
							className: "dsh-ob-replay-btn dsh-ob-replay-zone",
							"aria-label": "重看新手引导",
							title: "重看新手引导",
							onClick: function () {
								try {
									var guide = globalThis.__dshTavernOnboarding;
									if (guide && typeof guide.start === "function") guide.start();
									else if (typeof globalThis.__dshTavernStartOnboarding === "function") globalThis.__dshTavernStartOnboarding();
								} catch (_) { /* 引导模块未就绪时不影响工作台 */ }
							}
						}, "引导")
					),
					h("div", {
						className: dockZoneClass,
						ref: dockHitRef,
						onMouseLeave: scheduleDockClose,
						onBlurCapture: scheduleDockClose,
						onKeyDown: dockKeyDown
					},
						dockBarNode,
						h("div", {
							id: "dsh-tavern-wb-tabrow",
							className: "dsh-tavern-wb-tabrow",
							onMouseEnter: openDockPeek,
							onFocusCapture: openDockPeek
						},
						dockPinned ? renderHomeButton("tab") : null,
						h("div", { className: "dsh-tavern-wb-tabstrip", ref: tabStripRef, role: "tablist", "aria-label": activeZoneLabel + "页签", onKeyDown: tabStripKeyDown },
							currentZoneTabs.map(function (tab) {
								const def = resolvePageDef(tab.pageId);
								const selected = activePageId === tab.pageId;
								return h("div", { key: tab.pageId, className: "dsh-tavern-wb-chip" + (selected ? " is-active" : ""), "data-wb-tab-active": selected ? "true" : "false" },
									h("button", {
										type: "button",
										role: "tab",
										"aria-selected": selected ? "true" : "false",
										tabIndex: selected ? 0 : -1,
										className: "dsh-tavern-wb-chip-main",
										"data-wb-tab": tab.pageId,
										title: def.label,
										onClick: function () { setActivePage(activeZone, tab.pageId); }
									}, def.label),
									h("button", {
										type: "button",
										tabIndex: selected ? 0 : -1,
										className: "dsh-tavern-wb-chip-close",
										"aria-label": "关闭" + def.label,
										title: "关闭页签",
										onClick: function (event) { event.stopPropagation(); closeTab(activeZone, tab.pageId); }
									}, "×"));
							})),
						h("div", { className: "dsh-tavern-wb-tab-trailing" },
							currentZoneTabs.length > 1 ? h("button", {
								type: "button",
								className: "dsh-tavern-wb-clear-all",
								"aria-label": "清空当前分区页签",
								title: "清空当前分区页签",
								onClick: function (event) { event.stopPropagation(); closeAllTabs(activeZone); }
							}, "清空") : null,
							h("button", {
								type: "button",
								className: "dsh-tavern-wb-plus",
								"aria-label": "打开" + activeZoneLabel + "页面",
								"aria-haspopup": "menu",
								"aria-expanded": pickerOpen ? "true" : "false",
								title: "打开" + activeZoneLabel + "页面",
								onClick: function () { setPickerOpen(function (value) { return !value; }); }
							}, "＋"),
							dockTrailingPin),
						pickerOpen ? h("div", { className: "dsh-tavern-wb-picker", role: "menu", "aria-label": activeZoneLabel + "功能入口" },
							pickerItems.length ? pickerItems.map(function (page) {
								return h("button", { key: page.pageId, type: "button", role: "menuitem", className: "dsh-tavern-wb-picker-item", "data-wb-picker-page": page.pageId, onClick: function () { openPage(page.pageId, page.defaultMeta || null); } },
									h("b", null, page.label), h("small", null, page.hint));
							}) : h("div", { className: "dsh-tavern-wb-picker-empty" }, (blockedZoneCounts[activeZone] || 0) > 0 ? "本区页面需要游玩上下文，切换到游玩模式后可用。" : "本区暂无可用页面")) : null)
					),
					dockScrimNode,
					h("div", { className: "dsh-tavern-wb-body" },
						workbenchSelfDisabled ? h("div", { className: "dsh-tavern-wb-notice", role: "status" },
							h("span", null, "「工作台」已在「设置 → 侧边卡片 → 侧边栏内容」中关闭；当前页仍可查看，重新启用后才能从侧栏再次打开。")) : null,
						workbenchNotice ? h("div", { className: "dsh-tavern-wb-notice", role: "alert" },
							h("span", null, workbenchNotice),
							h("button", { type: "button", className: "dsh-tavern-wb-notice-close", "aria-label": "关闭提示", onClick: function () { setWorkbenchNotice(""); } }, "×")) : null,
						activePageId === null ? renderZoneCards(activeZone) : null,
						pageNodes),
						null);
			}
			function TavernWorkbenchStartPage(props) {
					const h = React.createElement;
					const ctx = props.ctx;
					const tab = props.tab || {};
					const entries = Array.isArray(props.entries) ? props.entries.filter(Boolean) : [];
					let sessionId = "";
					try { sessionId = ctx && ctx.betterSidebar && typeof ctx.betterSidebar.getSnapshot === "function" ? (ctx.betterSidebar.getSnapshot() || {}).sessionId || "" : ""; } catch (_) {}
					const mode = typeof useTavernSessionMode === "function" ? useTavernSessionMode(sessionId) : "";
					const [, bumpRegistryRender] = React.useReducer(function (value) { return value + 1; }, 0);
					React.useEffect(function () {
						const sidebar = ctx && ctx.betterSidebar;
						if (!sidebar) return;
						const unsubs = [];
						try { if (typeof sidebar.subscribe === "function") unsubs.push(sidebar.subscribe(bumpRegistryRender)); } catch (_) {}
						try { if (typeof sidebar.subscribeState === "function") unsubs.push(sidebar.subscribeState(bumpRegistryRender)); } catch (_) {}
						return function () { unsubs.forEach(function (fn) { try { if (typeof fn === "function") fn(); } catch (_) {} }); };
					}, [ctx]);
					const [zone, setZone] = React.useState(function () { return isPlayMode(mode) ? "play" : "card"; });
					const stripReserve = useDockkitStripReserve();
					const [notice, setNotice] = React.useState("");
					const [collapsedHomeGroups, toggleHomeGroup] = useTavernWorkbenchCollapsedGroups();
					const pickedZone = React.useRef(false);
					React.useEffect(function () {
						if (!pickedZone.current && mode) setZone(isPlayMode(mode) ? "play" : "card");
					}, [mode]);
					const entryById = {};
					entries.forEach(function (entry) { if (entry && typeof entry.id === "string") entryById[entry.id] = entry; });
					function canRenderTavernPage(id) {
						if (!tavernWorkbenchTabEnabled(ctx && ctx.betterSidebar, id)) return false;
						try { return Boolean(ctx && ctx.betterSidebar && typeof ctx.betterSidebar.getTab === "function" && ctx.betterSidebar.getTab(id)); } catch (_) { return false; }
					}
					const pageDefsAll = [];
					TAVERN_WORKBENCH_PAGES.forEach(function (def) { if (!def.hidden && entryById[def.pageId] && canRenderTavernPage(def.pageId)) pageDefsAll.push(def); });
					entries.forEach(function (entry) {
						const id = entry && entry.id;
						if (typeof id !== "string" || !isTavernWorkbenchPageId(id) || TAVERN_WORKBENCH_PAGE_BY_ID[id] || !canRenderTavernPage(id)) return;
						pageDefsAll.push(tavernWorkbenchDynamicDef(id, entry.label || entry.title || ""));
					});
					tavernWorkbenchBridgeDefs(ctx, ctx && ctx.betterSidebar, null).forEach(function (def) {
						if (!pageDefsAll.some(function (existing) { return existing.pageId === def.pageId; })) pageDefsAll.push(def);
					});
					const pageDefs = pageDefsAll.filter(function (def) { return tavernWorkbenchPageAvailable(def, mode); });
					const blockedZoneCounts = { play: 0, card: 0, settings: 0 };
					pageDefsAll.forEach(function (def) {
						if (def.zone && blockedZoneCounts[def.zone] !== undefined && !tavernWorkbenchPageAvailable(def, mode)) blockedZoneCounts[def.zone] += 1;
					});
					const zonePages = { play: [], card: [], settings: [] };
					pageDefs.forEach(function (def) { if (zonePages[def.zone]) zonePages[def.zone].push(def); });
					const bridgePageIds = {};
					pageDefsAll.forEach(function (def) { if (def.bridge === true) bridgePageIds[def.pageId] = true; });
					const hostEntries = entries.filter(function (entry) {
						if (!entry || typeof entry.id !== "string" || entry.id === "dsh-tavern:workbench" || bridgePageIds[entry.id]) return false;
						if (!tavernWorkbenchTabEnabled(ctx && ctx.betterSidebar, entry.id)) return false;
						return !isTavernWorkbenchPageId(entry.id) || !canRenderTavernPage(entry.id);
					});
					const activeZone = TAVERN_WORKBENCH_ZONE_ORDER.indexOf(zone) >= 0 ? zone : "card";
					function selectZone(id) {
						if (TAVERN_WORKBENCH_ZONE_ORDER.indexOf(id) < 0) return;
						pickedZone.current = true;
						setZone(id);
						setNotice("");
					}
					function zoneKeyDown(event) {
						const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
						if (keys.indexOf(event.key) < 0) return;
						event.preventDefault();
						const count = TAVERN_WORKBENCH_ZONE_ORDER.length;
						const current = TAVERN_WORKBENCH_ZONE_ORDER.indexOf(activeZone);
						const next = event.key === "Home" ? 0 : event.key === "End" ? count - 1 : (current + (event.key === "ArrowRight" ? 1 : -1) + count) % count;
						const id = TAVERN_WORKBENCH_ZONE_ORDER[next];
						selectZone(id);
						const button = event.currentTarget.querySelector('[data-wb-zone="' + id + '"]');
						if (button && typeof button.focus === "function") button.focus();
					}
					function openTavernPage(pageId, meta) {
						setNotice("");
						const targetDef = TAVERN_WORKBENCH_PAGE_BY_ID[pageId] || pageDefsAll.filter(function (def) { return def.pageId === pageId; })[0] || null;
						if (targetDef && !tavernWorkbenchPageAvailable(targetDef, mode)) {
							setNotice(tavernWorkbenchPlayBlockedText(targetDef));
							return;
						}
						if (targetDef && targetDef.bridge === true) {
							if (targetDef.unavailableReason) {
								setNotice(targetDef.unavailableReason);
								return;
							}
							Promise.resolve(openTavernWorkbenchBridge(targetDef, ctx, sessionId)).then(function (opened) {
								if (opened) {
									try { if (tab.actions && typeof tab.actions.close === "function") tab.actions.close(); } catch (_) {}
								} else {
									setNotice("宿主面板暂不可用，可在「设置 → 侧边卡片」确认该入口已启用。");
								}
							});
							return;
						}
						const initialMeta = meta || (targetDef && targetDef.defaultMeta) || null;
						Promise.resolve(openTavernSidebarTab(ctx, { type: pageId, meta: initialMeta }, { sessionId: sessionId })).then(function (opened) {
							if (opened) {
								try { if (tab.actions && typeof tab.actions.close === "function") tab.actions.close(); } catch (_) {}
							} else {
								setNotice("页面打开失败，请重试。");
							}
						}, function () { setNotice("页面打开失败，请重试。"); });
					}
					function renderZoneCards() {
						const pages = zonePages[activeZone] || [];
						const blocked = blockedZoneCounts[activeZone] || 0;
						const modeHint = blocked > 0 ? h("div", { className: "dsh-tavern-wb-modehint", role: "note" },
							"当前为卡片工作台，酒馆状态、本局设置等 " + blocked + " 个页面需要游玩上下文；切换到游玩模式后可使用。") : null;
						const homeGroups = tavernWorkbenchGroupHomePages(activeZone, pages);
						function renderGroup(group) {
							if (!group.items.length) return null;
							const collapseKey = activeZone + ":" + group.id;
							const isCollapsed = tavernWorkbenchIsGroupCollapsed(collapsedHomeGroups, activeZone, group);
							return h("section", { className: "dsh-tavern-wb-group" + (isCollapsed ? " is-collapsed" : ""), key: group.id },
								h("button", {
									type: "button",
									className: "dsh-tavern-wb-group-toggle",
									"aria-expanded": isCollapsed ? "false" : "true",
									onClick: function () { toggleHomeGroup(collapseKey, isCollapsed); }
								},
									h("span", { className: "dsh-tavern-wb-group-name" }, group.label),
									h("span", { className: "dsh-tavern-wb-group-meta" },
										h("span", null, group.items.length + " 项"),
										h("span", { className: "dsh-tavern-wb-group-chevron", "aria-hidden": "true" }))),
								isCollapsed ? null : h("div", { className: "dsh-tavern-wb-cards" },
									group.items.map(function (item) {
										const page = item.page;
										return h("button", { key: page.pageId, type: "button", className: "dsh-tavern-wb-card" + (page.bridge ? " is-bridge" : "") + (page.unavailableReason ? " is-unavailable" : ""), "data-wb-page-open": page.pageId, "data-wb-bridge": page.bridge ? page.bridgeKind || "host" : undefined, "aria-disabled": page.unavailableReason ? "true" : undefined, title: page.label, onClick: function () { openTavernPage(page.pageId, page.defaultMeta || null); } },
											h("span", { className: "dsh-tavern-wb-card-mark", "aria-hidden": "true" }, String(item.order).padStart(2, "0")),
											h("span", { className: "dsh-tavern-wb-card-copy" }, h("b", null, page.label), h("small", null, page.hint)));
									})));
						}
						return h("div", { className: "dsh-tavern-wb-homeview" },
							modeHint,
							pages.length ? homeGroups.map(renderGroup) : h("div", { className: "dsh-tavern-wb-empty" }, blocked > 0 ? "当前分区没有可在卡片工作台使用的页面。" : "当前分区暂无可用页面。可在插件里启用对应功能后重试。"));
					}
					return h("div", { className: "dsh-tavern-workbench dsh-tavern-workspace dsh-tavern-wb-guide", "data-active-zone": activeZone },
						h("div", { className: "dsh-tavern-wb-zonebar", style: stripReserve ? { paddingRight: stripReserve + "px" } : undefined },
							h("div", { className: "dsh-tavern-wb-zonegroup", role: "tablist", "aria-label": "右侧栏功能分区", onKeyDown: zoneKeyDown, style: { display: "flex", flex: "1 1 auto", minWidth: "0", gap: "4px" } },
								TAVERN_WORKBENCH_ZONE_ORDER.map(function (zoneId) {
									const selected = zoneId === activeZone;
									return h("button", {
										key: zoneId,
										type: "button",
										role: "tab",
										"aria-selected": selected ? "true" : "false",
										"aria-label": TAVERN_WORKBENCH_ZONE_LABELS[zoneId],
										tabIndex: selected ? 0 : -1,
										"data-wb-zone": zoneId,
										className: "dsh-tavern-wb-zone" + (selected ? " is-active" : ""),
										title: TAVERN_WORKBENCH_ZONE_LABELS[zoneId],
										onClick: function () { selectZone(zoneId); }
									}, TAVERN_WORKBENCH_ZONE_LABELS[zoneId]);
								})
							),
							h("button", {
								type: "button",
								className: "dsh-ob-replay-btn dsh-ob-replay-zone",
								"aria-label": "重看新手引导",
								title: "重看新手引导",
								onClick: function () {
									try {
										var guide = globalThis.__dshTavernOnboarding;
										if (guide && typeof guide.start === "function") guide.start();
										else if (typeof globalThis.__dshTavernStartOnboarding === "function") globalThis.__dshTavernStartOnboarding();
									} catch (_) { /* 引导模块未就绪时不影响工作台 */ }
								}
							}, "引导")
						),
						h("div", { className: "dsh-tavern-wb-body" },
							notice ? h("div", { className: "dsh-tavern-wb-empty", role: "alert" }, notice) : null,
							renderZoneCards(),
							hostEntries.length ? h("section", { className: "dsh-tavern-wb-group dsh-tavern-wb-hostgroup" },
								h("div", { className: "dsh-tavern-wb-group-title" }, "宿主页面", h("span", null, hostEntries.length + " 项")),
								h("div", { className: "dsh-tavern-wb-hostgrid" },
									hostEntries.map(function (entry) {
										return h("button", { key: entry.id, type: "button", className: "dsh-tavern-wb-hostlink", "data-host-page-open": entry.id, onClick: function () { try { tab.actions.openTab(entry.id, { replaceTab: true }); } catch (_) { setNotice("宿主页面打开失败，请重试。"); } } }, entry.label || entry.id);
									}))) : null), null);
				}
				globalThis.__dshTavernWorkbenchStartPage = TavernWorkbenchStartPage;
				if (ctx.betterSidebar) ctx.effect(() => registerTab(ctx.betterSidebar, { id: "dsh-tavern:workbench", title: "工作台", order: 2, single: true, component: TavernCardWorkbenchTab }), "dsh-tavern: card workbench tab");
			storyGraphPanelFeature.register({ ctx: ctx });
			transferFeature.register({ ctx: ctx });
			ctx.effect(function () {
				reconcileLibraryTabTitles();
				const unsubState = typeof ctx.betterSidebar.subscribeState === "function" ? ctx.betterSidebar.subscribeState(reconcileLibraryTabTitles) : function () {};
				const unsubLocale = typeof subscribeTavernLocale === "function" ? subscribeTavernLocale(reconcileLibraryTabTitles) : function () {};
				return function () {
					try { unsubLocale(); } catch (_) {}
					if (typeof unsubState === "function") unsubState();
				};
			}, "dsh-tavern: reconcile persisted library tab titles");
			ctx.effect(function () {
				function invalidateLiveView(event) { if (tavernDataChangeAffects(event, ["sessions", "cards", "presets", "worldbooks", "scripts"], "live-view")) liveTavernView.invalidate(); }
				window.addEventListener("dsh-tavern-data-changed", invalidateLiveView);
				return function () { window.removeEventListener("dsh-tavern-data-changed", invalidateLiveView); };
			}, "dsh-tavern: live Tavern view invalidation");
			tavernShellFeature.register({ ctx: ctx, slots: slots, appendMention: appendMention, appendDraftBlock: appendDraftBlock, injectTaskPrompt: injectTaskPrompt, cleanWorkspaceDraft: cleanWorkspaceDraft });
		}

		exports.TavernMessageFrame = TavernMessageFrame;
		exports.TavernPersistentStatusRuntime = TavernPersistentStatusRuntime;
		exports.createTavernMessageFrameLifecycle = createTavernMessageFrameLifecycle;
		exports.createTavernScriptExecutionModule = createTavernScriptExecutionModule;
		exports.createTavernScriptSessionOwner = createTavernScriptSessionOwner;
		exports.createTavernSessionRetention = createTavernSessionRetention;
		exports.createRetainedTavernFrames = createRetainedTavernFrames;
		exports.createMvuBundleLoader = createMvuBundleLoader;
		exports.TavernMvuLoadRecovery = TavernMvuLoadRecovery;
		exports.findTavernQuoteRanges = findTavernQuoteRanges;
        exports.installTavernTextColors = installTavernTextColors;
        exports.TavernColoredMarkdown = TavernColoredMarkdown;
        exports.clipReplayCore = clipReplayCore;
        exports.apply = apply;
		exports.createTurnHistoryProjection = createTurnHistoryProjection;
		exports.createTurnErrorControls = createTurnErrorControls;
		exports.createStepFoldControls = createStepFoldControls;
		exports.createSupersededErrorProjection = createSupersededErrorProjection;
		exports.inject = inject;
		exports.buildOpeningPreviewDocument = buildOpeningPreviewDocument;
		exports.buildTavernFrameDocument = buildTavernFrameDocument;
		exports.openingPreviewSelection = openingPreviewSelection;
		exports.tavernReplyReveal = tavernReplyReveal;
		exports.syncTavernSubagentCatalogs = syncTavernSubagentCatalogs;
		exports.syncTavernCardAgentResources = syncTavernCardAgentResources;
		exports.applyTavernVariableReceipt = applyTavernVariableReceipt;
		exports.createTavernHelperTransport = createTavernHelperTransport;
		exports.createTavernInitializationTiming = createTavernInitializationTiming;
		exports.createTavernHelperEventBus = createTavernHelperEventBus;
		exports.buildTavernHelperScriptDocument = buildTavernHelperScriptDocument;
        exports.startTavernHelperFromMessage = startTavernHelperFromMessage;
        exports.createTavernChatDataFacade = createTavernChatDataFacade;
        exports.createTavernHistoryReader = createTavernHistoryReader;
        exports.expandTavernOpeningWindow = expandTavernOpeningWindow;
		exports.createTavernHostStylesheetBridge = createTavernHostStylesheetBridge;
		exports.createTavernPanelRegistry = createTavernPanelRegistry;
		exports.createTavernCardAppPresence = createTavernCardAppPresence;
		exports.createTavernCardAppDock = createTavernCardAppDock;
		exports.installFrameStorageBridge = installFrameStorageBridge;
		exports.createTavernHelperScriptRuntime = createTavernHelperScriptRuntime;
		exports.ensureTavernHostJQuery = ensureTavernHostJQuery;
		exports.installTavernTrustedHostFacade = installTavernTrustedHostFacade;
		exports.ST_VIRTUAL_DOM_CATEGORIES = ST_VIRTUAL_DOM_CATEGORIES;
		exports.ST_VIRTUAL_DOM_SPECS = ST_VIRTUAL_DOM_SPECS;
		exports.ST_VIRTUAL_DOM_SPEC_BY_ID = ST_VIRTUAL_DOM_SPEC_BY_ID;
		exports.ST_TAVERN_EVENTS = ST_TAVERN_EVENTS;
		exports.installStCompatClientHttpLayer = installStCompatClientHttpLayer;
		exports.installStVirtualDomHost = installStVirtualDomHost;
		exports.syncStVirtualDomState = syncStVirtualDomState;
		exports.notifyStVirtualDomNewChat = notifyStVirtualDomNewChat;
		exports.subscribeStExtensionsMenuItems = subscribeStExtensionsMenuItems;
		exports.getStExtensionsMenuItems = getStExtensionsMenuItems;
		exports.uninstallStVirtualDomHost = uninstallStVirtualDomHost;
        exports.loadTavernHelperModule = loadTavernHelperModule;
        exports.installTavernBackgroundModel = installTavernBackgroundModel;
        exports.mountTavernLegacyMessage = mountTavernLegacyMessage;
        exports.mountTavernScriptLayer = mountTavernScriptLayer;
        exports.tavernScriptLayers = tavernScriptLayers;
        window.__dshTavernScriptLayers = function (sessionId, messageId) { return tavernScriptLayers(window.document, sessionId, messageId); };
		exports.releaseTavernHostJQueryHandlers = releaseTavernHostJQueryHandlers;
		exports.tavernScriptRuntimeReady = tavernScriptRuntimeReady;
		exports.clampTavernFrameHeight = clampTavernFrameHeight;
		exports.createTavernHelperContextUpdate = createTavernHelperContextUpdate;
		exports.applyTavernHelperContextUpdate = applyTavernHelperContextUpdate;
		exports.projectionPartsOf = projectionPartsOf;
		exports.createTavernPreviewWindow = createTavernPreviewWindow;
		exports.tavernStoryTurnForDshTurn = tavernStoryTurnForDshTurn;
		exports.tavernMvuReceiptForTurn = tavernMvuReceiptForTurn;
		exports.tavernUserTextForTurn = tavernUserTextForTurn;
		exports.createTavernFrameSlashExecutor = createTavernFrameSlashExecutor;
		exports.installTavernPlayerInputPersistence = installTavernPlayerInputPersistence;
		exports.createWorldBookLibraryRefreshModule = createWorldBookLibraryRefreshModule;
		exports.groupWorldBookEditorEntries = groupWorldBookEditorEntries;
		exports.worldBookLibraryRows = worldBookLibraryRows;
		exports.orderWorldBookLibraryRows = orderWorldBookLibraryRows;
		exports.groupPresetEntriesByPhase = groupPresetEntriesByPhase;
		exports.createCardLibraryRefreshModule = createCardLibraryRefreshModule;
		exports.tavernDataChangeAffects = tavernDataChangeAffects;
		exports.createLiveTavernViewModule = createLiveTavernViewModule;
        exports.createSessionViewReader = createSessionViewReader;
		exports.createSessionCompat = createSessionCompat;
		exports.createTavernRecentSessionRetention = createTavernRecentSessionRetention;
		exports.tavernMainSessionId = tavernMainSessionId;
		exports.sessionListAdapters = sessionListAdapters;
		exports.applyBodyRegenerationResult = applyBodyRegenerationResult;
		exports.createTavernCoordinationEventModule = createTavernCoordinationEventModule;
		exports.createTavernCoordinationConnection = createTavernCoordinationConnection;
		exports.createSessionRefreshController = createSessionRefreshController;
		exports.describeTavernActivity = describeTavernActivity;
		exports.deleteTavernCards = deleteTavernCards;
		exports.deleteTavernChats = deleteTavernChats;
		exports.askTavernCardChatRemoval = askTavernCardChatRemoval;
		exports.removeTavernCardChats = removeTavernCardChats;
		exports.groupTavernHistory = groupTavernHistory;
		exports.orderTavernHistory = orderTavernHistory;
		exports.sortTavernHistoryByActivity = sortTavernHistoryByActivity;
		exports.tavernHistoryStamp = tavernHistoryStamp;
		exports.createPlayWorkspaceResolver = createPlayWorkspaceResolver;
		exports.createSessionListRecoveryModule = createSessionListRecoveryModule;
		exports.createTavernFrameLifecycle = createTavernFrameLifecycle;
		exports.installOpeningHostComposer = installOpeningHostComposer;
        exports.installFrameHostComposer = installFrameHostComposer;
        exports.createTavernComposerWindow = createTavernComposerWindow;
        exports.installTavernModuleBlobScope = installTavernModuleBlobScope;
        exports.parseTavernInlineFragment = parseTavernInlineFragment;
        exports.TavernInlineFragment = TavernInlineFragment;
        exports.bindTavernFontZoom = bindTavernFontZoom;
        exports.tavernProviderRefusalNotice = tavernProviderRefusalNotice;
        exports.tavernModelRefusalNotice = tavernModelRefusalNotice;
        exports.renderTavernProjection = renderTavernProjection;
		exports.latestTavernUserTurn = latestTavernUserTurn;
		exports.createConversationLifecycleModule = createConversationLifecycleModule;
		exports.createConversationHostAdapter = createConversationHostAdapter;
		exports.createConversationPrewarmModule = createConversationPrewarmModule;
        exports.createConversationAttemptStore = createConversationAttemptStore;
		exports.resolveConversationChatBinding = resolveConversationChatBinding;
		exports.createResourcesLibraryFeatureModule = createResourcesLibraryFeatureModule;
		exports.createPresetLibraryFeatureModule = createExternalPresetAndBypassPlanFeatureModule;
		exports.createWorldBookLibraryFeatureModule = createWorldBookLibraryFeatureModule;
		exports.createCardLibraryFeatureModule = createCardLibraryFeatureModule;
		exports.createPlayControlsFeatureModule = createPlayControlsFeatureModule;
		exports.createTavernAssistantRendererFeatureModule = createTavernAssistantRendererFeatureModule;
		exports.createTavernStoryTranscriptDataModule = createTavernStoryTranscriptDataModule;
		exports.createTavernStoryTranscriptFeature = createTavernStoryTranscriptFeature;
		exports.createTavernOptimisticStoryTransitions = createTavernOptimisticStoryTransitions;
		exports.resolveTavernStoryRowTransitions = resolveTavernStoryRowTransitions;
		exports.applyTavernStoryRowOptimisticOverrides = applyTavernStoryRowOptimisticOverrides;
		exports.installTavernStoryExternalHistory = installTavernStoryExternalHistory;
		exports.createTavernShellFeatureModule = createTavernShellFeatureModule;
		exports.createTavernRuntimeGenerationMonitor = createTavernRuntimeGenerationMonitor;
		exports.createPluginLoadingWatchdog = createPluginLoadingWatchdog;
		exports.openSettingsSection = openSettingsSection;
		// @include modules/reply-reveal.js
		// @include modules/assistant-visibility.js
		installTavernAssistantVisibilityPatch(require);
		// @include modules/host-session-patch.js
		// The page's session history only: the server's headless card runtime and the clip-export page have none, and
		// would report the missing patch for the whole profile.
		if (!window.__dshTavernHeadless && window.location?.hostname !== 'clip-export.invalid') installTavernSessionHistoryPatch(require, rpc, liveTavernView.invalidate);
		return module.exports;
	})
});
