import type { DynamicVersion, VersionMode } from './types';
export declare const DEFAULT_OUTPUT_PATH = "./dynamic-version.local.json";
export interface OutputPathOption {
    explicit: boolean;
    path: string;
}
export declare function resolveOutputPathOption(parsedOutput: string | undefined): OutputPathOption;
export declare function shouldWriteGeneratedFiles(versionMode: VersionMode, output: OutputPathOption): boolean;
export declare function describeNoGeneratedFile(versionMode: VersionMode): string;
export interface GeneratedFileWriteResult {
    dtsPath: string | null;
    jsonPath: string | null;
}
export declare function writeGeneratedFiles(options: {
    generateTypes: boolean;
    output: OutputPathOption;
    versionData: DynamicVersion;
    versionMode: VersionMode;
}): GeneratedFileWriteResult;
