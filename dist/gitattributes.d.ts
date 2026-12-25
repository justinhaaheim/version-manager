export type GitAttributesOutcome = 'added' | 'already-present' | 'claimed-by-another' | 'created';
export declare function ensureGitAttributesLine(options: {
    attributeName: string;
    attributeValue: string;
    comment: string;
    cwd: string;
    path: string;
}): GitAttributesOutcome;
