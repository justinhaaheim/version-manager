#!/usr/bin/env node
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
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const prompts_1 = require("@inquirer/prompts");
const fs_1 = require("fs");
const path_1 = require("path");
const helpers_1 = require("yargs/helpers");
const yargs_1 = __importDefault(require("yargs/yargs"));
const package_json_1 = __importDefault(require("../package.json"));
const bump_undo_1 = require("./bump-undo");
const event_log_1 = require("./event-log");
const event_log_mode_1 = require("./event-log-mode");
const generated_file_policy_1 = require("./generated-file-policy");
const git_hooks_manager_1 = require("./git-hooks-manager");
const git_utils_1 = require("./git-utils");
const install_mode_1 = require("./install-mode");
const output_formatter_1 = require("./output-formatter");
const script_manager_1 = require("./script-manager");
const types_1 = require("./types");
const version_generator_1 = require("./version-generator");
const watcher_1 = require("./watcher");
const globalOptions = {
    compact: {
        default: false,
        describe: 'Ultra-compact single-line output',
        type: 'boolean',
    },
    fail: {
        default: true,
        describe: 'Exit with error code on failures (use --no-fail to always exit 0)',
        type: 'boolean',
    },
    'git-hook': {
        default: false,
        describe: 'Triggered by git hook (internal use)',
        hidden: true,
        type: 'boolean',
    },
    'non-interactive': {
        alias: 'n',
        default: false,
        describe: 'Run in non-interactive mode (assumes default responses for all prompts)',
        type: 'boolean',
    },
    output: {
        alias: 'o',
        defaultDescription: generated_file_policy_1.DEFAULT_OUTPUT_PATH,
        describe: 'Output file path',
        type: 'string',
    },
    'pre-commit': {
        default: false,
        describe: 'Pre-commit hook of event-log mode: append one commit event to version.jsonl (internal use)',
        hidden: true,
        type: 'boolean',
    },
    silent: {
        alias: 's',
        default: false,
        describe: 'Suppress console output (informational messages only)',
        type: 'boolean',
    },
    types: {
        default: true,
        describe: 'Generate TypeScript definition file with explicit version types (use --no-types to disable)',
        type: 'boolean',
    },
    verbose: {
        default: false,
        describe: 'Verbose output with full status dashboard',
        type: 'boolean',
    },
};
function getFormat(silent, compact, verbose) {
    if (silent)
        return 'silent';
    if (compact)
        return 'compact';
    if (verbose)
        return 'verbose';
    return null;
}
async function ensureGitignoreEntries(jsonFilename, dtsFilename, generateTypes, nonInteractive, silent) {
    const gitignorePath = (0, path_1.join)(process.cwd(), '.gitignore');
    const tracking = await (0, git_utils_1.isFileTrackedByGit)('.gitignore');
    if (tracking.outcome === 'git-failed') {
        console.warn(`⚠️  Skipping .gitignore update: could not tell whether it is tracked in git (${tracking.detail}). Please add ${jsonFilename}${generateTypes ? ` and ${dtsFilename}` : ''} manually.`);
        return;
    }
    if (tracking.tracked) {
        if (!silent) {
            console.log(`⚠️  Skipping .gitignore update: file is tracked in git. Please add ${jsonFilename}${generateTypes ? ` and ${dtsFilename}` : ''} manually.`);
        }
        return;
    }
    const gitignoreContent = (0, fs_1.existsSync)(gitignorePath)
        ? (0, fs_1.readFileSync)(gitignorePath, 'utf-8')
        : '';
    const gitignoreLines = gitignoreContent
        .split('\n')
        .map((line) => line.trim());
    const hasJsonEntry = gitignoreLines.includes(jsonFilename);
    const hasDtsEntry = gitignoreLines.includes(dtsFilename);
    const entriesToAdd = [];
    if (!hasJsonEntry) {
        entriesToAdd.push(jsonFilename);
    }
    if (!hasDtsEntry && generateTypes) {
        entriesToAdd.push(dtsFilename);
    }
    if (entriesToAdd.length === 0) {
        return;
    }
    if (nonInteractive) {
        const newContent = gitignoreContent +
            (gitignoreContent.endsWith('\n') || gitignoreContent === '' ? '' : '\n') +
            entriesToAdd.join('\n') +
            '\n';
        (0, fs_1.writeFileSync)(gitignorePath, newContent);
        if (!silent) {
            console.log(`✅ Added ${entriesToAdd.join(', ')} to .gitignore`);
        }
        return;
    }
    if (!silent) {
        const shouldAdd = await (0, prompts_1.confirm)({
            default: true,
            message: `Add ${entriesToAdd.join(', ')} to .gitignore?`,
        });
        if (shouldAdd) {
            const newContent = gitignoreContent +
                (gitignoreContent.endsWith('\n') || gitignoreContent === ''
                    ? ''
                    : '\n') +
                entriesToAdd.join('\n') +
                '\n';
            (0, fs_1.writeFileSync)(gitignorePath, newContent);
            console.log(`✅ Added ${entriesToAdd.join(', ')} to .gitignore`);
        }
        else {
            console.log(`⚠️  Continuing without gitignore update. Be careful not to commit ${entriesToAdd.join(', ')}!`);
        }
    }
}
function reportVersion(versionData, written, format, warnings) {
    if (format === 'silent') {
        return;
    }
    for (const warning of warnings) {
        console.warn(warning);
    }
    const outputData = {
        baseVersion: versionData.baseVersion,
        branch: versionData.branch,
        buildNumber: versionData.buildNumber,
        commitsSince: versionData.commitsSince,
        dirty: versionData.dirty,
        dtsPath: written.dtsPath,
        dynamicVersion: versionData.dynamicVersion,
        outputPath: written.jsonPath,
        versions: versionData.versions,
    };
    console.log((0, output_formatter_1.formatVersionOutput)(outputData, format));
}
async function generateVersionFile(output, format, generateTypes, gitHook = false) {
    const packageJsonPath = (0, path_1.join)(process.cwd(), 'package.json');
    if (!(0, fs_1.existsSync)(packageJsonPath)) {
        console.error('❌ No package.json found. This tool requires a package.json with a "version" field.');
        process.exit(1);
    }
    const kept = await (0, version_generator_1.readKeptVersionFile)(output.path);
    if (kept !== null) {
        if (generateTypes) {
            (0, version_generator_1.generateTypeDefinitions)(output.path, Object.keys(kept.versionData.versions));
        }
        reportVersion(kept.versionData, { dtsPath: null, jsonPath: null }, format ?? kept.configuredFormat ?? 'compact', [
            `ℹ️  Kept ${output.path} as it was: this clone does not have the full git history to count commits in.`,
            ...(kept.otherCommit === null
                ? []
                : [
                    `⚠️  It was made for commit ${kept.otherCommit}, which is not the one checked out here.`,
                ]),
        ]);
        return;
    }
    const { versionData, configuredFormat, branchSuffixWarning, frozenVersionWarning, } = await (0, version_generator_1.generateFileBasedVersion)(gitHook ? 'git-hook' : 'cli');
    const written = (0, generated_file_policy_1.writeGeneratedFiles)({
        generateTypes,
        output,
        versionData,
        versionMode: (0, version_generator_1.getVersionMode)(),
    });
    const effectiveFormat = format ?? configuredFormat ?? 'compact';
    if (branchSuffixWarning !== null && effectiveFormat !== 'silent') {
        console.warn(branchSuffixWarning);
    }
    if (frozenVersionWarning !== null && effectiveFormat !== 'silent') {
        console.warn(frozenVersionWarning);
    }
    if (effectiveFormat !== 'silent') {
        const outputData = {
            baseVersion: versionData.baseVersion,
            branch: versionData.branch,
            buildNumber: versionData.buildNumber,
            commitsSince: versionData.commitsSince,
            dirty: versionData.dirty,
            dtsPath: written.dtsPath,
            dynamicVersion: versionData.dynamicVersion,
            outputPath: written.jsonPath,
            versions: versionData.versions,
        };
        console.log((0, output_formatter_1.formatVersionOutput)(outputData, effectiveFormat));
    }
}
async function generateEventLogVersionFile(output, format, generateTypes, trigger) {
    const { versionData, configuredFormat, warnings } = await (0, version_generator_1.generateEventLogVersionData)(trigger);
    const written = (0, generated_file_policy_1.writeGeneratedFiles)({
        generateTypes,
        output,
        versionData,
        versionMode: 'event-log',
    });
    reportVersion(versionData, written, format ?? configuredFormat ?? 'compact', warnings);
}
async function preCommitEventLogHandler(output, format, generateTypes) {
    const branch = await (0, git_utils_1.requireCurrentBranch)();
    const append = (0, event_log_mode_1.appendCommitEvent)(branch, new Date());
    const { versionData, configuredFormat, warnings } = await (0, version_generator_1.generateEventLogVersionData)('git-hook');
    const written = (0, generated_file_policy_1.writeGeneratedFiles)({
        generateTypes,
        output,
        versionData,
        versionMode: 'event-log',
    });
    if (append.indexOutcome === 'added') {
        warnings.push(`ℹ️  ${event_log_1.VERSION_LOG_FILENAME} was not staged, so it was added to this commit.`);
    }
    reportVersion(versionData, written, format ?? configuredFormat ?? 'compact', warnings);
}
function reportLeftoverPreCommitHook(silent) {
    if (!silent) {
        console.warn('⚠️  Nothing written: --pre-commit does nothing in dynamic-file mode. Remove the version-manager line from .husky/pre-commit.');
    }
}
async function installCommand(output, format, nonInteractive, noFail, force, generateTypes, gitHook = false) {
    const silent = format === 'silent';
    const versionMode = (0, version_generator_1.getVersionMode)();
    const writesGeneratedFiles = (0, generated_file_policy_1.shouldWriteGeneratedFiles)(versionMode, output);
    const usesGeneratedFile = versionMode === 'dynamic-file';
    if (writesGeneratedFiles) {
        const jsonFilename = output.path.split('/').pop() ?? 'dynamic-version.local.json';
        const dtsFilename = output.path
            .replace(/\.json$/, '.d.ts')
            .split('/')
            .pop() ?? 'dynamic-version.local.d.ts';
        await ensureGitignoreEntries(jsonFilename, dtsFilename, generateTypes, nonInteractive || gitHook, silent);
    }
    if (versionMode === 'event-log') {
        const log = (0, event_log_mode_1.ensureVersionLogExists)();
        const attribute = (0, event_log_mode_1.ensureUnionMergeAttribute)();
        if (attribute === 'claimed-by-another') {
            console.warn(`⚠️  .gitattributes already points ${event_log_1.VERSION_LOG_FILENAME} at a different merge driver, so it was left alone. Add \`${event_log_mode_1.UNION_MERGE_ATTRIBUTE}\` yourself, or merges of the version log will conflict.`);
        }
        if (!silent) {
            console.log(`\n📓 Setting up the event log...`);
            console.log(`   ${event_log_1.VERSION_LOG_FILENAME}: ${log}`);
            console.log(`   .gitattributes (${event_log_mode_1.UNION_MERGE_ATTRIBUTE}): ${attribute}`);
            console.log(`   Commit both. The log must be tracked, and the attribute must be`);
            console.log(`   on every branch for the union merge to apply.`);
        }
    }
    let versionFileError = null;
    if (versionMode === 'event-log') {
        await generateEventLogVersionFile(output, format, generateTypes, gitHook ? 'git-hook' : 'cli');
    }
    else {
        try {
            await generateVersionFile(output, format, generateTypes, gitHook);
        }
        catch (error) {
            const depth = await (0, git_utils_1.measureHistoryDepth)();
            if (depth.outcome !== 'measured' || !depth.shallow) {
                throw error;
            }
            versionFileError =
                error instanceof Error ? error : new Error(String(error));
        }
    }
    if (!silent) {
        console.log('\n📦 Installing git hooks...');
    }
    (0, git_hooks_manager_1.installGitHooks)(silent, noFail, versionMode);
    if (!silent) {
        console.log('✅ Git hooks installed successfully');
        if (versionMode === 'event-log') {
            console.log(`   Pre-commit hook will append one commit event to ${event_log_1.VERSION_LOG_FILENAME}`);
            console.log('   No post-* hooks installed: this mode writes no dynamic-version.local.json');
            console.log('   Nothing stores a computed version, so nothing can go stale');
        }
        else {
            console.log('   Hooks will auto-update dynamic-version.local.json on:');
            console.log('   - Commits (post-commit)');
            console.log('   - Checkouts (post-checkout)');
            console.log('   - Merges (post-merge)');
            console.log('   - Rebases (post-rewrite)');
        }
    }
    if (!silent) {
        console.log('\n📝 Checking package.json scripts...');
    }
    const projectPackageJson = (0, script_manager_1.readPackageJson)();
    if (projectPackageJson) {
        const hasExisting = (0, script_manager_1.hasExistingDynamicVersionScripts)(projectPackageJson);
        if (hasExisting && !force) {
            if (!silent) {
                console.log('   ℹ️  Existing dynamic-version scripts detected. Preserving customizations.');
                console.log('   💡 Use --force to overwrite existing scripts with defaults');
            }
        }
        else {
            const result = (0, script_manager_1.addScriptsToPackageJson)(force, usesGeneratedFile);
            if (!silent) {
                if (result.success) {
                    console.log(`   ✅ ${result.message}`);
                    if (result.conflictsOverwritten.length > 0) {
                        console.log(`   Scripts overwritten: ${result.conflictsOverwritten.join(', ')}`);
                    }
                    console.log('\n   Added scripts:');
                    console.log('   - npm run dynamic-version           # Reinstall/update');
                    console.log('   - npm run dynamic-version:generate   # Generate version file');
                    console.log('   - npm run dynamic-version:install-scripts  # Update scripts');
                    if (usesGeneratedFile) {
                        console.log('\n   Added lifecycle scripts (auto-regenerate version):');
                        console.log('   - prebuild   # Runs before npm run build');
                        console.log('   - predev     # Runs before npm run dev');
                        console.log('   - prestart   # Runs before npm run start');
                    }
                }
                else {
                    console.log(`   ⚠️  ${result.message}`);
                }
            }
        }
    }
    else if (!silent) {
        console.log('   ⚠️  No package.json found. Scripts not installed.');
    }
    if (versionFileError !== null) {
        throw versionFileError;
    }
}
async function installWithMode(mode, silent, install) {
    const recorded = (0, install_mode_1.recordVersionMode)((0, path_1.join)(process.cwd(), 'version-manager.json'), mode);
    if (!silent) {
        console.log((0, install_mode_1.describeRecordedVersionMode)(recorded));
    }
    const warning = (0, install_mode_1.formatModeSwitchWarning)(recorded.previousMode, mode, (0, install_mode_1.describeModeSwitchLeftovers)(recorded.previousMode, mode, process.cwd()));
    try {
        await install();
    }
    finally {
        if (warning !== null) {
            console.warn(`\n${warning}`);
        }
    }
}
async function installScriptsCommand(force) {
    const projectPackageJson = (0, script_manager_1.readPackageJson)();
    if (!projectPackageJson) {
        console.error('❌ No package.json found in current directory');
        process.exit(1);
    }
    const hasExisting = (0, script_manager_1.hasExistingDynamicVersionScripts)(projectPackageJson);
    const conflicts = (0, script_manager_1.getConflictingScripts)(projectPackageJson);
    if (hasExisting) {
        console.log('⚠️  Existing dynamic-version scripts detected:');
        if (conflicts.length > 0) {
            console.log('\nThe following scripts would be overwritten:');
            for (const conflict of conflicts) {
                console.log(`  - ${conflict.name}: ${projectPackageJson.scripts?.[conflict.name]}`);
            }
        }
        let shouldForce = force;
        if (!force) {
            shouldForce = await (0, prompts_1.confirm)({
                default: false,
                message: 'Do you want to add/update the scripts anyway?',
            });
        }
        if (!shouldForce) {
            console.log('Script installation cancelled.');
            process.exit(0);
        }
        const result = (0, script_manager_1.addScriptsToPackageJson)(true);
        if (result.success) {
            console.log('✅', result.message);
            if (result.conflictsOverwritten.length > 0) {
                console.log(`   Scripts overwritten: ${result.conflictsOverwritten.join(', ')}`);
            }
            (0, script_manager_1.listDefaultScripts)();
        }
        else {
            console.error('❌', result.message);
            process.exit(1);
        }
    }
    else {
        const result = (0, script_manager_1.addScriptsToPackageJson)(false);
        if (result.success) {
            console.log('✅', result.message);
            (0, script_manager_1.listDefaultScripts)();
        }
        else {
            console.error('❌', result.message);
        }
    }
}
function commandOutput(error) {
    const { stderr, stdout } = error;
    const printed = [stderr, stdout]
        .map((stream) => stream?.toString().trim() ?? '')
        .filter((text) => text !== '')
        .join('\n');
    return printed !== ''
        ? printed
        : error instanceof Error
            ? error.message
            : String(error);
}
async function bumpCommand(bumpType, customVersionsToUpdate, output, format, nonInteractive, generateTypes, commit, tag, push, message, gitHook = false) {
    const silent = format === 'silent';
    const versionMode = (0, version_generator_1.getVersionMode)();
    const eventLogMode = versionMode === 'event-log';
    if (eventLogMode && customVersionsToUpdate.length > 0) {
        throw new Error(`event-log mode does not sync custom versions, so ${customVersionsToUpdate.join(', ')} cannot be bumped. Remove them from the command.`);
    }
    const before = commit && versionMode === 'dynamic-file'
        ? (0, bump_undo_1.rememberFiles)(['package.json', 'version-manager.json'])
        : null;
    const result = eventLogMode
        ? await (0, version_generator_1.bumpEventLogVersion)(bumpType, silent)
        : await (0, version_generator_1.bumpVersion)(bumpType, customVersionsToUpdate, silent);
    if (!silent) {
        if ((0, generated_file_policy_1.shouldWriteGeneratedFiles)(versionMode, output)) {
            const target = output.explicit
                ? output.path
                : 'dynamic-version.local.json';
            console.log(`📝 Regenerating ${target}...`);
        }
        else {
            console.log('📝 Recomputing version (this mode writes no version file)...');
        }
    }
    if (eventLogMode) {
        await generateEventLogVersionFile(output, format, generateTypes, gitHook ? 'git-hook' : 'cli');
    }
    else {
        await generateVersionFile(output, format, generateTypes, gitHook);
    }
    if (commit) {
        if (!silent) {
            console.log('\n📦 Committing changes...');
        }
        const { execSync } = await Promise.resolve().then(() => __importStar(require('child_process')));
        const commitMessage = message ?? `Bump version to ${result.newVersion}`;
        let stagedByOthers = [];
        try {
            for (const file of result.changedFiles) {
                execSync(`git add ${file}`, { stdio: 'pipe' });
            }
            const ours = result.changedFiles.map(git_utils_1.repoRelativePath);
            stagedByOthers = (0, git_utils_1.listStagedFiles)().filter((file) => !ours.includes(file));
            const onlyChangedFiles = versionMode === 'dynamic-file'
                ? ` -- ${result.changedFiles.join(' ')}`
                : '';
            execSync(`git commit -m '${commitMessage.replace(/'/g, "'\\''")}'${onlyChangedFiles}`, { stdio: 'pipe' });
        }
        catch (error) {
            if (before === null) {
                throw new Error(`The bump to ${result.newVersion} could not be committed: ${commandOutput(error)}`);
            }
            const failures = (0, bump_undo_1.restoreFiles)(before);
            const outcome = failures.length === 0
                ? 'so it was taken back.'
                : `and taking it back failed: ${failures.join(' ')} Check package.json and version-manager.json.`;
            const problem = `The bump to ${result.newVersion} could not be committed, ${outcome} ${commandOutput(error)}`;
            if (failures.length === 0) {
                await generateVersionFile(output, 'silent', generateTypes, gitHook);
            }
            throw new Error(problem);
        }
        if (versionMode === 'dynamic-file') {
            (0, git_utils_1.takeCommittedFilesIntoIndex)(stagedByOthers);
        }
        if (!silent) {
            console.log('✅ Changes committed');
        }
        if (tag) {
            if (!silent) {
                console.log(`🏷️  Creating git tag ${result.newVersion}...`);
            }
            try {
                execSync(`git tag -a ${result.newVersion} -m 'Version ${result.newVersion}'`, { stdio: 'pipe' });
            }
            catch (error) {
                throw new Error(`The bump to ${result.newVersion} is committed, but its tag could not be created: ${commandOutput(error)}`);
            }
            if (!silent) {
                console.log(`✅ Tag ${result.newVersion} created`);
            }
        }
        if (push) {
            if (!silent) {
                console.log('🚀 Pushing to remote...');
            }
            try {
                execSync(tag ? 'git push --follow-tags' : 'git push', { stdio: 'pipe' });
            }
            catch (error) {
                throw new Error(`The bump to ${result.newVersion} is committed, but it could not be pushed: ${commandOutput(error)}`);
            }
            if (!silent) {
                console.log(tag
                    ? '✅ Pushed commit and tag to remote'
                    : '✅ Pushed commit to remote');
            }
        }
    }
    else if (!silent) {
        let tip = `\n💡 Tip: Commit this change with: git add ${result.changedFiles.join(' ')} && git commit -m "Bump version to ${result.newVersion}"`;
        if (tag && !commit) {
            tip += `\n💡 Note: --tag requires --commit to create a git tag`;
        }
        if (push && !commit) {
            tip += `\n💡 Note: --push requires --commit to push changes`;
        }
        console.log(tip);
    }
}
async function watchCommand(output, debounce, silent, failOnError, generateTypes) {
    const watcher = await (0, watcher_1.startWatcher)({
        debounce,
        failOnError,
        generateTypes,
        output,
        silent,
    });
    if (watcher.status === 'not-started') {
        return;
    }
    const handleShutdown = () => {
        watcher.cleanup();
        process.exit(0);
    };
    process.on('SIGINT', handleShutdown);
    process.on('SIGTERM', handleShutdown);
    throw await watcher.failed;
}
function failureExitCode() {
    const isPreCommit = process.argv.includes('--pre-commit');
    const hasNoFail = process.argv.includes('--no-fail');
    return hasNoFail && !isPreCommit ? 0 : 1;
}
async function main() {
    if (process.argv.includes('--git-hook')) {
        (0, git_utils_1.forgetHookGitDir)();
    }
    try {
        await (0, yargs_1.default)((0, helpers_1.hideBin)(process.argv))
            .scriptName('npx @justinhaaheim/version-manager')
            .usage('$0 [command]')
            .command('$0', 'Generate version file', (yargsInstance) => yargsInstance.options(globalOptions), async (args) => {
            const format = getFormat(args.silent, args.compact, args.verbose);
            const output = (0, generated_file_policy_1.resolveOutputPathOption)(args.output);
            if ((0, version_generator_1.getVersionMode)() === 'event-log') {
                if (args['pre-commit']) {
                    await preCommitEventLogHandler(output, format, args.types);
                }
                else {
                    await generateEventLogVersionFile(output, format, args.types, args['git-hook'] ? 'git-hook' : 'cli');
                }
                return;
            }
            if (args['pre-commit']) {
                reportLeftoverPreCommitHook(args.silent);
            }
            else {
                await generateVersionFile(output, format, args.types, args['git-hook']);
            }
        })
            .command('install', 'Install git hooks and scripts', (yargsInstance) => yargsInstance.options({
            ...globalOptions,
            force: {
                default: false,
                describe: 'Force script installation even if existing scripts are detected',
                type: 'boolean',
            },
            mode: {
                choices: types_1.VersionModeSchema.options,
                describe: 'Record this versionMode in version-manager.json, then install for it. event-log is not ready: do not use it yet. Its number can fall or repeat after some merges, reverts and commits by path',
                type: 'string',
            },
        }), async (args) => {
            const format = getFormat(args.silent, args.compact, args.verbose);
            const install = () => installCommand((0, generated_file_policy_1.resolveOutputPathOption)(args.output), format, args['non-interactive'], !args.fail, args.force, args.types, args['git-hook']);
            if (args.mode === undefined) {
                await install();
            }
            else {
                await installWithMode(args.mode, format === 'silent', install);
            }
        })
            .command('install-scripts', 'Add/update dynamic-version scripts in package.json', (yargsInstance) => yargsInstance.options({
            ...globalOptions,
            force: {
                default: false,
                describe: 'Force script installation without prompting (skip confirmation)',
                type: 'boolean',
            },
        }), async (args) => {
            await installScriptsCommand(args.force);
        })
            .command('bump [versions..]', 'Bump version to next major, minor, or patch', (yargsInstance) => yargsInstance
            .positional('versions', {
            array: true,
            default: [],
            describe: 'Custom version names to sync (e.g., runtime, pancake)',
            type: 'string',
        })
            .options({
            ...globalOptions,
            commit: {
                alias: 'c',
                default: false,
                describe: 'Commit the version change automatically',
                type: 'boolean',
            },
            major: {
                default: false,
                describe: 'Bump major version (e.g., 1.2.3 -> 2.0.0)',
                type: 'boolean',
            },
            message: {
                alias: 'm',
                describe: 'Custom commit message (only with --commit)',
                type: 'string',
            },
            minor: {
                default: false,
                describe: 'Bump minor version (e.g., 1.2.3 -> 1.3.0)',
                type: 'boolean',
            },
            patch: {
                default: false,
                describe: 'Bump patch version (e.g., 1.2.3 -> 1.2.4)',
                type: 'boolean',
            },
            push: {
                alias: 'p',
                default: false,
                describe: 'Push commit and tag to remote (requires --commit)',
                type: 'boolean',
            },
            tag: {
                alias: 't',
                default: false,
                describe: 'Create git tag (requires --commit)',
                type: 'boolean',
            },
        }), async (args) => {
            const bumpTypes = [args.major, args.minor, args.patch].filter(Boolean);
            if (bumpTypes.length > 1) {
                throw new Error('Only one of --major, --minor, or --patch can be specified');
            }
            let bumpType = 'patch';
            if (args.major) {
                bumpType = 'major';
            }
            else if (args.minor) {
                bumpType = 'minor';
            }
            const customVersionsToUpdate = (args.versions ?? []);
            const format = getFormat(args.silent, args.compact, args.verbose);
            await bumpCommand(bumpType, customVersionsToUpdate, (0, generated_file_policy_1.resolveOutputPathOption)(args.output), format, args['non-interactive'], args.types, args.commit, args.tag, args.push, args.message, args['git-hook']);
        })
            .command('watch', 'Watch files and auto-regenerate version on changes', (yargsInstance) => yargsInstance.options({
            ...globalOptions,
            debounce: {
                default: 2000,
                describe: 'Debounce delay in milliseconds',
                type: 'number',
            },
        }), async (args) => {
            await watchCommand((0, generated_file_policy_1.resolveOutputPathOption)(args.output), args.debounce, args.silent, args.fail, args.types);
        })
            .help()
            .alias('help', 'h')
            .version(package_json_1.default.version)
            .alias('version', 'v')
            .example('$0', 'Generate version file only')
            .example('$0 install', 'Install git hooks and scripts')
            .example('$0 install --force', 'Install and force-overwrite scripts')
            .example('$0 install --silent --no-fail', 'Install with quiet hooks')
            .example('$0 install-scripts', 'Add/update scripts only')
            .example('$0 install-scripts --force', 'Force-overwrite scripts')
            .example('$0 bump', 'Bump patch version (default)')
            .example('$0 bump --minor', 'Bump minor version')
            .example('$0 bump --major', 'Bump major version')
            .example('$0 bump runtime', 'Bump patch and sync runtime version')
            .example('$0 bump runtime --minor', 'Bump minor and sync runtime')
            .example('$0 bump runtime pancake', 'Bump and sync multiple versions')
            .example('$0 bump --commit', 'Bump and commit automatically')
            .example('$0 watch', 'Watch files and auto-regenerate')
            .example('$0 watch --debounce 500', 'Watch with 500ms debounce')
            .example('$0 watch --silent', 'Watch in silent mode')
            .epilog(`Output verbosity:
  (default)   Single-line summary
  --verbose   Full status dashboard with details
  --silent    No output (for scripts/hooks)`)
            .strict()
            .fail((msg, err, yargsInstance) => {
            if (err !== null && err !== undefined) {
                console.error('❌ Failed:', err.message);
                process.exit(failureExitCode());
            }
            yargsInstance.showHelp();
            console.error(`\n❌ ${msg ?? 'Invalid arguments'}`);
            process.exit(1);
        })
            .parseAsync();
        process.exit(0);
    }
    catch (error) {
        if (error instanceof Error) {
            console.error('❌ Failed:', error.message);
        }
        else {
            console.error('❌ Failed:', error);
        }
        process.exit(failureExitCode());
    }
}
if (require.main === module) {
    main().catch((error) => {
        console.error('Unexpected error:', error);
        process.exit(failureExitCode());
    });
}
