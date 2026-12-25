import type { DynamicVersion, GenerationTrigger, VersionManagerConfig, VersionMode } from './types';
import { type DerivedVersion } from './event-log';
import { calculateCodeVersion } from './version-math';
export type VersionManagerConfigRead = {
    outcome: 'absent';
} | {
    config: VersionManagerConfig;
    migrated: boolean;
    outcome: 'ok';
} | {
    outcome: 'invalid';
    reason: string;
};
export declare function parseVersionManagerConfigText(content: string, configPath: string): Exclude<VersionManagerConfigRead, {
    outcome: 'absent';
}>;
export declare function readVersionManagerConfig(configPath: string): VersionManagerConfigRead;
export { calculateCodeVersion };
export declare function readKeptVersionFile(outputPath: string): Promise<(Pick<GenerateVersionResult, 'configuredFormat' | 'versionData'> & {
    otherCommit: string | null;
}) | null>;
export interface GenerateVersionResult {
    branchSuffixWarning: string | null;
    configuredFormat: 'silent' | 'compact' | 'normal' | 'verbose' | undefined;
    frozenVersionWarning: string | null;
    versionData: DynamicVersion;
}
export declare function generateFileBasedVersion(generationTrigger?: GenerationTrigger): Promise<GenerateVersionResult>;
export interface EventLogVersionResult {
    configuredFormat: 'silent' | 'compact' | 'normal' | 'verbose' | undefined;
    derived: DerivedVersion;
    versionData: DynamicVersion;
    warnings: string[];
}
export declare function generateEventLogVersionData(generationTrigger?: GenerationTrigger): Promise<EventLogVersionResult>;
export interface ModeVersionResult {
    configuredFormat: 'silent' | 'compact' | 'normal' | 'verbose' | undefined;
    versionData: DynamicVersion;
    warnings: string[];
}
export declare function generateVersionDataForMode(versionMode: VersionMode, generationTrigger?: GenerationTrigger): Promise<ModeVersionResult>;
export declare function getVersionMode(): VersionMode;
export type BumpType = 'major' | 'minor' | 'patch';
export interface BumpVersionResult {
    changedFiles: string[];
    newVersion: string;
    oldVersion: string;
    updatedVersions: string[];
}
export declare function generateTypeDefinitions(outputPath: string, versionKeys: string[]): string;
export declare function bumpEventLogVersion(bumpType: BumpType, silent?: boolean): Promise<BumpVersionResult>;
export declare function bumpVersion(bumpType: BumpType, customVersionsToUpdate?: string[], silent?: boolean): Promise<BumpVersionResult>;
