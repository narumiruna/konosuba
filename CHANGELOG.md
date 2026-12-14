# konosuba

## 0.1.0

### Minor Changes

- 8dc86e5: Remember where you left off on the trail when reopening the game in the same browser.
- 2e104cf: Switch between English, Japanese, and Traditional Chinese in the game menu. The game remembers your language and updates controls, spell chants, and status messages without restarting.
- 722f786: Add walking and running footsteps, forest wind, and occasional insect sounds that quiet during spellcasting.
- 36a3f3d: Move the mouse to aim and turn the camera, then left-click to cast Explosion. A faint magic circle previews the landing point. Nearby spells now expand into full-size blasts, and the camera pulls back to show the explosion.
- a9e126a: Left-click the scene to hide the cursor and aim with a fixed center reticle. Turn freely in any direction, right-click to cast Explosion, and press Esc to use the menus. Touch controls are unchanged.
- ccb084c: Blast castle towers, trees, and rocks into smoldering ruins. Damage persists between casts until you press R or select Restart to restore the scene.
- 4eccd72: Press Space to jump and hold either Shift key to run with a new stride and forward-leaning pose. Use Enter instead of Space to cast Explosion from the keyboard. Right-click and touch casting are unchanged.
- 0478e05: Explore a 3D forest trail as Megumin. Orbit the camera, select a target on the terrain or cliffside castle, and cast Explosion with animated magic circles, fire, smoke, and sound.
- e9bef4f: Add layered spell sounds, distance-sensitive blast echoes and distinct debris sounds. Choose a Japanese chant, randomize it on each cast, or keep the short version. Each episode has timed subtitles and an impact cue. Players can also use a recording from their device.
- 0d6a3ba: Explore a longer woodland trail and two clearings behind the original starting area.

### Patch Changes

- 8e88ebe: Remove the two extra X emblems from the back of Megumin’s hat. The front pair stays in place.
- 12c5014: Remove the yellow hair ribbons from Megumin’s model while keeping the tassel on her hat.
- d7e5510: Fit the hat to the hairline from below, give the tip and tassel a gentler droop, and soften facial shadows while defining the bangs and red iris.
- 966c23b: Refine the 3D face, red iris and eyepatch. Megumin now blinks, changes expression during chants and closes her eye when exhausted.
- 0a2bf31: Load the sky, trail, and tree textures correctly when playing under the GitHub Pages project path.
- 50418de: Load the same Blender-exported glTF model in development and on GitHub Pages while preserving Megumin’s cel shading, movement, expressions, and cloak motion.
- 79a8b84: Let the cloak hang naturally at rest and settle gradually after running, jumping or casting.
