import test from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { findOpenspec } from "../../lib/openspec/detect.js";

/** A file probe over a fixed set of existing paths. */
function probe(paths) {
	const files = new Set(paths);
	return (path) => files.has(path);
}

/** Windows resolves PATHEXT case-insensitively, so the found spelling may differ from the fixture's. */
function samePath(actual, expected) {
	return String(actual.path).toLowerCase() === expected.toLowerCase();
}

test("POSIX finds the first PATH directory that holds the CLI", () => {
	const env = { PATH: ["/none", "/tools", "/more"].join(":") };
	const found = findOpenspec({
		env,
		platform: "linux",
		exists: probe([join("/tools", "openspec"), join("/more", "openspec")]),
	});
	assert.deepEqual(found, { path: join("/tools", "openspec") });
});

test("POSIX skips empty PATH entries and reports a missing CLI", () => {
	assert.equal(findOpenspec({ env: { PATH: "::/none:" }, platform: "linux", exists: probe([]) }), undefined);
	assert.equal(findOpenspec({ env: { PATH: "" }, platform: "linux", exists: probe([]) }), undefined);
	const found = findOpenspec({ env: { PATH: "::/tools" }, platform: "linux", exists: probe([join("/tools", "openspec")]) });
	assert.ok(found !== undefined, "empty entries do not stop the walk");
	assert.equal(found.path, join("/tools", "openspec"));
});

test("POSIX does not append Windows executable extensions", () => {
	const env = { PATH: "/tools" };
	const found = findOpenspec({ env, platform: "linux", exists: probe([join("/tools", "openspec.cmd")]) });
	assert.equal(found, undefined, "a .cmd shim is not a POSIX executable");
});

test("Windows walks PATHEXT and finds the npm .cmd shim", () => {
	const env = { PATH: ["C:/bin", "C:/npm"].join(";"), PATHEXT: ".EXE;.CMD" };
	const found = findOpenspec({
		env,
		platform: "win32",
		exists: probe([join("C:/npm", "openspec.CMD"), join("C:/npm", "openspec.cmd")]),
	});
	assert.ok(found !== undefined);
	assert.ok(samePath(found, join("C:/npm", "openspec.cmd")));
});

test("Windows prefers an executable extension over the bare shim", () => {
	const env = { PATH: "C:/npm", PATHEXT: ".EXE;.CMD" };
	const found = findOpenspec({
		env,
		platform: "win32",
		exists: probe([join("C:/npm", "openspec"), join("C:/npm", "openspec.CMD"), join("C:/npm", "openspec.cmd")]),
	});
	assert.ok(found !== undefined);
	assert.ok(samePath(found, join("C:/npm", "openspec.cmd")), "the .cmd shim wins over the bare file");
});

test("Windows honors a custom PATHEXT", () => {
	const env = { PATH: "C:/npm", PATHEXT: ".CMD" };
	assert.equal(findOpenspec({ env, platform: "win32", exists: probe([join("C:/npm", "openspec.exe")]) }), undefined, "an extension outside PATHEXT is not a candidate");
});

test("Windows falls back to Path when PATH is absent", () => {
	const env = { Path: "C:/npm", PATHEXT: ".CMD" };
	const found = findOpenspec({ env, platform: "win32", exists: probe([join("C:/npm", "openspec.CMD"), join("C:/npm", "openspec.cmd")]) });
	assert.ok(found !== undefined);
	assert.ok(samePath(found, join("C:/npm", "openspec.cmd")));
});

test("Windows still accepts the bare file after every extension", () => {
	const env = { PATH: "C:/npm", PATHEXT: ".CMD" };
	const found = findOpenspec({ env, platform: "win32", exists: probe([join("C:/npm", "openspec")]) });
	assert.ok(found !== undefined);
	assert.ok(samePath(found, join("C:/npm", "openspec")));
});

test("a quoted PATH entry is searched like any other", () => {
	const dir = "C:/Program Files/nodejs";
	const found = findOpenspec({
		env: { PATH: `"${dir}"`, PATHEXT: ".CMD" },
		platform: "win32",
		exists: probe([join(dir, "openspec.CMD"), join(dir, "openspec.cmd")]),
	});
	assert.ok(found !== undefined, "a quoted entry is still a PATH entry");
	assert.ok(samePath(found, join(dir, "openspec.cmd")));
});
