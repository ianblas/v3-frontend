import { transform } from 'sucrase'

// The reviewer and the direct runtime compile exactly the same module.
export function compile(source) {
  const { code } = transform(source, {
    transforms: ['typescript', 'imports'],
    disableESTransforms: true,
    filePath: 'index.ts',
  })
  return `"use strict";
    const exports = {};
    function require(id) {
      if (id === "../../src/mods/sdk" || id === "../../src/mods/sdk.ts") return {defineMod: m => m};
      throw Error("Unsupported import " + id + ". Use a self-contained module.");
    }
    ${code}
    return exports.default;`
}
