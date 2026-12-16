/** Combines a preset's settings with a project's. */
import type { ProjectConfig } from '../project-config.js';
import type { Preset } from './preset.js';
/**
 * A change's settings: its preset's, followed by the project's own. Without a
 * preset, they're the project's config as it is.
 */
export declare function combineSettings(preset: Preset | undefined, config: ProjectConfig | null): ProjectConfig | null;
//# sourceMappingURL=settings.d.ts.map