// sketch3d.js - Three.js interactive 3D Bézier prototype
let scene, camera, renderer, controls, dragControls;
let container = document.getElementById('container');
let objects = []; // draggable spheres
let cubicPoints = []; // 4 pts
let quadPoints = []; // 3 pts
let obstacle;
let cubicCurveLine, quadCurveLine;
let movingPointC, movingPointQ;
let tangentArrowC, tangentArrowQ;
let showCubic=true, showQuad=true, showGrid=true;

init();
animate();

function init(){
  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf4f6f8);

  camera = new THREE.PerspectiveCamera(50, window.innerWidth/window.innerHeight, 0.1, 2000);
  camera.position.set(0, 200, 600);

  renderer = new THREE.WebGLRenderer({antialias:true});
  renderer.setSize(window.innerWidth, window.innerHeight);
  container.appendChild(renderer.domElement);

  // grid and axes
  const grid = new THREE.GridHelper(800, 40, 0xcccccc, 0xeeeeee);
  grid.position.y = 0;
  scene.add(grid);
  const axes = new THREE.AxesHelper(300);
  scene.add(axes);

  // lights
  const hemi = new THREE.HemisphereLight(0xffffff, 0x444444, 0.8);
  hemi.position.set(0, 200, 0);
  scene.add(hemi);
  const dir = new THREE.DirectionalLight(0xffffff, 0.6);
  dir.position.set(0, 200, 100);
  scene.add(dir);

  // initial control points in 3D (x,y,z)
  cubicPoints.push(makeControlSphere(new THREE.Vector3(-300, 0, -100), 0xff5555)); // A
  cubicPoints.push(makeControlSphere(new THREE.Vector3(-100, 200, 100), 0xff5555)); // B
  cubicPoints.push(makeControlSphere(new THREE.Vector3(100, 200, -100), 0xff5555)); // C
  cubicPoints.push(makeControlSphere(new THREE.Vector3(300, 0, 100), 0xff5555)); // D

  quadPoints.push(makeControlSphere(new THREE.Vector3(-320, 120, 200), 0x9955ff)); // E
  quadPoints.push(makeControlSphere(new THREE.Vector3(0, 220, 0), 0x9955ff)); // F
  quadPoints.push(makeControlSphere(new THREE.Vector3(320, 120, -200), 0x9955ff)); // G

  // obstacle sphere
  const obsGeo = new THREE.SphereGeometry(60, 32, 24);
  const obsMat = new THREE.MeshStandardMaterial({color:0xff4444, transparent:true, opacity:0.4});
  obstacle = new THREE.Mesh(obsGeo, obsMat);
  obstacle.position.set(0, 40, 0);
  scene.add(obstacle);
  objects.push(obstacle);

  // add lines for curves
  cubicCurveLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({color:0x1e90ff, linewidth:2}));
  quadCurveLine = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({color:0x22aa66, linewidth:2}));
  scene.add(cubicCurveLine);
  scene.add(quadCurveLine);

  // moving points
  movingPointC = makeMovingSphere(8, 0x111111);
  movingPointQ = makeMovingSphere(8, 0x00aaaa);

  // tangent arrows (will be updated)
  tangentArrowC = new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(), 100, 0x000000);
  tangentArrowQ = new THREE.ArrowHelper(new THREE.Vector3(1,0,0), new THREE.Vector3(), 100, 0x008080);
  scene.add(tangentArrowC);
  scene.add(tangentArrowQ);

  // orbit controls
  controls = new THREE.OrbitControls(camera, renderer.domElement);
  controls.target.set(0,50,0);
  controls.update();

  // drag controls - allow dragging objects array
  dragControls = new THREE.DragControls(objects, camera, renderer.domElement);
  dragControls.addEventListener('dragstart', function (event) { controls.enabled = false; });
  dragControls.addEventListener('dragend', function (event) { controls.enabled = true; });

  // GUI elements
  const tCubic = document.getElementById('tCubic');
  const tQuad = document.getElementById('tQuad');
  const showCubicEl = document.getElementById('showCubic');
  const showQuadEl = document.getElementById('showQuad');
  const showGridEl = document.getElementById('showGrid');

  tCubic.addEventListener('input', ()=> updateMovingPoints());
  tQuad.addEventListener('input', ()=> updateMovingPoints());
  showCubicEl.addEventListener('change', ()=> { showCubic = showCubicEl.checked; cubicCurveLine.visible = showCubic; movingPointC.visible = showCubic; tangentArrowC.visible = showCubic; });
  showQuadEl.addEventListener('change', ()=> { showQuad = showQuadEl.checked; quadCurveLine.visible = showQuad; movingPointQ.visible = showQuad; tangentArrowQ.visible = showQuad; });
  showGridEl.addEventListener('change', ()=> { showGrid = showGridEl.checked; grid.visible = showGrid; axes.visible = showGrid; });

  window.addEventListener('resize', onWindowResize, false);

  // initial update
  recomputeCurves();
  updateMovingPoints();
}

function makeControlSphere(pos, color){
  const geo = new THREE.SphereGeometry(10, 24, 18);
  const mat = new THREE.MeshStandardMaterial({color:color});
  const s = new THREE.Mesh(geo, mat);
  s.position.copy(pos);
  scene.add(s);
  objects.push(s);
  return s;
}
function makeMovingSphere(size, color){
  const geo = new THREE.SphereGeometry(size, 20, 16);
  const mat = new THREE.MeshStandardMaterial({color:color});
  const s = new THREE.Mesh(geo, mat);
  scene.add(s);
  return s;
}

