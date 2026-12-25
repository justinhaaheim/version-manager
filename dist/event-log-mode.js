"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.UNION_MERGE_ATTRIBUTE = void 0;
exports.ensureUnionMergeAttribute = ensureUnionMergeAttribute;
exports.ensureVersionLogExists = ensureVersionLogExists;
exports.appendCommitEvent = appendCommitEvent;
exports.appendBaseEvent = appendBaseEvent;
const fs_1 = require("fs");
const event_log_1 = require("./event-log");
const git_utils_1 = require("./git-utils");
const gitattributes_1 = require("./gitattributes");
exports.UNION_MERGE_ATTRIBUTE = `${event_log_1.VERSION_LOG_FILENAME} merge=union`;
const UNION_MERGE_COMMENT = 'version-manager: union the append-only version log instead of conflicting on it';
const REGULAR_FILE_MODE = '100644';
function ensureUnionMergeAttribute() {
    return (0, gitattributes_1.ensureGitAttributesLine)({
        attributeName: 'merge',
        attributeValue: 'union',
        comment: UNION_MERGE_COMMENT,
        cwd: process.cwd(),
        path: event_log_1.VERSION_LOG_FILENAME,
    });
}
function ensureVersionLogExists() {
    const path = (0, event_log_1.versionLogPath)(process.cwd());
    if ((0, fs_1.existsSync)(path)) {
        return 'already-present';
    }
    (0, fs_1.writeFileSync)(path, '');
    return 'created';
}
function appendLine(existing, line) {
    const separator = existing === '' || existing.endsWith('\n') ? '' : '\n';
    return `${existing}${separator}${line}`;
}
function appendCommitEvent(branch, now) {
    const line = (0, event_log_1.formatCommitEvent)(branch, now);
    const path = (0, event_log_1.versionLogPath)(process.cwd());
    const entry = (0, git_utils_1.readIndexEntry)(event_log_1.VERSION_LOG_FILENAME);
    const workingTreeContent = (0, fs_1.existsSync)(path)
        ? (0, fs_1.readFileSync)(path, 'utf-8')
        : '';
    (0, fs_1.writeFileSync)(path, appendLine(workingTreeContent, line));
    if (entry === null) {
        (0, git_utils_1.addIndexEntry)({
            content: appendLine(workingTreeContent, line),
            mode: REGULAR_FILE_MODE,
            repoPath: (0, git_utils_1.repoRelativePath)(event_log_1.VERSION_LOG_FILENAME),
        });
        return { indexOutcome: 'added', line };
    }
    (0, git_utils_1.writeIndexEntry)({ ...entry, content: appendLine(entry.content, line) });
    return { indexOutcome: 'updated', line };
}
function appendBaseEvent(version, now) {
    const line = (0, event_log_1.formatBaseEvent)(version, now);
    const path = (0, event_log_1.versionLogPath)(process.cwd());
    const existing = (0, fs_1.existsSync)(path) ? (0, fs_1.readFileSync)(path, 'utf-8') : '';
    (0, fs_1.writeFileSync)(path, appendLine(existing, line));
    return line;
}
