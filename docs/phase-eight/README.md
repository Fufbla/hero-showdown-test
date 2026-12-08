# Eclipse Citadel — reserved-code Phase 8

Enter `0000000000` from the existing Hero Royale login or `/four-powers-test/`.
A fresh local test hero starts in Eclipse Citadel at level 99, fully healed, with
Strength, Fireball, Animal Allies and Seismic Smash at level 20. Existing test
heroes retain their saves; Continue, then Pause → Enter Phase 8, or use the
exit from Phase 7. Phase 8 supports the existing local two-controller mode.

The three connected sections are Rift Approach, Obsidian Ramparts and Eclipse
Throne. Each has a four-step climbing route. Thirty-three enemies include
Rift Hounds (9,000 HP), Void Watchers (11,500 HP) and Obsidian Wardens (15,000 HP).
The Eclipse Sovereign has 126,000 HP, 50% above the previous boss, and three
attack stages with visible warnings and recovery windows. Its final stage
summons helpers. The standard level-99 chest reward is claimable once.

All level data, Canvas artwork and runtime transformations are scoped to the
reserved-code bundle. Normal production retains seven phases and its existing
save namespace. The public code is a sandbox selector, not a security credential.

Validation:

```sh
npm ci --prefix tools/release-build
npm install --no-save --no-package-lock @napi-rs/canvas@0.1.100 playwright@1.56.1
node tools/build-royale-release.cjs
node --import ./test-only/four-powers/register.mjs --test test-only/four-powers/phase-eight/tests.test.mjs test-only/four-powers/tests.test.mjs test-only/four-powers/visual.test.mjs test-only/four-powers/site-entry.test.mjs
npx playwright install chromium
node test-only/four-powers/phase-eight/browser.cjs
```

The browser check starts its own HTTP server and writes desktop, boss and phone
screenshots plus a JSON result here. GitHub Actions retains this evidence as an
artifact. The publication workflow runs the same Phase 8 checks before deploying.
