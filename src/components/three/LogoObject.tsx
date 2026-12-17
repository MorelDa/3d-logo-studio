import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { MaterialSettings } from '../../types';
import { useStudio } from '../../store/studioStore';
import {
  buildBackGeometry,
  buildFrontGeometry,
  disposeBuiltLogo,
  type BuiltLogo,
} from '../../lib/geometry';
import { createThreeMaterial, updateThreeMaterial } from '../../lib/threeMaterial';
import { evaluateOffsets } from '../../lib/animations';
import { viewport } from '../../lib/viewportBridge';
import { degToRad } from '../../lib/utils';

const EMPTY_LOGO: BuiltLogo = { parts: [], triangles: 0, vertices: 0 };

interface MaterialEntry {
  material: THREE.MeshPhysicalMaterial;
  settings: MaterialSettings;
}

interface BuiltState {
  front: BuiltLogo;
  back: BuiltLogo;
}

interface TextureState {
  front: THREE.Texture | null;
  back: THREE.Texture | null;
}

/**
 * Builds the real extruded logo geometry, owns its materials and applies the
 * keyframed pose. Geometry is rebuilt on a short debounce so dragging sliders
 * stays responsive; materials are rebuilt separately so colour tweaks do not
 * pay the tessellation cost.
 */
export function LogoObject() {
  const project = useStudio((state) => state.project);
  const { sources, geometry, material, twoFace, visibility } = project;

  const groupRef = useRef<THREE.Group>(null);
  const [built, setBuilt] = useState<BuiltState>({ front: EMPTY_LOGO, back: EMPTY_LOGO });
  const builtRef = useRef(built);
  builtRef.current = built;

  const [textures, setTextures] = useState<TextureState>({ front: null, back: null });

  /* ---------------------------------------------------------------- */
  /* Geometry                                                          */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;
    const timer = window.setTimeout(() => {
      if (cancelled) return;
      const frontSettings =
        twoFace.enabled && geometry.direction !== 'both' ? { ...geometry, direction: 'both' as const } : geometry;
      const front = buildFrontGeometry(sources.front, frontSettings, material.useSourceColors);

      let back = EMPTY_LOGO;
      if (twoFace.enabled) {
        const backSource = twoFace.useDifferentBack && sources.back ? sources.back : sources.front;
        back = buildBackGeometry(backSource, geometry, twoFace.material.useSourceColors, {
          mirror: twoFace.mirror,
          rotation: twoFace.rotation,
          bodyDepth: geometry.depth,
        });
      }

      setBuilt((previous) => {
        disposeBuiltLogo(previous.front);
        disposeBuiltLogo(previous.back);
        return { front, back };
      });
    }, 110);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [
    sources.front,
    sources.back,
    geometry,
    material.useSourceColors,
    twoFace.enabled,
    twoFace.useDifferentBack,
    twoFace.mirror,
    twoFace.rotation,
    twoFace.material.useSourceColors,
  ]);

  useEffect(() => {
    return () => {
      disposeBuiltLogo(builtRef.current.front);
      disposeBuiltLogo(builtRef.current.back);
    };
  }, []);

  /* ---------------------------------------------------------------- */
  /* Textures                                                          */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    let cancelled = false;
    const loader = new THREE.TextureLoader();

    const load = async (url: string | null): Promise<THREE.Texture | null> => {
      if (!url) return null;
      try {
        const texture = await loader.loadAsync(url);
        if (cancelled) {
          texture.dispose();
          return null;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
        texture.anisotropy = 4;
        return texture;
      } catch (error) {
        console.warn('[3D Logo Studio] Could not load material texture', error);
        return null;
      }
    };

    Promise.all([load(material.mapDataUrl), load(twoFace.material.mapDataUrl)]).then(([front, back]) => {
      if (cancelled) {
        front?.dispose();
        back?.dispose();
        return;
      }
      setTextures({ front, back });
    });

    return () => {
      cancelled = true;
    };
  }, [material.mapDataUrl, twoFace.material.mapDataUrl]);

  useEffect(() => {
    return () => {
      textures.front?.dispose();
      textures.back?.dispose();
    };
  }, [textures]);

  useEffect(() => {
    if (textures.front) {
      textures.front.repeat.setScalar(Math.max(0.01, material.mapRepeat));
      textures.front.needsUpdate = true;
    }
    if (textures.back) {
      textures.back.repeat.setScalar(Math.max(0.01, twoFace.material.mapRepeat));
      textures.back.needsUpdate = true;
    }
    viewport.invalidate?.();
  }, [textures, material.mapRepeat, twoFace.material.mapRepeat]);

  /* ---------------------------------------------------------------- */
  /* Materials                                                         */
  /* ---------------------------------------------------------------- */

  const frontMaterials = useMemo<MaterialEntry[]>(() => {
    return built.front.parts.map((part) => {
      const color = material.useSourceColors ? part.color : material.color;
      const map = material.mapDataUrl ? textures.front : null;
      const entry: MaterialEntry = {
        settings: material,
        material: createThreeMaterial(material, {
          color,
          map,
          bump: geometry.relief > 0,
        }),
      };
      if (geometry.relief > 0) entry.material.bumpScale = 0.004 + geometry.relief * 0.03;
      return entry;
    });
  }, [built.front, material, textures.front, geometry.relief]);

  const backSettings = twoFace.material;
  const backMaterials = useMemo<MaterialEntry[]>(() => {
    return built.back.parts.map((part) => {
      const color = backSettings.useSourceColors ? part.color : backSettings.color;
      const map = backSettings.mapDataUrl ? textures.back : null;
      const entry: MaterialEntry = {
        settings: backSettings,
        material: createThreeMaterial(backSettings, {
          color,
          map,
          bump: geometry.relief > 0,
        }),
      };
      if (geometry.relief > 0) entry.material.bumpScale = 0.004 + geometry.relief * 0.03;
      return entry;
    });
  }, [built.back, backSettings, textures.back, geometry.relief]);

  const allMaterials = useMemo(
    () => [...frontMaterials, ...backMaterials],
    [frontMaterials, backMaterials],
  );

  useEffect(() => {
    return () => {
      for (const entry of allMaterials) entry.material.dispose();
    };
  }, [allMaterials]);

  const materialsRef = useRef<MaterialEntry[]>(allMaterials);
  materialsRef.current = allMaterials;

  /* ---------------------------------------------------------------- */
  /* Pose & viewport bridge                                            */
  /* ---------------------------------------------------------------- */

  const applyPose = (time: number) => {
    const group = groupRef.current;
    if (!group) return;
    const state = useStudio.getState();
    const current = state.project;
    const offsets = evaluateOffsets(current, time);
    const transform = current.transform;

    group.position.set(
      transform.position[0] + offsets.position[0],
      transform.position[1] + offsets.position[1],
      transform.position[2] + offsets.position[2],
    );
    group.rotation.set(
      degToRad(transform.rotation[0] + offsets.rotation[0]),
      degToRad(transform.rotation[1] + offsets.rotation[1]),
      degToRad(transform.rotation[2] + offsets.rotation[2]),
    );
    const scale = Math.max(0.0001, transform.scale * offsets.scale);
    group.scale.setScalar(scale);

    for (const entry of materialsRef.current) {
      updateThreeMaterial(entry.material, entry.settings, offsets.opacity);
    }
  };

  useEffect(() => {
    viewport.applyTime = applyPose;
  });

  useEffect(() => {
    const group = groupRef.current;
    viewport.logo = group;
    return () => {
      if (viewport.logo === group) viewport.logo = null;
    };
  }, []);

  useFrame(() => {
    applyPose(useStudio.getState().time);
  });

  return (
    <group ref={groupRef}>
      <group visible={visibility.front}>
        {built.front.parts.map((part, index) => (
          <mesh
            key={`front-${part.color}-${index}`}
            geometry={part.geometry}
            material={frontMaterials[index]?.material}
            castShadow
            receiveShadow
          />
        ))}
      </group>
      <group visible={twoFace.enabled && visibility.back}>
        {built.back.parts.map((part, index) => (
          <mesh
            key={`back-${part.color}-${index}`}
            geometry={part.geometry}
            material={backMaterials[index]?.material}
            castShadow
            receiveShadow
          />
        ))}
      </group>
    </group>
  );
}
