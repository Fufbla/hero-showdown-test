# Eclipse Citadel level 120 preview

[Read the balance report and all 21 XP requirements](Hero-Royale-Balance.html) in a browser. Production remains at level 99 pending review.

## Running the review files

- Open Hero-Royale-120.html in a desktop browser for solo play. It embeds the Phase 8 artwork and core game. Some optional art for older regions loads from the existing game site. It has no live account access.
- For the full offline game, unzip the complete download and run `python3 Start.py` in that directory, or `py Start.py` on Windows. Open the displayed loopback address if the browser does not open automatically. Close the process with Ctrl+C.
- Pick Ash for the 99 → 100 transition, Nova for the middle board, or Sol to fight the boss. The launch menu can reset the separate demo slots.
- For co-op, connect two controllers. Choose Local co-op, then Load Heroes on each card. Both demo codes are prefilled. Pick one hero for each player, press Ready on each controller and start the game. The preview requires no real account.

## Reproducing the tests

The branch-only verification workflow builds the existing release, checks old saves against the exact pre-expansion Git commit and tests the isolated preview in Chromium. The packaging scripts operate on the filtered production output. No demo profiles or test endpoint substitutions enter the production bundle.

The candidate server package is based on function version 21. It has not been deployed. Verify the server version and production source again before release. Publish the server changes before any new client writes a level above 99.
