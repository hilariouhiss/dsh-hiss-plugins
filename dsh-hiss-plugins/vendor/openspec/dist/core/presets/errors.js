/**
 * Every problem with a preset or preset collection. The code starts with
 * `preset_` so that skills can tell these from other errors in JSON output.
 */
export class PresetError extends Error {
    diagnostic;
    constructor(message, code, options = {}) {
        super(message);
        this.name = 'PresetError';
        this.diagnostic = { severity: 'error', code, message, ...options };
    }
}
export function isPresetError(error) {
    return error instanceof PresetError;
}
//# sourceMappingURL=errors.js.map