"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateCodeVersion = calculateCodeVersion;
function calculateCodeVersion(baseVersion, commitsSince, mode) {
    if (commitsSince === 0) {
        return baseVersion;
    }
    if (mode === 'add-to-patch') {
        const parts = baseVersion.split('.');
        if (parts.length !== 3) {
            return baseVersion;
        }
        const [major, minor, patch] = parts.map(Number);
        if (isNaN(major) || isNaN(minor) || isNaN(patch)) {
            return baseVersion;
        }
        return `${major}.${minor}.${patch + commitsSince}`;
    }
    else if (mode === 'append-commits') {
        return `${baseVersion}+${commitsSince}`;
    }
    const parts = baseVersion.split('.');
    if (parts.length !== 3) {
        return baseVersion;
    }
    const [major, minor, patch] = parts.map(Number);
    if (isNaN(major) || isNaN(minor) || isNaN(patch)) {
        return baseVersion;
    }
    return `${major}.${minor}.${patch + commitsSince}`;
}
