/**
 * The bundle's browser half: one management tab in the Plugins page with a switch per
 * feature, the plugin settings page (automatic initialization plus the global and project
 * rule editors), and the /mcp dialog.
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
			{ key: "project-mcp", moduleName: `${PACKAGE_ID}/project-mcp`, title: "featureProjectMcpTitle", description: "featureProjectMcpDescription" },
			{ key: "gitbash", moduleName: `${PACKAGE_ID}/gitbash`, title: "featureGitbashTitle", description: "featureGitbashDescription" },
			{ key: "superpowers", moduleName: `${PACKAGE_ID}/superpowers`, title: "featureSuperpowersTitle", description: "featureSuperpowersDescription" },
			{ key: "ponytail", moduleName: `${PACKAGE_ID}/ponytail`, title: "featurePonytailTitle", description: "featurePonytailDescription" },
			{ key: "extend", moduleName: `${PACKAGE_ID}/extend`, title: "featureExtendTitle", description: "featureExtendDescription" },
			{ key: "openspec", moduleName: `${PACKAGE_ID}/openspec`, title: "featureOpenspecTitle", description: "featureOpenspecDescription" },
		];
		/** The same features keyed by the name a card shows. */
		const FEATURE_BY_KEY = new Map(FEATURES.map((feature) => [feature.key, feature]));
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
		const SETTINGS_HEADING_STYLE = { margin: "0 0 -4px", fontSize: "18px", lineHeight: "28px", fontWeight: 500 };
		/** The plugin settings page reproduces Settings' native section rhythm, cards and typography. */
		const SETTINGS_PAGE_STYLE = { display: "flex", flexDirection: "column", gap: "28px", width: "100%", minWidth: 0, padding: "8px 0", boxSizing: "border-box", color: "var(--dsw-alias-label-primary)" };
		const SETTINGS_GROUP_STYLE = { display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 };
		const SETTINGS_GROUP_TITLE_STYLE = { margin: 0, fontSize: "13px", lineHeight: "22px", fontWeight: 500, color: "var(--dsw-alias-label-primary)" };
		const SETTINGS_GROUP_INTRO_STYLE = { margin: 0, fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-secondary)" };
		const SETTINGS_CARD_STYLE = { minWidth: 0, padding: "0 16px", border: "0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3))", borderRadius: "var(--dsw-radius-xl, 16px)", background: "var(--dsw-alias-settings-card-fill, transparent)" };
		const SETTINGS_ROW_STYLE = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "24px", padding: "16px 0" };
		const SETTINGS_ROW_TEXT_STYLE = { flex: "1 1 auto", minWidth: 0 };
		const SETTINGS_ROW_TITLE_STYLE = { fontSize: "14px", lineHeight: "20px" };
		const SETTINGS_ROW_DESCRIPTION_STYLE = { marginTop: "4px", color: "var(--dsw-alias-label-secondary)", fontSize: "12px", lineHeight: "18px" };
		const SETTINGS_DIVIDER_STYLE = { borderBottom: "0.5px solid var(--dsw-alias-border-l2)" };
		const SETTINGS_TOGGLE_STYLE = { boxSizing: "border-box", position: "relative", flex: "0 0 auto", width: "36px", height: "20px", padding: "2px", border: 0, borderRadius: "999px", background: "var(--dsw-alias-border-l3)", cursor: "pointer" };
		const SETTINGS_TOGGLE_ON_STYLE = { ...SETTINGS_TOGGLE_STYLE, background: "var(--dsw-alias-brand-primary)" };
		const SETTINGS_TOGGLE_THUMB_STYLE = { display: "block", width: "16px", height: "16px", borderRadius: "50%", background: "var(--dsw-alias-switch-thumb, var(--dsw-alias-label-primary-foreground))", transition: "transform 120ms ease" };
		const SETTINGS_FIELD_STYLE = { display: "flex", flexDirection: "column", gap: "6px", padding: "12px 0" };
		const SETTINGS_FIELD_TITLE_STYLE = { fontSize: "13px", fontWeight: 500, lineHeight: "1.5", color: "var(--dsw-alias-label-primary)" };
		const SETTINGS_FIELD_HINT_STYLE = { margin: 0, fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-secondary)" };
		const SETTINGS_INPUT_STYLE = { boxSizing: "border-box", width: "100%", height: "34px", padding: "0 12px", border: "0.5px solid var(--dsw-alias-border-l4)", borderRadius: "var(--dsw-radius-md, 8px)", background: "var(--dsw-alias-bg-layer-3)", color: "var(--dsw-alias-label-primary)", font: "inherit", fontSize: "13px", lineHeight: "1.5" };
		const SETTINGS_FOOTER_STYLE = { display: "flex", alignItems: "center", gap: "8px", padding: "16px 0 20px" };
		const SETTINGS_SAVE_STYLE = { appearance: "none", border: "1px solid transparent", borderRadius: "var(--dsw-radius-md, 8px)", padding: "5px 14px", font: "inherit", fontSize: "13px", lineHeight: "1.5", cursor: "pointer", background: "var(--dsw-alias-label-primary)", color: "var(--dsw-alias-bg-layer-3)" };
		const SETTINGS_STATUS_STYLE = { margin: 0, fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-tertiary)" };
		const SETTINGS_ERROR_STYLE = { margin: 0, fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-error)" };
		const REASON_STYLE = { color: "var(--dsw-alias-label-tertiary)", fontSize: "12px", lineHeight: "18px", maxWidth: "220px" };
		const BUTTON_STYLE = { border: "0.5px solid var(--dsw-alias-border-l3)", borderRadius: "6px", color: "var(--dsw-alias-label-primary)", font: "inherit", cursor: "pointer", background: "none", padding: "4px 10px" };
		/** Frame-wide click-catcher for dialogs; the mask token follows the active theme. */
		const OVERLAY_STYLE = { position: "fixed", inset: "0", zIndex: 2147483000, display: "flex", alignItems: "center", justifyContent: "center", background: "var(--dsw-alias-bg-mask-1, rgba(0, 0, 0, 0.45))", pointerEvents: "auto" };
		const DIALOG_HEADER_STYLE = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px" };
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
		const RULES_PATH_STYLE = { margin: 0, fontFamily: "var(--dsw-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace)", fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-tertiary)", wordBreak: "break-all" };
		const RULES_TEXTAREA_STYLE = { boxSizing: "border-box", width: "100%", minHeight: "140px", padding: "6px 12px", border: "0.5px solid var(--dsw-alias-border-l4)", borderRadius: "var(--dsw-radius-md, 8px)", background: "var(--dsw-alias-bg-layer-3)", color: "var(--dsw-alias-label-primary)", font: "inherit", fontSize: "13px", lineHeight: "1.6", resize: "vertical" };
		/** The command echo rides DSH's own user bubble: same width cap, fill and type axis. */
		const COMMAND_ECHO_ROW_STYLE = { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" };
		const COMMAND_ECHO_STACK_STYLE = { display: "flex", flexDirection: "column", alignItems: "flex-end", minWidth: 0, maxWidth: "min(calc(var(--dsh-chat-content-width, 748px) * 0.702), 82%)" };
		const COMMAND_ECHO_BUBBLE_STYLE = { maxWidth: "100%", padding: "10px 16px", overflowWrap: "anywhere", borderRadius: "var(--dsw-radius-xl)", background: "var(--dsw-specific-bubble)", color: "var(--dsw-alias-label-primary)", fontSize: "var(--dsh-content-font-size, 14px)", lineHeight: "calc(22px + var(--dsh-content-font-delta, 0px))", whiteSpace: "pre-wrap" };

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
			featureProjectMcpTitle: "项目 MCP",
			featureProjectMcpDescription: "按会话挂载项目 .mcp.json",
			featureGitbashTitle: "Git Bash",
			featureGitbashDescription: "Windows 上的 Git Bash shell",
			featureSuperpowersTitle: "Superpowers",
			featureSuperpowersDescription: "superpowers 技能常驻引导（任何回复前先检查并加载技能）",
			featurePonytailTitle: "Ponytail",
			featurePonytailDescription: "ponytail 采纳提示与 /ponytail 等级切换",
			featureExtendTitle: "扩展命令",
			featureExtendDescription: "宿主扩展命令：/init、/fix、/feat、/review",
			featureOpenspecTitle: "OpenSpec",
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
			globalSettingsHeading: "全局设定",
			globalRulesTitle: "全局规则",
			globalRulesIntro: "这些规则会注入每个会话的系统提示词。保存在插件的规则文件里，不写入 AGENTS.md。",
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
			rulesWorkspaceLabel: "工作区",
			rulesWorkspaceEmpty: "没有已注册的工作区，项目规则不可用。",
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
			featureProjectMcpTitle: "Project MCP",
			featureProjectMcpDescription: "mounts the project's .mcp.json per session",
			featureGitbashTitle: "Git Bash",
			featureGitbashDescription: "Git Bash shell on Windows",
			featureSuperpowersTitle: "Superpowers",
			featureSuperpowersDescription: "always-on superpowers skill mandate",
			featurePonytailTitle: "Ponytail",
			featurePonytailDescription: "ponytail adoption hint and /ponytail level switching",
			featureExtendTitle: "Extension commands",
			featureExtendDescription: "host extension commands: /init, /fix, /feat and /review",
			featureOpenspecTitle: "OpenSpec",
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
			globalSettingsHeading: "Global settings",
			globalRulesTitle: "Global rules",
			globalRulesIntro: "These rules are injected into every session's system prompt. They live in the plugin's rules file, not in AGENTS.md.",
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
			rulesWorkspaceLabel: "Workspace",
			rulesWorkspaceEmpty: "No registered workspaces; project rules are unavailable.",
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
						jsx("strong", { children: t(FEATURE_BY_KEY.get(row.key).title) }),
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
			const toggle = (row, enabled) => {
				setBusy(row.entryId);
				setNotice(null);
				return Promise.resolve().then(() => setEnabled(row.entryId, enabled)).then((application) => {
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
			};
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

		/** The bundle settings page: automatic initialization, the global rule and the project rule. */
		function HissSettingsPage(props) {
			const t = typeof props.t === "function" ? props.t : (key) => key;
			const load = props.load;
			const save = props.save;
			const loadGlobal = props.loadGlobalRules;
			const saveGlobal = props.saveGlobalRules;
			const loadWorkspaces = props.loadWorkspaces;
			const loadProject = props.loadProjectRules;
			const saveProject = props.saveProjectRules;
			const [page, setPage] = React.useState({ kind: "loading" });
			const [busy, setBusy] = React.useState(new Set());
			const [notice, setNotice] = React.useState(null);
			const [global, setGlobal] = React.useState({ kind: "loading" });
			const [globalDraft, setGlobalDraft] = React.useState("");
			const [globalBusy, setGlobalBusy] = React.useState(false);
			const [globalNotice, setGlobalNotice] = React.useState(null);
			const [workspaces, setWorkspaces] = React.useState([]);
			const [selected, setSelected] = React.useState(undefined);
			const [project, setProject] = React.useState({ kind: "idle" });
			const [projectDraft, setProjectDraft] = React.useState("");
			const [projectBusy, setProjectBusy] = React.useState(false);
			const [projectNotice, setProjectNotice] = React.useState(null);
			React.useEffect(() => {
				let current = true;
				Promise.all([load(), loadGlobal(), loadWorkspaces()]).then(([settings, globalRules, workspaceAnswer]) => {
					if (!current) return;
					setPage({ kind: "ready", value: settings });
					setGlobal({ kind: "ready", value: globalRules });
					setGlobalDraft(globalRules.content);
					const list = Array.isArray(workspaceAnswer?.workspaces) ? workspaceAnswer.workspaces : [];
					setWorkspaces(list);
					setSelected((old) => old ?? list[0]?.id);
				}, (error) => {
					if (current) setPage({ kind: "error", message: messageOf(error) });
				});
				return () => {
					current = false;
				};
			}, [load, loadGlobal, loadWorkspaces]);
			React.useEffect(() => {
				if (selected === undefined) return undefined;
				let current = true;
				setProject({ kind: "loading" });
				setProjectDraft("");
				setProjectNotice(null);
				Promise.resolve().then(() => loadProject(selected)).then((value) => {
					if (!current) return;
					setProject({ kind: "ready", value });
					setProjectDraft(value.content);
				}, (error) => {
					if (current) setProject({ kind: "error", message: messageOf(error) });
				});
				return () => {
					current = false;
				};
			}, [selected, loadProject]);
			const toggle = (key, name, value) => {
				setBusy((old) => new Set(old).add(key));
				Promise.resolve().then(() => save(key, value)).then((next) => {
					setPage({ kind: "ready", value: next });
					setNotice(null);
				}, (error) => {
					setNotice({ name, message: messageOf(error) });
				}).finally(() => setBusy((old) => {
					const next = new Set(old);
					next.delete(key);
					return next;
				}));
			};
			const commitGlobal = () => {
				setGlobalBusy(true);
				setGlobalNotice(null);
				Promise.resolve().then(() => saveGlobal(globalDraft)).then((value) => {
					setGlobal({ kind: "ready", value });
					setGlobalDraft(value.content);
					setGlobalNotice(t("rulesSaved"));
				}, (error) => {
					setGlobalNotice(t("rulesSaveFailed", { error: messageOf(error) }));
				}).finally(() => { setGlobalBusy(false); });
			};
			const commitProject = () => {
				if (selected === undefined) return;
				setProjectBusy(true);
				setProjectNotice(null);
				Promise.resolve().then(() => saveProject(selected, projectDraft)).then((value) => {
					setProject({ kind: "ready", value });
					setProjectDraft(value.content);
					setProjectNotice(t("rulesSaved"));
				}, (error) => {
					setProjectNotice(t("rulesSaveFailed", { error: messageOf(error) }));
				}).finally(() => { setProjectBusy(false); });
			};
			const settings = page.kind === "ready" ? page.value : undefined;
			const globalValue = global.kind === "ready" ? global.value : undefined;
			const projectValue = project.kind === "ready" ? project.value : undefined;
			const rows = [
				{ key: "autoInitOpenspec", title: t("settingOpenspecTitle"), description: t("settingOpenspecDescription") },
				{ key: "autoInitCodegraph", title: t("settingCodegraphTitle"), description: t("settingCodegraphDescription") },
			];
			const autoInitRow = (row, index) => {
				const enabled = settings[row.key] === true;
				return jsxs("div", {
					"data-setting": row.key,
					style: index === rows.length - 1 ? SETTINGS_ROW_STYLE : { ...SETTINGS_ROW_STYLE, ...SETTINGS_DIVIDER_STYLE },
					children: [
						jsxs("div", { style: SETTINGS_ROW_TEXT_STYLE, children: [
							jsx("div", { style: SETTINGS_ROW_TITLE_STYLE, children: row.title }),
							jsx("div", { style: SETTINGS_ROW_DESCRIPTION_STYLE, children: row.description }),
						] }),
						jsx("button", {
							type: "button",
							role: "switch",
							"aria-checked": enabled,
							"aria-label": t("settingToggleAria", { name: row.title }),
							disabled: busy.has(row.key),
							style: {
								...(enabled ? SETTINGS_TOGGLE_ON_STYLE : SETTINGS_TOGGLE_STYLE),
								opacity: busy.has(row.key) ? 0.5 : 1,
								cursor: busy.has(row.key) ? "default" : "pointer",
							},
							onClick: () => {
									toggle(row.key, row.title, !enabled);
							},
							children: jsx("span", {
								style: {
									...SETTINGS_TOGGLE_THUMB_STYLE,
									background: enabled ? "var(--dsw-alias-label-primary-foreground)" : "var(--dsw-alias-switch-thumb, var(--dsw-alias-label-primary-foreground))",
									transform: enabled ? "translateX(16px)" : "none",
								},
							}),
						}),
					],
				});
			};
			return jsxs("div", {
				style: SETTINGS_PAGE_STYLE,
				"data-settings": "hiss-plugins",
				"aria-busy": page.kind === "loading",
				children: [
					jsx("h2", { style: SETTINGS_HEADING_STYLE, children: t("settingsLabel") }),
					page.kind === "loading" ? jsx("p", { role: "status", style: SETTINGS_STATUS_STYLE, children: t("settingsLoading") }) : null,
					page.kind === "error" ? jsx("p", { role: "alert", style: SETTINGS_ERROR_STYLE, children: t("settingsError", { error: page.message }) }) : null,
					settings === undefined ? null : jsxs("section", {
						style: SETTINGS_GROUP_STYLE,
						children: [
							jsx("h3", { style: SETTINGS_GROUP_TITLE_STYLE, children: t("settingsHeading") }),
							jsx("p", { style: SETTINGS_GROUP_INTRO_STYLE, children: t("settingsIntro") }),
							jsx("div", { style: SETTINGS_CARD_STYLE, children: rows.map(autoInitRow) }),
						notice === null ? null : jsx("p", { role: "alert", style: SETTINGS_ERROR_STYLE, children: t("settingSaveFailed", { name: notice.name, error: notice.message }) }),
						],
					}),
					settings === undefined || globalValue === undefined ? null : jsxs("section", {
						style: SETTINGS_GROUP_STYLE,
						children: [
							jsx("h3", { style: SETTINGS_GROUP_TITLE_STYLE, children: t("globalSettingsHeading") }),
							jsx("div", { style: SETTINGS_CARD_STYLE, children: jsx(RulesEditor, {
								t,
								title: t("globalRulesTitle"),
								description: t("globalRulesIntro"),
								storePath: globalValue.storePath,
								value: globalDraft,
								onChange: setGlobalDraft,
								onSave: commitGlobal,
								busy: globalBusy,
								notice: globalNotice,
								saveAria: t("rulesGlobalSaveAria"),
							}) }),
						],
					}),
					settings === undefined ? null : jsxs("section", {
						style: SETTINGS_GROUP_STYLE,
						children: [
							jsx("h3", { style: SETTINGS_GROUP_TITLE_STYLE, children: t("projectSettingsHeading") }),
							workspaces.length === 0 ? jsx("p", { style: SETTINGS_GROUP_INTRO_STYLE, children: t("rulesWorkspaceEmpty") }) : jsxs("div", {
								style: SETTINGS_CARD_STYLE,
								children: [
									jsxs("div", {
										style: { ...SETTINGS_FIELD_STYLE, ...SETTINGS_DIVIDER_STYLE },
										children: [
											jsx("strong", { style: SETTINGS_FIELD_TITLE_STYLE, children: t("rulesWorkspaceLabel") }),
											jsx("select", {
												value: selected,
													disabled: projectBusy,
												style: SETTINGS_INPUT_STYLE,
												"aria-label": t("rulesWorkspaceLabel"),
												onChange: (event) => {
													setSelected(event.currentTarget.value);
												},
												children: workspaces.map((workspace) => jsx("option", { value: workspace.id, children: workspace.title || workspace.path }, workspace.id)),
											}),
										],
									}),
									project.kind === "loading" ? jsx("p", { role: "status", style: { ...SETTINGS_STATUS_STYLE, padding: "12px 0" }, children: t("rulesLoading") }) : null,
									project.kind === "error" ? jsx("p", { role: "alert", style: { ...SETTINGS_ERROR_STYLE, padding: "12px 0" }, children: t("rulesLoadFailed", { error: project.message }) }) : null,
									projectValue === undefined ? null : jsx(RulesEditor, {
										t,
										title: t("projectRulesTitle"),
										description: t("projectRulesIntro"),
										storePath: projectValue.storePath,
										workspace: projectValue.workspace,
										value: projectDraft,
										onChange: setProjectDraft,
										onSave: commitProject,
										busy: projectBusy,
										notice: projectNotice,
										saveAria: t("rulesProjectSaveAria"),
									}),
								],
							}),
						],
					}),
				],
			});
		}

		/** One rule editor body shared by the global and project editors. */
		function RulesEditor(props) {
			const { t, title, description, storePath, workspace, value, onChange, onSave, busy, notice, saveAria } = props;
			return jsxs("div", { style: { display: "flex", flexDirection: "column" }, children: [
				jsxs("div", { style: SETTINGS_FIELD_STYLE, children: [
					jsxs("div", { style: { display: "flex", flexDirection: "column", gap: "2px" }, children: [
						jsx("strong", { style: SETTINGS_FIELD_TITLE_STYLE, children: title }),
						jsx("span", { style: SETTINGS_FIELD_HINT_STYLE, children: description }),
					] }),
					workspace === undefined || workspace === null ? null : jsx("span", { style: SETTINGS_FIELD_HINT_STYLE, children: t("rulesWorkspace", { name: workspace.title, path: workspace.path }) }),
					jsx("span", { style: RULES_PATH_STYLE, children: t("rulesStorePath", { path: storePath }) }),
					jsx("textarea", {
						rows: 6,
						value,
						style: RULES_TEXTAREA_STYLE,
						placeholder: t("rulesPlaceholder"),
						"aria-label": title,
						onChange: (event) => onChange(event.currentTarget.value),
					}),
				] }),
				jsxs("div", { style: SETTINGS_FOOTER_STYLE, children: [
					jsx("button", {
						type: "button",
						style: {
							...SETTINGS_SAVE_STYLE,
							opacity: busy === true ? 0.4 : 1,
							cursor: busy === true ? "default" : "pointer",
						},
						disabled: busy === true,
						"aria-label": saveAria,
						onClick: onSave,
						children: busy === true ? t("rulesSaving") : t("rulesSave"),
					}),
					notice === null || notice === undefined ? null : jsx("p", { role: "alert", style: SETTINGS_FIELD_HINT_STYLE, children: notice }),
				] }),
			] });
		}

		/** Values the `/mcp` dialog needs from apply(): its store, the bound lookup and the host call. */
		const mcpUi = {
			store: null,
			t: (key) => key,
			post: async () => ({}),
		};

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
			const store = {
				previousFocus: null,
				get: () => current,
				open(sessionId) {
					store.previousFocus = globalThis.document?.activeElement ?? null;
					set({ open: true, sessionId });
				},
				close() {
					set({ open: false, sessionId: current.sessionId });
				},
				restoreFocus() {
					const focus = store.previousFocus;
					store.previousFocus = null;
					if (focus !== null && typeof focus.focus === "function") focus.focus();
				},
				listen(listener) {
					listeners.add(listener);
					return () => {
						listeners.delete(listener);
					};
				},
			};
			return store;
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
			header.push(jsx("span", { key: "status", style: DESCRIPTION_STYLE, children: server.tools.length === 0 ? t("mcpNoTools") : t("mcpConnected") }));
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
			React.useEffect(() => {
				if (!dialog.open) return undefined;
				return () => store.restoreFocus();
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
								jsx("button", { type: "button", style: BUTTON_STYLE, autoFocus: true, onClick: () => store.close(), children: t("mcpClose") }),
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

		/**
		 * Host commands this bundle registers. A run of one echoes the line the user typed;
		 * a command added to one of the rows joins this list.
		 */
		const ECHOED_COMMANDS = ["init", "fix", "feat", "review", "openspec", "ponytail", "mcp"];
		/** Chat node kind of the command echo. */
		const COMMAND_ECHO_KIND = "hiss-command";

		/**
		 * Project a run of one of this bundle's commands as the user's own command message.
		 *
		 * A host command renders only as the generic command card, so the typed line would
		 * otherwise be missing from the chat. The echo anchors just before the run (as DSH's
		 * `/goal` input node does); because it is not a `command` node, a session with no turn
		 * is not treated as blank either. The generic card keeps the result.
		 * Only `command/run` is claimed: `command/done` still renders through that card.
		 */
		const commandEchoDefinition = {
			kind: COMMAND_ECHO_KIND,
			target: "chat",
			match: (event) => event.type === "command/run" && ECHOED_COMMANDS.includes(event.data.name)
				? { id: String(event.data.commandId), role: "start" }
				: null,
			start: (_context, match) => ({
				seq: match.event.seq,
				commandId: match.event.data.commandId,
				name: match.event.data.name,
				text: `/${match.event.data.name}${(match.event.data.args ?? "").trimEnd()}`,
			}),
			// The contract requires update; each run's commandId is its own context, so later
			// matches never arrive — keep the state unchanged if the harness ever sends one.
			update: (context) => context.state,
			buildViewNode: (context) => ({
				key: context.key,
				kind: COMMAND_ECHO_KIND,
				id: context.id,
				target: "chat",
				anchorSeq: context.state.seq - 0.1,
				location: context.start?.location ?? { kind: "unresolved" },
				visibility: "visible",
				data: { name: context.state.name, text: context.state.text },
			}),
		};

		/**
		 * The echoed line as a right-aligned user bubble. The shared user-text factory draws
		 * it; the command fact turns the leading token into the host command chip while the
		 * arguments stay plain text.
		 */
		function CommandEchoNodeView({ node, renderFactorySlot }) {
			const { name, text } = node.data;
			return jsx("div", {
				style: COMMAND_ECHO_ROW_STYLE,
				children: jsx("div", {
					style: COMMAND_ECHO_STACK_STYLE,
					children: jsx("div", {
						style: COMMAND_ECHO_BUBBLE_STYLE,
						children: renderFactorySlot("conversation.user.text", {
							text,
							facts: { commands: [{ start: 0, end: name.length + 1, name }] },
							interactive: false,
						}),
					}),
				}),
			});
		}

		/** Services required by the tab registration, its Remote answers, and the command echo. */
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
			ctx.uiConversation.events.register(commandEchoDefinition);
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
				name: "conversation.chat.node",
				key: COMMAND_ECHO_KIND,
				locale: NS,
			}, CommandEchoNodeView));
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
				})
			}, HissPluginsTab));
			/**
			 * Call the host's settings route: same origin, one JSON answer, failures as text.
			 * @param body - the request without any session id.
			 * @returns the answer's `value`.
			 */
			/**
			 * POST one JSON request and return its `value`; a 200 that lacks the
			 * expected answer is an error, never silently empty data.
			 * @param path - the same-origin route.
			 * @param body - the request body.
			 * @returns the answer's `value`.
			 */
			const postJson = async (path, body) => {
				const response = await fetch(path, {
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
				if (answer === null || answer.value === undefined) throw new Error("the host returned an unreadable answer");
				return answer.value;
			};
			const settingsRequest = (body) => postJson("/hiss-plugins/settings", body);
			const loadSettings = () => settingsRequest({ action: "read" });
			const saveSettings = (key, value) => settingsRequest({ action: "set", key, value });
			const loadGlobalRules = () => settingsRequest({ action: "read-rules", scope: "global" });
			const saveGlobalRules = (content) => settingsRequest({ action: "write-rules", scope: "global", content });
			const loadProjectRules = (workspaceId) => settingsRequest({ action: "read-rules", scope: "project", workspaceId });
			const saveProjectRules = (workspaceId, content) => settingsRequest({ action: "write-rules", scope: "project", workspaceId, content });
			const loadWorkspaces = () => settingsRequest({ action: "list-workspaces" });
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "dsh-hiss-plugins",
				order: 80,
				label: () => t("settingsLabel"),
				locale: NS,
				inject: () => ({
					t,
					load: loadSettings,
					save: saveSettings,
					loadGlobalRules,
					saveGlobalRules,
					loadWorkspaces,
					loadProjectRules,
					saveProjectRules,
				})
			}, HissSettingsPage));
			mcpUi.store = createDialogStore();
			mcpUi.t = t;
			/**
			 * Call the host's dialog route: same origin, one JSON answer, failures as text.
			 * @param body - the request without its session id.
			 * @returns the answer's `value`.
			 */
			mcpUi.post = (body) => postJson("/hiss-mcp/action", body);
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
			ctx.slots.inject("shell.overlay", () => ctx.slots.register({
				name: "shell.overlay",
				id: "mcp.dialog",
				order: 901,
				locale: NS,
			}, McpDialog));
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
});
