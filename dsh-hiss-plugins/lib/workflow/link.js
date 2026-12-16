/** Optional runtime bridge from ext commands to an active workflow row. */
const links = new Set();

/**
 * @param {{ commandPrompt: (kind: "feat" | "fix", input: string) => string }} link
 * @returns {() => void} disposer
 */
export function registerWorkflowLink(link) {
	links.add(link);
	return () => links.delete(link);
}

/** The most recently registered live workflow, if its row is active. */
export function currentWorkflowLink() {
	return [...links].at(-1);
}
