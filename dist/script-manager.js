"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.LIFECYCLE_SCRIPT_NAMES = void 0;
exports.isVersionManagerScript = isVersionManagerScript;
exports.runBefore = runBefore;
exports.hasExistingDynamicVersionScripts = hasExistingDynamicVersionScripts;
exports.getConflictingScripts = getConflictingScripts;
exports.readPackageJson = readPackageJson;
exports.writePackageJson = writePackageJson;
exports.addScriptsToPackageJson = addScriptsToPackageJson;
exports.listDefaultScripts = listDefaultScripts;
exports.getPackageVersion = getPackageVersion;
exports.updatePackageVersion = updatePackageVersion;
const fs_1 = require("fs");
const path_1 = require("path");
const DEFAULT_SCRIPTS = [
    {
        command: 'version-manager',
        description: 'Generate an up-to-date version file',
        name: 'dynamic-version',
    },
    {
        command: 'version-manager install',
        description: 'Install git hooks and generate version file',
        name: 'dynamic-version:install',
    },
    {
        command: 'version-manager install-scripts',
        description: 'Add/update dynamic-version scripts in package.json',
        name: 'dynamic-version:install-scripts',
    },
    {
        command: 'version-manager',
        description: 'Generate an up-to-date version file',
        name: 'dynamic-version:generate',
    },
];
const LIFECYCLE_SCRIPTS = [
    {
        command: 'version-manager --no-fail',
        description: 'Generate version file after npm install (for CI)',
        name: 'prepare',
    },
    {
        command: 'version-manager',
        description: 'Regenerate version before build',
        name: 'prebuild',
    },
    {
        command: 'version-manager',
        description: 'Regenerate version before dev server',
        name: 'predev',
    },
    {
        command: 'version-manager',
        description: 'Regenerate version before start',
        name: 'prestart',
    },
];
exports.LIFECYCLE_SCRIPT_NAMES = LIFECYCLE_SCRIPTS.map((script) => script.name);
function isVersionManagerScript(command) {
    return (command.includes('@justinhaaheim/version-manager') ||
        /(^|[;&|(]\s*)(\S*\/\.bin\/)?version-manager($|[\s;&|)])/.test(command));
}
function runBefore(command, existing) {
    return /;|\|\|/.test(existing)
        ? `${command} && (${existing})`
        : `${command} && ${existing}`;
}
function hasExistingDynamicVersionScripts(packageJson) {
    if (!packageJson.scripts) {
        return false;
    }
    return Object.entries(packageJson.scripts).some(([key, value]) => key.includes('dynamic-version') || value.includes('dynamic-version'));
}
function getConflictingScripts(packageJson) {
    if (!packageJson.scripts) {
        return [];
    }
    return DEFAULT_SCRIPTS.filter((script) => Object.prototype.hasOwnProperty.call(packageJson.scripts, script.name));
}
function readPackageJson() {
    const packageJsonPath = (0, path_1.join)(process.cwd(), 'package.json');
    if (!(0, fs_1.existsSync)(packageJsonPath)) {
        return null;
    }
    let content;
    try {
        content = (0, fs_1.readFileSync)(packageJsonPath, 'utf-8');
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`${packageJsonPath} could not be read: ${message}`);
    }
    try {
        return JSON.parse(content);
    }
    catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        throw new Error(`${packageJsonPath} is not valid JSON: ${message}`);
    }
}
function writePackageJson(packageJson) {
    const packageJsonPath = (0, path_1.join)(process.cwd(), 'package.json');
    try {
        (0, fs_1.writeFileSync)(packageJsonPath, JSON.stringify(packageJson, null, 2) + '\n');
        return true;
    }
    catch (error) {
        console.error('Failed to write package.json:', error);
        return false;
    }
}
function addScriptsToPackageJson(force = false, includeLifecycleScripts = true) {
    const packageJson = readPackageJson();
    if (!packageJson) {
        return {
            conflictsOverwritten: [],
            message: 'No package.json found in current directory',
            success: false,
        };
    }
    if (!packageJson.scripts) {
        packageJson.scripts = {};
    }
    const existingScripts = hasExistingDynamicVersionScripts(packageJson);
    if (!force && existingScripts) {
        return {
            conflictsOverwritten: [],
            message: 'Existing dynamic-version scripts detected. Skipping script installation to preserve customizations.',
            success: false,
        };
    }
    const conflictsOverwritten = [];
    const scriptsToAdd = includeLifecycleScripts
        ? [...DEFAULT_SCRIPTS, ...LIFECYCLE_SCRIPTS]
        : DEFAULT_SCRIPTS;
    for (const script of scriptsToAdd) {
        const existingScript = packageJson.scripts[script.name];
        if (script.name === 'prepare' && existingScript) {
            if (!isVersionManagerScript(existingScript)) {
                packageJson.scripts[script.name] =
                    `${existingScript} && ${script.command}`;
            }
        }
        else if (existingScript && exports.LIFECYCLE_SCRIPT_NAMES.includes(script.name)) {
            packageJson.scripts[script.name] = isVersionManagerScript(existingScript)
                ? existingScript.replace(/npx @justinhaaheim\/version-manager/g, 'version-manager')
                : runBefore(script.command, existingScript);
        }
        else {
            if (existingScript && existingScript !== script.command) {
                conflictsOverwritten.push(script.name);
            }
            packageJson.scripts[script.name] = script.command;
        }
    }
    const writeSuccess = writePackageJson(packageJson);
    if (!writeSuccess) {
        return {
            conflictsOverwritten: [],
            message: 'Failed to write package.json',
            success: false,
        };
    }
    return {
        conflictsOverwritten,
        message: force
            ? 'Scripts added/updated in package.json'
            : 'Scripts added to package.json',
        success: true,
    };
}
function listDefaultScripts(includeLifecycleScripts = true) {
    console.log('\nDefault dynamic-version scripts:');
    for (const script of DEFAULT_SCRIPTS) {
        console.log(`  ${script.name}: ${script.command}`);
        console.log(`    # ${script.description}`);
    }
    if (includeLifecycleScripts) {
        console.log('\nLifecycle scripts (auto-regenerate version):');
        for (const script of LIFECYCLE_SCRIPTS) {
            console.log(`  ${script.name}: ${script.command}`);
            console.log(`    # ${script.description}`);
        }
    }
}
function getPackageVersion() {
    const packageJson = readPackageJson();
    if (!packageJson?.version) {
        return null;
    }
    return packageJson.version;
}
function updatePackageVersion(newVersion) {
    const packageJson = readPackageJson();
    if (!packageJson) {
        return false;
    }
    packageJson.version = newVersion;
    return writePackageJson(packageJson);
}
