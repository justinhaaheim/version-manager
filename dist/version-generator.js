"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateCodeVersion = void 0;
exports.parseVersionManagerConfigText = parseVersionManagerConfigText;
exports.readVersionManagerConfig = readVersionManagerConfig;
exports.readKeptVersionFile = readKeptVersionFile;
exports.generateFileBasedVersion = generateFileBasedVersion;
exports.generateEventLogVersionData = generateEventLogVersionData;
exports.generateVersionDataForMode = generateVersionDataForMode;
exports.getVersionMode = getVersionMode;
exports.generateTypeDefinitions = generateTypeDefinitions;
exports.bumpEventLogVersion = bumpEventLogVersion;
exports.bumpVersion = bumpVersion;
const fs_1 = require("fs");
const path_1 = require("path");
const util_1 = require("util");
const zod_1 = require("zod");
const branch_suffix_1 = require("./branch-suffix");
const event_log_1 = require("./event-log");
const event_log_mode_1 = require("./event-log-mode");
const git_utils_1 = require("./git-utils");
const script_manager_1 = require("./script-manager");
const types_1 = require("./types");
const version_math_1 = require("./version-math");
Object.defineProperty(exports, "calculateCodeVersion", { enumerable: true, get: function () { return version_math_1.calculateCodeVersion; } });
function migrateLegacyConfig(legacyConfig) {
    const versions = { ...(legacyConfig.versions ?? {}) };
    versions.runtime = legacyConfig.runtimeVersion;
    return {
        branchSuffix: { enabled: false, mainBranches: ['main', 'master'] },
        versionCalculationMode: legacyConfig.versionCalculationMode,
        versionMode: 'dynamic-file',
        versions,
    };
}
function renderConfigText(configPath, { config, migrated }, updates = {}) {
    const fields = migrated
        ? { versionCalculationMode: config.versionCalculationMode }
        : JSON.parse((0, fs_1.readFileSync)(configPath, 'utf-8'));
    fields.versions = { ...config.versions, ...updates };
    return JSON.stringify(fields, null, 2) + '\n';
}
function invalidConfigMessage(reason) {
    return `${reason}\nFix version-manager.json and run the command again. A broken config is never replaced by the defaults.`;
}
function errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
function describeRemovedSettings(json) {
    if (typeof json !== 'object' || json === null) {
        return [];
    }
    const removed = [];
    if ('versionMode' in json && json.versionMode === 'package-json') {
        removed.push('versionMode "package-json" was removed. Write "versionMode": "dynamic-file" instead, and run install. "Moving on from package-json mode" in the README says what else to clean up.');
    }
    if ('mergeDriver' in json) {
        removed.push('The "mergeDriver" setting was removed, together with the package.json merge driver. Delete the "mergeDriver" key. If .gitattributes has the line "package.json merge=version-manager", delete that too: git would run a command that no longer exists.');
    }
    return removed;
}
function parseVersionManagerConfigText(content, configPath) {
    let json;
    try {
        json = JSON.parse(content);
    }
    catch (error) {
        return {
            outcome: 'invalid',
            reason: `${configPath} is not valid JSON: ${errorMessage(error)}`,
        };
    }
    const removed = describeRemovedSettings(json);
    if (removed.length > 0) {
        return {
            outcome: 'invalid',
            reason: `${configPath} has a setting that this version of version-manager no longer knows:\n${removed.join('\n')}`,
        };
    }
    const newResult = types_1.VersionManagerConfigSchema.safeParse(json);
    if (newResult.success) {
        return { config: newResult.data, migrated: false, outcome: 'ok' };
    }
    const legacyResult = types_1.LegacyVersionManagerConfigSchema.safeParse(json);
    if (legacyResult.success) {
        return {
            config: migrateLegacyConfig(legacyResult.data),
            migrated: true,
            outcome: 'ok',
        };
    }
    return {
        outcome: 'invalid',
        reason: `${configPath} is not a valid version-manager config:\n${(0, zod_1.prettifyError)(newResult.error)}`,
    };
}
function readVersionManagerConfig(configPath) {
    if (!(0, fs_1.existsSync)(configPath)) {
        return { outcome: 'absent' };
    }
    let content;
    try {
        content = (0, fs_1.readFileSync)(configPath, 'utf-8');
    }
    catch (error) {
        return {
            outcome: 'invalid',
            reason: `${configPath} could not be read: ${errorMessage(error)}`,
        };
    }
    return parseVersionManagerConfigText(content, configPath);
}
const RESERVED_VERSION_NAMES = ['base', 'dynamic', 'build', 'main'];
function validateVersionNames(versions) {
    for (const name of Object.keys(versions)) {
        if (RESERVED_VERSION_NAMES.includes(name.toLowerCase())) {
            throw new Error(`Version name "${name}" is reserved and cannot be used. Reserved names: ${RESERVED_VERSION_NAMES.join(', ')}`);
        }
    }
}
function getDefaultVersionManagerConfig() {
    return {
        branchSuffix: { enabled: false, mainBranches: ['main', 'master'] },
        versionCalculationMode: types_1.DEFAULT_VERSION_CALCULATION_MODE,
        versionMode: 'dynamic-file',
        versions: {},
    };
}
function loadVersionManagerConfig(configPath) {
    const read = readVersionManagerConfig(configPath);
    switch (read.outcome) {
        case 'absent':
            return { config: getDefaultVersionManagerConfig(), migrated: false };
        case 'ok':
            return { config: read.config, migrated: read.migrated };
        case 'invalid':
            throw new Error(invalidConfigMessage(read.reason));
    }
}
async function measureBranchCommitCounts(mainBranches) {
    let mergeBase = null;
    const mergeBaseFailures = [];
    for (const ref of mainBranches) {
        const result = await (0, git_utils_1.countCommitsSinceRef)(ref);
        if (result.outcome === 'counted') {
            mergeBase = { count: result.count, ref: result.ref };
            break;
        }
        mergeBaseFailures.push(result);
    }
    return { mergeBase, mergeBaseFailures, total: await (0, git_utils_1.countCommitsOnHead)() };
}
async function planBranchSuffix(config, branch) {
    const { enabled, mainBranches } = config.branchSuffix;
    if (!enabled || (0, branch_suffix_1.isSuffixExemptBranch)(branch, mainBranches)) {
        return { decoration: null, warning: null };
    }
    return (0, branch_suffix_1.decideBranchSuffix)({
        branch,
        counts: await measureBranchCommitCounts(mainBranches),
        enabled,
        mainBranches,
    });
}
const FULL_HISTORY_HINT = 'Fetch the full history first: `git fetch --unshallow`, or `fetch-depth: 0` for actions/checkout.';
async function isHistoryIncomplete() {
    const depth = await (0, git_utils_1.measureHistoryDepth)();
    if (depth.outcome === 'git-failed') {
        throw new Error(`Could not tell whether this clone has its full history: ${depth.detail}`);
    }
    return depth.shallow;
}
async function readKeptVersionFile(outputPath) {
    const { config } = loadVersionManagerConfig((0, path_1.join)(process.cwd(), 'version-manager.json'));
    if (!(await (0, git_utils_1.isGitRepository)()) || !(await isHistoryIncomplete())) {
        return null;
    }
    const name = (0, path_1.basename)(outputPath);
    const refuse = (problem) => new Error(`This clone does not have its full git history, so the commits since the last version bump cannot be counted, and ${problem}. ${FULL_HISTORY_HINT} Or bring a ${name} from a full clone of the same commit.`);
    if (!(0, fs_1.existsSync)(outputPath)) {
        throw refuse(`there is no ${name} to keep`);
    }
    let kept;
    try {
        kept = types_1.DynamicVersionSchema.parse(JSON.parse((0, fs_1.readFileSync)(outputPath, 'utf-8')));
    }
    catch (error) {
        throw refuse(`${name} cannot be read (${errorMessage(error)})`);
    }
    const packageVersion = (0, script_manager_1.getPackageVersion)();
    const baseVersion = packageVersion !== null && config.branchSuffix.enabled
        ? (0, branch_suffix_1.stripPrerelease)(packageVersion)
        : packageVersion;
    if (kept.baseVersion !== baseVersion) {
        throw refuse(`${name} was made for ${kept.baseVersion}, while package.json says ${baseVersion ?? 'no version'}`);
    }
    if (!(0, util_1.isDeepStrictEqual)(kept.versions, config.versions)) {
        throw refuse(`${name} has the versions ${JSON.stringify(kept.versions)}, while version-manager.json has ${JSON.stringify(config.versions)}`);
    }
    return {
        configuredFormat: config.outputFormat,
        otherCommit: kept.commit === undefined || kept.commit === (await (0, git_utils_1.requireHeadCommit)())
            ? null
            : kept.commit,
        versionData: kept,
    };
}
async function measureCommitsSinceVersionChange() {
    const lookup = await (0, git_utils_1.findLastCommitWhereFieldChanged)('package.json', 'version');
    if (lookup.outcome === 'never-committed') {
        return { commitsSince: 0, lastCommit: null };
    }
    if (lookup.outcome !== 'found') {
        throw new Error(`Could not find the commit where package.json's version last changed: ${lookup.detail}`);
    }
    const counted = await (0, git_utils_1.countCommitsBetween)(lookup.commit, 'HEAD');
    if (counted.outcome === 'git-failed') {
        throw new Error(`Could not count the commits since package.json's version last changed (at ${lookup.commit}): ${counted.detail}`);
    }
    return { commitsSince: counted.count, lastCommit: lookup.commit };
}
function decorateVersion(version, decision) {
    if (decision.decoration === null) {
        return version;
    }
    return (0, branch_suffix_1.applyBranchSuffix)(version, decision.decoration.sanitisedBranch, decision.decoration.n);
}
function generateBuildNumber() {
    const now = new Date();
    const year = now.getFullYear().toString();
    const month = (now.getMonth() + 1).toString().padStart(2, '0');
    const day = now.getDate().toString().padStart(2, '0');
    const hours = now.getHours().toString().padStart(2, '0');
    const minutes = now.getMinutes().toString().padStart(2, '0');
    const seconds = now.getSeconds().toString().padStart(2, '0');
    const hundredths = Math.floor(now.getMilliseconds() / 10)
        .toString()
        .padStart(2, '0');
    return `${year}${month}${day}.${hours}${minutes}${seconds}.${hundredths}`;
}
function generateTimestamps() {
    return {
        timestamp: new Date().toString(),
        timestampUnix: Date.now(),
    };
}
async function generateFileBasedVersion(generationTrigger = 'cli') {
    const configPath = (0, path_1.join)(process.cwd(), 'version-manager.json');
    const isRepo = await (0, git_utils_1.isGitRepository)();
    if (!isRepo) {
        throw new Error('Not a git repository. Please run this command in a git project.');
    }
    const branch = await (0, git_utils_1.requireCurrentBranch)();
    const gitDescribe = await (0, git_utils_1.getGitDescribe)();
    const dirty = gitDescribe.includes('-dirty');
    const rawBaseVersion = (0, script_manager_1.getPackageVersion)();
    if (!rawBaseVersion) {
        throw new Error('No version found in package.json. Please add a "version" field to your package.json.');
    }
    const { config, migrated } = loadVersionManagerConfig(configPath);
    if (config.versions) {
        validateVersionNames(config.versions);
    }
    if (await isHistoryIncomplete()) {
        throw new Error(`This clone does not have its full git history, so the commits since the last version bump cannot be counted. ${FULL_HISTORY_HINT}`);
    }
    if (migrated && (0, fs_1.existsSync)(configPath)) {
        (0, fs_1.writeFileSync)(configPath, renderConfigText(configPath, { config, migrated }));
        console.log('✅ Migrated version-manager.json to new format');
        console.log('   Moved runtimeVersion to versions.runtime');
    }
    const ownsPrerelease = config.branchSuffix.enabled;
    const baseVersion = ownsPrerelease
        ? (0, branch_suffix_1.stripPrerelease)(rawBaseVersion)
        : rawBaseVersion;
    const measured = await measureCommitsSinceVersionChange();
    const { lastCommit } = measured;
    let { commitsSince } = measured;
    if (lastCommit !== null) {
        const committed = await (0, git_utils_1.readFieldFromCommit)(lastCommit, 'package.json', 'version');
        if (committed.outcome === 'git-failed') {
            throw new Error(`Could not read the version package.json had at ${lastCommit}: ${committed.detail}`);
        }
        const rawCommittedVersion = committed.value;
        const committedVersion = rawCommittedVersion !== null && ownsPrerelease
            ? (0, branch_suffix_1.stripPrerelease)(rawCommittedVersion)
            : rawCommittedVersion;
        if (committedVersion && committedVersion !== baseVersion) {
            commitsSince = 0;
        }
    }
    const calculatedVersion = (0, version_math_1.calculateCodeVersion)(baseVersion, commitsSince, config.versionCalculationMode);
    const frozenVersionWarning = commitsSince > 0 && calculatedVersion === baseVersion
        ? `⚠️  The version stays at ${baseVersion}, although there are ${commitsSince} commits since it was set: "add-to-patch" can only count in a plain X.Y.Z. Set such a version in package.json, or use "append-commits" in version-manager.json.`
        : null;
    const suffixDecision = await planBranchSuffix(config, branch);
    const dynamicVersion = decorateVersion(calculatedVersion, suffixDecision);
    const timestamps = generateTimestamps();
    const versionData = {
        _generated: 'This file is auto-generated by @justinhaaheim/version-manager. Do not edit.',
        baseVersion,
        branch,
        buildNumber: generateBuildNumber(),
        commit: await (0, git_utils_1.requireHeadCommit)(),
        commitsSince,
        dirty,
        dynamicVersion,
        generationTrigger,
        timestamp: timestamps.timestamp,
        timestampUnix: timestamps.timestampUnix,
        versions: config.versions ?? {},
    };
    return {
        branchSuffixWarning: suffixDecision.warning,
        configuredFormat: config.outputFormat,
        frozenVersionWarning,
        versionData,
    };
}
async function generateEventLogVersionData(generationTrigger = 'cli') {
    const configPath = (0, path_1.join)(process.cwd(), 'version-manager.json');
    const isRepo = await (0, git_utils_1.isGitRepository)();
    if (!isRepo) {
        throw new Error('Not a git repository. Please run this command in a git project.');
    }
    const branch = await (0, git_utils_1.requireCurrentBranch)();
    const gitDescribe = await (0, git_utils_1.getGitDescribe)();
    const dirty = gitDescribe.includes('-dirty');
    const { config } = loadVersionManagerConfig(configPath);
    if (config.versions) {
        validateVersionNames(config.versions);
    }
    const logText = (0, event_log_1.readEventLogText)(process.cwd());
    const { events, skippedLines } = (0, event_log_1.parseEventLog)(logText ?? '');
    const derived = (0, event_log_1.deriveVersion)({
        calculationMode: config.versionCalculationMode,
        events,
        packageVersion: (0, script_manager_1.getPackageVersion)(),
    });
    const warnings = [];
    const skippedWarning = (0, event_log_1.describeSkippedLines)(skippedLines);
    if (skippedWarning !== null) {
        warnings.push(skippedWarning);
    }
    const branchCommits = (0, event_log_1.countCommitEventsOnBranch)(derived.countedCommits, branch);
    const suffixDecision = (0, branch_suffix_1.decideBranchSuffix)({
        branch,
        counts: {
            mergeBase: { count: branchCommits, ref: 'version.jsonl' },
            mergeBaseFailures: [],
            total: branchCommits,
        },
        enabled: config.branchSuffix.enabled,
        mainBranches: config.branchSuffix.mainBranches,
    });
    if (suffixDecision.warning !== null) {
        warnings.push(suffixDecision.warning);
    }
    const dynamicVersion = decorateVersion(derived.version, suffixDecision);
    const timestamps = generateTimestamps();
    const versionData = {
        _generated: 'This file is auto-generated by @justinhaaheim/version-manager. Do not edit.',
        baseVersion: derived.base,
        branch,
        buildNumber: generateBuildNumber(),
        commitsSince: derived.commitCount,
        dirty,
        dynamicVersion,
        generationTrigger,
        timestamp: timestamps.timestamp,
        timestampUnix: timestamps.timestampUnix,
        versions: config.versions ?? {},
    };
    return {
        configuredFormat: config.outputFormat,
        derived,
        versionData,
        warnings,
    };
}
async function generateVersionDataForMode(versionMode, generationTrigger = 'cli') {
    switch (versionMode) {
        case 'event-log': {
            const { configuredFormat, versionData, warnings } = await generateEventLogVersionData(generationTrigger);
            return { configuredFormat, versionData, warnings };
        }
        case 'dynamic-file': {
            const { branchSuffixWarning, configuredFormat, frozenVersionWarning, versionData, } = await generateFileBasedVersion(generationTrigger);
            return {
                configuredFormat,
                versionData,
                warnings: [branchSuffixWarning, frozenVersionWarning].filter((warning) => warning !== null),
            };
        }
    }
}
function getVersionMode() {
    const configPath = (0, path_1.join)(process.cwd(), 'version-manager.json');
    return loadVersionManagerConfig(configPath).config.versionMode;
}
function parseSemver(version) {
    const cleanVersion = version.split('+')[0];
    const parts = cleanVersion.split('.');
    if (parts.length !== 3) {
        return null;
    }
    const [major, minor, patch] = parts.map(Number);
    if (isNaN(major) || isNaN(minor) || isNaN(patch)) {
        return null;
    }
    return [major, minor, patch];
}
function incrementVersion(version, bumpType) {
    const parts = parseSemver(version);
    if (!parts) {
        return null;
    }
    let [major, minor, patch] = parts;
    switch (bumpType) {
        case 'major':
            major += 1;
            minor = 0;
            patch = 0;
            break;
        case 'minor':
            minor += 1;
            patch = 0;
            break;
        case 'patch':
            patch += 1;
            break;
    }
    return `${major}.${minor}.${patch}`;
}
function generateTypeDefinitions(outputPath, versionKeys) {
    const dtsPath = outputPath.replace(/\.json$/, '.d.ts');
    const versionsShape = versionKeys.length > 0
        ? versionKeys.map((key) => `    ${key}: string;`).join('\n')
        : '    [key: string]: never; // No custom versions defined';
    const content = `/**
 * @generated
 * This file is auto-generated by @justinhaaheim/version-manager.
 * Do not edit manually - changes will be overwritten.
 */
import type {DynamicVersion} from '@justinhaaheim/version-manager';

export interface DynamicVersionLocal extends Omit<DynamicVersion, 'versions'> {
  versions: {
${versionsShape}
  };
}

declare const version: DynamicVersionLocal;
export default version;
`;
    (0, fs_1.writeFileSync)(dtsPath, content);
    return dtsPath;
}
async function bumpEventLogVersion(bumpType, silent = false) {
    const { derived } = await generateEventLogVersionData('cli');
    const oldVersion = derived.version;
    const newVersion = incrementVersion(oldVersion, bumpType);
    if (!newVersion) {
        throw new Error(`Invalid version format: ${oldVersion}. Expected semver format (e.g., 1.2.3)`);
    }
    (0, event_log_mode_1.appendBaseEvent)(newVersion, new Date());
    if (!silent) {
        console.log('📈 Bumping version...');
        console.log(`   Current: ${oldVersion}`);
        console.log(`   New: ${newVersion}`);
        console.log(`   Appended a base event to ${event_log_1.VERSION_LOG_FILENAME}`);
        console.log('   package.json was not modified (event-log mode)');
    }
    return {
        changedFiles: [event_log_1.VERSION_LOG_FILENAME],
        newVersion,
        oldVersion,
        updatedVersions: [],
    };
}
async function bumpVersion(bumpType, customVersionsToUpdate = [], silent = false) {
    const configPath = (0, path_1.join)(process.cwd(), 'version-manager.json');
    const isRepo = await (0, git_utils_1.isGitRepository)();
    if (!isRepo) {
        throw new Error('Not a git repository. Please run this command in a git project.');
    }
    const currentPackageVersion = (0, script_manager_1.getPackageVersion)();
    if (!currentPackageVersion) {
        throw new Error('No version found in package.json. Please add a "version" field to your package.json.');
    }
    const { config, migrated } = loadVersionManagerConfig(configPath);
    for (const versionName of customVersionsToUpdate) {
        if (!config.versions?.[versionName]) {
            throw new Error(`Version "${versionName}" not found in version-manager.json. Available versions: ${Object.keys(config.versions ?? {}).join(', ') || 'none'}`);
        }
    }
    const { versionData: currentDynamic } = await generateFileBasedVersion();
    const oldVersion = currentDynamic.dynamicVersion;
    const newVersion = incrementVersion(oldVersion, bumpType);
    if (!newVersion) {
        throw new Error(`Invalid version format: ${oldVersion}. Expected semver format (e.g., 1.2.3)`);
    }
    const { updatePackageVersion } = await Promise.resolve().then(() => __importStar(require('./script-manager')));
    const packageUpdateSuccess = updatePackageVersion(newVersion);
    if (!packageUpdateSuccess) {
        throw new Error('Failed to update package.json');
    }
    const updatedVersions = config.versions ? customVersionsToUpdate : [];
    let wroteConfig = false;
    if (updatedVersions.length > 0 || migrated) {
        (0, fs_1.writeFileSync)(configPath, renderConfigText(configPath, { config, migrated }, Object.fromEntries(updatedVersions.map((name) => [name, newVersion]))));
        wroteConfig = true;
    }
    if (!silent) {
        console.log('📈 Bumping version...');
        console.log(`   Current: ${oldVersion}`);
        console.log(`   New: ${newVersion}`);
        console.log('✅ Updated package.json');
        if (updatedVersions.length > 0) {
            console.log(`   Updated versions: ${updatedVersions.join(', ')}`);
            console.log('✅ Updated version-manager.json');
        }
        if (migrated) {
            console.log('✅ Migrated version-manager.json to new format');
        }
    }
    return {
        changedFiles: wroteConfig
            ? ['package.json', 'version-manager.json']
            : ['package.json'],
        newVersion,
        oldVersion,
        updatedVersions,
    };
}
