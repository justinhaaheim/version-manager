"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VersionEventSchema = exports.BaseEventSchema = exports.CommitEventSchema = exports.VERSION_LOG_FILENAME = void 0;
exports.parseEventLog = parseEventLog;
exports.deriveVersion = deriveVersion;
exports.countCommitEventsOnBranch = countCommitEventsOnBranch;
exports.formatCommitEvent = formatCommitEvent;
exports.formatBaseEvent = formatBaseEvent;
exports.versionLogPath = versionLogPath;
exports.readEventLogText = readEventLogText;
exports.describeSkippedLines = describeSkippedLines;
const fs_1 = require("fs");
const path_1 = require("path");
const zod_1 = require("zod");
const version_math_1 = require("./version-math");
exports.VERSION_LOG_FILENAME = 'version.jsonl';
const TimestampSchema = zod_1.z.iso.datetime({ offset: true });
exports.CommitEventSchema = zod_1.z.object({
    b: zod_1.z.string(),
    e: zod_1.z.literal('commit'),
    t: TimestampSchema,
});
exports.BaseEventSchema = zod_1.z.object({
    e: zod_1.z.literal('base'),
    t: TimestampSchema,
    v: zod_1.z.string(),
});
exports.VersionEventSchema = zod_1.z.discriminatedUnion('e', [
    exports.BaseEventSchema,
    exports.CommitEventSchema,
]);
const MAX_REPORTED_LINE_LENGTH = 120;
function truncate(line) {
    return line.length <= MAX_REPORTED_LINE_LENGTH
        ? line
        : `${line.slice(0, MAX_REPORTED_LINE_LENGTH)}…`;
}
function parseEventLog(text) {
    const events = [];
    const skippedLines = [];
    const lines = text.split('\n');
    for (let index = 0; index < lines.length; index++) {
        const line = lines[index];
        const lineNumber = index + 1;
        if (line.trim() === '') {
            continue;
        }
        let json;
        try {
            json = JSON.parse(line);
        }
        catch (error) {
            skippedLines.push({
                lineNumber,
                reason: `not valid JSON (${error instanceof Error ? error.message : String(error)})`,
                text: truncate(line),
            });
            continue;
        }
        const parsed = exports.VersionEventSchema.safeParse(json);
        if (!parsed.success) {
            skippedLines.push({
                lineNumber,
                reason: `not a version-manager event (${parsed.error.issues
                    .map((issue) => issue.message)
                    .join('; ')})`,
                text: truncate(line),
            });
            continue;
        }
        events.push(parsed.data);
    }
    return { events, skippedLines };
}
function chronological(events) {
    return events
        .map((event, index) => ({ event, index, time: Date.parse(event.t) }))
        .sort((left, right) => left.time === right.time
        ? left.index - right.index
        : left.time - right.time)
        .map((entry) => entry.event);
}
function deriveVersion(params) {
    const { calculationMode, events, packageVersion } = params;
    const ordered = chronological(events);
    let lastBase = null;
    let lastBaseIndex = -1;
    for (let index = 0; index < ordered.length; index++) {
        const event = ordered[index];
        if (event.e === 'base') {
            lastBase = event;
            lastBaseIndex = index;
        }
    }
    let base;
    let baseSource;
    if (lastBase !== null) {
        base = lastBase.v;
        baseSource = 'base-event';
    }
    else if (packageVersion !== null) {
        base = packageVersion;
        baseSource = 'package.json';
    }
    else {
        throw new Error(`Cannot derive a version: ${exports.VERSION_LOG_FILENAME} has no base event and package.json has no "version" field. Add a version to package.json, or run \`bump\`.`);
    }
    const countedCommits = ordered
        .slice(lastBaseIndex + 1)
        .filter((event) => event.e === 'commit');
    return {
        base,
        baseSource,
        commitCount: countedCommits.length,
        countedCommits,
        version: (0, version_math_1.calculateCodeVersion)(base, countedCommits.length, calculationMode),
    };
}
function countCommitEventsOnBranch(commits, branch) {
    return commits.filter((commit) => commit.b === branch).length;
}
function formatCommitEvent(branch, now) {
    return `${JSON.stringify({ b: branch, e: 'commit', t: now.toISOString() })}\n`;
}
function formatBaseEvent(version, now) {
    return `${JSON.stringify({ e: 'base', t: now.toISOString(), v: version })}\n`;
}
function versionLogPath(cwd) {
    return (0, path_1.join)(cwd, exports.VERSION_LOG_FILENAME);
}
function readEventLogText(cwd) {
    const path = versionLogPath(cwd);
    if (!(0, fs_1.existsSync)(path)) {
        return null;
    }
    return (0, fs_1.readFileSync)(path, 'utf-8');
}
function describeSkippedLines(skippedLines) {
    if (skippedLines.length === 0) {
        return null;
    }
    const detail = skippedLines
        .map((skipped) => `line ${skipped.lineNumber}: ${skipped.reason}`)
        .join('; ');
    return `⚠️  ${exports.VERSION_LOG_FILENAME}: skipped ${skippedLines.length} unreadable line${skippedLines.length === 1 ? '' : 's'} (${detail}). The version below counts everything else.`;
}
