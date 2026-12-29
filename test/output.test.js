import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const cli = fileURLToPath(new URL("../bin/gd-plist-parser", import.meta.url));

function fixture(t) {
    const cwd = fs.mkdtempSync(path.join(os.tmpdir(), "gd-plist-parser-"));
    t.after(() => fs.rmSync(cwd, { recursive: true, force: true }));
    const input = path.join("data", "sheet.v2.plist");
    fs.mkdirSync(path.join(cwd, "data"));
    fs.writeFileSync(path.join(cwd, input), '<plist version="1.0"><dict><key>frames</key><dict/></dict></plist>');
    function run(...args) {
        return spawnSync(process.execPath, [cli, input, "--json", ...args], { cwd, encoding: "utf8" });
    }
    return { cwd, run };
}

for (const [description, args, expected] of [
    ["defaults to the input directory", [], "data/sheet.v2.json"],
    ["uses the input basename in an output directory", ["-o", "out"], "out/sheet.v2.json"],
    ["creates missing parent directories", ["-o", "out/sub/new.json"], "out/sub/new.json"]
]) {
    test(description, t => {
        const { cwd, run } = fixture(t);
        const result = run(...args);
        assert.equal(result.status, 0, result.stderr);
        assert.deepEqual(JSON.parse(fs.readFileSync(path.join(cwd, expected), "utf8")), { frames: {} });
    });
}

test("keeps the root of an absolute output path", t => {
    const { cwd, run } = fixture(t);
    const output = path.join(cwd, "renamed.json");
    const result = run("--output", output);
    assert.equal(result.status, 0, result.stderr);
    assert.ok(fs.existsSync(output));
});

test("keeps an existing directory with a .json suffix", t => {
    const { cwd, run } = fixture(t);
    const dir = path.join(cwd, "out.json");
    fs.mkdirSync(dir);
    const result = run("-o", "out.json");
    assert.equal(result.status, 0, result.stderr);
    assert.ok(fs.existsSync(path.join(dir, "sheet.v2.json")));
});

for (const target of ["out", "out.json/"]) {
    test(`leaves an existing file in place when ${target} is requested as a directory`, t => {
        const { cwd, run } = fixture(t);
        const file = path.resolve(cwd, target);
        fs.writeFileSync(file, "keep me");
        const result = run("-o", target);
        assert.notEqual(result.status, 0);
        assert.equal(fs.readFileSync(file, "utf8"), "keep me");
    });
}
