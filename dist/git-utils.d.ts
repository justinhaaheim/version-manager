export interface GitIndexEntry {
    content: string;
    mode: string;
    repoPath: string;
}
export declare function forgetHookGitDir(): void;
export declare function readIndexEntry(path: string): GitIndexEntry | null;
export declare function writeIndexEntry(entry: GitIndexEntry): void;
export declare function addIndexEntry(entry: GitIndexEntry): void;
export declare function unstageFile(path: string): void;
export declare function repoRelativePath(path: string): string;
export declare function execCommand(command: string): Promise<string>;
export declare function isGitRepository(): Promise<boolean>;
export declare function getGitDescribe(): Promise<string>;
export interface GitMeasurementFailure {
    detail: string;
    outcome: 'git-failed';
}
export type CurrentBranch = {
    branch: string;
    outcome: 'read';
} | GitMeasurementFailure;
export declare function getCurrentBranch(): Promise<CurrentBranch>;
export declare function requireCurrentBranch(): Promise<string>;
export type FileTracking = {
    outcome: 'measured';
    tracked: boolean;
} | GitMeasurementFailure;
export declare function isFileTrackedByGit(filePath: string): Promise<FileTracking>;
export type FieldChangeLookup = {
    commit: string;
    outcome: 'found';
} | {
    detail: string;
    outcome: 'unreadable-at-head';
} | {
    outcome: 'never-committed';
} | GitMeasurementFailure;
export declare function findLastCommitWhereFieldChanged(filePath: string, fieldName: string): Promise<FieldChangeLookup>;
export declare function requireHeadCommit(): Promise<string>;
export type HistoryDepth = {
    outcome: 'measured';
    shallow: boolean;
} | GitMeasurementFailure;
export declare function measureHistoryDepth(): Promise<HistoryDepth>;
export declare function listStagedFiles(): string[];
export declare function takeCommittedFilesIntoIndex(keepStaged: string[]): void;
export type CommitCount = {
    count: number;
    outcome: 'counted';
} | GitMeasurementFailure;
export declare function countCommitsBetween(fromRef: string, toRef: string): Promise<CommitCount>;
export type RefCommitCountFailure = {
    detail: string;
    outcome: 'git-failed';
    ref: string;
} | {
    outcome: 'rejected-name';
    ref: string;
} | {
    outcome: 'unresolved';
    ref: string;
};
export type RefCommitCount = {
    count: number;
    outcome: 'counted';
    ref: string;
} | RefCommitCountFailure;
export declare function countCommitsSinceRef(ref: string): Promise<RefCommitCount>;
export declare function countCommitsOnHead(): Promise<number | null>;
export type FieldAtCommit = {
    outcome: 'read';
    value: string | null;
} | GitMeasurementFailure;
export declare function readFieldFromCommit(commit: string, filePath: string, fieldName: string): Promise<FieldAtCommit>;
