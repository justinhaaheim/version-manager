"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_OUTPUT_PATH = void 0;
exports.resolveOutputPathOption = resolveOutputPathOption;
exports.shouldWriteGeneratedFiles = shouldWriteGeneratedFiles;
exports.describeNoGeneratedFile = describeNoGeneratedFile;
exports.writeGeneratedFiles = writeGeneratedFiles;
const fs_1 = require("fs");
const event_log_1 = require("./event-log");
const version_generator_1 = require("./version-generator");
exports.DEFAULT_OUTPUT_PATH = './dynamic-version.local.json';
function resolveOutputPathOption(parsedOutput) {
    if (parsedOutput === undefined || parsedOutput === '') {
        return { explicit: false, path: exports.DEFAULT_OUTPUT_PATH };
    }
    return { explicit: true, path: parsedOutput };
}
function shouldWriteGeneratedFiles(versionMode, output) {
    if (versionMode === 'event-log') {
        return output.explicit;
    }
    return true;
}
function describeNoGeneratedFile(versionMode) {
    switch (versionMode) {
        case 'event-log':
            return `versionMode is "event-log", which writes no dynamic-version.local.json. The version is derived from ${event_log_1.VERSION_LOG_FILENAME}: read it with readVersion() from @justinhaaheim/version-manager/version-reader.`;
        case 'dynamic-file':
            return `versionMode is "dynamic-file", which does write ${exports.DEFAULT_OUTPUT_PATH}, but nothing was written this time.`;
    }
}
function writeGeneratedFiles(options) {
    const { generateTypes, output, versionData, versionMode } = options;
    if (!shouldWriteGeneratedFiles(versionMode, output)) {
        return { dtsPath: null, jsonPath: null };
    }
    (0, fs_1.writeFileSync)(output.path, JSON.stringify(versionData, null, 2) + '\n');
    if (!generateTypes) {
        return { dtsPath: null, jsonPath: output.path };
    }
    const dtsPath = (0, version_generator_1.generateTypeDefinitions)(output.path, Object.keys(versionData.versions));
    return { dtsPath, jsonPath: output.path };
}
