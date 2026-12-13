// three.js for the End Dimension scene. The scene runs in a worker
// (worker.js), and workers do not see the page's import map, so its modules
// import three through this file instead of the bare 'three'. On the page this
// resolves to the same module as the import map's 'three'.
export * from '../../../vendor/three/three.module.min.js';
