import * as THREE from 'three';
import { Line2 } from 'three/addons/lines/Line2.js';
import { LineGeometry } from 'three/addons/lines/LineGeometry.js';
import { LineMaterial } from 'three/addons/lines/LineMaterial.js';

const DEFAULT_MAX_POINTS = 220;
const SAMPLE_DELAY = 0.045;
const MIN_DISTANCE = 2.5;
const HEADING_LENGTH = 58;

class FlightTrail {
  constructor(scene, color, width) {
    this.points = [];
    this.maxPoints = DEFAULT_MAX_POINTS;
    this.timer = 0;
    this.visible = false;

    this.geometry = new LineGeometry();
    this.material = new LineMaterial({
      color, linewidth: width, transparent: true, opacity: 0.94,
      depthTest: false, depthWrite: false,
    });
    this.line = new Line2(this.geometry, this.material);
    this.line.frustumCulled = false;
    this.line.renderOrder = 14;
    scene.add(this.line);

    this.headingGeometry = new LineGeometry();
    this.headingMaterial = new LineMaterial({
      color, linewidth: 1.7, transparent: true, opacity: 0.78,
      depthTest: false, depthWrite: false,
    });
    this.heading = new Line2(this.headingGeometry, this.headingMaterial);
    this.heading.frustumCulled = false;
    this.heading.renderOrder = 15;
    scene.add(this.heading);
  }

  setResolution(width, height) {
    this.material.resolution.set(width, height);
    this.headingMaterial.resolution.set(width, height);
  }

  setStyle({ width, maxPoints } = {}) {
    if (width !== undefined) {
      this.material.linewidth = width;
      this.headingMaterial.linewidth = Math.max(1, width * 0.55);
      this.material.needsUpdate = true;
      this.headingMaterial.needsUpdate = true;
    }
    if (maxPoints !== undefined) {
      this.maxPoints = Math.max(2, Math.round(maxPoints));
      if (this.points.length > this.maxPoints) {
        this.points.splice(0, this.points.length - this.maxPoints);
        if (this.points.length > 1) this.geometry.setPositions(this.points.flatMap((p) => [p.x, p.y, p.z]));
      }
    }
  }

  setVisible(visible) {
    this.visible = visible;
    this.line.visible = visible && this.points.length > 1;
    this.heading.visible = visible;
  }

  clear() {
    this.points.length = 0;
    this.timer = 0;
    this.line.visible = false;
  }

  update(dt, position, forward) {
    if (!this.visible) return;

    if (this.points.length === 0) {
      this.points.push(position.clone());
      this.timer = 0;
    }
    this.timer -= dt;
    if (this.timer <= 0) {
      const last = this.points[this.points.length - 1];
      if (last.distanceToSquared(position) > MIN_DISTANCE * MIN_DISTANCE) {
        this.points.push(position.clone());
        if (this.points.length > this.maxPoints) this.points.shift();
        this.geometry.setPositions(this.points.flatMap((p) => [p.x, p.y, p.z]));
        this.line.visible = this.points.length > 1;
      }
      this.timer = SAMPLE_DELAY;
    }

    this.headingGeometry.setPositions([
      position.x, position.y, position.z,
      position.x + forward.x * HEADING_LENGTH,
      position.y + forward.y * HEADING_LENGTH,
      position.z + forward.z * HEADING_LENGTH,
    ]);
    this.heading.visible = true;
  }
}

export class GodTrails {
  constructor(scene) {
    this.player = new FlightTrail(scene, 0x57bcff, 3.0);
    this.enemy = new FlightTrail(scene, 0xff5a45, 3.0);
    this.enemyId = null;
    this.visible = false;
  }

  setResolution(width, height) {
    this.player.setResolution(width, height);
    this.enemy.setResolution(width, height);
  }

  setStyle({ width, maxPoints } = {}) {
    if (width !== undefined) {
      this.material.linewidth = width;
      this.headingMaterial.linewidth = Math.max(1, width * 0.55);
      this.material.needsUpdate = true;
      this.headingMaterial.needsUpdate = true;
    }
    if (maxPoints !== undefined) {
      this.maxPoints = Math.max(2, Math.round(maxPoints));
      if (this.points.length > this.maxPoints) {
        this.points.splice(0, this.points.length - this.maxPoints);
        if (this.points.length > 1) this.geometry.setPositions(this.points.flatMap((p) => [p.x, p.y, p.z]));
      }
    }
  }

  setStyle(style) {
    this.player.setStyle(style);
    this.enemy.setStyle(style);
  }

  setVisible(visible) {
    this.visible = visible;
    this.player.setVisible(visible);
    this.enemy.setVisible(visible);
  }

  reset(player, enemy) {
    this.player.clear();
    this.enemy.clear();
    this.enemyId = enemy?.id ?? null;
    this.enemy.setVisible(this.visible && Boolean(enemy));
    if (!this.visible) return;
    this.player.update(0, player.position, player.forward);
    if (enemy) this.enemy.update(0, enemy.position, enemy.forward);
  }

  update(dt, player, enemy) {
    if (!this.visible) return;
    this.player.update(dt, player.position, player.forward);
    if (!enemy) {
      this.enemy.clear();
      this.enemy.setVisible(false);
      this.enemyId = null;
      return;
    }
    if (enemy.id !== this.enemyId) {
      this.enemy.clear();
      this.enemyId = enemy.id;
    }
    this.enemy.setVisible(true);
    this.enemy.update(dt, enemy.position, enemy.forward);
  }
}
