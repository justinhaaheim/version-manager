"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.HUSKY_DIR_NAME = exports.POST_HOOK_NAMES = void 0;
exports.isVersionManagerHookLine = isVersionManagerHookLine;
exports.detectPackageManager = detectPackageManager;
exports.installGitHooks = installGitHooks;
const child_process_1 = require("child_process");
const fs_1 = require("fs");
const path_1 = require("path");
const script_manager_1 = require("./script-manager");
exports.POST_HOOK_NAMES = [
    'post-checkout',
    'post-commit',
    'post-merge',
    'post-rewrite',
];
exports.HUSKY_DIR_NAME = '.husky';
const LOCAL_RUN_COMMAND = 'bun run test:local';
const HOOK_LINE_START = '_version_manager=';
const NON_FATAL_SUFFIX = ` || echo "WARNING: version-manager hook failed (non-fatal), so the version file was not updated."`;
function isVersionManagerHookLine(line) {
    return (line.includes(LOCAL_RUN_COMMAND) ||
        line.includes('npx @justinhaaheim/version-manager') ||
        line.trimStart().startsWith(HOOK_LINE_START));
}
function buildInstalledCommand(flags) {
    const command = 'node_modules/.bin/version-manager';
    const variable = '"$_version_manager"';
    return [
        `${HOOK_LINE_START}${command}`,
        `[ -x ${variable} ] || ${HOOK_LINE_START}"$(git worktree list --porcelain | sed -n '1s/^worktree //p')/${command}"`,
        `if [ -x ${variable} ]; then ${variable}${flags}${NON_FATAL_SUFFIX}`,
        `else echo "WARNING: version-manager is not installed here, so the version file was not updated. Run 'bun install'."`,
        'fi',
    ].join('; ');
}
function detectPackageManager() {
    const hasBunLock = (0, fs_1.existsSync)((0, path_1.join)(process.cwd(), 'bun.lock'));
    const hasNpmLock = (0, fs_1.existsSync)((0, path_1.join)(process.cwd(), 'package-lock.json'));
    if (hasBunLock) {
        return 'bun';
    }
    if (hasNpmLock) {
        return 'npm';
    }
    console.warn('⚠️  No bun.lock or package-lock.json found. Defaulting to npm.');
    return 'npm';
}
function isHuskyInstalled() {
    const packageJsonPath = (0, path_1.join)(process.cwd(), 'package.json');
    if (!(0, fs_1.existsSync)(packageJsonPath)) {
        return false;
    }
    try {
        const packageJson = JSON.parse((0, fs_1.readFileSync)(packageJsonPath, 'utf-8'));
        return !!(packageJson.devDependencies?.husky ?? packageJson.dependencies?.husky);
    }
    catch {
        return false;
    }
}
function addHuskyToPrepareScript() {
    const packageJson = (0, script_manager_1.readPackageJson)();
    const existing = packageJson?.scripts?.prepare;
    if (packageJson === null || /\bhusky\b/.test(existing ?? '')) {
        return;
    }
    packageJson.scripts = {
        ...packageJson.scripts,
        prepare: existing ? (0, script_manager_1.runBefore)('husky', existing) : 'husky',
    };
    if (!(0, script_manager_1.writePackageJson)(packageJson)) {
        throw new Error('Could not add husky to the prepare script');
    }
}
function ensureHuskyInstalled(silent = false) {
    if (isHuskyInstalled()) {
        if (!silent) {
            console.log('   ℹ️  Husky already installed');
        }
        return;
    }
    const packageManager = detectPackageManager();
    if (!silent) {
        console.log(`   📦 Installing Husky using ${packageManager}...`);
    }
    try {
        const installCmd = packageManager === 'bun'
            ? 'bun add --dev husky'
            : 'npm install --save-dev husky';
        (0, child_process_1.execSync)(installCmd, {
            cwd: process.cwd(),
            stdio: silent ? 'pipe' : 'inherit',
        });
        if (!silent) {
            console.log('   ✅ Husky installed');
            console.log('   🔧 Initializing Husky...');
        }
        (0, child_process_1.execSync)((0, path_1.join)('node_modules', '.bin', 'husky'), {
            cwd: process.cwd(),
            stdio: silent ? 'pipe' : 'inherit',
        });
        (0, fs_1.mkdirSync)((0, path_1.join)(process.cwd(), exports.HUSKY_DIR_NAME), { recursive: true });
        addHuskyToPrepareScript();
        if (!silent) {
            console.log('   ✅ Husky initialized');
        }
    }
    catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        throw new Error(`Failed to install Husky: ${errorMessage}`);
    }
}
function getHuskyHooksPath() {
    return (0, path_1.join)(process.cwd(), exports.HUSKY_DIR_NAME);
}
function updateExistingHook(hookPath, command, hookName, silent) {
    const existingContent = (0, fs_1.readFileSync)(hookPath, 'utf-8');
    const lines = existingContent.split('\n');
    const matchingLineIndices = [];
    for (let i = 0; i < lines.length; i++) {
        if (isVersionManagerHookLine(lines[i])) {
            matchingLineIndices.push(i);
        }
    }
    if (matchingLineIndices.length === 0) {
        const updatedContent = existingContent.trim() +
            '\n\n# Dynamic version generator\n' +
            `${command}\n`;
        (0, fs_1.writeFileSync)(hookPath, updatedContent);
        (0, fs_1.chmodSync)(hookPath, '755');
        if (!silent) {
            console.log(`   ✓ Appended to existing ${hookName} hook`);
        }
    }
    else if (matchingLineIndices.length === 1) {
        const index = matchingLineIndices[0];
        const guarded = lines[index - 1]?.trim() ===
            'if [ -x node_modules/.bin/version-manager ]; then' &&
            lines[index + 1]?.trim() === 'fi';
        if (guarded) {
            lines.splice(index - 1, 3, command);
        }
        else {
            lines[index] = command;
        }
        (0, fs_1.writeFileSync)(hookPath, lines.join('\n'));
        (0, fs_1.chmodSync)(hookPath, '755');
        if (!silent) {
            console.log(`   ✓ Updated ${hookName} hook`);
        }
    }
    else {
        if (!silent) {
            console.log(`   ⚠️  ${hookName}: Found ${matchingLineIndices.length} version-manager commands. Please manually edit ${hookPath}`);
        }
    }
}
function createNewHook(hookPath, command, hookName, silent) {
    const hookContent = `# Dynamic version generator
${command}
`;
    (0, fs_1.writeFileSync)(hookPath, hookContent);
    (0, fs_1.chmodSync)(hookPath, '755');
    if (!silent) {
        console.log(`   ✓ Created ${hookName} hook`);
    }
}
function detectRunCommand(silent) {
    const currentPackageJsonPath = (0, path_1.join)(process.cwd(), 'package.json');
    let runCommand = 'npx @justinhaaheim/version-manager';
    if ((0, fs_1.existsSync)(currentPackageJsonPath)) {
        try {
            const packageJson = JSON.parse((0, fs_1.readFileSync)(currentPackageJsonPath, 'utf-8'));
            if (packageJson.name === '@justinhaaheim/version-manager') {
                runCommand = LOCAL_RUN_COMMAND;
                if (!silent) {
                    console.log('   ℹ️  Detected local development environment, using: bun run test:local');
                }
            }
        }
        catch {
        }
    }
    return runCommand;
}
function installOrUpdateHook(huskyDir, hookName, command, silent) {
    const hookPath = (0, path_1.join)(huskyDir, hookName);
    if ((0, fs_1.existsSync)(hookPath)) {
        updateExistingHook(hookPath, command, hookName, silent);
    }
    else {
        createNewHook(hookPath, command, hookName, silent);
    }
}
function installGitHooks(silent = false, noFail = false, versionMode = 'dynamic-file') {
    ensureHuskyInstalled(silent);
    const huskyDir = getHuskyHooksPath();
    if (!(0, fs_1.existsSync)(huskyDir)) {
        throw new Error(`Husky directory not found: ${huskyDir}. Run \`npx husky\` in a git repository to create it.`);
    }
    if (!silent) {
        console.log(`📦 Installing git hooks to: ${huskyDir}`);
    }
    const runCommand = detectRunCommand(silent);
    const silentFlag = silent ? ' --silent' : '';
    const noFailFlag = noFail ? ' --no-fail' : '';
    const gitHookFlag = ' --git-hook';
    if (versionMode === 'event-log') {
        const preCommitCommand = `${runCommand} --pre-commit${silentFlag}`;
        installOrUpdateHook(huskyDir, 'pre-commit', preCommitCommand, silent);
    }
    else {
        const flags = `${silentFlag}${noFailFlag}${gitHookFlag}`;
        const finalCommand = runCommand === LOCAL_RUN_COMMAND
            ? `${runCommand}${flags}${NON_FATAL_SUFFIX}`
            : buildInstalledCommand(flags);
        for (const hookName of exports.POST_HOOK_NAMES) {
            installOrUpdateHook(huskyDir, hookName, finalCommand, silent);
        }
    }
}
