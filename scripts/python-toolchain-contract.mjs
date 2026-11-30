import assert from "node:assert/strict";

// Version updates stay exact and reviewable, without repeating patch pins in tests.
export function assertPythonToolchain(requirements, pyproject) {
  const expected = ["bandit", "build", "pip-audit", "pytest", "PyYAML", "ruff", "setuptools", "twine"];
  const pins = new Map();
  for (const line of requirements.trim().split(/\r?\n/u)) {
    const match = /^([A-Za-z][A-Za-z0-9-]*)==((?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*))$/u.exec(line);
    assert(match, `invalid exact stable Python dependency: ${line}`);
    const name = match[1].toLowerCase();
    assert(!pins.has(name), `duplicate Python dependency: ${name}`);
    pins.set(name, match[2]);
  }
  assert.deepEqual([...pins.keys()].sort(), expected.map(name => name.toLowerCase()).sort(), "Python development dependency names changed");
  const sections = [...pyproject.matchAll(/^\[build-system\]\s*\r?\n([\s\S]*?)(?=^\[|$(?![\s\S]))/gmu)];
  assert.equal(sections.length, 1, "exactly one build-system section is required");
  const section = sections[0][1];
  const requires = [...section.matchAll(/^requires\s*=\s*\["setuptools==([^"\r\n]+)"\]\s*$/gmu)];
  const backend = [...section.matchAll(/^build-backend\s*=\s*"setuptools\.build_meta"\s*$/gmu)];
  assert.equal(requires.length, 1, "build system must pin only setuptools");
  assert.equal(backend.length, 1, "setuptools build backend is required");
  assert.equal(requires[0][1], pins.get("setuptools"), "build backend pin must match development requirements");
}
