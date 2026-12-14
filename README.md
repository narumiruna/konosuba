# Megumin · Explosion

A third-person Three.js fan game. Follow the forest trail, choose a target and cast Explosion. Follow the trail away from the castle to reach two forest clearings. The castle is across a ravine: you can aim at it from the trail, but you cannot walk into it.

[Play on GitHub Pages](https://narumiruna.github.io/konosuba/)

## Language

Use the globe in the top-right menu to switch between English (`en`), Japanese (`jp`), and Traditional Chinese (`tw`) without restarting. The game saves your choice in this browser when storage is available. Otherwise it uses the first supported browser language, or Traditional Chinese if none match.

Edit the matching JSON files in [`src/locales/`](src/locales/). Keep the same keys in all three files and preserve `{seconds}` in the recovery message. The language codes for the page and screen readers are `en`, `ja`, and `zh-Hant`.

## Play locally

Use Node.js 26 and a browser with WebGL 2 enabled.

```sh
npm ci
npm run dev
```

Open the URL Vite prints. To preview an optimized build, run `npm run build` followed by `npm start`.

Left-click the scene to enter mouse look. The browser hides the cursor and keeps it inside the game. Move the mouse to turn through 360° without hitting the screen edge. Aim with the center reticle and right-click to cast. Press Esc to release the cursor and use the menus without resetting the game.

| Action                                | Desktop                                  | Touch                             |
| ------------------------------------- | ---------------------------------------- | --------------------------------- |
| Move relative to the camera           | WASD                                     | Left joystick                     |
| Run                                   | Hold either Shift key while moving       | —                                 |
| Jump                                  | Press Space once per jump                | —                                 |
| Rotate the camera                     | Move the mouse in mouse look, or Q and E | Drag the scene                    |
| Zoom                                  | Mouse wheel or − / +                     | Pinch                             |
| Select a target                       | Center reticle or arrow keys             | Tap a surface or drag the reticle |
| Cast                                  | Right-click in mouse look or press Enter | Explosion                         |
| Restore scenery, position, aim and MP | R                                        | ? → Restart                       |

Holding Shift doubles your speed and switches the character from walking to a running stride. The cloak hangs low at rest, lifts as you run, jump or cast, and settles as you slow down. You can jump while standing, walking, or running. Land before jumping again. Holding Space does not repeat the jump.

The game remembers your position on the trail in this browser. Reopening the same URL puts you back on the ground where you left off, with the scene and spells reset. **R** (or **? → Restart**) returns you to the starting point and saves it. Preview URLs keep their own position.

If the browser blocks pointer lock, click the scene again after a short wait or use the keyboard. Without mouse look, the arrow keys move the reticle instead of turning the camera.

A faint magic circle marks the target as you aim. It fades when the camera stops. The blast reaches the same size in the world at every range. For close casts, the camera pulls back to show the fireball, then returns to your chosen view. Aiming at the sky does not spend MP.

The 22 m blast can collapse castle walls and towers, break trees and rocks, and scorch the trail. Damage persists after MP recovers. Cast again to destroy more scenery, or press **R** (on touch, **? → Restart**) to restore the scene, camera, target, starting position, and MP. You can reset even during an explosion.

Casting locks the target and movement until MP recovers. The short cast takes eight seconds. With the episode recordings, recovery finishes about 22 to 24 seconds after you start casting. You can still orbit the camera. After the impact, Megumin collapses and recovers automatically. Open **?** to pause. The browser synthesizes sound effects locally. After the first input, you can hear wind, occasional insects and footsteps that follow Megumin’s walk or run. The forest quiets while she casts. The sound button mutes all of these sounds as well as the chant. With reduced motion enabled, the camera stays in place without shaking, nearby effects are scaled to fit the view, and rubble appears without flying debris.

### Chant audio

Open **? → Chant recording**. By default, each cast randomly selects an available Japanese recording. Choose a specific episode to hear the same chant every time, or select **Effects only (short cast)** for the original timing. Changes apply to the next cast. Sound mutes both the recording and the effects. **R** stops the recording and resets the game without changing this selection.

| Recording              | Source interval | Impact after casting |
| ---------------------- | --------------- | -------------------- |
| S1 E4 · Castle         | 00:56–01:23     | 18.8 s               |
| S2 E5 · Divine thunder | 02:38–02:59     | 17.2 s               |

The clips include the explosion and its echo. The game times the subtitles, projectile and damage to each scene rather than waiting for the recording to end. Starting a new cast stops any remaining echo.

To use a different recording, select **Choose audio** and open an MP3 or WAV file up to 30 seconds and 10 MB. Trim it to end with the final shout. The game plays it at its original speed and uses the short subtitle sequence. **Remove** clears the custom file. It stays in memory in this tab and is never uploaded.

## Assets

The game loads [Megumin's model](public/models/megumin/megumin.gltf) and its binary data (`megumin.bin`) from the same folder in development and production. Three.js applies the cel shader and animates the character's parts, facial features, and cloak. See [Editing the character](docs/threejs-models.md#editing-the-character) before exporting a replacement.

Look up from the front to see how the brim fits over the bangs, or rotate to the side to see the droop of the tip and tassel. Zoom in to see the highlights in Megumin’s red eye as she blinks, lowers her brow and opens her mouth to shout. These expressions follow the spell cues rather than individual sounds in the recording.

The castle, terrain, trees, magic circles and explosion use Three.js geometry. [`public/images/`](public/images/) contains the portrait and action icon. [`public/textures/`](public/textures/) contains the sky, trail and branch textures. The game does not request audio or video from external sites.

The two clips in `src/audio/` are cut from the supplied [chant compilation](https://www.youtube.com/watch?v=Msk9Bf2RMyA&t=56s). The subtitle cues are game adaptations, not official transcripts or translations. The first clip corresponds to the [castle training scene](https://konosuba.com/1st/story/?mode=detail&id=04).

Vite includes the episode MP3s in the public build if present. Only distribute recordings you have permission to share. Without them, the game defaults to the short cast and still accepts a local recording.

## Development

Install [prek](https://prek.j178.dev/installation/) and run `prek install` to enable Git hooks. prek manages the Biome and zizmor hook environments.

## Automation

```sh
npm run ci
```

The CI command runs Biome, Vitest, the TypeScript check and the Vite production build.

[`prek.toml`](prek.toml) uses the official [Biome hooks](https://github.com/biomejs/pre-commit) to format, organize imports, lint, and apply safe fixes to staged files before each commit. It also uses the official [zizmor hook](https://github.com/zizmorcore/zizmor-pre-commit) with `--pedantic` to audit supported staged YAML files. If a hook changes files, review and stage the changes before retrying the commit.

Run all hooks manually:

```sh
prek run --all-files
```

Keep the Biome hook revision aligned with `@biomejs/biome` in `package.json` and the schema version in `biome.json`. When updating Biome, migrate its configuration with `npm exec -- biome migrate --write`.

GitHub Actions use commit-pinned actions and job-scoped permissions. CI cancels superseded runs. Dependabot waits at least seven days before proposing new dependency versions; security updates are not delayed.

Audit the GitHub Actions and Dependabot configuration:

```sh
prek run zizmor --all-files
```

## GitHub Pages

Set **Settings → Pages → Build and deployment → Source** to **GitHub Actions** once. Each push to `main` runs [Deploy to GitHub Pages](.github/workflows/deploy.yml). To redeploy, run the workflow manually on `main`.

The workflow checks the code, runs the tests, then builds with `npm run build -- --base ./`. It publishes only `dist/`. Relative asset URLs let the game load from `/konosuba/` instead of the domain root.

### Automatic PR previews

After a same-repository PR to `main` passes CI, the Pages workflow checks and builds the preview automatically. After publishing, look under **PR preview** in the Actions graph (or in the run summary) for the link, such as `/konosuba/dev-0123456789ab/` (the first 12 characters of the PR's commit SHA). To refresh immediately, run **Deploy to GitHub Pages** on `main` with no inputs.

A CI-triggered run previews the exact passing commit if it is still the head of an open, non-draft PR. A push to `main` or a manual run instead selects the newest eligible PR whose current head passed CI. Each deploy serves one preview; the old URL goes away when another commit is published. Fork PRs are not eligible: the preview is public and shares the production origin. Production is still built from `main` at `/konosuba/`; a failed preview does not block production updates from pushes to `main`.

## Release workflow

The game is a private npm package. Do not publish it to npm.

Create and commit a changeset with each releasable change:

```sh
npm run changeset -- --patch konosuba -m "Describe the change for players."
```

Use a `minor` bump for new features. [The release workflow](.github/workflows/release.yml) manages version pull requests.
