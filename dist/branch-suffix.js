"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FALLBACK_BRANCH_LABEL = void 0;
exports.sanitizeBranchName = sanitizeBranchName;
exports.stripPrerelease = stripPrerelease;
exports.applyBranchSuffix = applyBranchSuffix;
exports.isSuffixExemptBranch = isSuffixExemptBranch;
exports.describeRefCountFailure = describeRefCountFailure;
exports.decideBranchSuffix = decideBranchSuffix;
exports.FALLBACK_BRANCH_LABEL = 'branch';
function sanitizeBranchName(branch) {
    const replaced = branch.replace(/[^0-9A-Za-z-]/g, '-');
    const collapsed = replaced.replace(/-+/g, '-');
    const trimmed = collapsed.replace(/^-+|-+$/g, '');
    if (trimmed === '') {
        return exports.FALLBACK_BRANCH_LABEL;
    }
    if (/^[0-9]+$/.test(trimmed)) {
        return `b${trimmed}`;
    }
    return trimmed;
}
function stripPrerelease(version) {
    const plusIndex = version.indexOf('+');
    const core = plusIndex === -1 ? version : version.slice(0, plusIndex);
    const buildSuffix = plusIndex === -1 ? '' : version.slice(plusIndex);
    const hyphenIndex = core.indexOf('-');
    const withoutPrerelease = hyphenIndex === -1 ? core : core.slice(0, hyphenIndex);
    return `${withoutPrerelease}${buildSuffix}`;
}
function applyBranchSuffix(version, sanitisedBranch, n) {
    const stripped = stripPrerelease(version);
    if (!Number.isInteger(n) || n <= 0) {
        return stripped;
    }
    const plusIndex = stripped.indexOf('+');
    const core = plusIndex === -1 ? stripped : stripped.slice(0, plusIndex);
    const buildSuffix = plusIndex === -1 ? '' : stripped.slice(plusIndex);
    return `${core}-${sanitisedBranch}.${n}${buildSuffix}`;
}
function isSuffixExemptBranch(branch, mainBranches) {
    return branch === 'HEAD' || mainBranches.includes(branch);
}
function describeRefCountFailure(failure) {
    switch (failure.outcome) {
        case 'git-failed':
            return `${failure.ref}: ${failure.detail}`;
        case 'rejected-name':
            return `${failure.ref}: not a usable ref name (only letters, digits, '.', '_', '/' and '-' are accepted)`;
        case 'unresolved':
            return `${failure.ref}: no such ref in this repository`;
    }
}
function describeRefCountFailures(failures) {
    if (failures.length === 0) {
        return 'none are configured';
    }
    return failures.map(describeRefCountFailure).join('; ');
}
function decideBranchSuffix(params) {
    const { branch, counts, enabled, mainBranches } = params;
    if (!enabled) {
        return { decoration: null, warning: null };
    }
    if (isSuffixExemptBranch(branch, mainBranches)) {
        return { decoration: null, warning: null };
    }
    let n;
    let warning = null;
    if (counts.mergeBase !== null) {
        n = counts.mergeBase.count;
    }
    else if (counts.total !== null) {
        n = counts.total;
        warning =
            `⚠️  branchSuffix: none of the configured main branches could be ` +
                `counted (${describeRefCountFailures(counts.mergeBaseFailures)}); ` +
                `counted all ${counts.total} commits on HEAD instead.`;
    }
    else {
        return {
            decoration: null,
            warning: `⚠️  branchSuffix: could not count commits for branch "${branch}" ` +
                `(${describeRefCountFailures(counts.mergeBaseFailures)}), and ` +
                `counting all commits on HEAD failed too; emitting the undecorated ` +
                `version.`,
        };
    }
    if (n <= 0) {
        return { decoration: null, warning };
    }
    return {
        decoration: { n, sanitisedBranch: sanitizeBranchName(branch) },
        warning,
    };
}
