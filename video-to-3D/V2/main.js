import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import tracking from './camera.json'
const $=q=>document.querySelector(q),film=$('video'),stage=$('#stage'),canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true})
const scene=new T.Scene(),cam=new T.PerspectiveCamera(Math.atan(512/838)*360/Math.PI,9/16,.008,50),ctrl=new OrbitControls(cam,canvas)
const {min,max}=Math,clamp=(n,a,b)=>min(b,max(a,n))
ctrl.minDistance=.095;ctrl.maxDistance=4
let depth=1,items=[],back=[],mixer
scene.background=new T.Color(0x28282d)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap
scene.add(new T.HemisphereLight(0xfff8ef,0xe2c7ba,1.12))
function sun(x,y,z,color,intensity,shadows){
 let o=new T.DirectionalLight(color,intensity)
 o.position.set(x,y,z);o.target.position.set(0,1.12,-1.45)
 if(shadows){o.castShadow=true;Object.assign(o.shadow.camera,{left:-1.45,right:1.45,top:1.45,bottom:-1.45,near:.1,far:10});o.shadow.mapSize.set(1024,1024);o.shadow.normalBias=.0015;o.shadow.bias=-.00015}
 scene.add(o,o.target)
}
sun(-2,3.8,1,0xffebdc,1.33,true)
sun(2,2,.2,0xe7eeff,.51,false)
sun(1,2.4,-3.6,0xffdcc2,1.23,false)
let lamp=new T.PointLight(0xffad48,1.12,2);lamp.position.set(-.32,.71,-2.45);scene.add(lamp)
const clayMat=new T.MeshStandardMaterial({color:0xb4aea4,side:T.DoubleSide,roughness:.72})
function pose(n){depth=tracking[n][0];mixer?.setTime((n+1)/24)}
function materials(mode){
 for(let ob of items)ob.material=mode==='clay'?clayMat:ob.userData.base
 for(let ob of back)ob.visible=!['clay','free'].includes(mode)
}
function load(){
 const raw=atob($('#model').textContent),bytes=new Uint8Array(raw.length)
 for(let i=0;i<raw.length;i++)bytes[i]=raw.charCodeAt(i)
 new GLTFLoader().parse(bytes.buffer,'',model=>{
 scene.add(model.scene)
 model.scene.traverse(o=>{
 if(!o.isMesh)return
 o.frustumCulled=false;o.material.side=T.DoubleSide;o.receiveShadow=true
 if(o.isSkinnedMesh){o.castShadow=true;o.userData.base=o.material;items.push(o)}
 else{back.push(o);o.material=o.material.clone();o.material.color.multiplyScalar(.68);if(o.name==='Plafond')o.material.emissive.setRGB(.124,.107,.094)}
 })
 mixer=new T.AnimationMixer(model.scene)
 for(let clip of model.animations){let act=mixer.clipAction(clip);act.setLoop(T.LoopOnce);act.clampWhenFinished=true;act.play()}
 pose(0);setMode('shot');draw();film.play().catch(()=>{})
 },console.error)
}
let follow = false,
  mode = "shot",
  frame = -1,
  dirty = true,
  lastD = 0;
function reset() {
  follow = false;
  cam.position.set(0,1.35,0);
  ctrl.target.set(0,1.35,-depth);
  ctrl.update();
  lastD = depth;
  dirty = true;
}
function size() {
  let { clientWidth: w, clientHeight: h } = stage;
  renderer.setPixelRatio(min(2, devicePixelRatio));
  renderer.setSize(w, h, false);
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  dirty = true;
}
new ResizeObserver(size).observe(stage);
ctrl.addEventListener("start", () => (follow = true));
ctrl.addEventListener("change", () => (dirty = true));
function setMode(m) {
  mode = m;
  document.body.dataset.mode = m;
  materials(m);
  document
    .querySelectorAll("[data-tab]")
    .forEach((x) => x.classList.toggle("sel", x.dataset.tab === m));
  reset();
  size();
}
for (let el of document.querySelectorAll("[data-tab]"))
  el.onclick = () => setMode(el.dataset.tab);
$("#reset").onclick = reset;
$("#full").onclick = () =>
  document.fullscreenElement
    ? document.exitFullscreen()
    : document.documentElement.requestFullscreen();
$("#sound").onclick = () => {
  film.muted = !film.muted;
  $("#sound").classList.toggle("muted", film.muted);
};
function play() {
  film.paused ? film.play() : film.pause();
}
$("#play").onclick = play;
film.onplay = () => document.body.classList.add("running");
film.onpause = () => document.body.classList.remove("running");
function seek(n) {
  film.currentTime = (clamp(n, 0, 120) + 0.15) / 24;
}
$("#range").oninput = (e) => {
  film.pause();
  seek(+e.target.value);
};
function step(d) {
  film.pause();
  seek(frame + d);
}
$("#prev").onclick = () => step(-1);
$("#next").onclick = () => step(1);
onkeydown = (e) => {
  if (e.code === "Space") {
    e.preventDefault();
    play();
  } else if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
    e.preventDefault();
    step(e.key === "ArrowRight" ? 1 : -1);
  } else if (e.key.toLowerCase() === "r") reset();
};
function update(n) {
  if (frame === n) return;
  frame = n;
  pose(n);
  if (!lastD) reset();
  else {
    let dz = lastD - depth;
    ctrl.target.z += dz;
    if (follow) cam.position.z += dz;
    lastD = depth;
  }
  $("#range").value = n;
  $("#range").style.setProperty("--pos", n / 1.2 + "%");
  $("#tc").textContent =
    "00:0" + Math.floor(n / 24) + ":" + String(n % 24).padStart(2, "0");
  $("#frame").textContent = String(n + 1).padStart(3, "0") + " / 121";
  dirty = true;
}
function sync(t, meta) {
  update(clamp(Math.round(meta.mediaTime * 24), 0, 120));
  film.requestVideoFrameCallback(sync);
}
if (film.requestVideoFrameCallback) film.requestVideoFrameCallback(sync);
film.onseeked = () => {
  if (film.paused) update(clamp(Math.floor(film.currentTime * 24), 0, 120));
  dirty = true;
};
film.onloadeddata = () => {
  dirty = true;
};
function draw() {
  if (!film.requestVideoFrameCallback)
    update(clamp(Math.floor(film.currentTime * 24), 0, 120));
  if (dirty && film.readyState >= 2) {
    renderer.render(scene, cam);
    dirty = false;
  }
  requestAnimationFrame(draw);
}
update(0);load()