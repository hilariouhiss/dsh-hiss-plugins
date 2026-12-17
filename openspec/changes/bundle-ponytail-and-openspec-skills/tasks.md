# Tasks

## 1. Lock the bundled skill contracts with failing tests

- [x] 1.1 Extend `dsh-hiss-plugins/test/ponytail/index.test.js` to expect six registered bundled skills, their valid metadata and `resourceBase`, and `/ponytail` loading the winning skill without an external provider.
- [x] 1.2 Extend `dsh-hiss-plugins/test/workflow/index.test.js` to expect the thirteen bundled OpenSpec skills, bundled CLI guidance in each body, the `openspec` reference directory, and the corrected resource base shape.

## 2. Bundle the Ponytail skill set

- [x] 2.1 Restore the six upstream Ponytail `SKILL.md` files under `dsh-hiss-plugins/lib/ponytail/skills/` with attribution notice and a loader that parses their frontmatter.
- [x] 2.2 Register the bundled Ponytail skills in `lib/ponytail/index.js`, update the missing-skill guidance, and make the Ponytail tests pass.

## 3. Bundle and synchronize the OpenSpec skill set

- [x] 3.1 Generate all thirteen OpenSpec 2.4.1 skills from the vendored templates under `dsh-hiss-plugins/lib/workflow/openspec-skills/` with attribution notice.
- [x] 3.2 Register the OpenSpec skills from `lib/workflow/skills.js`, prepend bundled CLI guidance, correct `resourceBase` shapes, and make workflow tests pass.
- [x] 3.3 Extend `scripts/sync-upstream.mjs`, `upstream.lock.json`, and notices so OpenSpec sync regenerates bundled skills and `--check` verifies their tree hash.

## 4. Update documentation

- [x] 4.1 Update `README.md`, `dsh-hiss-plugins/README.md`, and `AGENTS.md` for the bundled skill sets, precedence, and upstream synchronization.

## 5. Verify the change

- [x] 5.1 Run the complete offline test suite and `pnpm check:upstream`; verify the package file list includes the new skills.
- [x] 5.2 Validate the OpenSpec change with the bundled CLI (`openspec validate bundle-ponytail-and-openspec-skills --strict`) and confirm existing OpenSpec artifacts were not altered outside this change.
