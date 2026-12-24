import { homedir } from "node:os";
import { onSettingsChange, readSettingsSync, settingsPath } from "../setup/settings.js";
import { installCommitMsgHook, removeCommitMsgHook } from "./hooks.js";
import { CONVENTIONAL_COMMITS_RULE, CONVENTIONAL_COMMITS_SECTION, KEEP_A_CHANGELOG_RULE, KEEP_A_CHANGELOG_SECTION } from "./rules.js";
import { CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_SKILL, conventionalCommitsSkill, keepAChangelogSkill } from "./skills.js";

/**
 * The opt-out commit-convention add-on: two live-gated prompt sections, two
 * model-invocable skills and the managed git `commit-msg` hook. Both switches
 * (`conventionalCommits`, `keepAChangelog`) are on by default and take effect
 * without a restart: prompt text is read per assembly, the skill catalog is
 * re-synced on settings notifications and new sessions, and the managed hook is
 * installed, refreshed or removed for every active session's repository.
 *
 * @module dsh-hiss-work/conventions
 */

/** The two switches and the skill each one gates. */
const SKILL_SWITCHES = [
	{ key: "conventionalCommits", name: CONVENTIONAL_COMMITS_SKILL, build: conventionalCommitsSkill },
	{ key: "keepAChangelog", name: KEEP_A_CHANGELOG_SKILL, build: keepAChangelogSkill },
];

/**
 * Whether one convention switch is enabled. The settings document normalizes
 * missing or invalid values to true; treating only an explicit false as off
 * keeps both switches opt-out even if a value bypasses normalization.
 * @param {unknown} settings - the normalized settings document.
 * @param {"conventionalCommits" | "keepAChangelog"} key - the switch key.
 * @returns {boolean} true while the switch is enabled.
 */
function isSwitchOn(settings, key) {
	return settings?.[key] !== false;
}

/**
 * Mount the convention prompt sections, skills and managed-hook sync.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context.
 * @param {object} [options] - test seams.
 * @param {string} [options.settingsPath] - the settings document to read.
 */
