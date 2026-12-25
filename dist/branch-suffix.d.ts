import type { RefCommitCountFailure } from './git-utils';
export declare const FALLBACK_BRANCH_LABEL = "branch";
export declare function sanitizeBranchName(branch: string): string;
export declare function stripPrerelease(version: string): string;
export declare function applyBranchSuffix(version: string, sanitisedBranch: string, n: number): string;
export declare function isSuffixExemptBranch(branch: string, mainBranches: string[]): boolean;
export interface BranchCommitCounts {
    mergeBase: {
        count: number;
        ref: string;
    } | null;
    mergeBaseFailures: RefCommitCountFailure[];
    total: number | null;
}
export declare function describeRefCountFailure(failure: RefCommitCountFailure): string;
export interface BranchSuffixDecision {
    decoration: {
        n: number;
        sanitisedBranch: string;
    } | null;
    warning: string | null;
}
export declare function decideBranchSuffix(params: {
    branch: string;
    counts: BranchCommitCounts;
    enabled: boolean;
    mainBranches: string[];
}): BranchSuffixDecision;
