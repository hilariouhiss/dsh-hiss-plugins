import { homedir } from "node:os";
import { join } from "node:path";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { onSettingsChange, readSettingsSync, settingsPath } from "../setup/settings.js";
import { projectRootOf } from "../setup/plan.js";
import { agentsFileHash, fingerprintOf } from "./fingerprint.js";
import { buildAgentsMdPrompt } from "./prompt.js";
import { agentsMdStatePath, readState, writeState } from "./state.js";

/**
 * The opt-out `autoAgentsMd` add-on: on activation, on new sessions and when the
 * switch is turned on, check each open agent's project against the local
 * maintenance state and, when due, queue one hidden durable model follow-up that
 * reuses the `/init` procedure to create or refresh `AGENTS.md`.
 *
 * `AGENTS.md` is never written here; the model does that in response to the
 * follow-up. Checks are serialized through one promise chain and coalesced per
 * project within one chain drain so agents opened together cannot double-queue.
 * Every failure is logged as a `dsh-hiss-work:` warning and never breaks the
 * plugin or the session.
 *
 * @module dsh-hiss-work/agents-md
 */

/**
 * Mount the AGENTS.md maintenance checks.
 * @param {import("@deepseek-ai/cordis").Context} ctx - host context.
 * @param {object} [options] - test seams.
 * @param {string} [options.settingsPath] - the settings document to read.
 * @param {string} [options.statePath] - the maintenance state file to read and write.
 */
