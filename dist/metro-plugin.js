"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.withVersionManager = withVersionManager;
const fs_1 = require("fs");
const path_1 = require("path");
const generated_file_policy_1 = require("./generated-file-policy");
const version_generator_1 = require("./version-generator");
let hasWarnedAboutVersionMode = false;
function withVersionManager(config) {
    const existingSerializer = config.serializer?.customSerializer;
    return {
        ...config,
        serializer: {
            ...config.serializer,
            customSerializer: async (entryPoint, preModules, graph, options) => {
                try {
                    const outputPath = (0, path_1.join)(process.cwd(), 'dynamic-version.local.json');
                    const versionMode = (0, version_generator_1.getVersionMode)();
                    if (!(0, generated_file_policy_1.shouldWriteGeneratedFiles)(versionMode, {
                        explicit: false,
                        path: outputPath,
                    })) {
                        if (!hasWarnedAboutVersionMode) {
                            hasWarnedAboutVersionMode = true;
                            console.warn(`[version-manager] withVersionManager() writes nothing: ${(0, generated_file_policy_1.describeNoGeneratedFile)(versionMode)}`);
                        }
                    }
                    else {
                        const { versionData } = await (0, version_generator_1.generateVersionDataForMode)(versionMode, 'cli');
                        const newContent = JSON.stringify(versionData, null, 2) + '\n';
                        const existingContent = (0, fs_1.existsSync)(outputPath)
                            ? (0, fs_1.readFileSync)(outputPath, 'utf8')
                            : null;
                        if (existingContent !== newContent) {
                            (0, fs_1.writeFileSync)(outputPath, newContent);
                        }
                    }
                }
                catch (error) {
                    if (process.env.DEBUG) {
                        console.error('[version-manager] Failed to generate version:', error);
                    }
                }
                const originalSerializer = existingSerializer ??
                    require('metro/src/lib/bundleToString');
                const result = await originalSerializer(entryPoint, preModules, graph, options);
                return typeof result === 'string' ? result : String(result);
            },
        },
    };
}
