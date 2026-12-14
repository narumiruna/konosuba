# Three.js character models and animation

Three.js recommends glTF for loading 3D models. This project keeps each model in its own folder under [`public/models/`](../public/models/). Vite serves these files directly during development and copies them to `dist/models/` without conversion for deployment.

## Editing the character

[`megumin.gltf`](../public/models/megumin/megumin.gltf) describes the meshes and joint hierarchy. Its relative buffer URI points to `megumin.bin` in the same folder. [The character controller](../src/megumin.ts) moves the parts at runtime instead of playing baked animation clips.

1. Keep an editable `.blend` file outside `public/`. Edit the separate parts in Blender. Keep the object names, parent relationships, and joint origins. The game uses the `Ruby` object to position the staff light and spell effects.
2. Keep the vertex count and order of `Expression` and `Cloak`. You can move their vertices, but do not merge, subdivide, or reorder them. The game applies movement relative to their exported standing pose.
3. Export as **glTF Separate** to `public/models/megumin/megumin.gltf` with vertex colors and custom attributes enabled. Preserve the `_SURFACE` attribute on each mesh. The cel shader uses it to distinguish the face, ordinary surfaces, gold, and the ruby.
4. Run `npm test` and check movement and casting with `npm run dev`. Commit `megumin.gltf` and `megumin.bin` together.

## Load a model

- [Installation: Project structure](https://threejs.org/manual/#installation) describes the use of `public/` for static assets such as textures and models.
- [Loading 3D Models](https://threejs.org/manual/#loading-3d-models) explains why Three.js recommends glTF and confirms support for both `.glb` and `.gltf`.
- [GLTFLoader](https://threejs.org/docs/#GLTFLoader) shows how to load the file and add `gltf.scene` to the Three.js scene.

## Play animations

- [Animation System](https://threejs.org/manual/#animation-system) explains how animation clips, actions, and mixers work together.
- [AnimationMixer](https://threejs.org/docs/#AnimationMixer) documents `clipAction()` for creating an action from a clip and `update()` for advancing playback.

## Try the official example

[Skinning and morphing](https://threejs.org/examples/#webgl_animation_skinning_morph) shows how to blend body animations and control facial expressions independently. The [example source](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_animation_skinning_morph.html) shows how to connect `GLTFLoader`, `AnimationMixer`, and morph targets.
