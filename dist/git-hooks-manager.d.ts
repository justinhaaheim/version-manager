import type { VersionMode } from './types';
export declare const POST_HOOK_NAMES: string[];
export declare const HUSKY_DIR_NAME = ".husky";
export declare function isVersionManagerHookLine(line: string): boolean;
export declare function detectPackageManager(): 'bun' | 'npm';
export declare function installGitHooks(silent?: boolean, noFail?: boolean, versionMode?: VersionMode): void;
