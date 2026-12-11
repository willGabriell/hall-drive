# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
Primary: someone arriving from a LinkedIn post link, on desktop, most likely **without** a Hall Effect keyboard. In seconds they need to understand that this is a demo of analog keyboard input and be able to drive right away with an ordinary keyboard.
Secondary: owners of Hall Effect keyboards (verified: MechLands M75) who want to connect the board over WebHID and feel throttle, brake and steering that follow key depth.

## Product Purpose
hall-drive is a cozy, non-competitive first-person driving game on an endless road with adjustable traffic. It is the showcase for [analogkb](https://github.com/willGabriell/analogkb), the author's library that reads per-key analog depth (0..1) from Hall Effect keyboards in the browser. Success: a visitor plays for a few minutes, gets what analog input feels like, and the project looks good enough to post.

## Positioning
Key depth is the controller. Half-press W and the car eases forward, half-press A and it drifts gently. The on-screen WASD keycaps fill with real depth, so even a visitor on a normal keyboard sees what the library measures.

## Operating Context
Opened from a link in a desktop browser. WebHID needs Chrome or Edge over HTTPS or localhost; every other browser falls back to the ordinary keyboard. While an analog board streams depth (RongYuan firmware), it stops sending key events, so menus and pause must also work by polling depth or with the mouse, never by typing.

## Capabilities and Constraints
- Stack: Vite + TypeScript + three.js + analogkb. HUD and menus are plain HTML/CSS over the canvas, with no UI framework.
- Maps are data files (`src/maps/`): Floresta, Deserto, Tóquio, Litoral and Serra Nevada (low grip).
- Car: color choice now. The structure must allow car models later (hatch, wagon, pickup...), but none exist yet.
- Audio settings: master, effects and music volumes, stored in the browser. The audio itself (engine, wind, lo-fi radio) does not exist yet.
- No game over and no score. Bumps only cost speed.
- Undecided: deploy target, title or branding beyond the name "hall-drive", mobile support (out of scope for now).

## Brand Commitments
Name: hall-drive. Look: low poly with flat shading and a cozy feel (golden hour, warm palette). The author asked for it to look good enough for a public post.

## Evidence on Hand
Real: the analogkb library and its verified M75 profile; the playable game in this repo. Not available: screenshots, audio assets or car models. Never fabricate player counts, testimonials or supported-keyboard claims beyond what analogkb verifies.

## Product Principles
- Playable in seconds: the menu never blocks someone who just wants to drive.
- The keyboard is the hero: analog depth is always visible and felt.
- Cozy, not competitive: no timers, scores or punishment.
- Every option must work whether or not an analog board is connected.
- Build incrementally: small commits, structure ready for maps, cars and audio that arrive later.