export function mountConventions(ctx, options = {}) {
	const path = options.settingsPath ?? settingsPath(homedir());
	const read = () => readSettingsSync(path);

	/** Log one warning; logging a failure must never break activation or a save. */
	const warn = (message, error) => {
		const detail = error instanceof Error ? error.message : error === undefined ? "" : String(error);
		try {
			ctx.logger?.warn?.(`dsh-hiss-work: ${message}${detail === "" ? "" : `: ${detail}`}`);
		} catch {
			// A broken logger cannot be reported anywhere else.
		}
	};

	// Prompt sections: the text callback reads the settings document on every assembly.
	if (typeof ctx.inject === "function") {
		ctx.inject(["systemPrompt"], (promptCtx) => {
			const service = promptCtx.systemPrompt;
			if (service === undefined || typeof service.section !== "function") return;
			const register = () => [
				{
					name: CONVENTIONAL_COMMITS_SECTION,
					order: 10,
					interpolate: false,
					replacement: "The Conventional Commits rule has changed.",
					retirement: "The Conventional Commits rule no longer applies.",
					text: () => (isSwitchOn(read(), "conventionalCommits") ? CONVENTIONAL_COMMITS_RULE : ""),
				},
				{
					name: KEEP_A_CHANGELOG_SECTION,
					order: 11,
					interpolate: false,
					replacement: "The Keep a Changelog rule has changed.",
					retirement: "The Keep a Changelog rule no longer applies.",
					text: () => (isSwitchOn(read(), "keepAChangelog") ? KEEP_A_CHANGELOG_RULE : ""),
				},
			].map((definition) => service.section(definition));
			if (typeof promptCtx.effect === "function") {
				promptCtx.effect(() => {
					const disposers = register();
					return () => {
						for (const dispose of disposers) dispose?.();
					};
				}, "hiss-work.conventions-rules");
			} else {
				register();
			}
		});
	}

	// Skills: keep one disposer per registered convention skill and sync it with the switches.
	let skillsService;
	const skillDisposers = new Map();
	const syncSkills = () => {
		if (skillsService === undefined) return;
		const settings = read();
		for (const spec of SKILL_SWITCHES) {
			const registered = skillDisposers.has(spec.name);
			const enabled = isSwitchOn(settings, spec.key);
			if (enabled === registered) continue;
			try {
				if (enabled) {
					const dispose = skillsService.register(spec.build());
					skillDisposers.set(spec.name, typeof dispose === "function" ? dispose : () => {});
				} else {
					const dispose = skillDisposers.get(spec.name);
					skillDisposers.delete(spec.name);
					dispose();
				}
			} catch (error) {
				warn(`could not ${enabled ? "register" : "unregister"} convention skill ${spec.name}`, error);
			}
		}
	};
	if (typeof ctx.inject === "function") {
		ctx.inject(["skills"], (skillsCtx) => {
			const service = skillsCtx.skills;
			if (service === undefined || typeof service.register !== "function") return;
			const activate = () => {
				skillsService = service;
				syncSkills();
				return () => {
					if (skillsService === service) skillsService = undefined;
					for (const [name, dispose] of [...skillDisposers]) {
						skillDisposers.delete(name);
						try {
							dispose();
						} catch (error) {
							warn(`could not unregister convention skill ${name}`, error);
						}
					}
				};
			};
			if (typeof skillsCtx.effect === "function") {
				skillsCtx.effect(activate, "hiss-work.conventions-skills");
			} else {
				activate();
			}
		});
	}

	// Managed git hook: one sync per active agent's repository, driven by its working directory.
	const syncHookForAgent = (agent) => {
		const cwd = agent?.session?.header?.cwd;
		if (typeof cwd !== "string" || cwd.length === 0) return;
		const enabled = isSwitchOn(read(), "conventionalCommits");
		try {
			const result = enabled ? installCommitMsgHook(cwd, { settingsPath: path }) : removeCommitMsgHook(cwd);
			const status = result?.status;
			if (status === "foreign") {
				warn(`commit-msg hook in ${cwd} is not managed by dsh-hiss-work; left untouched`);
			} else if (status === "failed") {
				warn(`could not ${enabled ? "install" : "remove"} commit-msg hook in ${cwd}${result?.message === undefined ? "" : `: ${result.message}`}`);
			}
		} catch (error) {
			warn(`could not ${enabled ? "install" : "remove"} commit-msg hook in ${cwd}`, error);
		}
	};
	let syncActiveHooks = () => {};
	if (typeof ctx.inject === "function") {
		ctx.inject(["agents"], (agentCtx) => {
			const activeAgents = new Set();
			const remember = (agent) => {
				if (agent === null || typeof agent !== "object") return false;
				activeAgents.add(agent);
				return true;
			};
			const activate = () => {
				const stop = typeof agentCtx.on === "function"
					? agentCtx.on("agent/created", (event) => {
						const agent = event?.agent;
						if (remember(agent)) syncHookForAgent(agent);
					})
					: undefined;
				const sync = () => {
					for (const agent of activeAgents) syncHookForAgent(agent);
				};
				syncActiveHooks = sync;
				try {
					for (const agent of agentCtx.agents?.list?.() ?? []) remember(agent);
				} catch (error) {
					warn("could not list active sessions for the commit-msg hook", error);
				}
				sync();
				return () => {
					if (syncActiveHooks === sync) syncActiveHooks = () => {};
					if (typeof stop === "function") stop();
					activeAgents.clear();
				};
			};
			if (typeof agentCtx.effect === "function") {
				agentCtx.effect(activate, "hiss-work.conventions-hooks");
			} else {
				activate();
			}
		});
	}

	// Live updates: a settings save re-syncs skills and the hooks of active sessions;
	// a new session refreshes the catalog in case a notification was missed.
	const subscribe = () => {
		const stops = [];
		try {
			const stop = onSettingsChange(() => {
				syncSkills();
				syncActiveHooks();
			});
			if (typeof stop === "function") stops.push(stop);
		} catch (error) {
			warn("could not subscribe to settings changes", error);
		}
		if (typeof ctx.on === "function") {
			try {
				const stop = ctx.on("agent/created", () => {
					syncSkills();
				});
				if (typeof stop === "function") stops.push(stop);
			} catch (error) {
				warn("could not listen for new agents", error);
			}
		}
		return () => {
			for (const stop of stops) {
				try {
					stop();
				} catch (error) {
					warn("could not unsubscribe convention listeners", error);
				}
			}
		};
	};
	if (typeof ctx.effect === "function") {
		ctx.effect(subscribe, "hiss-work.conventions");
	} else {
		subscribe();
	}
}

export { CONVENTIONAL_COMMITS_RULE, CONVENTIONAL_COMMITS_SECTION, CONVENTIONAL_COMMITS_SKILL, KEEP_A_CHANGELOG_RULE, KEEP_A_CHANGELOG_SECTION, KEEP_A_CHANGELOG_SKILL, conventionalCommitsSkill, keepAChangelogSkill };
