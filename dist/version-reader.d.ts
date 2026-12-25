import type { SkippedLogLine, VersionBaseSource } from './event-log';
import type { VersionCalculationMode } from './types';
import { VERSION_LOG_FILENAME } from './event-log';
export interface VersionReading {
    base: string;
    baseSource: VersionBaseSource;
    calculationMode: VersionCalculationMode;
    commitCount: number;
    logExists: boolean;
    skippedLines: SkippedLogLine[];
    version: string;
}
export declare function readVersion(cwd?: string): VersionReading;
export { VERSION_LOG_FILENAME };
export type { SkippedLogLine, VersionBaseSource };
