"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.formatVersionOutput = formatVersionOutput;
function padRight(str, length) {
    return str.padEnd(length);
}
function formatVerbose(data) {
    const lines = [];
    lines.push('📦 version-manager');
    lines.push('');
    lines.push(`   🔢 ${data.dynamicVersion}${data.dirty ? ' *' : ''}`);
    lines.push('   ─────────────────────────');
    lines.push(`   📌 base      ${data.baseVersion}`);
    lines.push(`   🔄 commits   +${data.commitsSince}`);
    for (const [name, version] of Object.entries(data.versions)) {
        lines.push(`   🏷️  ${padRight(name, 8)} ${version}`);
    }
    lines.push(`   🌿 branch    ${data.branch}`);
    lines.push(`   🔨 build     ${data.buildNumber}`);
    if (data.outputPath !== null) {
        lines.push('');
        lines.push(`   💾 → ${data.outputPath}`);
        if (data.dtsPath) {
            lines.push(`   📘 → ${data.dtsPath}`);
        }
    }
    return lines.join('\n');
}
function formatNormal(data) {
    const lines = [];
    const dirtyIndicator = data.dirty ? ' *' : '';
    lines.push(`📦 ${data.dynamicVersion}${dirtyIndicator} (🌿 ${data.branch})`);
    lines.push(`   └─ 📌 ${data.baseVersion} + 🔄 ${data.commitsSince} commit${data.commitsSince === 1 ? '' : 's'}`);
    for (const [name, version] of Object.entries(data.versions)) {
        lines.push(`   └─ 🏷️  ${name} ${version}`);
    }
    lines.push(`   └─ 🔨 ${data.buildNumber}`);
    if (data.outputPath !== null) {
        lines.push(`💾 → ${data.outputPath}`);
        if (data.dtsPath) {
            lines.push(`📘 → ${data.dtsPath}`);
        }
    }
    return lines.join('\n');
}
function formatCompact(data) {
    const dirtyIndicator = data.dirty ? '*' : '';
    const savedIndicator = data.outputPath === null ? '' : ' 💾✓';
    const isAddToPatch = data.dynamicVersion !== data.baseVersion &&
        !data.dynamicVersion.includes('+') &&
        data.commitsSince > 0;
    if (isAddToPatch) {
        return `Dynamic version: ${data.dynamicVersion}${dirtyIndicator} (${data.baseVersion}+${data.commitsSince}) 🌿${data.branch}${savedIndicator}`;
    }
    return `Dynamic version: ${data.dynamicVersion}${dirtyIndicator} 🌿${data.branch}${savedIndicator}`;
}
function formatVersionOutput(data, format) {
    switch (format) {
        case 'silent':
            return '';
        case 'compact':
            return formatCompact(data);
        case 'verbose':
            return formatVerbose(data);
        case 'normal':
        default:
            return formatNormal(data);
    }
}
