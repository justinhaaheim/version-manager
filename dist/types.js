"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.DynamicVersionSchema = exports.GenerationTriggerSchema = exports.VersionManagerConfigSchema = exports.BranchSuffixConfigSchema = exports.LegacyVersionManagerConfigSchema = exports.OutputFormatSchema = exports.VersionModeSchema = exports.DEFAULT_VERSION_CALCULATION_MODE = exports.VersionCalculationModeSchema = void 0;
const zod_1 = require("zod");
exports.VersionCalculationModeSchema = zod_1.z.enum([
    'add-to-patch',
    'append-commits',
]);
exports.DEFAULT_VERSION_CALCULATION_MODE = 'append-commits';
exports.VersionModeSchema = zod_1.z.enum(['dynamic-file', 'event-log']);
exports.OutputFormatSchema = zod_1.z.enum([
    'silent',
    'compact',
    'normal',
    'verbose',
]);
exports.LegacyVersionManagerConfigSchema = zod_1.z.object({
    runtimeVersion: zod_1.z.string(),
    versionCalculationMode: exports.VersionCalculationModeSchema,
    versions: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).optional(),
});
exports.BranchSuffixConfigSchema = zod_1.z
    .object({
    enabled: zod_1.z.boolean().default(false),
    mainBranches: zod_1.z.array(zod_1.z.string()).default(['main', 'master']),
})
    .default({ enabled: false, mainBranches: ['main', 'master'] });
exports.VersionManagerConfigSchema = zod_1.z
    .object({
    branchSuffix: exports.BranchSuffixConfigSchema,
    outputFormat: exports.OutputFormatSchema.optional(),
    versionCalculationMode: exports.VersionCalculationModeSchema.default(exports.DEFAULT_VERSION_CALCULATION_MODE),
    versionMode: exports.VersionModeSchema.optional().default('dynamic-file'),
    versions: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).default({}),
})
    .strict();
exports.GenerationTriggerSchema = zod_1.z.enum(['git-hook', 'cli']);
exports.DynamicVersionSchema = zod_1.z.object({
    _generated: zod_1.z.string(),
    baseVersion: zod_1.z.string(),
    branch: zod_1.z.string(),
    buildNumber: zod_1.z.string(),
    commit: zod_1.z.string().optional(),
    commitsSince: zod_1.z.number(),
    dirty: zod_1.z.boolean(),
    dynamicVersion: zod_1.z.string(),
    generationTrigger: exports.GenerationTriggerSchema,
    timestamp: zod_1.z.string(),
    timestampUnix: zod_1.z.number(),
    versions: zod_1.z.record(zod_1.z.string(), zod_1.z.string()).default({}),
});
