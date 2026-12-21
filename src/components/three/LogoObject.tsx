import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import type { MaterialSettings, TextMaterials } from '../../types';
import { useStudio } from '../../store/studioStore';
import {
  buildBackGeometry,
  buildFrontGeometry,
  disposeBuiltLogo,
  type BuiltLogo,
  type GeometryLayer,
} from '../../lib/geometry';
import { buildTextGeometry } from '../../lib/textGeometry';
import { loadTextFont } from '../../lib/fonts';
import { createFaceMaterial, createThreeMaterial, updateThreeMaterial } from '../../lib/threeMaterial';
import { evaluateOffsets } from '../../lib/animations';
import { viewport } from '../../lib/viewportBridge';
import { degToRad } from '../../lib/utils';

const EMPTY_LOGO: BuiltLogo = { parts: [], triangles: 0, vertices: 0 };

interface MaterialEntry {
  material: THREE.Material;
  settings: MaterialSettings;
  keepTransparent?: boolean;
}

interface BuiltState {
  front: BuiltLogo;
  back: BuiltLogo;
}

interface TextureState {
  faceFront: THREE.Texture | null;
  faceBack: THREE.Texture | null;
  sideFront: THREE.Texture | null;
  sideBack: THREE.Texture | null;
}

const EMPTY_TEXTURES: TextureState = {
  faceFront: null,
  faceBack: null,
  sideFront: null,
  sideBack: null,
};

interface TextTextureState {
  front: THREE.Texture | null;
  bevel: THREE.Texture | null;
  side: THREE.Texture | null;
  back: THREE.Texture | null;
}

const EMPTY_TEXT_TEXTURES: TextTextureState = {
  front: null,
  bevel: null,
  side: null,
  back: null,
};

function disposeTextTextures(textures: TextTextureState) {
  textures.front?.dispose();
  textures.bevel?.dispose();
  textures.side?.dispose();
  textures.back?.dispose();
}

function sourceHasAlpha(source: { kind: string; mime: string } | null): boolean {
  if (!source) return false;
  if (source.kind === 'svg') return true;
  const mime = source.mime.toLowerCase();
  return mime !== 'image/jpeg' && mime !== 'image/jpg';
}

function renderParts(
  logo: BuiltLogo,
  faceMaterial: THREE.Material,
  sideMaterials: MaterialEntry[],
): { part: BuiltLogo['parts'][number]; material: THREE.Material }[] {
  let sideIndex = 0;
  return logo.parts.map((part) => ({
    part,
    material:
      part.layer === 'face'
        ? faceMaterial
        : sideMaterials[sideIndex++]?.material ?? faceMaterial,
  }));
}

/**
 * Builds the real extruded logo or 3D text geometry, owns its materials and
 * applies the keyframed pose. Geometry is rebuilt on a short debounce so
 * dragging sliders stays responsive; materials are rebuilt separately so
 * colour tweaks do not pay the tessellation cost.
 */
