"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ensureGitAttributesLine = ensureGitAttributesLine;
const fs_1 = require("fs");
const path_1 = require("path");
function findAttributeLine(lines, path, attributeName) {
    for (const line of lines) {
        const trimmed = line.trim();
        if (trimmed === '' || trimmed.startsWith('#')) {
            continue;
        }
        const [pattern, ...attributes] = trimmed.split(/\s+/);
        if (pattern !== path) {
            continue;
        }
        if (attributes.some((attribute) => attribute.startsWith(`${attributeName}=`))) {
            return trimmed;
        }
    }
    return null;
}
function ensureGitAttributesLine(options) {
    const { attributeName, attributeValue, comment, cwd, path } = options;
    const attributesPath = (0, path_1.join)(cwd, '.gitattributes');
    const wanted = `${path} ${attributeName}=${attributeValue}`;
    const block = `# ${comment}\n${wanted}\n`;
    if (!(0, fs_1.existsSync)(attributesPath)) {
        (0, fs_1.writeFileSync)(attributesPath, block);
        return 'created';
    }
    const content = (0, fs_1.readFileSync)(attributesPath, 'utf-8');
    const existing = findAttributeLine(content.split('\n'), path, attributeName);
    if (existing !== null) {
        return existing.split(/\s+/).includes(`${attributeName}=${attributeValue}`)
            ? 'already-present'
            : 'claimed-by-another';
    }
    const separator = content === '' || content.endsWith('\n') ? '' : '\n';
    (0, fs_1.writeFileSync)(attributesPath, `${content}${separator}${block}`);
    return 'added';
}
