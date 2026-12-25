"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.validateDynamicVersion = validateDynamicVersion;
const types_1 = require("./types");
function validateDynamicVersion(version) {
    return types_1.DynamicVersionSchema.parse(version);
}