export function LogoObject() {
  const project = useStudio((state) => state.project);
  const { sources, geometry, material, twoFace, text, textMaterials, visibility } = project;
  const backSource = twoFace.useDifferentBack && sources.back ? sources.back : sources.front;

  const groupRef = useRef<THREE.Group>(null);
  const [built, setBuilt] = useState<BuiltState>({ front: EMPTY_LOGO, back: EMPTY_LOGO });
  const builtRef = useRef(built);
  builtRef.current = built;

  const [textBuilt, setTextBuilt] = useState<BuiltLogo>(EMPTY_LOGO);
  const textBuiltRef = useRef(textBuilt);
  textBuiltRef.current = textBuilt;

  const [textures, setTextures] = useState<TextureState>(EMPTY_TEXTURES);
  const [textTextures, setTextTextures] = useState<TextTextureState>(EMPTY_TEXT_TEXTURES);

  /* ---------------------------------------------------------------- */
  /* Logo geometry                                                     */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (text.enabled) {
      setBuilt((previous) => {
        if (!previous.front.parts.length && !previous.back.parts.length) return previous;
        disposeBuiltLogo(previous.front);
        disposeBuiltLogo(previous.back);
        return { front: EMPTY_LOGO, back: EMPTY_LOGO };
      });
      return;
    }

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
    text.enabled,
  ]);

  /* ---------------------------------------------------------------- */
  /* Text geometry                                                     */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!text.enabled) {
      setTextBuilt((previous) => {
        if (!previous.parts.length) return previous;
        disposeBuiltLogo(previous);
        return EMPTY_LOGO;
      });
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(() => {
      void (async () => {
        let built: BuiltLogo | null = null;
        try {
          const font = await loadTextFont(text.fontId, text.customFont);
          if (cancelled) return;
          built = buildTextGeometry(text, geometry, font);
        } catch (error) {
          console.warn('[3D Logo Studio] No se pudo cargar la fuente del texto', error);
          try {
            const fallback = await loadTextFont('anton', null);
            if (cancelled) return;
            built = buildTextGeometry(text, geometry, fallback);
          } catch (fallbackError) {
            console.warn('[3D Logo Studio] No se pudo construir el texto', fallbackError);
            return;
          }
        }
        if (!built) return;
        if (cancelled) {
          disposeBuiltLogo(built);
          return;
        }
        setTextBuilt((previous) => {
          disposeBuiltLogo(previous);
          return built;
        });
      })();
    }, 110);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [text, geometry]);

  useEffect(() => {
    return () => {
      disposeBuiltLogo(builtRef.current.front);
      disposeBuiltLogo(builtRef.current.back);
      disposeBuiltLogo(textBuiltRef.current);
    };
  }, []);

  /* ---------------------------------------------------------------- */
  /* Logo textures                                                     */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (text.enabled) {
      setTextures(EMPTY_TEXTURES);
      return;
    }
    let cancelled = false;
    const loader = new THREE.TextureLoader();

    const load = async (url: string | null, kind: 'face' | 'side'): Promise<THREE.Texture | null> => {
      if (!url) return null;
      try {
        const texture = await loader.loadAsync(url);
        if (cancelled) {
          texture.dispose();
          return null;
        }
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        if (kind === 'face') {
          texture.wrapS = THREE.ClampToEdgeWrapping;
          texture.wrapT = THREE.ClampToEdgeWrapping;
        } else {
          texture.wrapS = THREE.RepeatWrapping;
          texture.wrapT = THREE.RepeatWrapping;
        }
        return texture;
      } catch (error) {
        console.warn('[3D Logo Studio] Could not load logo texture', error);
        return null;
      }
    };

    Promise.all([
      load(sources.front?.dataUrl ?? null, 'face'),
      load(backSource?.dataUrl ?? null, 'face'),
      load(material.mapDataUrl, 'side'),
      load(twoFace.material.mapDataUrl, 'side'),
    ]).then(([faceFront, faceBack, sideFront, sideBack]) => {
      if (cancelled) {
        faceFront?.dispose();
        faceBack?.dispose();
        sideFront?.dispose();
        sideBack?.dispose();
        return;
      }
      setTextures({ faceFront, faceBack, sideFront, sideBack });
    });

    return () => {
      cancelled = true;
    };
  }, [
    sources.front?.dataUrl,
    backSource?.dataUrl,
    material.mapDataUrl,
    twoFace.material.mapDataUrl,
    text.enabled,
  ]);

  useEffect(() => {
    return () => {
      textures.faceFront?.dispose();
      textures.faceBack?.dispose();
      textures.sideFront?.dispose();
      textures.sideBack?.dispose();
    };
  }, [textures]);

  useEffect(() => {
    if (textures.sideFront) {
      textures.sideFront.repeat.setScalar(Math.max(0.01, material.mapRepeat));
      textures.sideFront.needsUpdate = true;
    }
    if (textures.sideBack) {
      textures.sideBack.repeat.setScalar(Math.max(0.01, twoFace.material.mapRepeat));
      textures.sideBack.needsUpdate = true;
    }
    viewport.invalidate?.();
  }, [textures, material.mapRepeat, twoFace.material.mapRepeat]);

  /* ---------------------------------------------------------------- */
  /* Text textures                                                     */
  /* ---------------------------------------------------------------- */

  useEffect(() => {
    if (!text.enabled) {
      setTextTextures(EMPTY_TEXT_TEXTURES);
      return;
    }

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
        texture.anisotropy = 8;
        return texture;
      } catch (error) {
        console.warn('[3D Logo Studio] No se pudo cargar la textura del texto', error);
        return null;
      }
    };

    Promise.all([
      load(textMaterials.front.mapDataUrl),
      load(textMaterials.bevel.mapDataUrl),
      load(textMaterials.side.mapDataUrl),
      load(textMaterials.back.mapDataUrl),
    ]).then(([front, bevel, side, back]) => {
      if (cancelled) {
        front?.dispose();
        bevel?.dispose();
        side?.dispose();
        back?.dispose();
        return;
      }
      setTextTextures({ front, bevel, side, back });
    });

    return () => {
      cancelled = true;
    };
  }, [
    text.enabled,
    textMaterials.front.mapDataUrl,
    textMaterials.bevel.mapDataUrl,
    textMaterials.side.mapDataUrl,
    textMaterials.back.mapDataUrl,
  ]);

  useEffect(() => {
    return () => disposeTextTextures(textTextures);
  }, [textTextures]);

  useEffect(() => {
    const setRepeat = (texture: THREE.Texture | null, repeat: number) => {
      if (!texture) return;
      texture.repeat.setScalar(Math.max(0.01, repeat));
      texture.needsUpdate = true;
    };
    setRepeat(textTextures.front, textMaterials.front.mapRepeat);
    setRepeat(textTextures.bevel, textMaterials.bevel.mapRepeat);
    setRepeat(textTextures.side, textMaterials.side.mapRepeat);
    setRepeat(textTextures.back, textMaterials.back.mapRepeat);
    viewport.invalidate?.();
  }, [textTextures, textMaterials]);

  /* ---------------------------------------------------------------- */
  /* Logo materials                                                    */
  /* ---------------------------------------------------------------- */

  const backSettings = twoFace.material;
  const frontAlpha = sourceHasAlpha(sources.front);
  const backAlpha = sourceHasAlpha(backSource);

  const materialSet = useMemo(() => {
    const frontFace = createFaceMaterial(textures.faceFront, {
      opacity: material.opacity,
      transparent: frontAlpha,
      name: 'logo-face-front',
    });
    const backFace = createFaceMaterial(textures.faceBack, {
      opacity: backSettings.opacity,
      transparent: backAlpha,
      name: 'logo-face-back',
    });

    const makeSide = (
      settings: MaterialSettings,
      color: string,
      map: THREE.Texture | null,
    ): MaterialEntry => {
      const instance = createThreeMaterial(settings, {
        color,
        map,
        bump: geometry.relief > 0,
      });
      if (geometry.relief > 0) instance.bumpScale = 0.004 + geometry.relief * 0.03;
      return { settings, material: instance };
    };

    const frontSides: MaterialEntry[] = [];
    const backSides: MaterialEntry[] = [];
    for (const part of built.front.parts) {
      if (part.layer !== 'side') continue;
      const color = material.useSourceColors ? part.color : material.color;
      frontSides.push(makeSide(material, color, material.mapDataUrl ? textures.sideFront : null));
    }
    for (const part of built.back.parts) {
      if (part.layer !== 'side') continue;
      const color = backSettings.useSourceColors ? part.color : backSettings.color;
      backSides.push(makeSide(backSettings, color, backSettings.mapDataUrl ? textures.sideBack : null));
    }

    const entries: MaterialEntry[] = [
      { material: frontFace, settings: material, keepTransparent: frontAlpha },
      { material: backFace, settings: backSettings, keepTransparent: backAlpha },
      ...frontSides,
      ...backSides,
    ];

    return {
      frontFace,
      backFace,
      entries,
      frontRender: renderParts(built.front, frontFace, frontSides),
      backRender: renderParts(built.back, backFace, backSides),
    };
  }, [built, material, backSettings, textures, geometry.relief, frontAlpha, backAlpha]);

  useEffect(() => {
    return () => {
      for (const entry of materialSet.entries) entry.material.dispose();
    };
  }, [materialSet]);

  /* ---------------------------------------------------------------- */
  /* Text materials                                                    */
  /* ---------------------------------------------------------------- */

  const textMaterialSet = useMemo(() => {
    const make = (
      settings: MaterialSettings,
      map: THREE.Texture | null,
      name: string,
    ): MaterialEntry => {
      const instance = createThreeMaterial(settings, {
        color: settings.color,
        map,
        bump: geometry.relief > 0,
      });
      if (geometry.relief > 0) instance.bumpScale = 0.004 + geometry.relief * 0.03;
      instance.name = `text-${name}`;
      return { settings, material: instance };
    };

    const entries: MaterialEntry[] = [];
    const byLayer = new Map<GeometryLayer, THREE.Material>();
    const add = (
      layer: GeometryLayer,
      settings: MaterialSettings,
      map: THREE.Texture | null,
      name: string,
    ) => {
      const entry = make(settings, map, name);
      entries.push(entry);
      byLayer.set(layer, entry.material);
    };

    add('face', textMaterials.front, textTextures.front, 'front');
    add('backFace', textMaterials.back, textTextures.back, 'back');
    add('bevel', textMaterials.bevel, textTextures.bevel, 'bevel');
    add('side', textMaterials.side, textTextures.side, 'side');

    const fallbackMaterial = entries[0].material;
    const frontRender = textBuilt.parts
      .filter((part) => part.layer !== 'backFace')
      .map((part) => ({ part, material: byLayer.get(part.layer) ?? fallbackMaterial }));
    const backRender = textBuilt.parts
      .filter((part) => part.layer === 'backFace')
      .map((part) => ({ part, material: byLayer.get('backFace') ?? fallbackMaterial }));

    return { entries, frontRender, backRender };
  }, [textBuilt, textMaterials, textTextures, geometry.relief]);

  useEffect(() => {
    return () => {
      for (const entry of textMaterialSet.entries) entry.material.dispose();
    };
  }, [textMaterialSet]);

  const activeEntries = text.enabled ? textMaterialSet.entries : materialSet.entries;
  const materialsRef = useRef<MaterialEntry[]>(activeEntries);
  materialsRef.current = activeEntries;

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
      updateThreeMaterial(entry.material, entry.settings, offsets.opacity, entry.keepTransparent);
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
      {text.enabled ? (
        <>
          <group visible={visibility.front}>
            {textMaterialSet.frontRender.map(({ part, material: meshMaterial }, index) => (
              <mesh
                key={`text-${part.layer}-${index}`}
                geometry={part.geometry}
                material={meshMaterial}
                castShadow
                receiveShadow
              />
            ))}
          </group>
          <group visible={visibility.back}>
            {textMaterialSet.backRender.map(({ part, material: meshMaterial }, index) => (
              <mesh
                key={`text-back-${part.layer}-${index}`}
                geometry={part.geometry}
                material={meshMaterial}
                castShadow
                receiveShadow
              />
            ))}
          </group>
        </>
      ) : (
        <>
          <group visible={visibility.front}>
            {materialSet.frontRender.map(({ part, material: meshMaterial }, index) => (
              <mesh
                key={`front-${part.layer}-${index}`}
                geometry={part.geometry}
                material={meshMaterial}
                castShadow
                receiveShadow
              />
            ))}
          </group>
          <group visible={twoFace.enabled && visibility.back}>
            {materialSet.backRender.map(({ part, material: meshMaterial }, index) => (
              <mesh
                key={`back-${part.layer}-${index}`}
                geometry={part.geometry}
                material={meshMaterial}
                castShadow
                receiveShadow
              />
            ))}
          </group>
        </>
      )}
    </group>
  );
}
