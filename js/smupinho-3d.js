import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';

const canvas = document.getElementById('smupinho-canvas');
const status = document.getElementById('smupinho-status');
if (canvas) {
  try {
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    camera.position.set(0, 1.35, 5.7);
    camera.lookAt(0, 0.85, 0);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x9db7c6, 2.1));
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(-3, 5, 5); scene.add(keyLight);
    const fillLight = new THREE.DirectionalLight(0xf4bc04, 0.65);
    fillLight.position.set(4, 2, -2); scene.add(fillLight);

    const avatar = new THREE.Group(); scene.add(avatar);
    const blue = new THREE.MeshStandardMaterial({ color: '#045c94', roughness: 0.48, metalness: 0.04 });
    const yellow = new THREE.MeshStandardMaterial({ color: '#f4bc04', roughness: 0.5 });
    const white = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.45 });
    const dark = new THREE.MeshStandardMaterial({ color: '#123047', roughness: 0.35 });
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.57, 0.8, 8, 24), blue);
    body.position.y = 1.12; avatar.add(body);

    const face = new THREE.Mesh(new THREE.SphereGeometry(0.43, 24, 20), white);
    face.scale.set(1.12, 0.78, 0.28); face.position.set(0, 1.63, 0.49); avatar.add(face);
    for (const x of [-0.16, 0.16]) {
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), dark);
      eye.position.set(x, 1.68, 0.61); avatar.add(eye);
    }
    const smile = new THREE.Mesh(new THREE.TorusGeometry(0.105, 0.018, 8, 24, Math.PI), dark);
    smile.position.set(0, 1.52, 0.615); smile.rotation.z = Math.PI; avatar.add(smile);

    const armGeo = new THREE.CapsuleGeometry(0.12, 0.42, 5, 12);
    for (const side of [-1, 1]) {
      const arm = new THREE.Mesh(armGeo, blue);
      arm.position.set(side * 0.65, 1.08, 0); arm.rotation.z = side * -0.42; avatar.add(arm);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.14, 16, 12), yellow);
      hand.position.set(side * 0.78, 0.78, 0.02); avatar.add(hand);
      const foot = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), dark);
      foot.scale.set(1.1, 0.7, 1.25); foot.position.set(side * 0.29, 0.17, 0.09); avatar.add(foot);
    }
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.22, 12), yellow);
    antenna.position.set(0, 2.12, 0); avatar.add(antenna);
    const antennaTip = new THREE.Mesh(new THREE.SphereGeometry(0.09, 16, 12), yellow);
    antennaTip.position.set(0, 2.27, 0); avatar.add(antennaTip);

    const logoCanvas = document.createElement('canvas');
    logoCanvas.width = 512; logoCanvas.height = 160;
    const ctx = logoCanvas.getContext('2d');
    ctx.clearRect(0, 0, 512, 160);
    ctx.fillStyle = '#ffffff'; ctx.font = '900 92px Arial'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SMUP', 256, 84);
    const logoTexture = new THREE.CanvasTexture(logoCanvas);
    logoTexture.colorSpace = THREE.SRGBColorSpace;
    const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.19), new THREE.MeshBasicMaterial({ map: logoTexture, transparent: true }));
    logo.position.set(0, 1.05, 0.565); avatar.add(logo);

    const shadow = new THREE.Mesh(new THREE.CircleGeometry(0.8, 40), new THREE.MeshBasicMaterial({ color: 0x9bb5c3, transparent: true, opacity: 0.25 }));
    shadow.rotation.x = -Math.PI / 2; shadow.position.y = 0.015; shadow.scale.set(1.1, 0.55, 1); scene.add(shadow);

    const resize = () => {
      const width = Math.max(1, canvas.clientWidth);
      const height = Math.max(1, canvas.clientHeight);
      renderer.setSize(width, height, false);
      camera.aspect = width / height; camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize); observer.observe(canvas); resize();
    let dragging = false;
    let lastX = 0;
    canvas.addEventListener('pointerdown', event => {
      dragging = true; lastX = event.clientX; canvas.setPointerCapture?.(event.pointerId);
    });
    canvas.addEventListener('pointermove', event => {
      if (!dragging) return;
      avatar.rotation.y += (event.clientX - lastX) * 0.012;
      lastX = event.clientX;
    });
    const stopDrag = () => { dragging = false; };
    canvas.addEventListener('pointerup', stopDrag);
    canvas.addEventListener('pointercancel', stopDrag);
    let frame = 0;
    const animate = () => {
      frame = requestAnimationFrame(animate);
      const time = performance.now() * 0.001;
      avatar.position.y = Math.sin(time * 1.8) * 0.035;
      avatar.rotation.y = Math.sin(time * 0.55) * 0.16;
      renderer.render(scene, camera);
    };
    animate();
    window.SMUPinho3D = {
      setColor(value) { blue.color.set(value); },
      dispose() { cancelAnimationFrame(frame); observer.disconnect(); renderer.dispose(); }
    };
    if (status) status.textContent = 'Prévia 3D pronta. Arraste para girar o personagem.';
  } catch (error) {
    if (status) status.textContent = 'A prévia 3D não pôde ser carregada neste aparelho. O perfil continua funcionando.';
    console.warn('SMUPinho 3D indisponível:', error);
  }
}