export function mountAgentsMd(ctx, options = {}) {
	const settingsFile = options.settingsPath ?? settingsPath(homedir());
	const statePath = options.statePath ?? agentsMdStatePath(homedir());

	/** Log one line; a broken logger must never break activation or a check. */
	const log = (level, message, error) => {
		const detail = error instanceof Error ? error.message : error === undefined ? "" : String(error);
		try {
			ctx.logger?.[level]?.(`dsh-hiss-work: ${message}${detail === "" ? "" : `: ${detail}`}`);
		} catch {
			// A broken logger cannot be reported anywhere else.
		}
	};
	const warn = (message, error) => log("warn", message, error);
	const info = (message) => log("info", message);

	/** Whether the add-on is on; only an explicit false disables it. */
	const isEnabled = () => readSettingsSync(settingsFile)?.autoAgentsMd !== false;

	/**
	 * Whether the agent's session is read-only. A missing service or resolver means writable;
	 * a failing resolver throws and is turned into a warning by the caller.
	 * @param {object} agent - the candidate agent.
	 * @returns {boolean} true when the session policy mode is `read-only`.
	 */
	const isReadOnly = (agent) => {
		const service = typeof ctx.get === "function" ? ctx.get("sandboxPolicy") : ctx.sandboxPolicy;
		const mode = service?.resolve?.({ session: agent?.session })?.mode;
		return mode === "read-only";
	};

	/**
	 * Queue one durable follow-up and record the pending entry only after it was accepted.
	 * @param {object} agent - the agent whose follow-up seam receives the message.
	 * @param {string} root - the absolute project root.
	 * @param {boolean} exists - whether `AGENTS.md` exists right now.
	 * @param {object} nextEntry - the pending state entry to record.
	 * @param {object} state - the whole state document to persist with the new entry.
	 * @returns {Promise<boolean>} true when a follow-up was queued and state was written.
	 */
	const queuePrompt = async (agent, root, exists, nextEntry, state) => {
		if (isReadOnly(agent)) return false;
		if (typeof agent?.followup !== "function") {
			warn(`could not queue AGENTS.md maintenance for ${root}: the agent has no followup`);
			return false;
		}
		const summary = exists ? "Refresh AGENTS.md for this repository" : "Generate AGENTS.md for this repository";
		try {
			agent.followup(createUserMessage({
				content: [{ type: "text", text: buildAgentsMdPrompt({ root, exists }) }],
				source: { kind: "agents-md", form: "notice", summary },
			}));
		} catch (error) {
			warn(`could not queue AGENTS.md maintenance for ${root}`, error);
			return false;
		}
		state[root] = nextEntry;
		await writeState(statePath, state);
		info(`queued AGENTS.md maintenance for ${root}`);
		return true;
	};

	/** Roots for which a follow-up was queued during the current chain drain. */
	let queuedInDrain = new Set();
	/** Tasks scheduled but not yet finished; the drain ends when it returns to zero. */
	let pendingTasks = 0;

	/**
	 * Apply the maintenance state machine for one agent (design §3).
	 * @param {object} agent - the agent to check.
	 * @returns {Promise<string | undefined>} the project root when a follow-up was queued.
	 */
	const checkAgent = async (agent) => {
		const cwd = agent?.session?.header?.cwd;
		if (typeof cwd !== "string" || cwd.length === 0) return undefined;
		if (!isEnabled()) return undefined;
		if (isReadOnly(agent)) return undefined;
		const root = projectRootOf(cwd);
		if (queuedInDrain.has(root)) return undefined;
		const fingerprint = fingerprintOf(root);
		const agentsHash = agentsFileHash(join(root, "AGENTS.md"));
		const state = await readState(statePath);
		const entry = state[root];
		const sameFingerprint = entry?.fingerprint === fingerprint;

		// Done at the current fingerprint: nothing to do and no rewrite.
		if (entry?.status === "done" && sameFingerprint) return undefined;

		if (entry?.status === "pending" && sameFingerprint) {
			if (agentsHash !== entry.agentsHash) {
				state[root] = {
					status: "done",
					fingerprint,
					agentsHash,
					attempts: entry.attempts,
					queuedAt: entry.queuedAt,
				};
				await writeState(statePath, state);
				info(`AGENTS.md maintenance complete for ${root}`);
				return undefined;
			}
			if (entry.agentsHash === null) {
				const nextEntry = {
					status: "pending",
					fingerprint,
					agentsHash: null,
					attempts: (entry.attempts ?? 1) + 1,
					queuedAt: Date.now(),
				};
				return (await queuePrompt(agent, root, false, nextEntry, state)) ? root : undefined;
			}
			if ((entry.attempts ?? 1) < 2) {
				const nextEntry = {
					status: "pending",
					fingerprint,
					agentsHash: entry.agentsHash,
					attempts: (entry.attempts ?? 1) + 1,
					queuedAt: Date.now(),
				};
				return (await queuePrompt(agent, root, true, nextEntry, state)) ? root : undefined;
			}
			state[root] = {
				status: "done",
				fingerprint,
				agentsHash: entry.agentsHash,
				attempts: entry.attempts,
				queuedAt: entry.queuedAt,
			};
			await writeState(statePath, state);
			info(`AGENTS.md maintenance complete for ${root}`);
			return undefined;
		}

		// Due: no entry, another pending fingerprint, or a done entry for another fingerprint.
		const nextEntry = { status: "pending", fingerprint, agentsHash, attempts: 1, queuedAt: Date.now() };
		return (await queuePrompt(agent, root, agentsHash !== null, nextEntry, state)) ? root : undefined;
	};

	// One promise chain per mounted instance serializes the checks and their state writes.
	let chain = Promise.resolve();

	/**
	 * Schedule one check at the end of the instance's chain. Failures become warnings.
	 * @param {object} agent - the agent to check.
	 * @returns {Promise<void>} settles when the check finishes.
	 */
	const schedule = (agent) => {
		pendingTasks += 1;
		chain = chain.then(async () => {
			try {
				const queuedRoot = await checkAgent(agent);
				if (queuedRoot !== undefined) queuedInDrain.add(queuedRoot);
			} catch (error) {
				warn("could not check AGENTS.md maintenance", error);
			} finally {
				pendingTasks -= 1;
				if (pendingTasks === 0) queuedInDrain = new Set();
			}
		});
		return chain;
	};

	if (typeof ctx.inject === "function") {
		ctx.inject(["agents"], (agentCtx) => {
			const activate = () => {
				const stops = [];
				if (typeof agentCtx.on === "function") {
					try {
						const stop = agentCtx.on("agent/created", (event) => {
							schedule(event?.agent);
						});
						if (typeof stop === "function") stops.push(stop);
					} catch (error) {
						warn("could not listen for new agents", error);
					}
				}
				try {
					const stop = onSettingsChange((next) => {
						if (next?.autoAgentsMd === false) return;
						let listed;
						try {
							listed = agentCtx.agents?.list?.() ?? [];
						} catch (error) {
							warn("could not list active sessions for AGENTS.md maintenance", error);
							return;
						}
						for (const agent of listed) schedule(agent);
					});
					if (typeof stop === "function") stops.push(stop);
				} catch (error) {
					warn("could not subscribe to settings changes", error);
				}
				let open = [];
				try {
					open = agentCtx.agents?.list?.() ?? [];
				} catch (error) {
					warn("could not list active sessions for AGENTS.md maintenance", error);
				}
				for (const agent of open) schedule(agent);
				return () => {
					for (const stop of stops) {
						try {
							stop();
						} catch (error) {
							warn("could not unsubscribe AGENTS.md maintenance listeners", error);
						}
					}
				};
			};
			if (typeof agentCtx.effect === "function") {
				agentCtx.effect(activate, "hiss-work.agents-md");
			} else if (typeof ctx.effect === "function") {
				ctx.effect(activate, "hiss-work.agents-md");
			} else {
				activate();
			}
		});
	}
}
