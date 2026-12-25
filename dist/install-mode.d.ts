import type { VersionMode } from './types';
export type VersionModeChange = 'added' | 'created' | 'migrated' | 'replaced' | 'unchanged';
export interface RecordedVersionMode {
    change: VersionModeChange;
    configPath: string;
    mode: VersionMode;
    previousMode: VersionMode;
}
export declare function recordVersionMode(configPath: string, mode: VersionMode): RecordedVersionMode;
export declare function describeRecordedVersionMode(recorded: RecordedVersionMode): string;
export declare function describeModeSwitchLeftovers(previousMode: VersionMode, nextMode: VersionMode, projectDir: string): string[];
export declare function formatModeSwitchWarning(previousMode: VersionMode, nextMode: VersionMode, leftovers: string[]): string | null;
