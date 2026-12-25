"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.VERSION_LOG_FILENAME = void 0;
exports.readVersion = readVersion;
const fs_1 = require("fs");
const path_1 = require("path");
const event_log_1 = require("./event-log");
Object.defineProperty(exports, "VERSION_LOG_FILENAME", { enumerable: true, get: function () { return event_log_1.VERSION_LOG_FILENAME; } });
const types_1 = require("./types");
function readPackageVersion(cwd) {
    const path = (0, path_1.join)(cwd, 'package.json');
    if (!(0, fs_1.existsSync)(path)) {
        return null;
    }
    let json;
    try {
        json = JSON.parse((0, fs_1.readFileSync)(path, 'utf-8'));
    }
    catch (error) {
        throw new Error(`${path} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    const version = json.version;
    return typeof version === 'string' ? version : null;
}
function readCalculationMode(cwd) {
    const path = (0, path_1.join)(cwd, 'version-manager.json');
    if (!(0, fs_1.existsSync)(path)) {
        return types_1.DEFAULT_VERSION_CALCULATION_MODE;
    }
    let json;
    try {
        json = JSON.parse((0, fs_1.readFileSync)(path, 'utf-8'));
    }
    catch (error) {
        throw new Error(`${path} is not valid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
    const raw = json
        .versionCalculationMode;
    if (raw === undefined) {
        return types_1.DEFAULT_VERSION_CALCULATION_MODE;
    }
    const parsed = types_1.VersionCalculationModeSchema.safeParse(raw);
    if (!parsed.success) {
        throw new Error(`${path} has versionCalculationMode ${JSON.stringify(raw)}, which is not one of: add-to-patch, append-commits.`);
    }
    return parsed.data;
}
function readVersion(cwd = process.cwd()) {
    const text = (0, event_log_1.readEventLogText)(cwd);
    const { events, skippedLines } = (0, event_log_1.parseEventLog)(text ?? '');
    const calculationMode = readCalculationMode(cwd);
    const derived = (0, event_log_1.deriveVersion)({
        calculationMode,
        events,
        packageVersion: readPackageVersion(cwd),
    });
    return {
        base: derived.base,
        baseSource: derived.baseSource,
        calculationMode,
        commitCount: derived.commitCount,
        logExists: text !== null,
        skippedLines,
        version: derived.version,
    };
}
