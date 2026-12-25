import type { VersionCalculationMode } from './types';
import { z } from 'zod';
export declare const VERSION_LOG_FILENAME = "version.jsonl";
export declare const CommitEventSchema: z.ZodObject<{
    b: z.ZodString;
    e: z.ZodLiteral<"commit">;
    t: z.ZodISODateTime;
}, z.core.$strip>;
export declare const BaseEventSchema: z.ZodObject<{
    e: z.ZodLiteral<"base">;
    t: z.ZodISODateTime;
    v: z.ZodString;
}, z.core.$strip>;
export declare const VersionEventSchema: z.ZodDiscriminatedUnion<[z.ZodObject<{
    e: z.ZodLiteral<"base">;
    t: z.ZodISODateTime;
    v: z.ZodString;
}, z.core.$strip>, z.ZodObject<{
    b: z.ZodString;
    e: z.ZodLiteral<"commit">;
    t: z.ZodISODateTime;
}, z.core.$strip>], "e">;
export type CommitEvent = z.infer<typeof CommitEventSchema>;
export type BaseEvent = z.infer<typeof BaseEventSchema>;
export type VersionEvent = z.infer<typeof VersionEventSchema>;
export interface SkippedLogLine {
    lineNumber: number;
    reason: string;
    text: string;
}
export interface ParsedEventLog {
    events: VersionEvent[];
    skippedLines: SkippedLogLine[];
}
export declare function parseEventLog(text: string): ParsedEventLog;
export type VersionBaseSource = 'base-event' | 'package.json';
export interface DerivedVersion {
    base: string;
    baseSource: VersionBaseSource;
    commitCount: number;
    countedCommits: CommitEvent[];
    version: string;
}
export declare function deriveVersion(params: {
    calculationMode: VersionCalculationMode;
    events: VersionEvent[];
    packageVersion: string | null;
}): DerivedVersion;
export declare function countCommitEventsOnBranch(commits: CommitEvent[], branch: string): number;
export declare function formatCommitEvent(branch: string, now: Date): string;
export declare function formatBaseEvent(version: string, now: Date): string;
export declare function versionLogPath(cwd: string): string;
export declare function readEventLogText(cwd: string): string | null;
export declare function describeSkippedLines(skippedLines: SkippedLogLine[]): string | null;
