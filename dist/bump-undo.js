"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.rememberFiles = rememberFiles;
exports.restoreFiles = restoreFiles;
const fs_1 = require("fs");
const git_utils_1 = require("./git-utils");
function rememberFiles(files) {
    return files.map((file) => ({
        content: (0, fs_1.existsSync)(file) ? (0, fs_1.readFileSync)(file, 'utf-8') : null,
        file,
        staged: (0, git_utils_1.readIndexEntry)(file),
    }));
}
function restoreFiles(states) {
    const failures = [];
    const attempt = (step) => {
        try {
            step();
        }
        catch (error) {
            failures.push(error instanceof Error ? error.message : String(error));
        }
    };
    const existed = states.filter(({ content }) => content !== null);
    for (const { content, file } of existed) {
        attempt(() => (0, fs_1.writeFileSync)(file, content ?? ''));
    }
    for (const { file, staged } of existed) {
        attempt(() => staged === null ? (0, git_utils_1.unstageFile)(file) : (0, git_utils_1.writeIndexEntry)(staged));
    }
    return failures;
}
