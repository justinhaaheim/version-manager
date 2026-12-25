export type { DynamicVersion, GenerationTrigger } from './types';
export declare function validateDynamicVersion(version: unknown): {
    _generated: string;
    baseVersion: string;
    branch: string;
    buildNumber: string;
    commitsSince: number;
    dirty: boolean;
    dynamicVersion: string;
    generationTrigger: "git-hook" | "cli";
    timestamp: string;
    timestampUnix: number;
    versions: Record<string, string>;
    commit?: string | undefined;
};
