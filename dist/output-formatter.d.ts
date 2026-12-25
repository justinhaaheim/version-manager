export type OutputFormat = 'silent' | 'compact' | 'normal' | 'verbose';
export interface VersionOutputData {
    baseVersion: string;
    branch: string;
    buildNumber: string;
    commitsSince: number;
    dirty: boolean;
    dtsPath?: string | null;
    dynamicVersion: string;
    outputPath: string | null;
    versions: Record<string, string>;
}
export declare function formatVersionOutput(data: VersionOutputData, format: OutputFormat): string;
