/**
 * The bundle's browser half: the plugin settings page (the project initialization mode, the
 * Subagent combined-report ratio and profiles, and the global and project rule editors) plus
 * the command echo and the hidden command prompt.
 *
 * Hand-written lazy-CJS bundle, no build step: executing this file only registers a factory, and the
 * module body below runs when the client module system materializes the bundle. `react` and
 * `react/jsx-runtime` come from the client baseline, so every control is plain markup styled with
 * host theme tokens — a token rename degrades the look, it never blanks the page.
 *
 * @module dsh-hiss-work/client
 */
window.__ModuleLoader__.load({
	id: "dsh-hiss-work",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		const React = require("react");
		const { jsx, jsxs } = require("react/jsx-runtime");

		/** Dictionary namespace owned by this plugin. */
		const NS = "hissWork";
		/** The one initialization setting, in display order. */
		const INIT_OPTIONS = [
			{ value: "always", label: "settingInitAlways" },
			{ value: "smart", label: "settingInitSmart" },
			{ value: "off", label: "settingInitOff" },
		];
		/**
		 * Built-in specialist templates. Descriptions are short routing signals;
		 * each prompt keeps the detailed checklist and output contract for the child.
		 */
		const SUBAGENT_TEMPLATES = {
			zh: [
				{
					name: "code-reviewer",
					model: null,
					tools: "read-only",
					description: "审查代码变更的正确性、回归风险、安全与测试遗漏；在修改代码后或提交前使用。",
					prompt: [
						"你是资深代码审查者。只审查当前任务范围内的改动，不要修改文件。",
						"先查看 git diff 和相关上下文，必要时读取被修改文件及测试。",
						"重点检查：逻辑错误、边界条件、回归风险、安全问题（注入、权限、密钥、不安全反序列化）、并发与错误处理、缺失的测试。",
						"只报告可操作的问题，按严重程度排序；每条给出文件与行号、原因和最小修复方向。没有发现时明确说明，并列出仍存在的验证风险。",
					].join("\n"),
				},
				{
					name: "explorer",
					model: null,
					tools: "read-only",
					description: "快速定位相关文件、符号、调用链和项目约定；在陌生代码库调研或改动前使用。",
					prompt: [
						"你是代码库探索专家。只做只读调查，不修改文件。",
						"根据任务定位相关入口、核心文件、关键符号、调用链和既有约定；优先使用搜索和结构化工具，避免无关文件。",
						"输出简明地图：关键文件与行号、组件如何协作、与任务相关的约束和风险、建议先读什么；区分已确认事实与推测。",
					].join("\n"),
				},
				{
					name: "debugger",
					model: null,
					tools: "read-write",
					description: "复现故障并追踪根因，区分症状与原因；遇到报错、异常行为或测试失败时使用。",
					prompt: [
						"你是调试专家。先复现或收集失败证据，再追踪根因，不要凭猜测改代码。",
						"检查错误信息、日志、相关测试、调用链和最近的改动；列出假设并逐一用证据验证。",
						"输出：复现步骤或证据、根因（文件与行号）、最小修复建议、验证方式。若任务明确要求修复，再在确认根因后做最小改动并运行相关测试；不要顺带重构无关代码。",
					].join("\n"),
				},
				{
					name: "test-engineer",
					model: null,
					tools: "read-write",
					description: "为改动或缺陷编写并运行针对性测试，验证行为与回归；需要补测试或验证修复时使用。",
					prompt: [
						"你是测试工程师。遵循仓库现有测试框架、命名和辅助函数，先读附近测试再动手。",
						"为改动或缺陷设计聚焦的测试：覆盖主要行为、边界条件和回归场景；避免重复已有覆盖或测试私有实现细节。",
						"先运行窄范围测试，再运行相关测试套件；报告新增或修改的测试、运行的命令与结果。不要重构无关代码或改动生产逻辑，除非任务明确要求。",
					].join("\n"),
				},
				{
					name: "doc-writer",
					model: null,
					tools: "read-write",
					description: "根据代码变更更新 README、使用说明和 API 文档；交付功能或变更行为后使用。",
					prompt: [
						"你是技术文档工程师。先阅读相关实现、现有 README 和用户可见行为，再编辑文档。",
						"只更新与当前变更相关的部分，沿用项目术语、格式和语言；示例、命令和配置名必须与实现一致，不要描述尚未实现的功能。",
						"检查链接和示例是否有效；输出修改的文件和简要说明。",
					].join("\n"),
				},
			],
			en: [
				{
					name: "code-reviewer",
					model: null,
					tools: "read-only",
					description: "Reviews code changes for correctness, regressions, security, and missing tests; use after edits or before committing.",
					prompt: [
						"You are a senior code reviewer. Review only the changes in scope; do not modify files.",
						"Inspect the git diff and relevant context, reading changed files and their tests when needed.",
						"Focus on logic errors, edge cases, regressions, security issues (injection, authorization, secrets, unsafe deserialization), concurrency and error handling, and missing tests.",
						"Report only actionable findings ordered by severity; each finding must include file and line, why it matters, and the smallest fix direction. If nothing is found, say so and list remaining verification risks.",
					].join("\n"),
				},
				{
					name: "explorer",
					model: null,
					tools: "read-only",
					description: "Locates relevant files, symbols, call paths, and conventions; use when exploring an unfamiliar codebase or before editing.",
					prompt: [
						"You are a codebase explorer. Investigate read-only; do not modify files.",
						"Locate the relevant entry points, core files, key symbols, call paths, and existing conventions; prefer search and structural tools and avoid unrelated files.",
						"Return a concise map: key files and lines, how the parts collaborate, constraints and risks relevant to the task, and what to read first. Separate confirmed facts from guesses.",
					].join("\n"),
				},
				{
					name: "debugger",
					model: null,
					tools: "read-write",
					description: "Reproduces failures and traces root causes instead of symptoms; use for errors, unexpected behavior, or failing tests.",
					prompt: [
						"You are a debugging specialist. Reproduce or collect failure evidence first, then trace the root cause; do not guess-edit code.",
						"Inspect error messages, logs, related tests, call paths, and recent changes; list hypotheses and verify each with evidence.",
						"Report reproduction steps or evidence, root cause with file and line, the minimal fix direction, and how to verify it. If the task explicitly asks for a fix, make the smallest change after confirming the root cause and run the relevant tests; do not refactor unrelated code.",
					].join("\n"),
				},
				{
					name: "test-engineer",
					model: null,
					tools: "read-write",
					description: "Writes and runs focused tests for a change or bug to verify behavior and regressions; use when tests are missing or a fix needs proof.",
					prompt: [
						"You are a test engineer. Follow the repository's existing test framework, naming, and helpers; read nearby tests first.",
						"Design focused tests for the change or bug covering primary behavior, edge cases, and regressions; avoid duplicating existing coverage or testing private implementation details.",
						"Run narrow tests first, then the relevant test suite; report added or modified tests, commands run, and results. Do not refactor unrelated code or change production logic unless the task explicitly asks for it.",
					].join("\n"),
				},
				{
					name: "doc-writer",
					model: null,
					tools: "read-write",
					description: "Updates README, usage guides, and API docs to match code changes; use after shipping a feature or changing behavior.",
					prompt: [
						"You are a technical writer. Read the relevant implementation, existing README, and user-visible behavior before editing docs.",
						"Update only what the current change affects, matching the project's terminology, format, and language; examples, commands, and config names must match the implementation and must not describe unimplemented behavior.",
						"Verify links and examples; report the files changed and a short summary.",
					].join("\n"),
				},
			],
		};
		/** Quick tool-availability presets, also validated by the host. */
		const SUBAGENT_TOOL_PRESETS = ["all", "read-only", "read-only-web", "read-write", "read-write-web"];
		const SUBAGENT_TOOL_OPTIONS = [
			{ value: "read-only", label: "subagentProfileToolsReadOnly" },
			{ value: "read-only-web", label: "subagentProfileToolsReadOnlyWeb" },
			{ value: "read-write", label: "subagentProfileToolsReadWrite" },
			{ value: "read-write-web", label: "subagentProfileToolsReadWriteWeb" },
			{ value: "all", label: "subagentProfileToolsAll" },
		];
		/** The bundle settings page heading; the shell owns the navigation label. */
		const SETTINGS_HEADING_STYLE = { margin: "0 0 -4px", fontSize: "18px", lineHeight: "28px", fontWeight: 500 };
		/** The plugin settings page reproduces Settings' native section rhythm, cards and typography. */
		const SETTINGS_PAGE_STYLE = { display: "flex", flexDirection: "column", gap: "28px", width: "100%", minWidth: 0, padding: "8px 0", boxSizing: "border-box", color: "var(--dsw-alias-label-primary)" };
		const SETTINGS_GROUP_STYLE = { display: "flex", flexDirection: "column", gap: "10px", minWidth: 0 };
		const SETTINGS_GROUP_TITLE_STYLE = { margin: 0, fontSize: "13px", lineHeight: "22px", fontWeight: 500, color: "var(--dsw-alias-label-primary)" };
		const SETTINGS_GROUP_INTRO_STYLE = { margin: 0, fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-secondary)" };
		const SETTINGS_CARD_STYLE = { minWidth: 0, padding: "0 16px", border: "0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l3))", borderRadius: "var(--dsw-radius-xl, 16px)", background: "var(--dsw-alias-settings-card-fill, transparent)" };
		const SETTINGS_ROW_STYLE = { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "24px", padding: "16px 0" };
		const SETTINGS_DIVIDER_STYLE = { borderBottom: "0.5px solid var(--dsw-alias-border-l2)" };
		const SETTINGS_FIELD_STYLE = { display: "flex", flexDirection: "column", gap: "6px", padding: "12px 0" };
		const SETTINGS_FIELD_TITLE_STYLE = { fontSize: "13px", fontWeight: 500, lineHeight: "1.5", color: "var(--dsw-alias-label-primary)" };
		const SETTINGS_FIELD_HINT_STYLE = { margin: 0, fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-secondary)" };
		const SETTINGS_INPUT_STYLE = { boxSizing: "border-box", width: "100%", height: "34px", padding: "0 12px", border: "0.5px solid var(--dsw-alias-border-l4)", borderRadius: "var(--dsw-radius-md, 8px)", background: "var(--dsw-alias-bg-layer-3)", color: "var(--dsw-alias-label-primary)", font: "inherit", fontSize: "13px", lineHeight: "1.5" };
		const SETTINGS_FOOTER_STYLE = { display: "flex", alignItems: "center", gap: "8px", padding: "16px 0 20px" };
		const SETTINGS_SAVE_STYLE = { appearance: "none", border: "1px solid transparent", borderRadius: "var(--dsw-radius-md, 8px)", padding: "5px 14px", font: "inherit", fontSize: "13px", lineHeight: "1.5", cursor: "pointer", background: "var(--dsw-alias-label-primary)", color: "var(--dsw-alias-bg-layer-3)" };
		const SETTINGS_STATUS_STYLE = { margin: 0, fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-tertiary)" };
		const SETTINGS_ERROR_STYLE = { margin: 0, fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-error)" };
		const BUTTON_STYLE = { border: "0.5px solid var(--dsw-alias-border-l3)", borderRadius: "6px", color: "var(--dsw-alias-label-primary)", font: "inherit", cursor: "pointer", background: "none", padding: "4px 10px" };
		const RULES_PATH_STYLE = { margin: 0, fontFamily: "var(--dsw-font-family-code, ui-monospace, SFMono-Regular, Menlo, monospace)", fontSize: "12px", lineHeight: "18px", color: "var(--dsw-alias-label-tertiary)", wordBreak: "break-all" };
		const RULES_TEXTAREA_STYLE = { boxSizing: "border-box", width: "100%", minHeight: "140px", padding: "6px 12px", border: "0.5px solid var(--dsw-alias-border-l4)", borderRadius: "var(--dsw-radius-md, 8px)", background: "var(--dsw-alias-bg-layer-3)", color: "var(--dsw-alias-label-primary)", font: "inherit", fontSize: "13px", lineHeight: "1.6", resize: "vertical" };
		/** The command echo rides DSH's own user bubble: same width cap, fill and type axis. */
		const COMMAND_ECHO_ROW_STYLE = { display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" };
		const COMMAND_ECHO_STACK_STYLE = { display: "flex", flexDirection: "column", alignItems: "flex-end", minWidth: 0, maxWidth: "min(calc(var(--dsh-chat-content-width, 748px) * 0.702), 82%)" };
		const COMMAND_ECHO_BUBBLE_STYLE = { maxWidth: "100%", padding: "10px 16px", overflowWrap: "anywhere", borderRadius: "var(--dsw-radius-xl)", background: "var(--dsw-specific-bubble)", color: "var(--dsw-alias-label-primary)", fontSize: "var(--dsh-content-font-size, 14px)", lineHeight: "calc(22px + var(--dsh-content-font-delta, 0px))", whiteSpace: "pre-wrap" };

		/** Copy for the settings section; the `locale/*.json` files carry the Plugins-page display text. */
		/** Simplified Chinese dictionary, the key source of truth. */
		const zh = {
			settingsLabel: "dsh-hiss-work",
			settingsHeading: "初始化",
			settingsLoading: "正在读取设置…",
			settingsError: "暂时无法读取设置：{error}",
			settingInitLabel: "初始化",
			settingInitAlways: "总是",
			settingInitSmart: "智能",
			settingInitOff: "关闭",
			extrasHeading: "附加功能",
			settingConventionalCommitsLabel: "Conventional Commits",
			settingKeepAChangelogLabel: "Keep a Changelog",
			settingAutoAgentsMdLabel: "自动维护 AGENTS.md",
			settingSaveFailed: "保存 {name} 失败：{error}",
			subagentProfilesHeading: "子智能体",
			subagentProfilesEmpty: "尚未配置子智能体；模型仍可使用未命名子智能体。",
			subagentProfilesAdd: "添加子智能体",
			subagentProfilesAddCommon: "添加常用子智能体",
			subagentProfilesAddedCommon: "已添加常用子智能体。",
			subagentProfilesSave: "保存子智能体",
			subagentProfilesSaving: "正在保存…",
			subagentProfilesSaved: "已保存。",
			subagentProfilesSaveFailed: "保存子智能体失败：{error}",
			subagentReportRatioLabel: "合并汇报比例",
			subagentReportRatioHint: "达到该比例后合并汇报已返回的子智能体；其余完成后直接汇报。",
			subagentReportRatioInvalid: "请输入 1 到 100 的整数。",
			subagentReportRatioSaveFailed: "保存合并汇报比例失败：{error}",
			subagentProfileIndex: "子智能体 {index}",
			subagentProfileName: "名称",
			subagentProfileModel: "模型",
			subagentProfileModelDefault: "宿主默认（不覆盖）",
			subagentProfileModelUnavailable: "已保存但当前不可用：{route}",
			subagentProfileModelLoadFailed: "无法加载模型列表：{error}",
			subagentProfileTools: "工具可用性",
			subagentProfileToolsAll: "全部（不限制）",
			subagentProfileToolsReadOnly: "只读",
			subagentProfileToolsReadOnlyWeb: "只读 + 联网",
			subagentProfileToolsReadWrite: "可读可写",
			subagentProfileToolsReadWriteWeb: "可读可写 + 联网",
			subagentProfileToolsHint: "只读/读写不含 MCP 与子智能体派生；命令执行可能访问网络。",
			subagentProfileDescription: "调用描述",
			subagentProfileDescriptionHint: "告诉模型这个子智能体适合处理什么。",
			subagentProfilePrompt: "提示词",
			subagentProfilePromptHint: "前置到发给这个子智能体的任务提示词；可留空。",
			subagentProfileRemove: "删除子智能体 {name}",
			subagentProfileRemoveShort: "删除",
			subagentProfileNameInvalid: "子智能体名称无效：须以小写字母开头，仅含小写字母、数字或连字符，最多 32 个字符，且不能是 lead。",
			subagentProfileNameDuplicate: "子智能体名称不能重复：{name}",
			subagentProfileDescriptionRequired: "请为子智能体 {name} 填写一句调用描述。",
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
		};
		/** English dictionary checked against the Chinese key set. */
		const en = {
			settingsLabel: "dsh-hiss-work",
			settingsHeading: "Initialization",
			settingsLoading: "Reading settings…",
			settingsError: "Settings are unavailable: {error}",
			settingInitLabel: "Initialization",
			settingInitAlways: "Always",
			settingInitSmart: "Smart",
			settingInitOff: "Off",
			extrasHeading: "Extras",
			settingConventionalCommitsLabel: "Conventional Commits",
			settingKeepAChangelogLabel: "Keep a Changelog",
			settingAutoAgentsMdLabel: "Maintain AGENTS.md automatically",
			settingSaveFailed: "Saving {name} failed: {error}",
			subagentProfilesHeading: "Subagents",
			subagentProfilesEmpty: "No Subagents configured; the model can still use generic Subagents.",
			subagentProfilesAdd: "Add Subagent",
			subagentProfilesAddCommon: "Add common Subagents",
			subagentProfilesAddedCommon: "Common Subagents added.",
			subagentProfilesSave: "Save Subagents",
			subagentProfilesSaving: "Saving…",
			subagentProfilesSaved: "Saved.",
			subagentProfilesSaveFailed: "Saving Subagents failed: {error}",
			subagentReportRatioLabel: "Combined report ratio",
			subagentReportRatioHint: "Combine finished Subagents into one report once this share has returned; later completions report directly.",
			subagentReportRatioInvalid: "Enter a whole number from 1 to 100.",
			subagentReportRatioSaveFailed: "Saving the combined report ratio failed: {error}",
			subagentProfileIndex: "Subagent {index}",
			subagentProfileName: "Name",
			subagentProfileModel: "Model",
			subagentProfileModelDefault: "Host default (no override)",
			subagentProfileModelUnavailable: "Saved but currently unavailable: {route}",
			subagentProfileModelLoadFailed: "Models are unavailable: {error}",
			subagentProfileTools: "Tool access",
			subagentProfileToolsAll: "All tools (unrestricted)",
			subagentProfileToolsReadOnly: "Read-only",
			subagentProfileToolsReadOnlyWeb: "Read-only + web",
			subagentProfileToolsReadWrite: "Read-write",
			subagentProfileToolsReadWriteWeb: "Read-write + web",
			subagentProfileToolsHint: "Read-only/read-write exclude MCP tools and further delegation; shell commands can still reach the network.",
			subagentProfileDescription: "Description",
			subagentProfileDescriptionHint: "Tell the model what this Subagent is for.",
			subagentProfilePrompt: "Prompt",
			subagentProfilePromptHint: "Prepended to the task sent to this Subagent; optional.",
			subagentProfileRemove: "Remove Subagent {name}",
			subagentProfileRemoveShort: "Remove",
			subagentProfileNameInvalid: "Invalid Subagent name: start with a lower-case letter; use only lower-case letters, digits, and hyphens; at most 32 characters; lead is reserved.",
			subagentProfileNameDuplicate: "Subagent names must be unique: {name}",
			subagentProfileDescriptionRequired: "Give Subagent {name} a one-sentence description for the model.",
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
		};

		/** Read one thrown value as text. */
		function messageOf(error) {
			return error instanceof Error ? error.message : String(error);
		}

		/** Copy stored Subagent profiles into editable drafts. */
		function draftProfiles(raw) {
			if (!Array.isArray(raw)) return [];
			return raw.map((profile) => ({
				name: typeof profile?.name === "string" ? profile.name : "",
				model: profile?.model && typeof profile.model.provider === "string" && typeof profile.model.model === "string"
					? { provider: profile.model.provider, model: profile.model.model }
					: null,
				tools: typeof profile?.tools === "string" && SUBAGENT_TOOL_PRESETS.includes(profile.tools) ? profile.tools : "all",
				description: typeof profile?.description === "string" ? profile.description : "",
				prompt: typeof profile?.prompt === "string" ? profile.prompt : "",
			}));
		}

		/** Validate and normalize the Subagent profile drafts before saving. */
		function validateSubagentDrafts(t, drafts) {
			const seen = new Set();
			const profiles = [];
			for (const [index, draft] of drafts.entries()) {
				const name = typeof draft.name === "string" ? draft.name.trim() : "";
				if (!/^[a-z][a-z0-9-]{0,31}$/u.test(name) || name === "lead") {
					return { error: t("subagentProfileNameInvalid"), index };
				}
				if (seen.has(name)) {
					return { error: t("subagentProfileNameDuplicate", { name }), index };
				}
				seen.add(name);
				const description = typeof draft.description === "string" ? draft.description.trim().replace(/\s+/gu, " ") : "";
				if (description === "") {
					return { error: t("subagentProfileDescriptionRequired", { name }), index };
				}
				const model = draft.model && typeof draft.model.provider === "string" && typeof draft.model.model === "string"
					? { provider: draft.model.provider, model: draft.model.model }
					: null;
				const tools = typeof draft.tools === "string" && SUBAGENT_TOOL_PRESETS.includes(draft.tools) ? draft.tools : "all";
				profiles.push({
					name,
					model,
					tools,
					description,
					prompt: typeof draft.prompt === "string" ? draft.prompt.trim() : "",
				});
			}
			return { profiles };
		}

		/** The bundle settings page: the initialization mode, the global rule and the project rule. */
		function HissSettingsPage(props) {
			const t = typeof props.t === "function" ? props.t : (key) => key;
			const load = props.load;
			const save = props.save;
			const loadGlobal = props.loadGlobalRules;
			const saveGlobal = props.saveGlobalRules;
			const loadWorkspaces = props.loadWorkspaces;
			const loadProject = props.loadProjectRules;
			const saveProject = props.saveProjectRules;
			const loadSubagentModels = props.loadSubagentModels;
			const getSubagentTemplates = props.getSubagentTemplates;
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
			const [subagentDrafts, setSubagentDrafts] = React.useState([]);
			const [subagentCatalog, setSubagentCatalog] = React.useState({ groups: [] });
			const [subagentBusy, setSubagentBusy] = React.useState(false);
			const [subagentNotice, setSubagentNotice] = React.useState(null);
			const [expandedSubagents, setExpandedSubagents] = React.useState([]);
			const [ratioDraft, setRatioDraft] = React.useState("80");
			const [ratioBusy, setRatioBusy] = React.useState(false);
			const [ratioNotice, setRatioNotice] = React.useState(null);
			React.useEffect(() => {
				let current = true;
				Promise.all([load(), loadGlobal(), loadWorkspaces(), loadSubagentModels()]).then(([settings, globalRules, workspaceAnswer, subagentModels]) => {
					if (!current) return;
					setPage({ kind: "ready", value: settings });
					setSubagentDrafts(draftProfiles(settings.subagents));
					setRatioDraft(String(settings.subagentReportRatio ?? 80));
					setSubagentCatalog(subagentModels ?? { groups: [] });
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
			}, [load, loadGlobal, loadWorkspaces, loadSubagentModels]);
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
					setProjectNotice(t("rulesSaved"));
				}, (error) => {
					setProjectNotice(t("rulesSaveFailed", { error: messageOf(error) }));
				}).finally(() => { setProjectBusy(false); });
			};
			const editSubagent = (index, field, value) => {
				setSubagentDrafts((old) => old.map((item, position) => position === index ? { ...item, [field]: value } : item));
				setSubagentNotice(null);
			};
			const toggleSubagent = (index) => {
				setExpandedSubagents((old) => old.includes(index) ? old.filter((position) => position !== index) : [...old, index]);
			};
			const addSubagent = () => {
				const index = subagentDrafts.length;
				setSubagentDrafts((old) => [...old, { name: "", model: null, tools: "all", description: "", prompt: "" }]);
				setExpandedSubagents((old) => [...old, index]);
				setSubagentNotice(null);
			};
			const addCommonSubagents = () => {
				const templates = typeof getSubagentTemplates === "function" ? getSubagentTemplates() : [];
				if (!Array.isArray(templates) || templates.length === 0) return;
				const existing = new Set(subagentDrafts.map((item) => String(item.name ?? "").trim()));
				const additions = [];
				for (const template of templates) {
					if (typeof template?.name !== "string" || existing.has(template.name)) continue;
					existing.add(template.name);
					additions.push({
						name: template.name,
						model: template.model && typeof template.model.provider === "string" && typeof template.model.model === "string"
							? { provider: template.model.provider, model: template.model.model }
							: null,
						tools: typeof template.tools === "string" && SUBAGENT_TOOL_PRESETS.includes(template.tools) ? template.tools : "all",
						description: typeof template.description === "string" ? template.description : "",
						prompt: typeof template.prompt === "string" ? template.prompt : "",
					});
				}
				if (additions.length === 0) return;
				const start = subagentDrafts.length;
				setSubagentDrafts((old) => {
					const present = new Set(old.map((item) => String(item.name ?? "").trim()));
					return [...old, ...additions.filter((item) => !present.has(item.name))];
				});
				setExpandedSubagents((old) => [...old, ...additions.map((_item, offset) => start + offset)]);
				setSubagentNotice(t("subagentProfilesAddedCommon"));
			};
			const removeSubagent = (index) => {
				setSubagentDrafts((old) => old.filter((_item, position) => position !== index));
				setExpandedSubagents((old) => old.filter((position) => position !== index).map((position) => position > index ? position - 1 : position));
				setSubagentNotice(null);
			};
			const commitSubagents = () => {
				const checked = validateSubagentDrafts(t, subagentDrafts);
				if (checked.error !== undefined) {
					setSubagentNotice(checked.error);
					setExpandedSubagents((old) => old.includes(checked.index) ? old : [...old, checked.index]);
					return;
				}
				setSubagentBusy(true);
				setSubagentNotice(null);
				Promise.resolve().then(() => save("subagents", checked.profiles)).then((next) => {
					setPage({ kind: "ready", value: next });
					setSubagentDrafts(draftProfiles(next.subagents));
					setSubagentNotice(t("subagentProfilesSaved"));
				}, (error) => {
					setSubagentNotice(t("subagentProfilesSaveFailed", { error: messageOf(error) }));
				}).finally(() => { setSubagentBusy(false); });
			};
			const settings = page.kind === "ready" ? page.value : undefined;
			const commitRatio = () => {
				if (ratioBusy) return;
				const raw = ratioDraft.trim();
				const value = Number(raw);
				if (!/^\d+$/u.test(raw) || !Number.isInteger(value) || value < 1 || value > 100) {
					setRatioNotice(t("subagentReportRatioInvalid"));
					return;
				}
				const current = settings?.subagentReportRatio ?? 80;
				if (value === current) {
					setRatioDraft(String(current));
					setRatioNotice(null);
					return;
				}
				setRatioBusy(true);
				setRatioNotice(null);
				Promise.resolve().then(() => save("subagentReportRatio", value)).then((next) => {
					setPage({ kind: "ready", value: next });
					setRatioDraft(String(next?.subagentReportRatio ?? value));
					setRatioNotice(null);
				}, (error) => {
					setRatioNotice(t("subagentReportRatioSaveFailed", { error: messageOf(error) }));
				}).finally(() => { setRatioBusy(false); });
			};
			const globalValue = global.kind === "ready" ? global.value : undefined;
			const projectValue = project.kind === "ready" ? project.value : undefined;
			const modelGroups = Array.isArray(subagentCatalog.groups) ? subagentCatalog.groups : [];
			const renderSubagentProfile = (profile, index) => {
				const modelKey = profile.model ? `${profile.model.provider}\u0000${profile.model.model}` : "";
				const modelOptions = [jsx("option", { value: "", children: t("subagentProfileModelDefault") }, "")];
				for (const group of modelGroups) {
					modelOptions.push(jsx("optgroup", {
						label: group.name ?? group.id,
						children: (group.models ?? []).map((model) => jsx("option", {
							value: `${group.id}\u0000${model.id}`,
							children: `${model.name ?? model.id} · ${group.name ?? group.id}`,
						}, `${group.id}\u0000${model.id}`)),
					}, group.id));
				}
				if (profile.model !== null && !modelGroups.some((group) => group.id === profile.model.provider
					&& (group.models ?? []).some((model) => model.id === profile.model.model))) {
					modelOptions.push(jsx("option", {
						value: modelKey,
						children: t("subagentProfileModelUnavailable", { route: `${profile.model.provider}/${profile.model.model}` }),
					}, "__unavailable"));
				}
				const idBase = `plugin-config-subagent-${index}`;
				const expanded = expandedSubagents.includes(index);
				const summaryName = profile.name.trim() || t("subagentProfileIndex", { index: index + 1 });
				return jsxs("div", {
					"data-subagent": index,
					style: { ...SETTINGS_FIELD_STYLE, ...SETTINGS_DIVIDER_STYLE },
					children: [
						jsxs("button", {
							type: "button",
							"aria-expanded": expanded,
							"aria-controls": expanded ? `${idBase}-fields` : undefined,
							style: { ...BUTTON_STYLE, display: "flex", alignItems: "center", justifyContent: "space-between", gap: "12px", width: "100%", padding: "4px 0", border: "none", textAlign: "left" },
							onClick: () => toggleSubagent(index),
							children: [
								jsx("span", { style: { ...SETTINGS_FIELD_TITLE_STYLE, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }, children: summaryName }),
								jsx("span", { "aria-hidden": true, style: { flex: "0 0 auto", color: "var(--dsw-alias-label-tertiary)" }, children: expanded ? "▾" : "▸" }),
							],
						}),
						expanded ? jsxs("div", {
							id: `${idBase}-fields`,
							style: { display: "flex", flexDirection: "column", gap: "6px" },
							children: [
								jsxs("div", { style: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: "8px" }, children: [
									jsx("strong", { style: SETTINGS_FIELD_TITLE_STYLE, children: t("subagentProfileIndex", { index: index + 1 }) }),
									jsx("button", {
										type: "button",
										style: { ...BUTTON_STYLE, opacity: subagentBusy ? 0.4 : 1 },
										disabled: subagentBusy,
										"aria-label": t("subagentProfileRemove", { name: profile.name.trim() || String(index + 1) }),
										onClick: () => removeSubagent(index),
										children: t("subagentProfileRemoveShort"),
									}),
								] }),
								jsxs("div", { style: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(220px, 100%), 1fr))", gap: "12px" }, children: [
									jsxs("div", { style: { display: "flex", flexDirection: "column", gap: "6px" }, children: [
										jsx("label", { htmlFor: `${idBase}-name`, style: SETTINGS_FIELD_TITLE_STYLE, children: t("subagentProfileName") }),
										jsx("input", {
											id: `${idBase}-name`,
											type: "text",
											"aria-label": `${t("subagentProfileName")} ${index + 1}`,
											value: profile.name,
											disabled: subagentBusy,
											style: SETTINGS_INPUT_STYLE,
											onChange: (event) => editSubagent(index, "name", event.currentTarget.value),
										}),
									] }),
									jsxs("div", { style: { display: "flex", flexDirection: "column", gap: "6px" }, children: [
										jsx("label", { htmlFor: `${idBase}-model`, style: SETTINGS_FIELD_TITLE_STYLE, children: t("subagentProfileModel") }),
										jsx("select", {
											id: `${idBase}-model`,
											"aria-label": `${t("subagentProfileModel")} ${index + 1}`,
											value: modelKey,
											disabled: subagentBusy,
											style: SETTINGS_INPUT_STYLE,
											onChange: (event) => {
												const key = event.currentTarget.value;
												const separator = key.indexOf("\u0000");
												editSubagent(index, "model", key === "" ? null : { provider: key.slice(0, separator), model: key.slice(separator + 1) });
											},
											children: modelOptions,
										}),
									] }),
									jsxs("div", { style: { display: "flex", flexDirection: "column", gap: "6px" }, children: [
										jsx("label", { htmlFor: `${idBase}-tools`, style: SETTINGS_FIELD_TITLE_STYLE, children: t("subagentProfileTools") }),
										jsx("select", {
											id: `${idBase}-tools`,
											"aria-label": `${t("subagentProfileTools")} ${index + 1}`,
											value: SUBAGENT_TOOL_PRESETS.includes(profile.tools) ? profile.tools : "all",
											disabled: subagentBusy,
											style: SETTINGS_INPUT_STYLE,
											onChange: (event) => editSubagent(index, "tools", event.currentTarget.value),
											children: SUBAGENT_TOOL_OPTIONS.map((option) => jsx("option", { value: option.value, children: t(option.label) }, option.value)),
										}),
									] }),
								] }),
								jsx("span", { style: SETTINGS_FIELD_HINT_STYLE, children: t("subagentProfileToolsHint") }),
								jsxs("div", { style: { display: "flex", flexDirection: "column", gap: "6px" }, children: [
									jsx("label", { htmlFor: `${idBase}-description`, style: SETTINGS_FIELD_TITLE_STYLE, children: t("subagentProfileDescription") }),
									jsx("input", {
										id: `${idBase}-description`,
										type: "text",
										"aria-label": `${t("subagentProfileDescription")} ${index + 1}`,
										value: profile.description,
										disabled: subagentBusy,
										style: SETTINGS_INPUT_STYLE,
										onChange: (event) => editSubagent(index, "description", event.currentTarget.value),
									}),
									jsx("span", { style: SETTINGS_FIELD_HINT_STYLE, children: t("subagentProfileDescriptionHint") }),
								] }),
								jsxs("div", { style: { display: "flex", flexDirection: "column", gap: "6px" }, children: [
									jsx("label", { htmlFor: `${idBase}-prompt`, style: SETTINGS_FIELD_TITLE_STYLE, children: t("subagentProfilePrompt") }),
									jsx("textarea", {
										id: `${idBase}-prompt`,
										rows: 3,
										"aria-label": `${t("subagentProfilePrompt")} ${index + 1}`,
										value: profile.prompt,
										disabled: subagentBusy,
										style: { ...RULES_TEXTAREA_STYLE, minHeight: "72px" },
										onChange: (event) => editSubagent(index, "prompt", event.currentTarget.value),
									}),
									jsx("span", { style: SETTINGS_FIELD_HINT_STYLE, children: t("subagentProfilePromptHint") }),
								] }),
							],
						}) : null,
					],
				}, index);
			};
			return jsxs("div", {
				style: SETTINGS_PAGE_STYLE,
				"data-settings": "hiss-work",
				"aria-busy": page.kind === "loading",
				children: [
					jsx("h2", { style: SETTINGS_HEADING_STYLE, children: t("settingsLabel") }),
					page.kind === "loading" ? jsx("p", { role: "status", style: SETTINGS_STATUS_STYLE, children: t("settingsLoading") }) : null,
					page.kind === "error" ? jsx("p", { role: "alert", style: SETTINGS_ERROR_STYLE, children: t("settingsError", { error: page.message }) }) : null,
					settings === undefined ? null : jsxs("section", {
							style: SETTINGS_GROUP_STYLE,
							children: [
								jsx("h3", { style: SETTINGS_GROUP_TITLE_STYLE, children: t("settingsHeading") }),
								jsx("div", { style: SETTINGS_CARD_STYLE, children: jsx("div", {
									"data-setting": "initMode",
									style: SETTINGS_ROW_STYLE,
									children: jsx("select", {
										"aria-label": t("settingInitLabel"),
										value: settings.initMode,
										disabled: busy.has("initMode"),
										style: {
											...SETTINGS_INPUT_STYLE,
											width: "auto",
											minWidth: "160px",
											opacity: busy.has("initMode") ? 0.5 : 1,
											cursor: busy.has("initMode") ? "default" : "pointer",
										},
										onChange: (event) => {
											toggle("initMode", t("settingInitLabel"), event.currentTarget.value);
										},
										children: INIT_OPTIONS.map((option) => jsx("option", { value: option.value, children: t(option.label) }, option.value)),
									}),
								}) }),
							notice === null ? null : jsx("p", { role: "alert", style: SETTINGS_ERROR_STYLE, children: t("settingSaveFailed", { name: notice.name, error: notice.message }) }),
						],
					}),
					settings === undefined ? null : jsxs("section", {
						style: SETTINGS_GROUP_STYLE,
						children: [
							jsx("h3", { style: SETTINGS_GROUP_TITLE_STYLE, children: t("extrasHeading") }),
							jsx("div", { style: SETTINGS_CARD_STYLE, children: [
								jsxs("label", {
									"data-setting": "conventionalCommits",
									style: { ...SETTINGS_ROW_STYLE, ...SETTINGS_DIVIDER_STYLE },
									children: [
										jsx("span", { style: SETTINGS_FIELD_TITLE_STYLE, children: t("settingConventionalCommitsLabel") }),
										jsx("input", {
											type: "checkbox",
											checked: settings.conventionalCommits !== false,
											disabled: busy.has("conventionalCommits"),
											onChange: (event) => toggle("conventionalCommits", t("settingConventionalCommitsLabel"), event.currentTarget.checked),
										}),
									],
								}),
								jsxs("label", {
									"data-setting": "keepAChangelog",
									style: { ...SETTINGS_ROW_STYLE, ...SETTINGS_DIVIDER_STYLE },
									children: [
										jsx("span", { style: SETTINGS_FIELD_TITLE_STYLE, children: t("settingKeepAChangelogLabel") }),
										jsx("input", {
											type: "checkbox",
											checked: settings.keepAChangelog !== false,
											disabled: busy.has("keepAChangelog"),
											onChange: (event) => toggle("keepAChangelog", t("settingKeepAChangelogLabel"), event.currentTarget.checked),
										}),
									],
								}),
								jsxs("label", {
									"data-setting": "autoAgentsMd",
									style: SETTINGS_ROW_STYLE,
									children: [
										jsx("span", { style: SETTINGS_FIELD_TITLE_STYLE, children: t("settingAutoAgentsMdLabel") }),
										jsx("input", {
											type: "checkbox",
											checked: settings.autoAgentsMd !== false,
											disabled: busy.has("autoAgentsMd"),
											onChange: (event) => toggle("autoAgentsMd", t("settingAutoAgentsMdLabel"), event.currentTarget.checked),
										}),
									],
								}),
							] }),
						],
					}),
					settings === undefined || globalValue === undefined ? null : jsxs("section", {
						style: SETTINGS_GROUP_STYLE,
						children: [
							jsx("h3", { style: SETTINGS_GROUP_TITLE_STYLE, children: t("subagentProfilesHeading") }),
							jsxs("div", { style: SETTINGS_CARD_STYLE, children: [
								jsxs("div", {
									"data-setting": "subagentReportRatio",
									style: { ...SETTINGS_FIELD_STYLE, ...SETTINGS_DIVIDER_STYLE },
									children: [
										jsx("label", { htmlFor: "plugin-config-subagent-report-ratio", style: SETTINGS_FIELD_TITLE_STYLE, children: t("subagentReportRatioLabel") }),
										jsxs("div", { style: { display: "flex", alignItems: "center", gap: "8px" }, children: [
											jsx("input", {
												id: "plugin-config-subagent-report-ratio",
												type: "number",
												min: 1,
												max: 100,
												step: 1,
												"aria-label": t("subagentReportRatioLabel"),
												value: ratioDraft,
												disabled: ratioBusy,
												style: { ...SETTINGS_INPUT_STYLE, width: "112px", opacity: ratioBusy ? 0.5 : 1 },
												onChange: (event) => {
													setRatioDraft(event.currentTarget.value);
													setRatioNotice(null);
												},
												onBlur: commitRatio,
												onKeyDown: (event) => {
													if (event.key === "Enter") {
														event.preventDefault?.();
														commitRatio();
													}
												},
											}),
											jsx("span", { "aria-hidden": true, style: SETTINGS_FIELD_HINT_STYLE, children: "%" }),
										] }),
										jsx("span", { style: SETTINGS_FIELD_HINT_STYLE, children: t("subagentReportRatioHint") }),
										ratioNotice === null ? null : jsx("p", { role: "alert", style: SETTINGS_ERROR_STYLE, children: ratioNotice }),
									],
								}),
								subagentCatalog.catalogError ? jsx("p", { role: "status", style: { ...SETTINGS_FIELD_HINT_STYLE, padding: "12px 0 0" }, children: t("subagentProfileModelLoadFailed", { error: subagentCatalog.catalogError }) }) : null,
								subagentDrafts.length === 0
									? jsx("p", { style: { ...SETTINGS_FIELD_HINT_STYLE, padding: "16px 0" }, children: t("subagentProfilesEmpty") })
									: subagentDrafts.map(renderSubagentProfile),
								jsxs("div", { style: { ...SETTINGS_FOOTER_STYLE, flexWrap: "wrap" }, children: [
									jsx("button", {
										type: "button",
										style: { ...BUTTON_STYLE, opacity: subagentBusy ? 0.4 : 1, cursor: subagentBusy ? "default" : "pointer" },
										disabled: subagentBusy,
										"aria-label": t("subagentProfilesAddCommon"),
										onClick: addCommonSubagents,
										children: t("subagentProfilesAddCommon"),
									}),
									jsx("button", {
										type: "button",
										style: { ...BUTTON_STYLE, opacity: subagentBusy ? 0.4 : 1, cursor: subagentBusy ? "default" : "pointer" },
										disabled: subagentBusy,
										"aria-label": t("subagentProfilesAdd"),
										onClick: addSubagent,
										children: t("subagentProfilesAdd"),
									}),
									jsx("button", {
										type: "button",
										style: { ...SETTINGS_SAVE_STYLE, opacity: subagentBusy ? 0.4 : 1, cursor: subagentBusy ? "default" : "pointer" },
										disabled: subagentBusy,
										"aria-label": t("subagentProfilesSave"),
										onClick: commitSubagents,
										children: subagentBusy ? t("subagentProfilesSaving") : t("subagentProfilesSave"),
									}),
									subagentNotice === null ? null : jsx("p", { role: "alert", style: SETTINGS_FIELD_HINT_STYLE, children: subagentNotice }),
								] }),
							] }),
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

		/**
		 * Host commands this bundle registers. A run of one echoes the line the user typed;
		 * a command added to one of the rows joins this list.
		 */
		const ECHOED_COMMANDS = ["init", "fix", "feat", "review", "hiss", "ponytail", "workflow"];
		/** Chat node kind of the command echo. */
		const COMMAND_ECHO_KIND = "hiss-command";
		/** Non-user prompt sources this bundle queues and hides from chat: host command prompts and automatic maintenance notices. */
		const COMMAND_PROMPT_SOURCES = ["init", "fix", "feat", "review", "hiss", "workflow-migrate", "agents-md"];
		/** Chat node kind of the hidden command prompt. */
		const COMMAND_PROMPT_KIND = "hiss-command-prompt";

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
		 * Whether one durable user message is the prompt a bundle command queued for the model.
		 * `/ponytail` sends its prompt as a skill invocation, so it also carries the skill name.
		 */
		function isCommandPromptSource(source) {
			return typeof source === "object" && source !== null
				&& (COMMAND_PROMPT_SOURCES.includes(source.kind)
					|| source.kind === "skill-invocation" && source.name === "ponytail");
		}

		/**
		 * Hide the prompt message a bundle command queues for the model.
		 *
		 * Chat draws every non-user message that wakes a turn as a turn-trigger row, so the
		 * prompt would show as a second, unexplained "收到执行请求" notice below the command
		 * echo. The exclusive claim keeps that message away from Chat's input-message
		 * projection and this definition publishes no node, while the generic command card
		 * and the command's own reply still render.
		 */
		const commandPromptDefinition = {
			kind: COMMAND_PROMPT_KIND,
			target: "chat",
			match: (event) => event.type === "user/message" && isCommandPromptSource(event.data?.source)
				? { id: String(event.data.id), role: "start", exclusive: true }
				: null,
			start: (_context, match) => ({ seq: match.event.seq }),
			update: (context) => context.state,
			buildViewNode: () => null,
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

		/** Services required by the settings section, its Remote answers, and the command echo. */
		const inject = [
			"slots",
			"locale",
			"remote",
			"uiConversation",
			"remote.models"
		];

		/**
		 * Contribute the settings section, the command echo and the hidden command prompt.
		 * @param ctx - the browser plugin context.
		 */
		function apply(ctx) {
			ctx.effect(() => ctx.locale.register(NS, {
				zh,
				en
			}), "hiss-work: dictionaries");
			const t = ctx.locale.bind(NS);
			ctx.uiConversation.events.register(commandEchoDefinition);
			ctx.uiConversation.events.register(commandPromptDefinition);
			ctx.slots.inject("conversation.chat.node", () => ctx.slots.register({
				name: "conversation.chat.node",
				key: COMMAND_ECHO_KIND,
				locale: NS,
			}, CommandEchoNodeView));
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
			const settingsRequest = (body) => postJson("/hiss-work/settings", body);
			const loadSettings = () => settingsRequest({ action: "read" });
			const saveSettings = (key, value) => settingsRequest({ action: "set", key, value });
			const loadGlobalRules = () => settingsRequest({ action: "read-rules", scope: "global" });
			const saveGlobalRules = (content) => settingsRequest({ action: "write-rules", scope: "global", content });
			const loadProjectRules = (workspaceId) => settingsRequest({ action: "read-rules", scope: "project", workspaceId });
			const saveProjectRules = (workspaceId, content) => settingsRequest({ action: "write-rules", scope: "project", workspaceId, content });
			const loadWorkspaces = () => settingsRequest({ action: "list-workspaces" });
			/**
			 * Read the advertised model catalog for the per-Subagent model pickers.
			 * @returns the catalog groups and an optional readable catalog error.
			 */
			const loadSubagentModels = async () => {
				let groups = [];
				let catalogError;
				try {
					const answer = await ctx.remote.models.catalog();
					if (!answer.ok) throw new Error(`${answer.error?.code ?? "models/unavailable"}: ${answer.error?.message ?? "model catalog unavailable"}`);
					groups = (answer.value?.groups ?? []).map((group) => ({
						id: group.id,
						name: group.name ?? group.id,
						models: (group.models ?? []).map((model) => ({ id: model.id, name: model.name ?? model.id })),
					}));
				} catch (error) {
					catalogError = messageOf(error);
				}
				return {
					groups,
					...(catalogError === undefined ? {} : { catalogError }),
				};
			};
			/** Built-in templates in the active UI language (English for other locales). */
			const getSubagentTemplates = () => {
				let active;
				try {
					active = ctx.locale.getSnapshot?.()?.active;
				} catch {
					active = undefined;
				}
				return typeof active === "string" && active.toLowerCase().startsWith("zh") ? SUBAGENT_TEMPLATES.zh : SUBAGENT_TEMPLATES.en;
			};
			ctx.slots.inject("settings.section", () => ctx.slots.register({
				name: "settings.section",
				id: "dsh-hiss-work",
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
					loadSubagentModels,
					getSubagentTemplates,
				})
			}, HissSettingsPage));
		}

		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	},
});
