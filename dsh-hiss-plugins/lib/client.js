/**
 * The bundle's browser half: one management tab in the Plugins page with a switch per
 * feature, the automatic-initialization settings page, the global-settings sidebar panel,
 * and the workspace-menu project-settings dialog.
 *
 * Hand-written lazy-CJS bundle, no build step: executing this file only registers a factory, and the
 * module body below runs when the client module system materializes the bundle. Only `react` and
 * `react/jsx-runtime` come from the client baseline, so every control is plain markup styled with
 * host theme tokens — a token rename degrades the look, it never blanks the tab.
 *
 * The tab owns no state: it reads the running profile through `pluginManager/listPlugins` and
 * re-reads after every switch, so what the page shows is always what the host holds.
 *
 * @module dsh-hiss-plugins/client
 */
window.__ModuleLoader__.load({
	id: "dsh-hiss-plugins",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		const React = require("react");
		const { jsx, jsxs } = require("react/jsx-runtime");

		/** Dictionary namespace owned by this plugin. */
		const NS = "hissPlugins";
		/** The one package whose rows this tab manages. */
		const PACKAGE_ID = "dsh-hiss-plugins";
		/**
		 * The features this bundle carries, in the order the tab lists them.
		 * Each row is a top-level Loader row, which is what makes its switch addressable at all.
		 */
		const FEATURES = [
			{ key: "project-mcp", moduleName: `${PACKAGE_ID}/project-mcp`, description: "featureProjectMcpDescription" },
			{ key: "gitbash", moduleName: `${PACKAGE_ID}/gitbash`, description: "featureGitbashDescription" },
			{ key: "superpowers", moduleName: `${PACKAGE_ID}/superpowers`, description: "featureSuperpowersDescription" },
			{ key: "ponytail", moduleName: `${PACKAGE_ID}/ponytail`, description: "featurePonytailDescription" },
			{ key: "extend", moduleName: `${PACKAGE_ID}/extend`, description: "featureExtendDescription" },
			{ key: "openspec", moduleName: `${PACKAGE_ID}/openspec`, description: "featureOpenspecDescription" },
		];
		/** The same features keyed by the name a card shows. */
		const FEATURE_BY_KEY = new Map(FEATURES.map((feature) => [feature.key, feature]));
		/** The global panel row and its matching main-panel key. */
		const GLOBAL_PANEL_ID = "hiss-global-settings";
		/** The workspace-menu project-settings dialog overlay. */
		const PROJECT_DIALOG_ID = "hiss-project-settings";

		/** Host theme tokens keep the tab inside the page's look without a stylesheet. */
		const SECTION_STYLE = { display: "flex", flexDirection: "column", gap: "12px", maxWidth: "760px", color: "var(--dsw-alias-label-primary)" };
		const LIST_STYLE = { display: "flex", flexDirection: "column", gap: "10px", margin: 0, padding: 0, listStyle: "none" };
		const CARD_STYLE = { display: "flex", alignItems: "center", gap: "14px", padding: "12px 14px", border: "0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3))", borderRadius: "12px", background: "var(--dsw-alias-settings-card-fill, transparent)" };
		const TEXT_STYLE = { display: "flex", flexDirection: "column", gap: "2px", flex: "1 1 auto", minWidth: 0 };
		const DESCRIPTION_STYLE = { color: "var(--dsw-alias-label-tertiary)", fontSize: "13px", lineHeight: "20px" };
		const SWITCH_STYLE = { display: "inline-flex", alignItems: "center", gap: "6px", color: "var(--dsw-alias-label-tertiary)", fontSize: "13px", whiteSpace: "nowrap" };
		const STATUS_STYLE = { margin: 0, color: "var(--dsw-alias-label-tertiary)", fontSize: "13px", lineHeight: "20px" };
		const FAILURE_STYLE = { display: "flex", alignItems: "center", gap: "10px" };
		const NOTICE_STYLE = { margin: 0, color: "var(--dsw-alias-label-secondary, var(--dsw-alias-label-tertiary))", fontSize: "13px", lineHeight: "20px" };
		/** The bundle settings page heading; the shell owns the navigation label. */
		const SETTINGS_HEADING_STYLE = { margin: 0, fontSize: "16px", fontWeight: 500, lineHeight: "24px" };
		const REASON_STYLE = { color: "var(--dsw-alias-label-tertiary)", fontSize: "12px", lineHeight: "18px", maxWidth: "220px" };
		const BUTTON_STYLE = { border: "0.5px solid var(--dsw-alias-border-l3)", borderRadius: "6px", color: "var(--dsw-alias-label-primary)", font: "inherit", cursor: "pointer", background: "none", padding: "4px 10px" };
		/** Frame-wide click-catcher for dialogs; the mask token follows the active theme. */
		const OVERLAY_STYLE = { position: "fixed", inset: "0", zIndex: 2147483000, display: "flex", alignItems: "center", justifyContent: "center", background: "var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.45))", pointerEvents: "auto" };
		const DIALOG_HEADER_STYLE = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" };
		/** The font the shell uses for controls and prose; explicit so textareas do not fall back to monospace. */
		const RULES_FONT_FAMILY = "var(--dsw-font-family, -apple-system, BlinkMacSystemFont, \"Segoe UI\", \"PingFang SC\", \"Microsoft YaHei\", sans-serif)";
		/** The MCP dialog: overlay, header and one column of servers inside. */
		const MCP_DIALOG_STYLE = { width: "880px", maxWidth: "calc(100vw - 32px)", maxHeight: "calc(100vh - 48px)", overflow: "auto", display: "flex", flexDirection: "column", gap: "14px", padding: "16px", borderRadius: "12px", background: "var(--dsw-alias-bg-layer-2, #1f1f1f)", border: "0.5px solid var(--dsw-alias-border-l3)", color: "var(--dsw-alias-label-primary)", boxShadow: "0 18px 48px rgba(0, 0, 0, 0.28)" };
		/** Two columns: global on the left, the workspace on the right. */
		const MCP_COLUMNS_STYLE = { display: "flex", gap: "16px", alignItems: "flex-start" };
		const MCP_COLUMN_STYLE = { display: "flex", flexDirection: "column", gap: "8px", flex: "1 1 0", minWidth: 0 };
		const MCP_ACTIONS_STYLE = { display: "inline-flex", gap: "8px" };
		const MCP_SECTION_STYLE = { display: "flex", flexDirection: "column", gap: "6px" };
		const MCP_SERVER_STYLE = { display: "flex", flexDirection: "column", gap: "4px", padding: "8px 10px", border: "0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3))", borderRadius: "10px" };
		const MCP_SERVER_HEADER = { display: "flex", alignItems: "center", gap: "10px" };
		const MCP_TOOL_STYLE = { display: "flex", alignItems: "center", gap: "8px", fontSize: "13px", lineHeight: "20px" };
		const MCP_TOOL_NAME_STYLE = { fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", fontSize: "12px", color: "var(--dsw-alias-label-secondary, var(--dsw-alias-label-tertiary))" };
		const MCP_FIELD_STYLE = { display: "flex", flexDirection: "column", gap: "2px" };
		const MCP_INPUT_STYLE = { font: "inherit", fontSize: "13px", padding: "4px 6px", borderRadius: "6px", border: "0.5px solid var(--dsw-alias-border-l3)", background: "transparent", color: "var(--dsw-alias-label-primary)" };
		const MCP_FORM_STYLE = { display: "flex", flexDirection: "column", gap: "8px", paddingTop: "8px", borderTop: "0.5px solid var(--dsw-alias-border-l3)" };
		/** Rules pages: a readable column with one card per scope. */
		const RULES_PAGE_STYLE = { display: "flex", flexDirection: "column", gap: "16px", padding: "calc(var(--dsh-frame-top-clearance, 0px) + 24px) 24px 32px", maxWidth: "860px", boxSizing: "border-box", fontFamily: RULES_FONT_FAMILY, color: "var(--dsw-alias-label-primary)" };
		const RULES_PAGE_HEADING_STYLE = { margin: 0, fontSize: "20px", fontWeight: 600, lineHeight: "28px" };
		const RULES_CARD_STYLE = { display: "flex", flexDirection: "column", gap: "10px", padding: "16px", border: "0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3))", borderRadius: "12px", background: "var(--dsw-alias-bg-layer-1, var(--dsw-alias-settings-card-fill, transparent))" };
		const RULES_CARD_TITLE_STYLE = { fontSize: "15px", fontWeight: 600, lineHeight: "22px", color: "var(--dsw-alias-label-primary)" };
		const RULES_DIALOG_TITLE_STYLE = { fontSize: "16px", fontWeight: 600, lineHeight: "24px" };
		const RULES_PATH_STYLE = { margin: 0, fontFamily: "var(--dsw-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace)", fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-tertiary)", wordBreak: "break-all" };
		const RULES_TEXTAREA_STYLE = { width: "100%", minHeight: "220px", boxSizing: "border-box", resize: "vertical", fontFamily: RULES_FONT_FAMILY, fontSize: "14px", lineHeight: "22px", padding: "10px", borderRadius: "8px", border: "0.5px solid var(--dsw-alias-border-l3)", background: "var(--dsw-alias-bg-base, transparent)", color: "var(--dsw-alias-label-primary)" };
		const PROJECT_DIALOG_STYLE = { width: "720px", maxWidth: "calc(100vw - 32px)", maxHeight: "calc(100vh - 48px)", overflow: "auto", display: "flex", flexDirection: "column", gap: "14px", padding: "18px", borderRadius: "12px", background: "var(--dsw-alias-bg-layer-2, #1f1f1f)", border: "0.5px solid var(--dsw-alias-border-l3)", fontFamily: RULES_FONT_FAMILY, color: "var(--dsw-alias-label-primary)", boxShadow: "0 18px 48px rgba(0, 0, 0, 0.28)" };

		/**
		 * Copy for the management tab; the `locale/*.json` files carry the same entries, where the
		 * `meta` object is the package display text the Plugins page reads.
		 */
		/** Simplified Chinese dictionary, the key source of truth. */
		const zh = {
			loading: "正在读取插件…",
			error: "暂时无法读取插件：{error}",
			retry: "重试",
			empty: "本包没有声明任何插件行。",
			enabledTag: "已启用",
			disabledTag: "已停用",
			toggleAria: "切换 {name}",
			toggleFailed: "切换 {name} 失败：{error}",
			restartRequired: "{name} 的改动将在重启 DSH 后生效。",
			reasonManagementRequired: "该插件由 DSH 自身管理，无法在这个页面切换。",
			reasonUnaddressable: "无法在 profile 中定位该插件的行，请手动修改 cordis.patch.yml。",
			reasonUnknown: "该插件无法在这个页面切换（{code}）。",
			featureProjectMcpDescription: "按会话挂载项目 .mcp.json",
			featureGitbashDescription: "Windows 上的 Git Bash shell",
			featureSuperpowersDescription: "superpowers 技能常驻引导（任何回复前先检查并加载技能）",
			featurePonytailDescription: "ponytail 采纳提示与 /ponytail 等级切换",
			featureExtendDescription: "宿主扩展命令：/init、/fix、/feat",
			featureOpenspecDescription: "OpenSpec：检测宿主 openspec CLI，/openspec 交给模型执行（未安装则提醒）",
			settingsLabel: "dsh-hiss-plugins",
			settingsHeading: "自动初始化",
			settingsIntro: "新会话打开一个还没有对应文件的项目时，在后台执行一次初始化；每个项目只运行一次，只读会话跳过。",
			settingsLoading: "正在读取设置…",
			settingsError: "暂时无法读取设置：{error}",
			settingOpenspecTitle: "自动初始化 OpenSpec",
			settingOpenspecDescription: "项目没有 openspec/ 时运行 openspec init --tools dsh（写入 openspec/ 与 .agents/skills）。",
			settingCodegraphTitle: "自动初始化 CodeGraph",
			settingCodegraphDescription: "项目没有 .codegraph/ 时运行 codegraph init -y（构建索引，可能耗时）。",
			settingToggleAria: "切换 {name}",
			settingSaveFailed: "保存 {name} 失败：{error}",
			globalSettingsLabel: "全局设定",
			globalSettingsHeading: "全局设定",
			globalRulesTitle: "全局规则",
			globalRulesIntro: "这些规则会注入每个会话的系统提示词。保存在插件的规则文件里，不写入 AGENTS.md。",
			projectSettingsMenu: "项目设定",
			projectSettingsHeading: "项目设定",
			projectRulesTitle: "项目规则",
			projectRulesIntro: "这些规则只注入当前项目的会话。保存在插件的规则文件里，不写入 AGENTS.md。",
			rulesStorePath: "保存位置：{path}",
			rulesWorkspace: "工作区：{name}（{path}）",
			rulesLoading: "正在读取规则…",
			rulesLoadFailed: "无法读取规则：{error}",
			rulesSave: "保存",
			rulesSaving: "正在保存…",
			rulesSaveFailed: "保存规则失败：{error}",
			rulesSaved: "已保存。",
			rulesPlaceholder: "写 Markdown 规则…",
			rulesClose: "关闭",
			rulesGlobalSaveAria: "保存全局规则",
			rulesProjectSaveAria: "保存项目规则",
			mcpTitle: "MCP 服务器",
			mcpClose: "关闭",
			mcpLoading: "正在读取 MCP 状态…",
			mcpFailed: "操作失败：{error}",
			mcpGlobal: "全局 MCP",
			mcpLocal: "当前工作区 MCP",
			mcpNoGlobal: "没有全局 MCP 服务器。",
			mcpNoLocal: "这个工作区没有 .mcp.json 服务器。",
			mcpNoTools: "没有工具（未连接，或服务器没有工具）。",
			mcpConnected: "已连接",
			mcpNotConnected: "未连接",
			mcpToolToggle: "开关 {name}",
			mcpServerToggle: "开关服务器 {name}",
			mcpPromote: "注册到全局",
			mcpAddTitle: "新增 MCP 服务器",
			mcpAddName: "名称",
			mcpAddScope: "作用域",
			mcpAddGlobal: "全局（所有会话）",
			mcpAddWorkspace: "当前工作区",
			mcpAddType: "类型",
			mcpAddStdio: "stdio（启动命令）",
			mcpAddHttp: "http（URL）",
			mcpAddCommand: "命令",
			mcpAddArgs: "参数（空格分隔）",
			mcpAddUrl: "URL",
			mcpAddSubmit: "添加",
			mcpRefresh: "刷新",
			mcpAdd: "添加 MCP",
			mcpExpand: "{count} 个工具",
			mcpCollapse: "收起",
			mcpExpandAria: "展开 {name} 的工具",
			mcpCollapseAria: "收起 {name} 的工具",
		};
		/** English dictionary checked against the Chinese key set. */
		const en = {
			loading: "Reading plugins…",
			error: "Plugins are unavailable: {error}",
			retry: "Retry",
			empty: "This bundle declares no plugin rows.",
			enabledTag: "Enabled",
			disabledTag: "Disabled",
			toggleAria: "Toggle {name}",
			toggleFailed: "Switching {name} failed: {error}",
			restartRequired: "The change to {name} takes effect after DSH restarts.",
			reasonManagementRequired: "DSH manages this plugin itself, so it cannot be switched from this page.",
			reasonUnaddressable: "This plugin's row cannot be addressed in the profile; edit cordis.patch.yml by hand.",
			reasonUnknown: "This plugin cannot be switched from this page ({code}).",
			featureProjectMcpDescription: "mounts the project's .mcp.json per session",
			featureGitbashDescription: "Git Bash shell on Windows",
			featureSuperpowersDescription: "always-on superpowers skill mandate",
			featurePonytailDescription: "ponytail adoption hint and /ponytail level switching",
			featureExtendDescription: "host extension commands: /init, /fix and /feat",
			featureOpenspecDescription: "OpenSpec: detects the host openspec CLI, with /openspec and an install reminder",
			settingsLabel: "dsh-hiss-plugins",
			settingsHeading: "Automatic initialization",
			settingsIntro: "Runs one initialization in the background when a new session opens a project without the corresponding files. Each project runs it once; read-only sessions are skipped.",
			settingsLoading: "Reading settings…",
			settingsError: "Settings are unavailable: {error}",
			settingOpenspecTitle: "Initialize OpenSpec automatically",
			settingOpenspecDescription: "Runs openspec init --tools dsh when the project has no openspec/ (writes openspec/ and .agents/skills).",
			settingCodegraphTitle: "Initialize CodeGraph automatically",
			settingCodegraphDescription: "Runs codegraph init -y when the project has no .codegraph/ (builds the index; may take a while).",
			settingToggleAria: "Toggle {name}",
			settingSaveFailed: "Saving {name} failed: {error}",
			globalSettingsLabel: "Global settings",
			globalSettingsHeading: "Global settings",
			globalRulesTitle: "Global rules",
			globalRulesIntro: "These rules are injected into every session's system prompt. They live in the plugin's rules file, not in AGENTS.md.",
			projectSettingsMenu: "Project settings",
			projectSettingsHeading: "Project settings",
			projectRulesTitle: "Project rules",
			projectRulesIntro: "These rules are injected only into sessions in this project. They live in the plugin's rules file, not in AGENTS.md.",
			rulesStorePath: "Stored in {path}",
			rulesWorkspace: "Workspace: {name} ({path})",
			rulesLoading: "Reading rules…",
			rulesLoadFailed: "Rules are unavailable: {error}",
			rulesSave: "Save",
			rulesSaving: "Saving…",
			rulesSaveFailed: "Saving rules failed: {error}",
			rulesSaved: "Saved.",
			rulesPlaceholder: "Write Markdown rules…",
			rulesClose: "Close",
			rulesGlobalSaveAria: "Save global rules",
			rulesProjectSaveAria: "Save project rules",
			mcpTitle: "MCP servers",
			mcpClose: "Close",
			mcpLoading: "Reading MCP state…",
			mcpFailed: "The operation failed: {error}",
			mcpGlobal: "Global MCP",
			mcpLocal: "Workspace MCP",
			mcpNoGlobal: "No global MCP servers.",
			mcpNoLocal: "This workspace declares no .mcp.json servers.",
			mcpNoTools: "No tools (not connected, or the server exposes none).",
			mcpConnected: "Connected",
			mcpNotConnected: "Not connected",
			mcpToolToggle: "Toggle {name}",
			mcpServerToggle: "Toggle server {name}",
			mcpPromote: "Register globally",
			mcpAddTitle: "Add an MCP server",
			mcpAddName: "Name",
			mcpAddScope: "Scope",
			mcpAddGlobal: "Global (every session)",
			mcpAddWorkspace: "This workspace",
			mcpAddType: "Type",
			mcpAddStdio: "stdio (a command)",
			mcpAddHttp: "http (a URL)",
			mcpAddCommand: "Command",
			mcpAddArgs: "Arguments (space separated)",
			mcpAddUrl: "URL",
			mcpAddSubmit: "Add",
			mcpRefresh: "Refresh",
			mcpAdd: "Add MCP",
			mcpExpand: "{count} tools",
			mcpCollapse: "Collapse",
			mcpExpandAria: "Expand the tools of {name}",
			mcpCollapseAria: "Collapse the tools of {name}",
		};

		/** Read one thrown value as text. */
		function messageOf(error) {
			return error instanceof Error ? error.message : String(error);
		}

		/**
		 * The dictionary key a manager refusal code reads as.
		 * @param code - the manager's failure code.
		 * @returns the key that explains it, or undefined for a code the page has no sentence for.
		 */
		function refusalKey(code) {
			if (code === "management-required") return "reasonManagementRequired";
			if (code === "unaddressable") return "reasonUnaddressable";
			return undefined;
		}

		/**
		 * Readable copy for one manager failure: the dictionary's sentence for a code the page
		 * explains, otherwise the code and the manager's own diagnostic.
		 * @param t - page dictionary lookup.
		 * @param code - the manager's failure code, when it named one.
		 * @param message - the manager's diagnostic, when it carried one.
		 * @returns the sentence the page shows.
		 */
		function failureText(t, code, message) {
			const key = refusalKey(code);
			if (key !== undefined) return t(key);
			const diagnostic = message ?? "";
			if (code === undefined || code === "") return diagnostic;
			return diagnostic === "" || diagnostic === code ? code : `${code}: ${diagnostic}`;
		}

		/**
		 * Turn a refused answer into the Error the page shows.
		 * The message is readable copy; the raw code stays on the Error for callers that branch on it.
		 * @param t - page dictionary lookup.
		 * @param code - the manager's failure code, when it named one.
		 * @param message - the manager's diagnostic, when it carried one.
		 * @returns the Error to reject with.
		 */
		function refusalError(t, code, message) {
			const error = new Error(failureText(t, code, message));
			if (code !== undefined) error.code = code;
			return error;
		}

		/**
		 * Why a read-only row cannot move here.
		 * @param t - page dictionary lookup.
		 * @param code - the row's `readOnlyReason`.
		 * @returns the sentence the card shows.
		 */
		function reasonText(t, code) {
			const key = refusalKey(code);
			return key === undefined ? t("reasonUnknown", { code: String(code) }) : t(key);
		}

		/**
		 * Project the manager's roster onto this package's features.
		 * @param entries - rows `pluginManager/listPlugins` reported.
		 * @returns one row per feature this package contributes, in the tab's fixed order, with
		 * readonly rows kept but marked untoggleable.
		 */
		function project(entries) {
			const rows = [];
			for (const feature of FEATURES) {
				const entry = entries.find((item) => item.moduleName === feature.moduleName);
				if (entry === undefined) continue;
				rows.push({
					entryId: entry.entryId,
					key: feature.key,
					enabled: entry.enabled === true,
					toggleable: entry.readOnlyReason === undefined,
					reason: entry.readOnlyReason,
				});
			}
			return rows;
		}

		/**
		 * Render one feature card: its name and one-line copy, its switch, and — for a row the
		 * profile cannot address — the sentence that says why the switch stays out of reach.
		 * @param row - one projected row.
		 * @param view - the tab's lookups, its pending entry and its toggle.
		 * @returns the card element.
		 */
		function featureCard(row, view) {
			const { t, pending, onToggle } = view;
			const reason = row.toggleable ? undefined : reasonText(t, row.reason);
			return jsxs("li", {
				style: CARD_STYLE,
				"data-feature": row.key,
				children: [
					jsxs("span", { style: TEXT_STYLE, children: [
						jsx("strong", { children: row.key }),
						jsx("span", { style: DESCRIPTION_STYLE, children: t(FEATURE_BY_KEY.get(row.key).description) }),
					] }),
					jsx("label", { style: SWITCH_STYLE, children: [
						jsx("input", {
							type: "checkbox",
							checked: row.enabled,
							disabled: !row.toggleable || pending,
							"aria-label": t("toggleAria", { name: row.key }),
							onChange: (event) => {
								onToggle(row, event.currentTarget.checked);
							},
						}),
						jsx("span", { children: row.enabled ? t("enabledTag") : t("disabledTag") }),
					] }),
					reason === undefined ? null : jsx("span", { style: REASON_STYLE, children: reason }),
				],
			}, row.entryId);
		}

		/** The Plugins-page tab: one card per feature row, each with its own switch. */
		function HissPluginsTab(props) {
			const list = props.list;
			const setEnabled = props.setEnabled;
			const t = typeof props.t === "function" ? props.t : (key) => key;
			const [request, setRequest] = React.useState(0);
			const [state, setState] = React.useState({ status: "loading" });
			const [busy, setBusy] = React.useState(null);
			const [notice, setNotice] = React.useState(null);
			React.useEffect(() => {
				let current = true;
				Promise.resolve().then(() => list()).then((rows) => {
					if (current) setState({
						status: "ready",
						rows
					});
				}, (error) => {
					if (current) setState({
						status: "error",
						message: messageOf(error)
					});
				});
				return () => {
					current = false;
				};
			}, [
				list,
				request
			]);
			/** Read the host again: the page keeps no enablement of its own. */
			const refresh = () => {
				setRequest((value) => value + 1);
			};
			/**
			 * Persist one switch through the manager, then re-read the host so the card shows what
			 * the profile now holds — a refused write included.
			 * @param row - the row the switch belongs to.
			 * @param enabled - the switch's new position.
			 * @returns the settled request, for callers that await it.
			 */
			const toggle = (row, enabled) => Promise.resolve().then(() => setEnabled(row.entryId, enabled)).then((application) => {
				if (application === "restart-required") setNotice({
					kind: "restart",
					key: row.key
				});
			}, (error) => {
				setNotice({
					kind: "failure",
					key: row.key,
					message: messageOf(error)
				});
			}).finally(() => {
				setBusy(null);
				refresh();
			});
			const view = {
				t,
				onToggle: toggle
			};
			const noticeText = notice === null ? undefined : notice.kind === "restart" ? t("restartRequired", { name: notice.key }) : t("toggleFailed", {
				name: notice.key,
				error: notice.message
			});
			return jsxs("section", {
				className: "hissPlugins",
				style: SECTION_STYLE,
				"aria-busy": state.status === "loading",
				children: [
					state.status === "loading" ? jsx("p", {
						role: "status",
						style: STATUS_STYLE,
						children: t("loading")
					}) : null,
					state.status === "error" ? jsxs("div", {
						role: "alert",
						style: FAILURE_STYLE,
						children: [jsx("p", {
							style: STATUS_STYLE,
							children: t("error", { error: state.message })
						}), jsx("button", {
							type: "button",
							style: BUTTON_STYLE,
							onClick: refresh,
							children: t("retry")
						})]
					}) : null,
					state.status === "ready" && state.rows.length === 0 ? jsx("p", {
						style: STATUS_STYLE,
						children: t("empty")
					}) : null,
					state.status === "ready" && state.rows.length > 0 ? jsx("ul", {
						style: LIST_STYLE,
						children: state.rows.map((row) => featureCard(row, {
							...view,
							pending: busy === row.entryId
						}))
					}) : null,
					noticeText === undefined ? null : jsx("p", {
						role: "status",
						style: NOTICE_STYLE,
						children: noticeText
					}),
				],
			});
		}

		/** The bundle settings page: the two opt-in automatic initializations. */
		function HissSettingsPage(props) {
			const t = typeof props.t === "function" ? props.t : (key) => key;
			const load = props.load;
			const save = props.save;
			const [state, setState] = React.useState({ status: "loading" });
			const [busy, setBusy] = React.useState(null);
			const [notice, setNotice] = React.useState(null);
			React.useEffect(() => {
				let current = true;
				Promise.resolve().then(() => load()).then((value) => {
					if (current) setState({ status: "ready", value });
				}, (error) => {
					if (current) setState({ status: "error", message: messageOf(error) });
				});
				return () => {
					current = false;
				};
			}, [load]);
			const toggle = (key, value) => {
				setBusy(key);
				Promise.resolve().then(() => save(key, value)).then((next) => {
					setState({ status: "ready", value: next });
					setNotice(null);
				}, (error) => {
					setNotice({ key, message: messageOf(error) });
				}).finally(() => setBusy(null));
			};
			const rows = [
				{ key: "autoInitOpenspec", title: t("settingOpenspecTitle"), description: t("settingOpenspecDescription") },
				{ key: "autoInitCodegraph", title: t("settingCodegraphTitle"), description: t("settingCodegraphDescription") },
			];
			const value = state.status === "ready" ? state.value : undefined;
			return jsxs("section", {
				style: SECTION_STYLE,
				"data-settings": "hiss-plugins",
				"aria-busy": state.status === "loading",
				children: [
					jsx("h2", { style: SETTINGS_HEADING_STYLE, children: t("settingsHeading") }),
					jsx("p", { style: DESCRIPTION_STYLE, children: t("settingsIntro") }),
					state.status === "loading" ? jsx("p", { role: "status", style: STATUS_STYLE, children: t("settingsLoading") }) : null,
					state.status === "error" ? jsx("p", { role: "alert", style: STATUS_STYLE, children: t("settingsError", { error: state.message }) }) : null,
					value === undefined ? null : jsx("ul", {
						style: LIST_STYLE,
						children: rows.map((row) => {
							const enabled = value[row.key] === true;
							return jsxs("li", {
								style: CARD_STYLE,
								"data-setting": row.key,
								children: [
									jsxs("span", { style: TEXT_STYLE, children: [
										jsx("strong", { children: row.title }),
										jsx("span", { style: DESCRIPTION_STYLE, children: row.description }),
									] }),
									jsx("label", { style: SWITCH_STYLE, children: [
										jsx("input", {
											type: "checkbox",
											checked: enabled,
											disabled: busy === row.key,
											"aria-label": t("settingToggleAria", { name: row.title }),
											onChange: (event) => {
												toggle(row.key, event.currentTarget.checked);
											},
										}),
										jsx("span", { children: enabled ? t("enabledTag") : t("disabledTag") }),
									] }),
								],
							}, row.key);
						}),
					}),
					notice === null ? null : jsx("p", { role: "status", style: NOTICE_STYLE, children: t("settingSaveFailed", { name: notice.key, error: notice.message }) }),
				],
			});
		}

		/** One rule editor card shared by the global page and the project dialog. */
		function RulesEditor(props) {
			const { t, title, description, storePath, workspace, value, onChange, onSave, busy, notice, saveAria } = props;
			return jsxs("div", { style: RULES_CARD_STYLE, children: [
				jsxs("div", { style: TEXT_STYLE, children: [
					jsx("strong", { style: RULES_CARD_TITLE_STYLE, children: title }),
					jsx("span", { style: DESCRIPTION_STYLE, children: description }),
				] }),
				workspace === undefined || workspace === null ? null : jsx("span", { style: DESCRIPTION_STYLE, children: t("rulesWorkspace", { name: workspace.title, path: workspace.path }) }),
				jsx("span", { style: RULES_PATH_STYLE, children: t("rulesStorePath", { path: storePath }) }),
				jsx("textarea", {
					value,
					style: RULES_TEXTAREA_STYLE,
					placeholder: t("rulesPlaceholder"),
					"aria-label": title,
					onChange: (event) => onChange(event.currentTarget.value),
				}),
				jsx("div", { style: MCP_ACTIONS_STYLE, children: jsx("button", {
					type: "button",
					style: BUTTON_STYLE,
					disabled: busy === true,
					"aria-label": saveAria,
					onClick: onSave,
					children: busy === true ? t("rulesSaving") : t("rulesSave"),
				}) }),
				notice === null || notice === undefined ? null : jsx("p", { role: "alert", style: DESCRIPTION_STYLE, children: notice }),
			] });
		}

		/** The global settings panel: one global rule. */
		function GlobalSettingsPage(props) {
			const { t, load, save } = props;
			const [state, setState] = React.useState({ kind: "loading" });
			const [draft, setDraft] = React.useState("");
			const [busy, setBusy] = React.useState(false);
			const [notice, setNotice] = React.useState(null);
			React.useEffect(() => {
				let current = true;
				Promise.resolve().then(() => load()).then((value) => {
					if (!current) return;
					setState({ kind: "ready", value });
					setDraft(value.content);
				}, (error) => {
					if (current) setState({ kind: "error", message: messageOf(error) });
				});
				return () => { current = false; };
			}, [load]);
			const commit = () => {
				setBusy(true);
				setNotice(null);
				Promise.resolve().then(() => save(draft)).then((value) => {
					setState({ kind: "ready", value });
					setDraft(value.content);
					setNotice(t("rulesSaved"));
				}, (error) => {
					setNotice(t("rulesSaveFailed", { error: messageOf(error) }));
				}).finally(() => { setBusy(false); });
			};
			return jsxs("section", { style: RULES_PAGE_STYLE, "data-settings": "hiss-rules", children: [
				jsx("h1", { style: RULES_PAGE_HEADING_STYLE, children: t("globalSettingsHeading") }),
				state.kind === "loading" ? jsx("p", { role: "status", style: DESCRIPTION_STYLE, children: t("rulesLoading") }) : null,
				state.kind === "error" ? jsx("p", { role: "alert", style: DESCRIPTION_STYLE, children: t("rulesLoadFailed", { error: state.message }) }) : null,
				state.kind === "ready" ? jsx(RulesEditor, {
					t,
					title: t("globalRulesTitle"),
					description: t("globalRulesIntro"),
					storePath: state.value.storePath,
					value: draft,
					onChange: setDraft,
					onSave: commit,
					busy,
					notice,
					saveAria: t("rulesGlobalSaveAria"),
				}) : null,
			] });
		}

		/** A small gear for the global panel row; plain SVG keeps the bundle dependency-free. */
		function GlobalSettingsIcon(props) {
			const size = typeof props?.size === "number" ? props.size : 16;
			return jsx("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: "1.3",
				"aria-hidden": "true",
				children: [
					jsx("circle", { cx: "8", cy: "8", r: "2.2" }),
					jsx("path", { d: "M8 1.5v1.2M8 13.3v1.2M1.5 8h1.2M13.3 8h1.2M3.4 3.4l.9.9M11.7 11.7l.9.9M12.6 3.4l-.9.9M4.3 11.7l-.9.9" }),
				],
			});
		}

		/** State shared by the workspace-menu action and the project settings overlay. */
		function createProjectDialogStore() {
			let current = { open: false, workspace: null };
			const listeners = new Set();
			const set = (next) => {
				if (next.open === current.open && next.workspace === current.workspace) return;
				current = next;
				for (const listener of [...listeners]) listener();
			};
			return {
				get: () => current,
				open(workspace) { set({ open: true, workspace }); },
				close() { set({ open: false, workspace: current.workspace }); },
				listen(listener) {
					listeners.add(listener);
					return () => { listeners.delete(listener); };
				},
			};
		}

		/** The project settings dialog: one project rule, opened from the workspace menu. */
		function ProjectSettingsDialog(props) {
			const { t, store, load, save } = props;
			const dialog = useDialog(store);
			const [state, setState] = React.useState({ kind: "idle" });
			const [draft, setDraft] = React.useState("");
			const [busy, setBusy] = React.useState(false);
			const [notice, setNotice] = React.useState(null);
			const workspaceId = dialog.workspace?.workspaceId;
			React.useEffect(() => {
				if (!dialog.open) return undefined;
				let current = true;
				setState({ kind: "loading" });
				setDraft("");
				Promise.resolve().then(() => load(workspaceId)).then((value) => {
					if (!current) return;
					setState({ kind: "ready", value });
					setDraft(value.content);
				}, (error) => {
					if (current) setState({ kind: "error", message: messageOf(error) });
				});
				return () => { current = false; };
			}, [dialog.open, workspaceId, load]);
			React.useEffect(() => {
				if (!dialog.open) return undefined;
				const onKey = (event) => {
					if (event.key === "Escape") store.close();
				};
				globalThis.window?.addEventListener?.("keydown", onKey);
				return () => globalThis.window?.removeEventListener?.("keydown", onKey);
			}, [dialog.open, store]);
			if (!dialog.open) return null;
			const commit = () => {
				setBusy(true);
				setNotice(null);
				Promise.resolve().then(() => save(workspaceId, draft)).then((value) => {
					setState({ kind: "ready", value });
					setDraft(value.content);
					setNotice(t("rulesSaved"));
				}, (error) => {
					setNotice(t("rulesSaveFailed", { error: messageOf(error) }));
				}).finally(() => { setBusy(false); });
			};
			const value = state.kind === "ready" ? state.value : undefined;
			const workspace = value?.workspace ?? (dialog.workspace === null ? undefined : {
				title: dialog.workspace.displayTitle,
				path: dialog.workspace.path,
			});
			return jsx("div", {
				role: "presentation",
				style: OVERLAY_STYLE,
				onClick: () => store.close(),
				children: jsxs("div", {
					role: "dialog",
					"aria-modal": "true",
					"aria-label": t("projectSettingsHeading"),
					style: PROJECT_DIALOG_STYLE,
					onClick: (event) => event.stopPropagation(),
					children: [
						jsxs("div", { style: DIALOG_HEADER_STYLE, children: [
							jsx("strong", { style: RULES_DIALOG_TITLE_STYLE, children: t("projectSettingsHeading") }),
							jsx("button", { type: "button", style: BUTTON_STYLE, onClick: () => store.close(), children: t("rulesClose") }),
						] }),
						state.kind === "loading" ? jsx("p", { role: "status", style: DESCRIPTION_STYLE, children: t("rulesLoading") }) : null,
						state.kind === "error" ? jsx("p", { role: "alert", style: DESCRIPTION_STYLE, children: t("rulesLoadFailed", { error: state.message }) }) : null,
						value === undefined ? null : jsx(RulesEditor, {
							t,
							title: t("projectRulesTitle"),
							description: t("projectRulesIntro"),
							storePath: value.storePath,
							workspace,
							value: draft,
							onChange: setDraft,
							onSave: commit,
							busy,
							notice,
							saveAria: t("rulesProjectSaveAria"),
						}),
					],
				}),
			});
		}

		/** Values the `/mcp` dialog needs from apply(): its store, the bound lookup and the host call. */
		const mcpUi = {
			store: null,
			t: (key) => key,
			post: async () => ({}),
		};

		/** State shared by the workspace-menu action and the project settings overlay. */
		const projectUi = { store: null };

		/**
		 * Dialog state shared by the decorator that opens it and the overlay that draws it.
		 * @returns a tiny external store holding the open dialog's session.
		 */
		function createDialogStore() {
			let current = { open: false, sessionId: "" };
			const listeners = new Set();
			const set = (next) => {
				if (next.open === current.open && next.sessionId === current.sessionId) return;
				current = next;
				for (const listener of [...listeners]) listener();
			};
			return {
				get: () => current,
				open(sessionId) {
					set({ open: true, sessionId });
				},
				close() {
					set({ open: false, sessionId: current.sessionId });
				},
				listen(listener) {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
			};
		}

		/** Subscribe a component to the dialog store. */
		function useDialog(store) {
			const [dialog, setDialog] = React.useState(store.get());
			React.useEffect(() => store.listen(() => setDialog(store.get())), []);
			return dialog;
		}

		/** The empty add-server form. */
		function emptyForm() {
			return { name: "", scope: "workspace", type: "stdio", command: "", args: "", url: "" };
		}

		/** One master switch, so both columns read the same. */
		function switchControl(checked, label, onChange) {
			return jsx("label", { style: SWITCH_STYLE, children: jsx("input", {
				type: "checkbox",
				checked,
				"aria-label": label,
				onChange: (event) => onChange(event.currentTarget.checked),
			}) });
		}

		/**
		 * One server card: master switch, connection line, the expand toggle, and — when
		 * open — its tools. Collapsed is the default: a real MCP server exposes a dozen.
		 * @param server - one entry of the dialog view.
		 * @param side - "global" or "local".
		 * @param view - the dialog's bound lookups and actions.
		 * @returns the card element.
		 */
		function serverBlock(server, side, view) {
			const { t, expanded, onExpand, onTool, onServer, onGlobalServer, onPromote } = view;
			const key = `${side}:${server.name}`;
			const open = expanded[key] === true;
			const header = [jsx("strong", { key: "name", children: server.name })];
			if (side === "local") {
				header.push(switchControl(server.enabled, t("mcpServerToggle", { name: server.name }), (value) => onServer(server.name, value)));
				header.push(jsx("button", {
					key: "promote",
					type: "button",
					style: BUTTON_STYLE,
					onClick: () => onPromote(server.name),
					children: t("mcpPromote"),
				}));
			} else if (server.managed) {
				header.push(switchControl(server.enabled, t("mcpServerToggle", { name: server.name }), (value) => onGlobalServer(server.name, value)));
			}
			header.push(jsx("span", { key: "status", style: DESCRIPTION_STYLE, children: server.tools.length === 0 ? t("mcpNotConnected") : t("mcpConnected") }));
			header.push(jsx("button", {
				key: "expand",
				type: "button",
				style: BUTTON_STYLE,
				"aria-label": open ? t("mcpCollapseAria", { name: server.name }) : t("mcpExpandAria", { name: server.name }),
				onClick: () => onExpand(key),
				children: open ? t("mcpCollapse") : t("mcpExpand", { count: server.tools.length }),
			}));
			const tools = open && server.tools.length > 0
				? [jsx("ul", { key: "tools", style: LIST_STYLE, children: server.tools.map((tool) => jsxs("li", {
					style: MCP_TOOL_STYLE,
					children: [
						side === "global" ? jsx("input", {
							type: "checkbox",
							checked: tool.enabled,
							"aria-label": t("mcpToolToggle", { name: tool.name }),
							onChange: (event) => onTool(tool.name, event.currentTarget.checked),
						}) : null,
						jsx("code", { style: MCP_TOOL_NAME_STYLE, children: tool.name }),
					],
				}, tool.name)) })]
				: [];
			return jsxs("li", { style: MCP_SERVER_STYLE, children: [jsx("div", { style: MCP_SERVER_HEADER, children: header }), ...tools] }, server.name);
		}

		/** The `/mcp` dialog: two columns, collapsed servers, and the add form behind a button. */
		function McpDialog() {
			const { store, t, post } = mcpUi;
			const dialog = useDialog(store);
			const [state, setState] = React.useState({ kind: "idle" });
			const [notice, setNotice] = React.useState(null);
			const [expanded, setExpanded] = React.useState({});
			const [formOpen, setFormOpen] = React.useState(false);
			const [form, setForm] = React.useState(emptyForm());
			React.useEffect(() => {
				if (!dialog.open) return undefined;
				let current = true;
				setState({ kind: "loading" });
				Promise.resolve().then(() => post({ action: "status", sessionId: dialog.sessionId })).then((value) => {
					if (current) setState({ kind: "ready", view: value });
				}, (error) => {
					if (current) setState({ kind: "error", message: messageOf(error) });
				});
				return () => {
					current = false;
				};
			}, [dialog.open, dialog.sessionId]);
			React.useEffect(() => {
				if (!dialog.open) return undefined;
				const onKey = (event) => {
					if (event.key === "Escape") store.close();
				};
				globalThis.window?.addEventListener?.("keydown", onKey);
				return () => globalThis.window?.removeEventListener?.("keydown", onKey);
			}, [dialog.open, store]);
			if (!dialog.open) return null;
			/** Run one request and re-render from the answer; resolves to whether it worked. */
			const run = (body) => {
				setNotice(null);
				return Promise.resolve().then(() => post({ ...body, sessionId: dialog.sessionId })).then((value) => {
					setState({ kind: "ready", view: value });
					return true;
				}, (error) => {
					setNotice(messageOf(error));
					return false;
				});
			};
			const handlers = {
				t,
				expanded,
				onExpand: (key) => setExpanded((old) => ({ ...old, [key]: old[key] !== true })),
				onTool: (tool, enabled) => run({ action: "set-tool", tool, enabled }),
				onServer: (server, enabled) => run({ action: "set-server", server, enabled }),
				onGlobalServer: (server, enabled) => run({ action: "set-global-server", server, enabled }),
				onPromote: (server) => run({ action: "promote", server }),
			};
			const field = (label, key, placeholder) => jsxs("label", { style: MCP_FIELD_STYLE, children: [
				jsx("span", { style: DESCRIPTION_STYLE, children: label }),
				jsx("input", {
					type: "text",
					value: form[key],
					placeholder,
					style: MCP_INPUT_STYLE,
					onChange: (event) => {
						const value = event.currentTarget.value;
						setForm((old) => ({ ...old, [key]: value }));
					},
				}),
			] });
			const view = state.kind === "ready" ? state.view : undefined;
			const submit = () => {
				run({
					action: "add-server",
					server: { name: form.name, scope: form.scope, type: form.type, command: form.command, args: form.args, url: form.url },
				}).then((accepted) => {
					if (accepted) {
						setForm(emptyForm());
						setFormOpen(false);
					}
				});
			};
			const column = (side, title, empty, entries) => jsxs("section", { style: MCP_COLUMN_STYLE, children: [
				jsx("strong", { children: title }),
				entries.length === 0 ? jsx("p", { style: DESCRIPTION_STYLE, children: empty }) : jsx("ul", { style: LIST_STYLE, children: entries.map((server) => serverBlock(server, side, handlers)) }),
			] });
			return jsx("div", {
				role: "presentation",
				style: OVERLAY_STYLE,
				onClick: () => store.close(),
				children: jsxs("div", {
					role: "dialog",
					"aria-modal": "true",
					"aria-label": t("mcpTitle"),
					style: MCP_DIALOG_STYLE,
					onClick: (event) => event.stopPropagation(),
					children: [
						jsxs("div", { style: DIALOG_HEADER_STYLE, children: [
							jsx("strong", { children: t("mcpTitle") }),
							jsxs("span", { style: MCP_ACTIONS_STYLE, children: [
								jsx("button", { type: "button", style: BUTTON_STYLE, "aria-label": t("mcpRefresh"), onClick: () => run({ action: "status" }), children: t("mcpRefresh") }),
								jsx("button", { type: "button", style: BUTTON_STYLE, onClick: () => store.close(), children: t("mcpClose") }),
							] }),
						] }),
						state.kind === "loading" ? jsx("p", { role: "status", style: DESCRIPTION_STYLE, children: t("mcpLoading") }) : null,
						state.kind === "error" ? jsx("p", { role: "alert", style: DESCRIPTION_STYLE, children: t("mcpFailed", { error: state.message }) }) : null,
						view !== undefined && view.workspaceError !== undefined ? jsx("p", { role: "alert", style: DESCRIPTION_STYLE, children: t("mcpFailed", { error: view.workspaceError }) }) : null,
						view === undefined ? null : jsxs("div", { style: MCP_COLUMNS_STYLE, children: [
							column("global", t("mcpGlobal"), t("mcpNoGlobal"), view.global),
							jsxs("section", { style: MCP_COLUMN_STYLE, children: [
								jsx("strong", { children: t("mcpLocal") }),
								view.local.length === 0 ? jsx("p", { style: DESCRIPTION_STYLE, children: t("mcpNoLocal") }) : jsx("ul", { style: LIST_STYLE, children: view.local.map((server) => serverBlock(server, "local", handlers)) }),
								jsx("button", { type: "button", style: BUTTON_STYLE, "aria-label": t("mcpAdd"), onClick: () => setFormOpen((old) => !old), children: t("mcpAdd") }),
								formOpen ? jsxs("div", { style: MCP_FORM_STYLE, children: [
									field(t("mcpAddName"), "name", "my-server"),
									jsxs("label", { style: MCP_FIELD_STYLE, children: [
										jsx("span", { style: DESCRIPTION_STYLE, children: t("mcpAddScope") }),
										jsxs("select", { value: form.scope, style: MCP_INPUT_STYLE, onChange: (event) => { const value = event.currentTarget.value; setForm((old) => ({ ...old, scope: value })); }, children: [
											jsx("option", { value: "workspace", children: t("mcpAddWorkspace") }),
											jsx("option", { value: "global", children: t("mcpAddGlobal") }),
										] }),
									] }),
									jsxs("label", { style: MCP_FIELD_STYLE, children: [
										jsx("span", { style: DESCRIPTION_STYLE, children: t("mcpAddType") }),
										jsxs("select", { value: form.type, style: MCP_INPUT_STYLE, onChange: (event) => { const value = event.currentTarget.value; setForm((old) => ({ ...old, type: value })); }, children: [
											jsx("option", { value: "stdio", children: t("mcpAddStdio") }),
											jsx("option", { value: "http", children: t("mcpAddHttp") }),
										] }),
									] }),
									form.type === "http" ? field(t("mcpAddUrl"), "url", "https://example.com/mcp") : null,
									form.type === "http" ? null : field(t("mcpAddCommand"), "command", "npx"),
									form.type === "http" ? null : field(t("mcpAddArgs"), "args", "-y @modelcontextprotocol/server-filesystem ."),
									jsx("button", { type: "button", style: BUTTON_STYLE, onClick: submit, children: t("mcpAddSubmit") }),
								] }) : null,
							] }),
						] }),
						notice === null ? null : jsx("p", { role: "alert", style: DESCRIPTION_STYLE, children: t("mcpFailed", { error: notice }) }),
					],
				}),
			});
		}

		/** The host command whose run this browser half projects into the chat view. */
		const PROJECTED_COMMAND = "mcp";
		/**
		 * Chat node kind of the `/mcp` projection.
		 *
		 * DSH hides the whole transcript while a session has no turn (the chat view counts only
		 * non-command nodes as activity, and only a turn clears the session's blank flag), so in a
		 * never-messaged session the report — logged as `command/run` + `command/done` — would
		 * stay invisible until the first message starts a turn. Registering this non-command node is
		 * how DSH's own `ui-goal` keeps `/goal` visible; the report itself stays in the generic
		 * command card, which is why the renderer below draws nothing.
		 */
		const MCP_NODE_KIND = "hiss-mcp-command";

		/**
		 * Project one `/mcp` run as an empty chat node.
		 * Only `command/run` is claimed: `command/done` still renders through the generic command card,
		 * and every other command is untouched.
		 */
		const mcpCommandDefinition = {
			kind: MCP_NODE_KIND,
			target: "chat",
			match: (event) => event.type === "command/run" && event.data.name === PROJECTED_COMMAND
				? { id: String(event.data.commandId), role: "start" }
				: null,
			start: (_context, match) => ({ seq: match.event.seq, commandId: match.event.data.commandId }),
			// The contract requires update; each run's commandId is its own context, so later
			// matches never arrive — keep the state unchanged if the harness ever sends one.
			update: (context) => context.state,
			buildViewNode: (context) => ({
				key: context.key,
				kind: MCP_NODE_KIND,
				id: context.id,
				target: "chat",
				anchorSeq: context.state.seq - 0.1,
				location: context.start?.location ?? { kind: "unresolved" },
				visibility: "visible",
				data: { commandId: context.state.commandId },
			}),
		};

		/** Zero-size renderer: the node exists to keep the chat view active, not to draw the report. */
		function McpCommandNodeView() {
			return null;
		}

		/** Services required by the tab registration, its Remote answers, and the `/mcp` projection. */
		const inject = [
			"slots",
			"locale",
			"remote",
			"remote.pluginManager",
			"uiConversation"
		];

		/**
		 * Contribute the management tab to the Plugins page.
		 * @param ctx - the browser plugin context.
		 */
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(NS, {
				zh,
				en
			}), "hiss-plugins: dictionaries");
			const t = ctx.locale.bind(NS);
			ctx.uiConversation.events.register(mcpCommandDefinition);
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
				name: "conversation.chat.node",
				key: MCP_NODE_KIND,
				locale: NS,
			}, McpCommandNodeView));
			/**
			 * Read the running profile's rows.
			 * @returns one projected row per feature this package contributes.
			 */
			const list = async () => {
				const answer = await ctx.remote.pluginManager.listPlugins();
				if (!answer.ok) throw new Error(`pluginManager.listPlugins failed: ${answer.error.code}: ${answer.error.message}`);
				return project(answer.value);
			};
			/**
			 * Persist one row's enablement.
			 * @param entryId - the Loader entry identity `list()` reported.
			 * @param enabled - whether the row should run.
			 * @returns the manager's application outcome; `restart-required` means the next start lands it.
			 */
			const setEnabled = async (entryId, enabled) => {
				const answer = await ctx.remote.pluginManager.setPluginEnabled(entryId, enabled);
				if (!answer.ok) throw refusalError(t, answer.error.code, answer.error.message);
				const result = answer.value;
				if (result.application === "failed") throw refusalError(t, result.error?.code, result.error?.diagnostic);
				return result.application;
			};
			ctx.slots.inject("plugins.tab", () => ctx.slots.register({
				name: "plugins.tab",
				id: "dsh-hiss-plugins",
				order: 20,
				label: () => "dsh-hiss-plugins",
				locale: NS,
				inject: () => ({
					list,
					setEnabled,
					t,
					features: FEATURES.map((feature) => feature.key)
				})
			}, HissPluginsTab));
			/**
			 * Call the host's settings route: same origin, one JSON answer, failures as text.
			 * @param body - the request without any session id.
			 * @returns the answer's `value`.
			 */
			const settingsRequest = async (body) => {
				const response = await fetch("/hiss-plugins/settings", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(body),
				});
				let answer = null;
				try {
					answer = await response.json();
				} catch {
					answer = null;
				}
				if (answer !== null && answer.ok === false) throw new Error(answer.error?.message ?? "the host refused the request");
				if (!response.ok) throw new Error(answer?.error?.message ?? `HTTP ${String(response.status)}`);
				return answer?.value;
			};
			const loadSettings = () => settingsRequest({ action: "read" });
			const saveSettings = (key, value) => settingsRequest({ action: "set", key, value });
			const loadGlobalRules = () => settingsRequest({ action: "read-rules", scope: "global" });
			const saveGlobalRules = (content) => settingsRequest({ action: "write-rules", scope: "global", content });
			const loadProjectRules = (workspaceId) => settingsRequest({ action: "read-rules", scope: "project", workspaceId });
			const saveProjectRules = (workspaceId, content) => settingsRequest({ action: "write-rules", scope: "project", workspaceId, content });
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "dsh-hiss-plugins",
				order: 80,
				label: () => t("settingsLabel"),
				locale: NS,
				inject: () => ({
					t,
					load: loadSettings,
					save: saveSettings
				})
			}, HissSettingsPage));
			ctx.slots.inject("main", () => ctx.slots.register({
				name: "main",
				key: GLOBAL_PANEL_ID,
				locale: NS,
				inject: () => ({
					t,
					load: loadGlobalRules,
					save: saveGlobalRules
				})
			}, GlobalSettingsPage));
			ctx.slots.inject("sidebar.panellist", () => ctx.slots.register({
				name: "sidebar.panellist",
				id: GLOBAL_PANEL_ID,
				order: 20,
				label: () => t("globalSettingsLabel"),
				locale: NS
			}, GlobalSettingsIcon));
			ctx.slots.inject("contextMenu.icon", () => ctx.slots.register({
				name: "contextMenu.icon",
				key: "hiss.projectSettings"
			}, GlobalSettingsIcon));
			projectUi.store = createProjectDialogStore();
			mcpUi.store = createDialogStore();
			mcpUi.t = t;
			/**
			 * Call the host's dialog route: same origin, one JSON answer, failures as text.
			 * @param body - the request without its session id.
			 * @returns the answer's `value`.
			 */
			mcpUi.post = async (body) => {
				const response = await fetch("/hiss-mcp/action", {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify(body),
				});
				let answer = null;
				try {
					answer = await response.json();
				} catch {
					answer = null;
				}
				if (answer !== null && answer.ok === false) throw new Error(answer.error?.message ?? "the host refused the request");
				if (!response.ok) throw new Error(answer?.error?.message ?? `HTTP ${String(response.status)}`);
				return answer?.value;
			};
			// The dialog replaces the chat text report a bare /mcp used to log; an argued
			// /mcp still reaches the host command, which answers with its usage line.
			// Optional: a host without the command surface keeps the tab.
			if (typeof ctx.inject === "function") ctx.inject(["commandUi"], (uiCtx) => uiCtx.commandUi.decorate({
				name: "mcp",
				available: () => true,
				ui: {
					kind: "action",
					run: (session) => {
						mcpUi.store.open(session.sessionId);
					},
				},
			}));
			// Optional: a host without the workspace menu surface keeps the panel.
			if (typeof ctx.inject === "function") ctx.inject(["contextMenus"], (menuCtx) => menuCtx.effect(() => menuCtx.contextMenus.register({
				id: "hiss-project-settings",
				target: "workspace",
				order: 200,
				resolve: ({ workspaceId, path, displayTitle }) => [{
					id: "open",
					label: t("projectSettingsMenu"),
					icon: { key: "hiss.projectSettings" },
					run: () => {
						projectUi.store.open({ workspaceId, path, displayTitle });
					},
				}],
			}), "hiss-plugins: project settings menu"));
			ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: "mcp.dialog",
				order: 901,
				locale: NS,
			}, McpDialog));
			ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: PROJECT_DIALOG_ID,
				order: 902,
				locale: NS,
				inject: () => ({
					t,
					store: projectUi.store,
					load: loadProjectRules,
					save: saveProjectRules
				})
			}, ProjectSettingsDialog));
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
});