function recomputeCurves(){
  // build cubic points array
  let cubicPts = [];
  for(let t=0;t<=1.0001;t+=0.01){
    cubicPts.push(bezierCubicPoint(t, cubicPoints));
  }
  const cubicPositions = new Float32Array(cubicPts.length*3);
  for(let i=0;i<cubicPts.length;i++){
    cubicPositions[i*3]=cubicPts[i].x; cubicPositions[i*3+1]=cubicPts[i].y; cubicPositions[i*3+2]=cubicPts[i].z;
  }
  cubicCurveLine.geometry.setAttribute('position', new THREE.BufferAttribute(cubicPositions, 3));
  cubicCurveLine.geometry.computeBoundingSphere();

  // quadratic
  let quadPts = [];
  for(let t=0;t<=1.0001;t+=0.01){
    quadPts.push(bezierQuadraticPoint(t, quadPoints));
  }
  const quadPositions = new Float32Array(quadPts.length*3);
  for(let i=0;i<quadPts.length;i++){
    quadPositions[i*3]=quadPts[i].x; quadPositions[i*3+1]=quadPts[i].y; quadPositions[i*3+2]=quadPts[i].z;
  }
  quadCurveLine.geometry.setAttribute('position', new THREE.BufferAttribute(quadPositions, 3));
  quadCurveLine.geometry.computeBoundingSphere();
}

function updateMovingPoints(){
  const tCubic = parseFloat(document.getElementById('tCubic').value);
  const tQuad = parseFloat(document.getElementById('tQuad').value);

  // cubic
  const Pc = bezierCubicPoint(tCubic, cubicPoints);
  movingPointC.position.copy(Pc);
  const dPc = bezierCubicDerivative(tCubic, cubicPoints);
  const dirC = new THREE.Vector3(dPc.x, dPc.y, dPc.z).normalize();
  tangentArrowC.position.copy(Pc);
  tangentArrowC.setDirection(dirC);
  tangentArrowC.setLength(80 * Math.max(0.1, new THREE.Vector3(dPc.x, dPc.y, dPc.z).length()*0.02));

  // quad
  const Pq = bezierQuadraticPoint(tQuad, quadPoints);
  movingPointQ.position.copy(Pq);
  const dPq = bezierQuadraticDerivative(tQuad, quadPoints);
  const dirQ = new THREE.Vector3(dPq.x, dPq.y, dPq.z).normalize();
  tangentArrowQ.position.copy(Pq);
  tangentArrowQ.setDirection(dirQ);
  tangentArrowQ.setLength(80 * Math.max(0.1, new THREE.Vector3(dPq.x, dPq.y, dPq.z).length()*0.02));
}

function bezierQuadraticPoint(t, pts){
  const P0=pts[0].position, P1=pts[1].position, P2=pts[2].position;
  const x = (1-t)*(1-t)*P0.x + 2*(1-t)*t*P1.x + t*t*P2.x;
  const y = (1-t)*(1-t)*P0.y + 2*(1-t)*t*P1.y + t*t*P2.y;
  const z = (1-t)*(1-t)*P0.z + 2*(1-t)*t*P1.z + t*t*P2.z;
  return new THREE.Vector3(x,y,z);
}
function bezierCubicPoint(t, pts){
  const P0=pts[0].position, P1=pts[1].position, P2=pts[2].position, P3=pts[3].position;
  const x = Math.pow(1-t,3)*P0.x + 3*Math.pow(1-t,2)*t*P1.x + 3*(1-t)*t*t*P2.x + Math.pow(t,3)*P3.x;
  const y = Math.pow(1-t,3)*P0.y + 3*Math.pow(1-t,2)*t*P1.y + 3*(1-t)*t*t*P2.y + Math.pow(t,3)*P3.y;
  const z = Math.pow(1-t,3)*P0.z + 3*Math.pow(1-t,2)*t*P1.z + 3*(1-t)*t*t*P2.z + Math.pow(t,3)*P3.z;
  return new THREE.Vector3(x,y,z);
}
function bezierQuadraticDerivative(t, pts){
  const P0=pts[0].position, P1=pts[1].position, P2=pts[2].position;
  const dx = 2*(1-t)*(P1.x - P0.x) + 2*t*(P2.x - P1.x);
  const dy = 2*(1-t)*(P1.y - P0.y) + 2*t*(P2.y - P1.y);
  const dz = 2*(1-t)*(P1.z - P0.z) + 2*t*(P2.z - P1.z);
  return {x:dx,y:dy,z:dz};
}
function bezierCubicDerivative(t, pts){
  const P0=pts[0].position, P1=pts[1].position, P2=pts[2].position, P3=pts[3].position;
  const dx = 3*Math.pow(1-t,2)*(P1.x - P0.x) + 6*(1-t)*t*(P2.x - P1.x) + 3*Math.pow(t,2)*(P3.x - P2.x);
  const dy = 3*Math.pow(1-t,2)*(P1.y - P0.y) + 6*(1-t)*t*(P2.y - P1.y) + 3*Math.pow(t,2)*(P3.y - P2.y);
  const dz = 3*Math.pow(1-t,2)*(P1.z - P0.z) + 6*(1-t)*t*(P2.z - P1.z) + 3*Math.pow(t,2)*(P3.z - P2.z);
  return {x:dx,y:dy,z:dz};
}

function onWindowResize(){
  camera.aspect = window.innerWidth/window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}

function animate(){
  requestAnimationFrame(animate);
  recomputeCurves();
  updateMovingPoints();
  renderer.render(scene, camera);
}
