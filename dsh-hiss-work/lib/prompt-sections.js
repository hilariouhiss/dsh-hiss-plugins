/**
 * Register host system-prompt sections through the optional systemPrompt
 * service, preserving the profile's no-effect fallback and disposal contract.
 * @module dsh-hiss-work/prompt-sections
 */

/**
 * @param {object} ctx - host context.
 * @param {string} effectName - label for the registration effect.
 * @param {() => object[]} definitionsFor - builds section definitions once the service is available.
 * @returns {void}
 */
export function applyPromptSections(ctx, effectName, definitionsFor) {
	if (typeof ctx.inject !== "function") return;
	ctx.inject(["systemPrompt"], (promptCtx) => {
		const service = promptCtx.systemPrompt;
		if (service === undefined || typeof service.section !== "function") return;
		const definitions = definitionsFor();
		const register = () => definitions.map((definition) => service.section(definition));
		if (typeof promptCtx.effect === "function") {
			promptCtx.effect(() => {
				const disposers = register();
				return () => {
					for (const dispose of disposers) dispose?.();
				};
			}, effectName);
		} else {
			register();
		}
	});
}
