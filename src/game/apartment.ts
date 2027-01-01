import * as THREE from 'three';
import type { TexturePack } from './textures';
import { FLOOR_Y, PROP_POSITIONS, type ItemId, type PrankId, type PropId } from './types';

export interface PropHandle {
  id: PropId;
  group: THREE.Group;
  hitbox: THREE.Mesh;
  anchorWorld: THREE.Vector3;
  marker: THREE.Group;
  trapVisual: THREE.Group;
  doorPivot?: THREE.Group;
}

export interface ApartmentScene {
  root: THREE.Group;
  props: Map<PropId, PropHandle>;
  hitboxes: THREE.Mesh[];
  hoverRing: THREE.Mesh;
  moveMarker: THREE.Mesh;
  tvScreenMat: THREE.MeshBasicMaterial;
  antennaGroup: THREE.Group;
  bathWaterMat: THREE.MeshStandardMaterial;
  sinkFloodMesh: THREE.Mesh;
  curtains: THREE.Mesh[];
  setItemMarker: (propId: PropId, active: boolean, color?: string) => void;
  setTrapVisual: (propId: PropId, active: boolean, itemType?: ItemId | PrankId) => void;
  setTvStatic: (isStatic: boolean) => void;
  setBathBlue: (isBlue: boolean) => void;
  setSinkFlood: (active: boolean) => void;
  setDoorOpen: (propId: 'wardrobe_hall' | 'wardrobe_living', open: boolean) => void;
  animate: (t: number, dt: number) => void;
}

