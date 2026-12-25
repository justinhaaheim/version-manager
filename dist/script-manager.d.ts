interface PackageJson {
    [key: string]: unknown;
    scripts?: Record<string, string>;
    version?: string;
}
interface ScriptEntry {
    command: string;
    description: string;
    name: string;
}
export declare const LIFECYCLE_SCRIPT_NAMES: string[];
export declare function isVersionManagerScript(command: string): boolean;
export declare function runBefore(command: string, existing: string): string;
export declare function hasExistingDynamicVersionScripts(packageJson: PackageJson): boolean;
export declare function getConflictingScripts(packageJson: PackageJson): ScriptEntry[];
export declare function readPackageJson(): PackageJson | null;
export declare function writePackageJson(packageJson: PackageJson): boolean;
export declare function addScriptsToPackageJson(force?: boolean, includeLifecycleScripts?: boolean): {
    conflictsOverwritten: string[];
    message: string;
    success: boolean;
};
export declare function listDefaultScripts(includeLifecycleScripts?: boolean): void;
export declare function getPackageVersion(): string | null;
export declare function updatePackageVersion(newVersion: string): boolean;
export {};
