# Megumin · Explosion

A third-person Three.js fan game. Follow the forest trail, choose a target and cast Explosion. The castle is across a ravine. You can aim at it from the trail, but you cannot walk into it.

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

Holding Shift doubles your speed and switches the character from walking to a running stride. You can jump while standing, walking, or running. Land before jumping again. Holding Space does not repeat the jump.

If the browser blocks pointer lock, click the scene again after a short wait or use the keyboard. Without mouse look, the arrow keys move the reticle instead of turning the camera.

A faint magic circle marks the target as you aim. It fades when the camera stops. The blast reaches the same size in the world at every range. For close casts, the camera pulls back to show the fireball, then returns to your chosen view. Aiming at the sky does not spend MP.

The 22 m blast can collapse castle walls and towers, break trees and rocks, and scorch the trail. Damage persists after MP recovers. Cast again to destroy more scenery, or press **R** (on touch, **? → Restart**) to restore the scene, camera, target, starting position, and MP. You can reset even during an explosion.

Casting locks the target and movement for eight seconds. You can still orbit the camera. After the impact, Megumin collapses and recovers automatically. Open **?** to pause. Audio is synthesized locally. With reduced motion enabled, the camera stays in place without shaking, nearby effects are scaled to fit the view, and rubble appears without flying debris.

## Assets

The character is modeled in code from the supplied references. The castle, terrain, trees, magic circles and explosion use Three.js geometry. Local artwork in `public/` supplies the portrait, action icon and sky, trail and branch textures. No third-party character model, audio or video download is required.

The three short chant cues are adapted for the game from the [castle training scene in season 1, episode 4](https://konosuba.com/1st/story/?mode=detail&id=04) using a [fan transcription](https://www.youtube.com/watch?v=Msk9Bf2RMyA&t=55s). They are not an official transcript or subtitle translation.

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

## Release workflow

The game is a private npm package. Do not publish it to npm.

Create and commit a changeset with each releasable change:

```sh
npm run changeset -- --patch konosuba -m "Describe the change for players."
```

Use a `minor` bump for new features. [The release workflow](.github/workflows/release.yml) manages version pull requests.
