/**
 * Downloads commits of preset collections, using the user's own Git so that
 * their credentials work. Nothing here prompts, and nothing a repo contains
 * runs: no hooks, submodules or Git LFS.
 */
/** How long one Git command can take. */
export declare const GIT_TIME_LIMIT_MS = 120000;
/** Runs Git, and returns what it prints. Replaced in tests. */
export type RunGit = (args: string[], options: {
    cwd: string;
    env: NodeJS.ProcessEnv;
    timeout: number;
}) => Promise<string>;
export type GitFailure = 'not-installed' | 'timed-out' | 'offline' | 'no-such-commit' | 'other';
export declare class GitError extends Error {
    readonly failure: GitFailure;
    constructor(failure: GitFailure, message: string);
}
/**
 * Says what's wrong with a repo URL, and how to fix it. Returns null if
 * OpenSpec can download from it. Neither text includes the URL, which might
 * contain a password.
 */
export declare function repoUrlProblem(url: string): {
    problem: string;
    fix: string;
} | null;
/**
 * Downloads the files of one commit into an empty folder, along with a `.git`
 * folder. The URL must have passed `repoUrlProblem`.
 *
 * @throws GitError
 */
export declare function downloadCommit(repo: string, sha: string, dir: string, run?: RunGit): Promise<void>;
/**
 * The latest commit on a repo's default branch.
 *
 * @throws GitError
 */
export declare function findLatestCommit(repo: string, cwd: string, run?: RunGit): Promise<string>;
/** The differences between two folders inside `cwd`, as `git diff` shows them. */
export declare function diffFolders(cwd: string, before: string, after: string): Promise<string>;
/** Turns a failed Git command into a GitError. */
export declare function toGitError(error: unknown): GitError;
//# sourceMappingURL=git.d.ts.map