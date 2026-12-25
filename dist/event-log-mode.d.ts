import type { GitAttributesOutcome } from './gitattributes';
export declare const UNION_MERGE_ATTRIBUTE = "version.jsonl merge=union";
export declare function ensureUnionMergeAttribute(): GitAttributesOutcome;
export declare function ensureVersionLogExists(): 'already-present' | 'created';
export type IndexAppendOutcome = 'added' | 'updated';
export interface CommitEventAppend {
    indexOutcome: IndexAppendOutcome;
    line: string;
}
export declare function appendCommitEvent(branch: string, now: Date): CommitEventAppend;
export declare function appendBaseEvent(version: string, now: Date): string;
