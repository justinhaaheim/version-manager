"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.recordVersionMode = recordVersionMode;
exports.describeRecordedVersionMode = describeRecordedVersionMode;
exports.describeModeSwitchLeftovers = describeModeSwitchLeftovers;
exports.formatModeSwitchWarning = formatModeSwitchWarning;
const fs_1 = require("fs");
const path_1 = require("path");
const util_1 = require("util");
const generated_file_policy_1 = require("./generated-file-policy");
const git_hooks_manager_1 = require("./git-hooks-manager");
const json_text_edit_1 = require("./json-text-edit");
const script_manager_1 = require("./script-manager");
const types_1 = require("./types");
const version_generator_1 = require("./version-generator");
function errorMessage(error) {
    return error instanceof Error ? error.message : String(error);
}
function errorCode(error) {
    if (typeof error === 'object' && error !== null && 'code' in error) {
        const { code } = error;
        return typeof code === 'string' ? code : null;
    }
    return null;
}
function planConfigText(configPath, read, mode) {
    if (read.outcome === 'absent') {
        return {
            change: 'created',
            newText: JSON.stringify({ versionMode: mode }, null, 2) + '\n',
        };
    }
    if (read.migrated) {
        return {
            change: 'migrated',
            newText: JSON.stringify({
                versionCalculationMode: read.config.versionCalculationMode,
                versionMode: mode,
                versions: read.config.versions,
            }, null, 2) + '\n',
        };
    }
    const text = (0, fs_1.readFileSync)(configPath, 'utf-8');
    const raw = JSON.parse(text);
    if (!Object.prototype.hasOwnProperty.call(raw, 'versionMode')) {
        return {
            change: 'added',
            newText: (0, json_text_edit_1.appendTopLevelStringProperty)(text, 'versionMode', mode),
        };
    }
    if (raw.versionMode === mode) {
        return { change: 'unchanged', newText: null };
    }
    const replaced = (0, json_text_edit_1.replaceTopLevelStringValue)(text, 'versionMode', mode);
    if (replaced === null) {
        throw new Error(`${configPath} sets versionMode in a form install --mode cannot edit in place (an escaped key, for example). Nothing was written and nothing was installed. Set "versionMode": "${mode}" by hand and run install again.`);
    }
    return { change: 'replaced', newText: replaced };
}
function assertRecorded(read, expected, failure) {
    if (read.outcome !== 'ok') {
        const found = read.outcome === 'invalid' ? read.reason : 'the file is not there';
        throw new Error(`${failure}: ${found}`);
    }
    if (read.migrated) {
        throw new Error(`${failure}: the result only parses as the legacy format, not the current one.`);
    }
    if (!(0, util_1.isDeepStrictEqual)(read.config, expected)) {
        throw new Error(`${failure}: it reads as ${JSON.stringify(read.config)}, expected ${JSON.stringify(expected)}.`);
    }
}
function recordVersionMode(configPath, mode) {
    const read = (0, version_generator_1.readVersionManagerConfig)(configPath);
    if (read.outcome === 'invalid') {
        throw new Error(`${read.reason}\ninstall --mode never overwrites a version-manager.json it cannot read, so nothing was written and nothing was installed. Fix the file and run install again.`);
    }
    const before = read.outcome === 'ok' ? read.config : types_1.VersionManagerConfigSchema.parse({});
    const previousMode = before.versionMode;
    const { change, newText } = planConfigText(configPath, read, mode);
    if (newText === null) {
        return { change, configPath, mode, previousMode };
    }
    const expected = { ...before, versionMode: mode };
    assertRecorded((0, version_generator_1.parseVersionManagerConfigText)(newText, configPath), expected, `Refusing to write ${configPath}: setting versionMode to "${mode}" did not produce the intended config. This is a bug in version-manager, not in your file. Nothing was written`);
    (0, fs_1.writeFileSync)(configPath, newText);
    assertRecorded((0, version_generator_1.readVersionManagerConfig)(configPath), expected, `${configPath} was written, but reading it back does not give versionMode "${mode}" with everything else unchanged. Check the file before committing it`);
    return { change, configPath, mode, previousMode };
}
function describeRecordedVersionMode(recorded) {
    const { change, mode, previousMode } = recorded;
    const was = previousMode === mode ? '' : ` (it was "${previousMode}" before)`;
    switch (change) {
        case 'unchanged':
            return `ℹ️  version-manager.json already sets versionMode to "${mode}", so it was left unchanged.`;
        case 'created':
            return `✅ Created version-manager.json with versionMode "${mode}"${was}.`;
        case 'added':
            return `✅ Added versionMode "${mode}" to version-manager.json${was}.`;
        case 'replaced':
            return `✅ Set versionMode to "${mode}" in version-manager.json${was}.`;
        case 'migrated':
            return `✅ Migrated version-manager.json to the current format (runtimeVersion moved to versions.runtime) and set versionMode to "${mode}"${was}.`;
    }
}
function checkPath(path) {
    try {
        (0, fs_1.statSync)(path);
        return { state: 'present' };
    }
    catch (error) {
        return errorCode(error) === 'ENOENT'
            ? { state: 'absent' }
            : { detail: errorMessage(error), state: 'unknown' };
    }
}
function checkHook(projectDir, hookName, mustInclude) {
    let content;
    try {
        content = (0, fs_1.readFileSync)((0, path_1.join)(projectDir, git_hooks_manager_1.HUSKY_DIR_NAME, hookName), 'utf-8');
    }
    catch (error) {
        return errorCode(error) === 'ENOENT'
            ? { state: 'absent' }
            : { detail: errorMessage(error), state: 'unknown' };
    }
    const ours = content
        .split('\n')
        .some((line) => (0, git_hooks_manager_1.isVersionManagerHookLine)(line) &&
        (mustInclude === null || line.includes(mustInclude)));
    return ours ? { state: 'present' } : { state: 'absent' };
}
function checkLifecycleScripts(projectDir) {
    let parsed;
    try {
        parsed = JSON.parse((0, fs_1.readFileSync)((0, path_1.join)(projectDir, 'package.json'), 'utf-8'));
    }
    catch (error) {
        return errorCode(error) === 'ENOENT'
            ? { state: 'absent' }
            : { detail: errorMessage(error), state: 'unknown' };
    }
    const scripts = typeof parsed === 'object' && parsed !== null && 'scripts' in parsed
        ? parsed.scripts
        : null;
    if (typeof scripts !== 'object' || scripts === null) {
        return { state: 'absent' };
    }
    const names = script_manager_1.LIFECYCLE_SCRIPT_NAMES.filter((name) => {
        const command = scripts[name];
        return typeof command === 'string' && (0, script_manager_1.isVersionManagerScript)(command);
    });
    return names.length > 0 ? { names, state: 'present' } : { state: 'absent' };
}
function listNames(names) {
    return names.length <= 1
        ? names.join('')
        : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
}
function describePreCommitLeftover(projectDir) {
    const hookPath = `${git_hooks_manager_1.HUSKY_DIR_NAME}/pre-commit`;
    const advice = 'In dynamic-file mode that does nothing, so remove that line. Read the file first: install appends to a hook that already exists, so it may hold lines that are not ours.';
    const check = checkHook(projectDir, 'pre-commit', '--pre-commit');
    switch (check.state) {
        case 'absent':
            return [];
        case 'present':
            return [`${hookPath} still runs version-manager --pre-commit. ${advice}`];
        case 'unknown':
            return [
                `Could not read ${hookPath} (${check.detail}). If it runs version-manager --pre-commit: ${advice}`,
            ];
    }
}
function describeDynamicFileLeftovers(projectDir, nextMode) {
    const leftovers = [];
    const hookChecks = git_hooks_manager_1.POST_HOOK_NAMES.map((name) => ({
        check: checkHook(projectDir, name, null),
        name,
    }));
    const presentHooks = hookChecks
        .filter(({ check }) => check.state === 'present')
        .map(({ name }) => name);
    if (presentHooks.length > 0) {
        leftovers.push(`The ${listNames(presentHooks)} hook${presentHooks.length === 1 ? '' : 's'} in ${git_hooks_manager_1.HUSKY_DIR_NAME}/ still run${presentHooks.length === 1 ? 's' : ''} version-manager after every commit, checkout, merge or rebase. In ${nextMode} mode that writes nothing, so remove the version-manager line from each. Read each file first: install appends to a hook that already exists, so it may hold lines that are not ours.`);
    }
    for (const { check, name } of hookChecks) {
        if (check.state === 'unknown') {
            leftovers.push(`Could not read ${git_hooks_manager_1.HUSKY_DIR_NAME}/${name} (${check.detail}). If it runs version-manager, remove that line.`);
        }
    }
    const scripts = checkLifecycleScripts(projectDir);
    if (scripts.state === 'present') {
        leftovers.push(`The ${listNames(scripts.names)} script${scripts.names.length === 1 ? '' : 's'} in package.json still run${scripts.names.length === 1 ? 's' : ''} version-manager to regenerate dynamic-version.local.json, which ${nextMode} mode does not write. Remove ${scripts.names.length === 1 ? 'it' : 'them'} (from prepare, only the version-manager part).`);
    }
    else if (scripts.state === 'unknown') {
        leftovers.push(`Could not read package.json's scripts (${scripts.detail}). If ${listNames(script_manager_1.LIFECYCLE_SCRIPT_NAMES)} run version-manager, remove them.`);
    }
    const jsonPath = generated_file_policy_1.DEFAULT_OUTPUT_PATH.replace(/^\.\//, '');
    const generatedChecks = [jsonPath, jsonPath.replace(/\.json$/, '.d.ts')].map((name) => ({ check: checkPath((0, path_1.join)(projectDir, name)), name }));
    const presentFiles = generatedChecks
        .filter(({ check }) => check.state === 'present')
        .map(({ name }) => name);
    if (presentFiles.length > 0) {
        leftovers.push(`${listNames(presentFiles)} ${presentFiles.length === 1 ? 'is' : 'are'} still on disk and will never be updated again, so anything that imports ${presentFiles.length === 1 ? 'it' : 'them'} reads a stale version. Delete ${presentFiles.length === 1 ? 'it' : 'them'} once nothing imports ${presentFiles.length === 1 ? 'it' : 'them'}. ${(0, generated_file_policy_1.describeNoGeneratedFile)(nextMode)}`);
    }
    for (const { check, name } of generatedChecks) {
        if (check.state === 'unknown') {
            leftovers.push(`Could not check for ${name} (${check.detail}). If it is there, it will never be updated again.`);
        }
    }
    return leftovers;
}
function describeModeSwitchLeftovers(previousMode, nextMode, projectDir) {
    if (previousMode === nextMode) {
        return [];
    }
    return nextMode === 'dynamic-file'
        ? describePreCommitLeftover(projectDir)
        : describeDynamicFileLeftovers(projectDir, nextMode);
}
function formatModeSwitchWarning(previousMode, nextMode, leftovers) {
    if (leftovers.length === 0) {
        return null;
    }
    return [
        `⚠️  versionMode changed from "${previousMode}" to "${nextMode}". install does not remove what the old mode set up, and this is still in place:`,
        ...leftovers.map((leftover) => `   - ${leftover}`),
    ].join('\n');
}
