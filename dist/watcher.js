"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.startWatcher = startWatcher;
const chokidar_1 = __importDefault(require("chokidar"));
const fs_1 = require("fs");
const path_1 = require("path");
const generated_file_policy_1 = require("./generated-file-policy");
const version_generator_1 = require("./version-generator");
function describeWatcherNotStarted(versionMode) {
    return [
        `ℹ️  Not watching: ${(0, generated_file_policy_1.describeNoGeneratedFile)(versionMode)}`,
        '   Pass --output <path> to watch and write a version file there anyway.',
    ].join('\n');
}
async function startWatcher(options) {
    const { output, debounce, silent, failOnError, generateTypes } = options;
    const outputPath = output.path;
    const startupVersionMode = (0, version_generator_1.getVersionMode)();
    if (!(0, generated_file_policy_1.shouldWriteGeneratedFiles)(startupVersionMode, output)) {
        if (!silent) {
            console.log(describeWatcherNotStarted(startupVersionMode));
        }
        return { status: 'not-started', versionMode: startupVersionMode };
    }
    if (!silent) {
        console.log('🚀 Starting file watcher...\n');
    }
    let debounceTimer = null;
    let changesPending = false;
    let lastChangedFile = null;
    let reportFailure = () => undefined;
    const regenerationFailure = new Promise((resolve) => {
        reportFailure = resolve;
    });
    const regenerateVersion = async (reason) => {
        try {
            const versionMode = (0, version_generator_1.getVersionMode)();
            if (!(0, generated_file_policy_1.shouldWriteGeneratedFiles)(versionMode, output)) {
                if (!silent) {
                    console.log(`ℹ️  Nothing written (${reason}): ${(0, generated_file_policy_1.describeNoGeneratedFile)(versionMode)}`);
                }
                return;
            }
            const { versionData, warnings } = await (0, version_generator_1.generateVersionDataForMode)(versionMode, 'cli');
            if (!silent) {
                for (const warning of warnings) {
                    console.warn(warning);
                }
            }
            const content = JSON.stringify(versionData, null, 2) + '\n';
            const existingContent = (0, fs_1.existsSync)(outputPath)
                ? (0, fs_1.readFileSync)(outputPath, 'utf8')
                : null;
            if (existingContent !== content) {
                (0, fs_1.writeFileSync)(outputPath, content);
                if (generateTypes) {
                    const versionKeys = Object.keys(versionData.versions);
                    (0, version_generator_1.generateTypeDefinitions)(outputPath, versionKeys);
                }
                if (!silent) {
                    console.log(`✅ Version regenerated (${reason}): ${versionData.dynamicVersion}`);
                }
            }
            else if (!silent) {
                console.log(`ℹ️  No version change detected (${reason})`);
            }
        }
        catch (error) {
            if (failOnError) {
                throw error;
            }
            if (!silent) {
                console.error('❌ Failed to regenerate version:', error);
            }
        }
    };
    const handleChange = (path) => {
        lastChangedFile = path;
        changesPending = true;
        if (debounceTimer) {
            clearTimeout(debounceTimer);
        }
        debounceTimer = setTimeout(() => {
            if (changesPending) {
                const reason = lastChangedFile
                    ? `changed: ${lastChangedFile}`
                    : 'files changed';
                void regenerateVersion(reason).catch((error) => {
                    reportFailure(error instanceof Error ? error : new Error(String(error)));
                });
                changesPending = false;
                lastChangedFile = null;
            }
        }, debounce);
    };
    const gitignorePath = (0, path_1.join)(process.cwd(), '.gitignore');
    const gitignorePatterns = [];
    if ((0, fs_1.existsSync)(gitignorePath)) {
        const gitignoreContent = (0, fs_1.readFileSync)(gitignorePath, 'utf8');
        const patterns = gitignoreContent
            .split('\n')
            .map((line) => line.trim())
            .filter((line) => line && !line.startsWith('#'));
        gitignorePatterns.push(...patterns);
    }
    const ignorePatterns = [
        '**/node_modules/**',
        '**/.git/**',
        '!**/.git/HEAD',
        '!**/.git/refs/**',
        outputPath,
        ...gitignorePatterns,
    ];
    const watcher = chokidar_1.default.watch([
        '.git/HEAD',
        '.git/refs/**',
        'package.json',
        'version-manager.json',
        '**/*',
    ], {
        awaitWriteFinish: {
            pollInterval: 50,
            stabilityThreshold: 100,
        },
        cwd: process.cwd(),
        ignoreInitial: true,
        ignored: ignorePatterns,
        persistent: true,
    });
    watcher
        .on('add', (path) => handleChange(path))
        .on('change', (path) => handleChange(path))
        .on('unlink', (path) => handleChange(path));
    await new Promise((resolve) => {
        watcher.on('ready', () => {
            if (!silent) {
                console.log('👀 Watching for file changes...');
                console.log(`   Debounce: ${debounce}ms`);
                console.log(`   Output: ${outputPath}`);
                console.log('   Press Ctrl+C to stop\n');
            }
            resolve();
        });
    });
    const stopWatching = () => {
        if (debounceTimer) {
            clearTimeout(debounceTimer);
            debounceTimer = null;
        }
        changesPending = false;
        void watcher.close();
    };
    const cleanup = () => {
        stopWatching();
        if (!silent) {
            console.log('\n👋 Watcher stopped');
        }
    };
    const failed = regenerationFailure.then((error) => {
        stopWatching();
        return error;
    });
    return { cleanup, failed, status: 'started' };
}
