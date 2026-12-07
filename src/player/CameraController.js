// ============================================================================
// Deux vraies caméras : première personne (baguette visible à droite, roulis
// de marche, viseur) et troisième personne (au-dessus de l'épaule, 360°,
// collisions avec les murs, rapprochement automatique dans les couloirs).
// Basculer (V) ne touche ni à la position, ni aux missions, ni aux combats.
// ============================================================================
'use strict';

class CameraController {
  constructor(game) {
    this.game = game; this.mode = 'tp';
    this.cam = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 2000);
    this.dist = 3.2; this.side = 0.6; this.curDist = 3.2; this.curSide = 0.6; this.shake = 0; this.fovKick = 0; this.baseFov = 72;
    this._p = new THREE.Vector3(); this._d = new THREE.Vector3(); this._q = new THREE.Vector3(); this._r = new THREE.Vector3();
    // modèle de vue première personne : avant-bras, main, baguette
    const vm = this.viewModel = new THREE.Group(); this.cam.add(vm);
    const sleeve = new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: 0xd9cfc2, roughness: 0.6 });
    const wood = game.world.mats.woodDark;
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.06, 0.42, 10), sleeve); arm.rotation.x = Math.PI / 2 - 0.15; arm.position.set(0, -0.02, 0.18); vm.add(arm);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.12, 10, 1, true), sleeve); cuff.rotation.x = Math.PI / 2 - 0.15; cuff.position.set(0, 0.0, -0.02); vm.add(cuff);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.038, 10, 8), skin); hand.scale.set(0.9, 0.8, 1.3); hand.position.set(0, 0.01, -0.08); vm.add(hand);
    const wand = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.008, 0.34, 6), wood); wand.rotation.x = -Math.PI / 2 + 0.06; wand.position.set(0.004, 0.02, -0.26); vm.add(wand);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.06, 6), wood); grip.rotation.x = -Math.PI / 2; grip.position.set(0.004, 0.012, -0.1); vm.add(grip);
    vm.position.set(0.2, -0.17, -0.32); this.vmBase = vm.position.clone();
    this.vmTip = new THREE.Object3D(); this.vmTip.position.set(0.004, 0.03, -0.43); vm.add(this.vmTip);
    vm.traverse(o => { if (o.isMesh) { o.castShadow = false; o.renderOrder = 10; } });
    this.vmKick = 0; this.vmT = 0;
  }
  toggle() { this.mode = this.mode === 'tp' ? 'fp' : 'tp'; this.game.state.cameraMode = this.mode; this.game.ui.toast(this.mode === 'fp' ? 'Caméra : première personne' : 'Caméra : troisième personne', 1.2); }
  kick(k) { this.vmKick = Math.max(this.vmKick, k); this.fovKick = Math.max(this.fovKick, k * 3); }
  addShake(s) { this.shake = Math.max(this.shake, s); }
  wandTip(out) {
    if (this.mode === 'fp' && !this.game.cinematic) { this.cam.updateMatrixWorld(true); return out.setFromMatrixPosition(this.vmTip.matrixWorld); }
    return this.game.player.model.wandTip(out);
  }
  update(dt) {
    const g = this.game, P = g.player, cam = this.cam;
    this.shake = Math.max(0, this.shake - dt * 2.5); this.vmKick = damp(this.vmKick, 0, 9, dt); this.fovKick = damp(this.fovKick, 0, 6, dt);
    const fovTarget = this.baseFov + (P.speedH > 5 && P.grounded ? 4 : 0) + (P.smoke ? 8 : 0) + this.fovKick;
    cam.fov = damp(cam.fov, fovTarget, 6, dt); cam.updateProjectionMatrix();
    const yaw = P.yaw, pitch = P.pitch;
    const sh = this.shake * this.shake;
    if (this.mode === 'fp') {
      this.vmT += dt * P.speedH * 1.8;
      const bob = P.grounded ? Math.sin(this.vmT) * 0.035 * clamp(P.speedH / 5, 0, 1) : 0;
      const sway = P.grounded ? Math.cos(this.vmT * 0.5) * 0.025 * clamp(P.speedH / 5, 0, 1) : 0;
      cam.position.set(P.pos.x, P.pos.y + P.eyeH + bob, P.pos.z);
      cam.rotation.set(pitch + (Math.random() - 0.5) * sh * 0.05, yaw + (Math.random() - 0.5) * sh * 0.05, sway * 0.4, 'YXZ');
      this.viewModel.visible = !P.smoke && !g.cinematic;
      const vm = this.viewModel; const cast = this.vmKick;
      vm.position.set(this.vmBase.x + sway * 0.5, this.vmBase.y + bob * 0.4 + cast * 0.04 + (P.shield ? 0.05 : 0), this.vmBase.z - cast * 0.08 + (P.shield ? 0.06 : 0));
      vm.rotation.set(cast * 0.5 + (P.shield ? 0.25 : 0), (P.shield ? 0.25 : 0), 0);
      return;
    }
    this.viewModel.visible = false;
    // troisième personne : pivot au-dessus de l'épaule
    const pivot = this._p.set(P.pos.x, P.pos.y + (P.smoke ? 0.8 : P.crouch ? 1.2 : 1.62), P.pos.z);
    const cp = Math.cos(pitch), spn = Math.sin(pitch);
    const back = this._d.set(Math.sin(yaw) * cp, -spn, Math.cos(yaw) * cp); // vers l'arrière
    const right = this._r.set(Math.cos(yaw), 0, -Math.sin(yaw));
    const wantDist = (g.aiming || P.shield ? 2.4 : this.dist) * (P.smoke ? 1.3 : 1);
    // couloirs étroits : décalage latéral réduit si un mur est proche à droite
    const col = g.world.col; const camFilter = (s) => s.kind !== 'furniture' && s.kind !== 'rail' && !s.noCam && s.kind !== 'grate';
    const sideHit = col.raycast(pivot.x, pivot.y, pivot.z, right.x, 0, right.z, this.side + 0.3, camFilter);
    const wantSide = sideHit ? Math.max(0, sideHit.t - 0.3) : this.side;
    this.curSide = damp(this.curSide, wantSide, 8, dt);
    const sp = this._q.copy(pivot).addScaledVector(right, this.curSide);
    const hit = col.raycast(sp.x, sp.y, sp.z, back.x, back.y, back.z, wantDist + 0.3, camFilter);
    const allowed = hit ? Math.max(0.35, hit.t - 0.3) : wantDist;
    this.curDist = allowed < this.curDist ? allowed : damp(this.curDist, allowed, 4, dt);
    cam.position.copy(sp).addScaledVector(back, this.curDist);
    if (sh > 0) { cam.position.x += (Math.random() - 0.5) * sh * 0.3; cam.position.y += (Math.random() - 0.5) * sh * 0.3; }
    cam.rotation.set(pitch, yaw, 0, 'YXZ');
    // personnage trop proche : estompé pour ne pas boucher la vue
    if (this.curDist < 0.8) P.model.setOpacity(Math.max(0.15, this.curDist / 0.8) * (1 - P.smokeK));
  }
}