export function buildApartment(textures: TexturePack): ApartmentScene {
  const root = new THREE.Group();
  const props = new Map<PropId, PropHandle>();
  const hitboxes: THREE.Mesh[] = [];
  const curtains: THREE.Mesh[] = [];
  const doorTargets = new Map<string, number>();

  const walnutMat = new THREE.MeshStandardMaterial({ map: textures.walnut, roughness: 0.58, metalness: 0.05 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0xf4ead8, roughness: 0.65, metalness: 0.0 });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xd8b153, roughness: 0.25, metalness: 0.88 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xdce3e8, roughness: 0.16, metalness: 0.92 });
  const ceramicMat = new THREE.MeshStandardMaterial({ color: 0xf5f8f8, roughness: 0.2, metalness: 0.02 });
  const woodLightMat = new THREE.MeshStandardMaterial({ color: 0xb68251, roughness: 0.58, metalness: 0.0 });
  const woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x5d3b24, roughness: 0.62, metalness: 0.0 });

  // Distant sunny sky plane behind apartment windows
  const skyPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 22),
    new THREE.MeshBasicMaterial({ color: 0x9ad3f5 })
  );
  skyPlane.position.set(0, 4.5, -5.5);
  root.add(skyPlane);

  // Stylized distant neighborhood trees outside windows
  const treeFoliageMat = new THREE.MeshStandardMaterial({ color: 0x4f8a4c, roughness: 0.9 });
  const treeTrunkMat = new THREE.MeshStandardMaterial({ color: 0x5b3d28, roughness: 0.95 });
  [-10.5, -5.6, 5.4, 10.6].forEach((tx, idx) => {
    const tGroup = new THREE.Group();
    tGroup.position.set(tx, -0.4, -4.4 - (idx % 2) * 0.5);
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3.2, 8), treeTrunkMat);
    trunk.position.y = 1.6;
    const crown = new THREE.Mesh(new THREE.DodecahedronGeometry(1.45 + (idx % 2) * 0.25, 1), treeFoliageMat);
    crown.position.y = 3.9 + (idx % 2) * 0.5;
    tGroup.add(trunk, crown);
    root.add(tGroup);
  });

  // Outer stage floor under the cutaway dollhouse
  const stageBase = new THREE.Mesh(
    new THREE.BoxGeometry(20.6, 0.6, 6.2),
    new THREE.MeshStandardMaterial({ color: 0x261a14, roughness: 0.85 })
  );
  stageBase.position.set(0, -0.66, -0.05);
  stageBase.receiveShadow = true;
  root.add(stageBase);

  // === FLOOR SLABS & CUTAWAY FRAME ===
  const addBox = (w: number, h: number, d: number, x: number, y: number, z: number, mat: THREE.Material, shadow = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = shadow;
    m.receiveShadow = true;
    root.add(m);
    return m;
  };

  // Ground floor slabs (left hallway, center hall, right kitchen)
  addBox(7.4, 0.36, 4.4, -5.3, -0.18, -0.05, new THREE.MeshStandardMaterial({ map: textures.hallWood, roughness: 0.66 }), false);
  addBox(3.2, 0.36, 4.4, 0, -0.18, -0.05, new THREE.MeshStandardMaterial({ map: textures.hallWood, roughness: 0.66 }), false);
  addBox(7.4, 0.36, 4.4, 5.3, -0.18, -0.05, new THREE.MeshStandardMaterial({ map: textures.kitchenTile, roughness: 0.42 }), false);

  // Second floor slabs (left living, center bridge/landing, right bathroom)
  addBox(7.4, 0.36, 4.4, -5.3, 4.02, -0.05, new THREE.MeshStandardMaterial({ map: textures.parquet, roughness: 0.56 }), true);
  // Center front bridge (so characters can walk straight between Living & Bathroom at z=0.85!)
  addBox(3.2, 0.36, 2.35, 0, 4.02, 0.98, new THREE.MeshStandardMaterial({ map: textures.hallWood, roughness: 0.64 }), true);
  addBox(7.4, 0.36, 4.4, 5.3, 4.02, -0.05, new THREE.MeshStandardMaterial({ map: textures.bathTile, roughness: 0.3 }), true);

  // Exterior Walnut Cutaway Frame (Left, Right, Roof, Dividers)
  addBox(0.46, 9.2, 4.7, -9.23, 4.2, -0.05, walnutMat);
  addBox(0.46, 9.2, 4.7, 9.23, 4.2, -0.05, walnutMat);
  addBox(19.0, 0.52, 4.75, 0, 8.45, -0.05, walnutMat);
  // Front molding lip on second floor divider
  addBox(18.6, 0.32, 0.24, 0, 4.02, 2.18, walnutMat, false);
  addBox(18.6, 0.34, 0.24, 0, -0.18, 2.18, walnutMat, false);

  // Subtle decorative attic cornice strip along roof front
  addBox(19.2, 0.16, 4.9, 0, 8.75, -0.05, new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.55 }));

  // === BACK WALLS (per room, with real wallpapers!) ===
  const addWall = (w: number, h: number, x: number, y: number, tex: THREE.CanvasTexture, rough = 0.88) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshStandardMaterial({ map: tex, roughness: rough, metalness: 0.0 })
    );
    m.position.set(x, y, -2.2);
    m.receiveShadow = true;
    root.add(m);
    return m;
  };
  addWall(7.4, 4.0, -5.3, 1.98, textures.hallWall);
  addWall(3.2, 8.2, 0, 4.08, textures.hallWall);
  addWall(7.4, 4.0, 5.3, 1.98, textures.kitchenWall, 0.65);
  addWall(7.4, 4.0, -5.3, 6.18, textures.livingWall);
  addWall(7.4, 4.0, 5.3, 6.18, textures.bathWall, 0.42);

  // Inner partition arch columns separating center stairwell from wings
  [-1.6, 1.6].forEach((px) => {
    // Ground floor back pillar
    addBox(0.28, 3.85, 1.4, px, 1.92, -1.5, walnutMat);
    // Ground floor lintel beam
    addBox(0.28, 0.85, 4.35, px, 3.45, -0.02, trimMat);
    // Top floor back pillar
    addBox(0.28, 3.95, 1.4, px, 6.18, -1.5, walnutMat);
    // Top floor lintel beam
    addBox(0.28, 0.8, 4.35, px, 7.82, -0.02, trimMat);
  });

  // === CENTRAL STAIRCASE (Back-center from x=-1.45,y=0 to x=1.45,y=4.2) ===
  const stairsGroup = new THREE.Group();
  const numSteps = 12;
  const stepMat = new THREE.MeshStandardMaterial({ color: 0xa46d3d, roughness: 0.56 });
  for (let i = 0; i < numSteps; i++) {
    const frac = (i + 0.5) / numSteps;
    const sx = THREE.MathUtils.lerp(-1.45, 1.45, frac);
    const sy = THREE.MathUtils.lerp(0.18, 4.05, frac);
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 1.15), stepMat);
    step.position.set(sx, sy, -0.95);
    step.castShadow = true;
    step.receiveShadow = true;
    stairsGroup.add(step);
  }
  // Sloped stringer beam & handrail
  const stairAngle = Math.atan2(4.05 - 0.18, 2.9);
  const railLen = Math.hypot(2.9, 3.87) + 0.35;
  const stringer = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.22, 0.16), woodDarkMat);
  stringer.position.set(0, 2.02, -0.35);
  stringer.rotation.z = stairAngle;
  stairsGroup.add(stringer);

  const handrail = new THREE.Mesh(new THREE.BoxGeometry(railLen, 0.09, 0.1), woodDarkMat);
  handrail.position.set(0, 2.92, -0.35);
  handrail.rotation.z = stairAngle;
  stairsGroup.add(handrail);

  for (let i = 0; i <= 5; i++) {
    const frac = i / 5;
    const bx = THREE.MathUtils.lerp(-1.35, 1.35, frac);
    const by = THREE.MathUtils.lerp(0.2, 4.0, frac);
    const baluster = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.9, 6), woodDarkMat);
    baluster.position.set(bx, by + 0.45, -0.35);
    stairsGroup.add(baluster);
  }
  root.add(stairsGroup);

  // Subtle floor railing along upper bridge back edge (open on the right where stairs arrive!)
  const bridgeRail = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.09, 0.09), woodDarkMat);
  bridgeRail.position.set(-0.58, 5.05, -0.18);
  root.add(bridgeRail);
  for (let i = 0; i < 4; i++) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.85, 6), woodDarkMat);
    post.position.set(-1.5 + i * 0.62, 4.62, -0.18);
    root.add(post);
  }

  // === WINDOWS HELPER ===
  const addWindow = (x: number, y: number, w: number, h: number, curtainColor: number) => {
    const wGroup = new THREE.Group();
    wGroup.position.set(x, y, -2.16);
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w + 0.24, h + 0.24, 0.12), trimMat);
    wGroup.add(frame);
    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: 0xbae6fd })
    );
    glass.position.z = 0.07;
    wGroup.add(glass);
    // Warm sunlit sky gradient band
    const sunStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 0.92, h * 0.35),
      new THREE.MeshBasicMaterial({ color: 0xfef08a, transparent: true, opacity: 0.35 })
    );
    sunStrip.position.set(0, h * 0.22, 0.075);
    wGroup.add(sunStrip);
    // Cross mullions
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.07, h, 0.14), trimMat);
    const mullionH = new THREE.Mesh(new THREE.BoxGeometry(w, 0.07, 0.14), trimMat);
    wGroup.add(mullionV, mullionH);

    // Curtains (sway gently in breeze)
    const cMat = new THREE.MeshStandardMaterial({ color: curtainColor, roughness: 0.88, side: THREE.DoubleSide });
    [-1, 1].forEach((side) => {
      const curt = new THREE.Mesh(new THREE.PlaneGeometry(0.42, h + 0.32, 4, 8), cMat);
      curt.position.set(side * (w / 2 - 0.08), -0.04, 0.16);
      curt.userData.baseX = curt.position.x;
      curt.userData.phase = x + side * 0.9;
      curtains.push(curt);
      wGroup.add(curt);
    });
    // Rod
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, w + 0.65, 8), brassMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0, h / 2 + 0.16, 0.17);
    wGroup.add(rod);

    root.add(wGroup);
  };

  // Yellow curtains in living room (nod to Artem's photo!)
  addWindow(-5.15, 6.45, 1.95, 1.55, 0xe8c53f);
  addWindow(5.8, 2.25, 1.85, 1.45, 0xfff5e4);
  addWindow(4.65, 6.55, 1.35, 1.25, 0x7ec4cf);

  // === CEILING PENDANT LAMPS (4 warm room fixtures) ===
  [
    [-5.3, 3.85, -0.1, 0xfde68a],
    [5.3, 3.85, -0.1, 0xfef3c7],
    [-5.3, 8.15, -0.1, 0xfde68a],
    [5.3, 8.15, -0.1, 0xe0f2fe],
  ].forEach(([lx, ly, lz, color]) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.45, 6), woodDarkMat);
    cord.position.set(lx, ly - 0.22, lz);
    const shade = new THREE.Mesh(
      new THREE.ConeGeometry(0.36, 0.24, 14, 1, true),
      new THREE.MeshStandardMaterial({ color: 0xfef9c3, emissive: color, emissiveIntensity: 0.45, side: THREE.DoubleSide })
    );
    shade.position.set(lx, ly - 0.45, lz);
    const bulb = new THREE.Mesh(
      new THREE.SphereGeometry(0.09, 10, 10),
      new THREE.MeshBasicMaterial({ color })
    );
    bulb.position.set(lx, ly - 0.52, lz);
    root.add(cord, shade, bulb);
  });

  // === ROOM DECOR DETAILS ===
  // Living room wall carpet ("килим на стіні"!)
  const wallCarpet = new THREE.Mesh(
    new THREE.BoxGeometry(2.7, 1.55, 0.05),
    new THREE.MeshStandardMaterial({ map: textures.wallCarpet, roughness: 0.94 })
  );
  wallCarpet.position.set(-2.95, 6.3, -2.14);
  root.add(wallCarpet);

  // Kitchen wall clock
  const clock = new THREE.Mesh(
    new THREE.CylinderGeometry(0.36, 0.36, 0.06, 20),
    [woodDarkMat, new THREE.MeshStandardMaterial({ map: textures.clockFace, roughness: 0.35 }), woodDarkMat]
  );
  clock.rotation.x = Math.PI / 2;
  clock.position.set(3.2, 2.95, -2.14);
  root.add(clock);

  // Hallway entrance door + welcome mat
  const frontDoor = new THREE.Mesh(
    new THREE.BoxGeometry(1.18, 2.38, 0.1),
    new THREE.MeshStandardMaterial({ color: 0x5f3822, roughness: 0.55 })
  );
  frontDoor.position.set(-2.05, 1.19, -2.13);
  const doorHandle = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 10), brassMat);
  doorHandle.position.set(-2.45, 1.15, -2.02);
  const welcomeMat = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, 0.04, 0.68),
    new THREE.MeshStandardMaterial({ color: 0x8d5b34, roughness: 0.96 })
  );
  welcomeMat.position.set(-2.05, 0.02, -1.52);
  root.add(frontDoor, doorHandle, welcomeMat);

  // Potted ficus plants for life & depth
  const makePlant = (x: number, y: number, z: number) => {
    const p = new THREE.Group();
    p.position.set(x, y, z);
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.17, 0.42, 12), new THREE.MeshStandardMaterial({ color: 0xb45c3c, roughness: 0.78 }));
    pot.position.y = 0.21;
    pot.castShadow = true;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.65, 8), treeTrunkMat);
    stem.position.y = 0.65;
    const leaves = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), new THREE.MeshStandardMaterial({ color: 0x3b7a44, roughness: 0.8 }));
    leaves.position.y = 0.96;
    leaves.castShadow = true;
    p.add(pot, stem, leaves);
    root.add(p);
  };
  makePlant(-8.55, 0, 1.45);
  makePlant(-8.55, 4.2, 1.45);
  makePlant(8.55, 0, 1.45);

  // === HELPER TO REGISTER INTERACTIVE PROP ===
  const createProp = (
    id: PropId,
    group: THREE.Group,
    boxSize: [number, number, number],
    boxOffsetY: number,
    anchorOffsetY: number,
    doorPivot?: THREE.Group
  ): PropHandle => {
    const pos = PROP_POSITIONS[id];
    group.position.set(pos.x, pos.y, pos.z);
    root.add(group);

    // Simplified invisible raycast hitbox
    const hitbox = new THREE.Mesh(
      new THREE.BoxGeometry(boxSize[0], boxSize[1], boxSize[2]),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitbox.position.set(0, boxOffsetY, 0);
    hitbox.userData.propId = id;
    group.add(hitbox);
    hitboxes.push(hitbox);

    // Collectible floating item marker
    const marker = new THREE.Group();
    marker.position.set(0, anchorOffsetY + 0.15, 0.35);
    marker.visible = false;
    const gem = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.22, 0),
      new THREE.MeshStandardMaterial({ color: 0xffd54f, emissive: 0xf59e0b, emissiveIntensity: 0.85, roughness: 0.2 })
    );
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.28, 0.032, 8, 20),
      new THREE.MeshBasicMaterial({ color: 0xfef08a })
    );
    ring.rotation.x = Math.PI / 2;
    marker.add(gem, ring);
    group.add(marker);

    // Armed prank trap visual container
    const trapVisual = new THREE.Group();
    trapVisual.visible = false;
    trapVisual.position.set(0, 0.05, 0.22);
    group.add(trapVisual);

    const handle: PropHandle = {
      id,
      group,
      hitbox,
      anchorWorld: new THREE.Vector3(pos.x, pos.y + anchorOffsetY, pos.z + 0.2),
      marker,
      trapVisual,
      doorPivot,
    };
    props.set(id, handle);
    return handle;
  };

  // === BUILD ALL INTERACTIVE PROPS ===
  const buildWardrobe = (id: 'wardrobe_hall' | 'wardrobe_living') => {
    const g = new THREE.Group();
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.32, 2.38, 0.85), walnutMat);
    body.position.y = 1.19;
    body.castShadow = true;
    body.receiveShadow = true;
    g.add(body);
    // Dark hollow inside hint visible when door opens
    const inside = new THREE.Mesh(new THREE.PlaneGeometry(1.06, 2.12), new THREE.MeshBasicMaterial({ color: 0x180f0a }));
    inside.position.set(0, 1.18, 0.43);
    g.add(inside);
    // Hinged front door
    const doorPivot = new THREE.Group();
    doorPivot.position.set(-0.56, 1.18, 0.44);
    const door = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.16, 0.07), new THREE.MeshStandardMaterial({ color: 0x5c3621, roughness: 0.5 }));
    door.position.set(0.56, 0, 0.02);
    door.castShadow = true;
    const knob = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 8), brassMat);
    knob.position.set(0.98, 0, 0.08);
    doorPivot.add(door, knob);
    g.add(doorPivot);
    const topCrown = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.14, 0.94), walnutMat);
    topCrown.position.y = 2.44;
    g.add(topCrown);
    doorTargets.set(id, 0);
    createProp(id, g, [1.55, 2.55, 1.2], 1.25, 2.65, doorPivot);
  };
  buildWardrobe('wardrobe_hall');
  buildWardrobe('wardrobe_living');

  // Coat rack (Hallway)
  {
    const g = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.38, 0.12, 12), woodDarkMat);
    base.position.y = 0.06;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 1.9, 10), woodDarkMat);
    pole.position.y = 0.98;
    pole.castShadow = true;
    const coat = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 10), new THREE.MeshStandardMaterial({ color: 0x3b6355, roughness: 0.92 }));
    coat.position.set(0.14, 1.25, 0.05);
    const hat = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), new THREE.MeshStandardMaterial({ color: 0xb45309, roughness: 0.85 }));
    hat.position.set(0, 1.95, 0);
    hat.scale.set(1.2, 0.65, 1.1);
    g.add(base, pole, coat, hat);
    createProp('coat_rack', g, [0.95, 2.15, 0.95], 1.05, 2.25);
  }

  // Hallway drawer chest + mirror
  {
    const g = new THREE.Group();
    const chest = new THREE.Mesh(new THREE.BoxGeometry(1.38, 1.02, 0.68), woodLightMat);
    chest.position.y = 0.51;
    chest.castShadow = true;
    chest.receiveShadow = true;
    g.add(chest);
    [0.32, 0.72].forEach((dy) => {
      const dr = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.28, 0.06), woodDarkMat);
      dr.position.set(0, dy, 0.34);
      const handle = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), brassMat);
      handle.position.set(0, dy, 0.39);
      g.add(dr, handle);
    });
    const mirrorFrame = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.25, 0.08), walnutMat);
    mirrorFrame.position.set(0, 1.85, -0.25);
    const mirrorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.84, 1.08), chromeMat);
    mirrorGlass.position.set(0, 1.85, -0.2);
    g.add(mirrorFrame, mirrorGlass);
    createProp('hall_drawer', g, [1.55, 1.55, 1.1], 0.75, 1.55);
  }

  // Fridge (Kitchen)
  {
    const g = new THREE.Group();
    const fridgeMat = new THREE.MeshStandardMaterial({ color: 0xf0ead6, roughness: 0.28, metalness: 0.08 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.38, 1.02), fridgeMat);
    body.position.y = 1.19;
    body.castShadow = true;
    body.receiveShadow = true;
    const seam = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.03, 0.04), chromeMat);
    seam.position.set(0, 1.62, 0.51);
    const handleTop = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.34, 0.08), chromeMat);
    handleTop.position.set(0.45, 1.92, 0.56);
    const handleBot = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.48, 0.08), chromeMat);
    handleBot.position.set(0.45, 1.15, 0.56);
    // Cute colorful magnets
    const m1 = new THREE.Mesh(new THREE.CircleGeometry(0.06, 10), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    m1.position.set(-0.28, 1.95, 0.52);
    const m2 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.09, 0.02), new THREE.MeshBasicMaterial({ color: 0x3b82f6 }));
    m2.position.set(-0.18, 1.38, 0.52);
    g.add(body, seam, handleTop, handleBot, m1, m2);
    createProp('fridge', g, [1.4, 2.5, 1.2], 1.25, 2.55);
  }

  // Kitchen counter + Microwave
  {
    const counter = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.02, 0.92), new THREE.MeshStandardMaterial({ color: 0xd9c5a0, roughness: 0.55 }));
    counter.position.set(5.1, 0.51, -1.55);
    counter.castShadow = true;
    counter.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.1, 0.98), ceramicMat);
    top.position.set(5.1, 1.07, -1.55);
    top.receiveShadow = true;
    root.add(counter, top);

    const g = new THREE.Group();
    const mwBody = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.54, 0.58), new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.32, metalness: 0.2 }));
    mwBody.position.y = 0.27;
    mwBody.castShadow = true;
    const mwDoor = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.36, 0.04), new THREE.MeshBasicMaterial({ color: 0x263238 }));
    mwDoor.position.set(-0.1, 0.28, 0.29);
    const mwGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.26), new THREE.MeshBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.45 }));
    mwGlow.position.set(-0.1, 0.28, 0.315);
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.04, 10), chromeMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0.32, 0.32, 0.31);
    g.add(mwBody, mwDoor, mwGlow, dial);
    createProp('microwave', g, [1.2, 1.0, 1.0], 0.3, 0.95);
  }

  // Kitchen cabinet
  {
    const g = new THREE.Group();
    const cab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.78), woodLightMat);
    cab.position.y = 1.1;
    cab.castShadow = true;
    cab.receiveShadow = true;
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.12, 0.86), walnutMat);
    trim.position.y = 2.24;
    const doorL = new THREE.Mesh(new THREE.BoxGeometry(0.58, 1.86, 0.06), woodDarkMat);
    doorL.position.set(-0.33, 1.1, 0.39);
    const doorR = doorL.clone();
    doorR.position.x = 0.33;
    const k1 = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), brassMat);
    k1.position.set(-0.08, 1.1, 0.45);
    const k2 = k1.clone();
    k2.position.x = 0.08;
    g.add(cab, trim, doorL, doorR, k1, k2);
    createProp('kitchen_cabinet', g, [1.6, 2.4, 1.1], 1.15, 2.45);
  }

  // Kitchen table + chairs + tea cup
  {
    const tg = new THREE.Group();
    tg.position.set(5.55, 0, 0.4);
    const tabletop = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.1, 1.18), woodLightMat);
    tabletop.position.y = 0.94;
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(2.02, 0.24, 1.24),
      new THREE.MeshStandardMaterial({ map: textures.tablecloth, roughness: 0.9 })
    );
    cloth.position.y = 0.91;
    tg.add(tabletop, cloth);
    [
      [-0.82, -0.46],
      [0.82, -0.46],
      [-0.82, 0.46],
      [0.82, 0.46],
    ].forEach(([lx, lz]) => {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.04, 0.9, 8), woodDarkMat);
      leg.position.set(lx, 0.45, lz);
      leg.castShadow = true;
      tg.add(leg);
    });
    // One wooden chair beside table
    const chair = new THREE.Group();
    chair.position.set(1.05, 0, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.08, 0.55), woodLightMat);
    seat.position.y = 0.52;
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.65, 0.55), woodDarkMat);
    back.position.set(0.24, 0.85, 0);
    chair.add(seat, back);
    [
      [-0.22, -0.22],
      [0.22, -0.22],
      [-0.22, 0.22],
      [0.22, 0.22],
    ].forEach(([cx, cz]) => {
      const cl = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.5, 6), woodDarkMat);
      cl.position.set(cx, 0.25, cz);
      chair.add(cl);
    });
    tg.add(chair);
    root.add(tg);

    // Tea cup interactive prop sitting flush on tablecloth!
    const cg = new THREE.Group();
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.085, 0.19, 14), ceramicMat);
    cup.position.set(-0.22, 0.11, 0.06);
    cup.castShadow = true;
    const tea = new THREE.Mesh(new THREE.CircleGeometry(0.095, 12), new THREE.MeshBasicMaterial({ color: 0x7c2d12 }));
    tea.rotation.x = -Math.PI / 2;
    tea.position.set(-0.22, 0.195, 0.06);
    const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.14, 0.03, 14), ceramicMat);
    saucer.position.set(-0.22, 0.025, 0.06);
    const teapot = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), new THREE.MeshStandardMaterial({ color: 0xd94848, roughness: 0.25 }));
    teapot.position.set(0.26, 0.18, -0.1);
    teapot.scale.set(1.08, 0.88, 1.0);
    teapot.castShadow = true;
    cg.add(cup, tea, saucer, teapot);
    createProp('tea_cup', cg, [1.55, 1.15, 1.15], 0.35, 0.85);
  }

  // Retro TV + bendable bunny-ear antenna (Living Room)
  const tvScreenMat = new THREE.MeshBasicMaterial({ map: textures.tvShow });
  const antennaGroup = new THREE.Group();
  {
    const g = new THREE.Group();
    const stand = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.62, 0.68), walnutMat);
    stand.position.y = 0.31;
    stand.castShadow = true;
    const tvBox = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.78, 0.62), new THREE.MeshStandardMaterial({ color: 0x4b2f1c, roughness: 0.5 }));
    tvBox.position.y = 1.0;
    tvBox.castShadow = true;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.78, 0.58), tvScreenMat);
    screen.position.set(-0.06, 1.02, 0.316);
    const knobs = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.06, 10), brassMat);
    knobs.rotation.x = Math.PI / 2;
    knobs.position.set(0.41, 1.12, 0.32);
    const knob2 = knobs.clone();
    knob2.position.y = 0.92;

    antennaGroup.position.set(0, 1.4, 0);
    const antBase = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 0.07, 10), chromeMat);
    const earL = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.62, 6), chromeMat);
    earL.position.set(-0.18, 0.28, 0);
    earL.rotation.z = 0.48;
    const earR = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.018, 0.62, 6), chromeMat);
    earR.position.set(0.18, 0.28, 0);
    earR.rotation.z = -0.48;
    antennaGroup.add(antBase, earL, earR);

    g.add(stand, tvBox, screen, knobs, knob2, antennaGroup);
    createProp('tv', g, [1.3, 1.8, 1.1], 0.9, 2.05);
  }

  // Nightstand + warm lamp (Living Room)
  {
    const g = new THREE.Group();
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 0.56), woodLightMat);
    box.position.y = 0.36;
    box.castShadow = true;
    const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.14, 0.22, 10), brassMat);
    lampBase.position.y = 0.83;
    const lampShade = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.26, 0.26, 12),
      new THREE.MeshStandardMaterial({ color: 0xfde68a, emissive: 0xf59e0b, emissiveIntensity: 0.4, roughness: 0.85 })
    );
    lampShade.position.y = 1.06;
    g.add(box, lampBase, lampShade);
    createProp('nightstand', g, [0.95, 1.4, 0.95], 0.7, 1.45);
  }

  // Living room rug (slippery soap / banana trap spot!)
  {
    const g = new THREE.Group();
    const rugMesh = new THREE.Mesh(
      new THREE.BoxGeometry(2.85, 0.04, 1.72),
      new THREE.MeshStandardMaterial({ map: textures.rug, roughness: 0.96 })
    );
    rugMesh.receiveShadow = true;
    g.add(rugMesh);
    createProp('living_rug', g, [2.4, 0.45, 1.6], 0.2, 0.55);
  }

  // Plush Armchair (Living Room — glue / whoopee cushion target!)
  {
    const g = new THREE.Group();
    const fabricMat = new THREE.MeshStandardMaterial({ color: 0x3b6e58, roughness: 0.94 });
    const seat = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.46, 0.92), fabricMat);
    seat.position.y = 0.34;
    seat.castShadow = true;
    seat.receiveShadow = true;
    const back = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.88, 0.28), fabricMat);
    back.position.set(0, 0.76, -0.34);
    back.castShadow = true;
    const armL = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.62, 0.86), fabricMat);
    armL.position.set(-0.52, 0.5, 0);
    const armR = armL.clone();
    armR.position.x = 0.52;
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.14), new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.9 }));
    pillow.position.set(-0.18, 0.72, -0.14);
    pillow.rotation.z = 0.18;
    g.add(seat, back, armL, armR, pillow);
    createProp('armchair', g, [1.45, 1.35, 1.2], 0.65, 1.45);
  }

  // Bathroom Sink + Faucet + Flood puddle
  const sinkFloodMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(1.05, 1.05, 0.04, 24),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.2,
      roughness: 0.08,
      transparent: true,
      opacity: 0.72,
    })
  );
  sinkFloodMesh.position.set(3.2, 4.24, 0.1);
  sinkFloodMesh.visible = false;
  root.add(sinkFloodMesh);

  {
    const g = new THREE.Group();
    const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.84, 12), ceramicMat);
    pedestal.position.y = 0.42;
    pedestal.castShadow = true;
    const basin = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.24, 0.58), ceramicMat);
    basin.position.y = 0.86;
    basin.castShadow = true;
    const mirror = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.98, 0.06), trimMat);
    mirror.position.set(0, 1.72, -0.22);
    const mirrorInner = new THREE.Mesh(new THREE.PlaneGeometry(0.64, 0.86), chromeMat);
    mirrorInner.position.set(0, 1.72, -0.18);
    g.add(pedestal, basin, mirror, mirrorInner);
    createProp('bath_sink', g, [1.1, 1.5, 1.0], 0.8, 1.55);

    const fg = new THREE.Group();
    const tapPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 8), chromeMat);
    tapPipe.position.set(0, 0.08, 0);
    const spout = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.22), chromeMat);
    spout.position.set(0, 0.16, 0.1);
    fg.add(tapPipe, spout);
    createProp('faucet', fg, [0.55, 0.55, 0.55], 0.15, 0.65);
  }

  // Bathroom Cabinet
  {
    const g = new THREE.Group();
    const cab = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.52, 0.52), new THREE.MeshStandardMaterial({ color: 0xe6f0f0, roughness: 0.35 }));
    cab.position.y = 0.76;
    cab.castShadow = true;
    const k = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), chromeMat);
    k.position.set(0.28, 0.85, 0.28);
    g.add(cab, k);
    createProp('bath_cabinet', g, [1.15, 1.7, 0.95], 0.85, 1.85);
  }

  // Bathtub + rubber duck + colorable water
  const bathWaterMat = new THREE.MeshStandardMaterial({
    color: 0x7dd3fc,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.82,
  });
  {
    const g = new THREE.Group();
    const tub = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.72, 1.02), ceramicMat);
    tub.position.y = 0.38;
    tub.castShadow = true;
    tub.receiveShadow = true;
    const rim = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.09, 1.12), ceramicMat);
    rim.position.y = 0.74;
    const water = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.82), bathWaterMat);
    water.rotation.x = -Math.PI / 2;
    water.position.y = 0.79;
    // Cute rubber duck floating on water!
    const duck = new THREE.Group();
    duck.position.set(0.45, 0.82, 0.08);
    const dBody = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }));
    dBody.scale.set(1.2, 0.85, 0.9);
    const dHead = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 }));
    dHead.position.set(0.08, 0.09, 0);
    const beak = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.08, 6), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
    beak.rotation.z = -Math.PI / 2;
    beak.position.set(0.16, 0.08, 0);
    duck.add(dBody, dHead, beak);
    g.add(tub, rim, water, duck);
    createProp('bathtub', g, [2.35, 1.2, 1.3], 0.6, 1.35);
  }

  // Toilet (Bathroom decorative prop)
  {
    const tg = new THREE.Group();
    tg.position.set(7.75, 4.2, 0.55);
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.2, 0.5, 12), ceramicMat);
    bowl.position.y = 0.25;
    const tank = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.26), ceramicMat);
    tank.position.set(0.22, 0.64, 0);
    tg.add(bowl, tank);
    root.add(tg);
  }

  // Hover indicator ring & click-to-move destination ring
  const hoverRing = new THREE.Mesh(
    new THREE.RingGeometry(0.55, 0.72, 28),
    new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
  );
  hoverRing.rotation.x = -Math.PI / 2;
  hoverRing.visible = false;
  root.add(hoverRing);

  const moveMarker = new THREE.Mesh(
    new THREE.RingGeometry(0.24, 0.38, 22),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, side: THREE.DoubleSide, transparent: true, opacity: 0.85 })
  );
  moveMarker.rotation.x = -Math.PI / 2;
  moveMarker.visible = false;
  root.add(moveMarker);

  // Subtle room name plaque on back lintels (tiny brass plates add diorama charm)
  const setItemMarker = (propId: PropId, active: boolean, color = '#ffd54f') => {
    const p = props.get(propId);
    if (!p) return;
    p.marker.visible = active;
    const gem = p.marker.children[0] as THREE.Mesh | undefined;
    if (gem && gem.material instanceof THREE.MeshStandardMaterial) {
      gem.material.color.set(color);
      gem.material.emissive.set(color);
    }
  };

  const setTrapVisual = (propId: PropId, active: boolean, itemType?: ItemId | PrankId) => {
    const p = props.get(propId);
    if (!p) return;
    while (p.trapVisual.children.length > 0) {
      const ch = p.trapVisual.children[0];
      p.trapVisual.remove(ch);
    }
    p.trapVisual.visible = active;
    if (!active) return;

    // Glowing floor ring indicator so Artem clearly sees armed traps
    const warnRing = new THREE.Mesh(
      new THREE.RingGeometry(0.32, 0.44, 18),
      new THREE.MeshBasicMaterial({ color: 0xef4444, side: THREE.DoubleSide, transparent: true, opacity: 0.8 })
    );
    warnRing.rotation.x = -Math.PI / 2;
    warnRing.position.y = 0.03;
    p.trapVisual.add(warnRing);

    // Recognizable mini 3D trap prop
    if (itemType === 'soap' || itemType === 'soap_slip') {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.18), new THREE.MeshStandardMaterial({ color: 0x38bdf8, roughness: 0.12 }));
      bar.position.y = 0.08;
      p.trapVisual.add(bar);
    } else if (itemType === 'banana' || itemType === 'banana_slip') {
      const peel = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.055, 8, 12, Math.PI * 1.2), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 }));
      peel.rotation.x = Math.PI / 2;
      peel.position.y = 0.08;
      p.trapVisual.add(peel);
    } else if (itemType === 'glue' || itemType === 'glue_chair') {
      const pool = new THREE.Mesh(new THREE.CircleGeometry(0.3, 14), new THREE.MeshStandardMaterial({ color: 0xa78bfa, roughness: 0.06 }));
      pool.rotation.x = -Math.PI / 2;
      pool.position.y = 0.62;
      p.trapVisual.add(pool);
    } else if (itemType === 'cushion' || itemType === 'cushion_chair') {
      const cush = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.1, 14), new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.75 }));
      cush.position.y = 0.62;
      p.trapVisual.add(cush);
    } else if (itemType === 'pepper' || itemType === 'pepper_tea') {
      const spice = new THREE.Mesh(new THREE.ConeGeometry(0.12, 0.18, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      spice.position.set(-0.22, 0.25, -0.15);
      p.trapVisual.add(spice);
    } else {
      const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), new THREE.MeshBasicMaterial({ color: 0xf97316 }));
      star.position.y = 0.9;
      p.trapVisual.add(star);
    }
  };

  const setTvStatic = (isStatic: boolean) => {
    tvScreenMat.map = isStatic ? textures.tvStatic : textures.tvShow;
    tvScreenMat.needsUpdate = true;
    antennaGroup.rotation.z = isStatic ? 0.68 : 0;
  };

  const setBathBlue = (isBlue: boolean) => {
    bathWaterMat.color.setHex(isBlue ? 0x1d4ed8 : 0x7dd3fc);
    bathWaterMat.opacity = isBlue ? 0.94 : 0.82;
  };

  const setSinkFlood = (active: boolean) => {
    sinkFloodMesh.visible = active;
  };

  const setDoorOpen = (propId: 'wardrobe_hall' | 'wardrobe_living', open: boolean) => {
    doorTargets.set(propId, open ? -1.45 : 0);
  };

  const animate = (t: number, dt: number) => {
    // Gentle floating item markers
    props.forEach((p) => {
      if (p.marker.visible) {
        p.marker.rotation.y = t * 2.4;
        p.marker.position.y = p.anchorWorld.y - p.group.position.y + 0.18 + Math.sin(t * 4.2) * 0.12;
      }
      if (p.trapVisual.visible && p.trapVisual.children[0]) {
        const s = 0.92 + Math.sin(t * 5.0) * 0.14;
        p.trapVisual.children[0].scale.set(s, s, s);
      }
      if (p.doorPivot && doorTargets.has(p.id)) {
        const target = doorTargets.get(p.id)!;
        p.doorPivot.rotation.y = THREE.MathUtils.damp(p.doorPivot.rotation.y, target, 8, dt);
      }
    });

    // Gentle window curtain breeze sway
    curtains.forEach((c) => {
      const phase = c.userData.phase as number;
      c.rotation.z = Math.sin(t * 1.15 + phase) * 0.035;
      c.position.x = (c.userData.baseX as number) + Math.sin(t * 1.15 + phase) * 0.025;
    });

    // Animated water flood shimmer
    if (sinkFloodMesh.visible) {
      const pulse = 1 + Math.sin(t * 3.8) * 0.06;
      sinkFloodMesh.scale.set(pulse, 1, pulse);
    }

    // Hover ring pulse
    if (hoverRing.visible) {
      const s = 1 + Math.sin(t * 6.5) * 0.08;
      hoverRing.scale.set(s, s, s);
    }
  };

  return {
    root,
    props,
    hitboxes,
    hoverRing,
    moveMarker,
    tvScreenMat,
    antennaGroup,
    bathWaterMat,
    sinkFloodMesh,
    curtains,
    setItemMarker,
    setTrapVisual,
    setTvStatic,
    setBathBlue,
    setSinkFlood,
    setDoorOpen,
    animate,
  };
}
