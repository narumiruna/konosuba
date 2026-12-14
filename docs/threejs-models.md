# Three.js character models and animation

Three.js recommends glTF for loading 3D models. For a Blender workflow, keep the editable `.blend` file and export a `.glb` for Three.js. A single GLB can contain multiple meshes, a skeleton, facial expressions, and animation clips. You do not need to merge the meshes to move the character as one object.

## Load a model

- [Loading 3D Models](https://threejs.org/manual/#loading-3d-models) explains why Three.js recommends glTF and confirms support for both `.glb` and `.gltf`.
- [GLTFLoader](https://threejs.org/docs/#GLTFLoader) shows how to load the file and add `gltf.scene` to the Three.js scene.

## Play animations

- [Animation System](https://threejs.org/manual/#animation-system) explains how animation clips, actions, and mixers work together.
- [AnimationMixer](https://threejs.org/docs/#AnimationMixer) documents `clipAction()` for creating an action from a clip and `update()` for advancing playback.

## Try the official example

[Skinning and morphing](https://threejs.org/examples/#webgl_animation_skinning_morph) shows how to blend body animations and control facial expressions independently. The [example source](https://github.com/mrdoob/three.js/blob/dev/examples/webgl_animation_skinning_morph.html) shows how to connect `GLTFLoader`, `AnimationMixer`, and morph targets.
