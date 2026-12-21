import { useCallback, useEffect, useRef } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  Environment,
  GizmoHelper,
  GizmoViewport,
  Grid,
  Lightformer,
  OrbitControls,
} from '@react-three/drei';
import * as THREE from 'three';
import { useStudio } from '../../store/studioStore';
import type { Vec3 } from '../../types';
import { setViewFromPreset, viewport, type ViewPreset } from '../../lib/viewportBridge';
import { LogoObject } from './LogoObject';

/* ------------------------------------------------------------------ */
/* Camera                                                              */
/* ------------------------------------------------------------------ */

function CameraRig() {
  const camera = useThree((state) => state.camera) as THREE.PerspectiveCamera;
  const invalidate = useThree((state) => state.invalidate);
  const controlsRef = useRef<any>(null);
  const project = useStudio((state) => state.project);
  const cameraSettings = project.camera;

  const syncCamera = useCallback(() => {
    const controls = controlsRef.current;
    if (!controls) return;
    const nextPosition: [number, number, number] = [camera.position.x, camera.position.y, camera.position.z];
    const nextTarget: [number, number, number] = [controls.target.x, controls.target.y, controls.target.z];
    if (![...nextPosition, ...nextTarget].every(Number.isFinite)) return;
    useStudio.getState().update(
      'camera-view',
      (draft) => {
        draft.camera.position = nextPosition;
        draft.camera.target = nextTarget;
      },
      { record: false },
    );
  }, [camera]);

  useEffect(() => {
    const isVec3 = (value: unknown): value is Vec3 =>
      Array.isArray(value) && value.length === 3 && value.every((entry) => Number.isFinite(entry));
    const rawPosition = cameraSettings.position;
    const rawTarget = cameraSettings.target;
    const position: Vec3 =
      isVec3(rawPosition) && Math.hypot(rawPosition[0], rawPosition[1], rawPosition[2]) > 0.05
        ? rawPosition
        : [3.1, 2.1, 3.5];
    const target: Vec3 = isVec3(rawTarget) ? rawTarget : [0, 0, 0];
    const fov = Number.isFinite(cameraSettings.fov) ? cameraSettings.fov : 35;

    camera.position.set(...position);
    camera.up.set(0, 1, 0);
    camera.fov = fov;
    camera.updateProjectionMatrix();
    const controls = controlsRef.current;
    if (controls) {
      // OrbitControls keeps its damping deltas internally; if a pointer event ever
      // produces NaN (e.g. while the canvas is zero-sized), reset them so the view
      // never gets stuck on a black screen.
      const brokenVector = (vector: unknown) =>
        !vector ||
        !Number.isFinite((vector as { x: number }).x) ||
        !Number.isFinite((vector as { y: number }).y) ||
        !Number.isFinite((vector as { z: number }).z);
      if (
        brokenVector(controls._sphericalDelta) ||
        brokenVector(controls._panOffset) ||
        !Number.isFinite(controls._scale)
      ) {
        controls._sphericalDelta?.set(0, 0, 0);
        controls._panOffset?.set(0, 0, 0);
        controls._scale = 1;
      }
      controls.target.set(...target);
      controls.update();
    }
    camera.lookAt(...target);
    invalidate();
  }, [camera, cameraSettings, invalidate]);

  useEffect(() => {
    viewport.camera = camera;
    viewport.controls = controlsRef.current;
    const setView = (view: ViewPreset) => {
      setViewFromPreset(view, camera, controlsRef.current);
      syncCamera();
      invalidate();
    };
    viewport.setView = setView;
    viewport.resetView = () => {
      const controls = controlsRef.current;
      if (controls) {
        controls._sphericalDelta?.set(0, 0, 0);
        controls._panOffset?.set(0, 0, 0);
        controls._scale = 1;
      }
      camera.position.set(3.1, 2.1, 3.5);
      camera.up.set(0, 1, 0);
      camera.fov = 35;
      camera.updateProjectionMatrix();
      if (controls) {
        controls.target.set(0, 0, 0);
        controls.update();
      }
      camera.lookAt(0, 0, 0);
      syncCamera();
      invalidate();
    };
    return () => {
      if (viewport.setView === setView) viewport.setView = null;
      viewport.resetView = null;
      viewport.controls = null;
      if (viewport.camera === camera) viewport.camera = null;
    };
  }, [camera, invalidate, syncCamera]);

  return (
    <OrbitControls
      ref={controlsRef}
      makeDefault
      enableDamping
      dampingFactor={0.09}
      minDistance={1.15}
      maxDistance={16}
      minPolarAngle={0.02}
      maxPolarAngle={Math.PI - 0.02}
      target={cameraSettings.target}
      onEnd={syncCamera}
    />
  );
}

/* ------------------------------------------------------------------ */
/* Background                                                          */
/* ------------------------------------------------------------------ */

function SceneBackground() {
  const background = useStudio((state) => state.project.lighting.background);
  const scene = useThree((state) => state.scene);
  const gl = useThree((state) => state.gl);
  const invalidate = useThree((state) => state.invalidate);

  useEffect(() => {
    let cancelled = false;
    let texture: THREE.Texture | null = null;

    if (background.mode === 'transparent') {
      scene.background = null;
      gl.setClearAlpha(0);
      invalidate();
    } else if (background.mode === 'image' && background.imageDataUrl) {
      new THREE.TextureLoader()
        .loadAsync(background.imageDataUrl)
        .then((loaded) => {
          if (cancelled) {
            loaded.dispose();
            return;
          }
          loaded.colorSpace = THREE.SRGBColorSpace;
          texture = loaded;
          scene.background = loaded;
          gl.setClearAlpha(1);
          invalidate();
        })
        .catch(() => {
          scene.background = new THREE.Color(background.color);
          invalidate();
        });
    } else {
      scene.background = new THREE.Color(background.color);
      gl.setClearAlpha(1);
      invalidate();
    }

    return () => {
      cancelled = true;
      if (scene.background === texture) scene.background = null;
      texture?.dispose();
    };
  }, [background.mode, background.color, background.imageDataUrl, scene, gl, invalidate]);

  return null;
}

/* ------------------------------------------------------------------ */
/* Environment & lights                                                */
/* ------------------------------------------------------------------ */

function SceneEnvironment() {
  const lighting = useStudio((state) => state.project.lighting);
  const exporting = useStudio((state) => state.exporting);

  return (
    <>
      <ambientLight intensity={lighting.ambient * 0.55} />
      <directionalLight
        position={[4.5, 5.5, 5]}
        intensity={lighting.key}
        color="#fff4e2"
        castShadow
        shadow-mapSize={[1024, 1024]}
        shadow-camera-left={-4}
        shadow-camera-right={4}
        shadow-camera-top={4}
        shadow-camera-bottom={-4}
        shadow-camera-near={0.5}
        shadow-camera-far={20}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
      />
      <directionalLight position={[-5, 2.5, -4]} intensity={lighting.rim} color="#b9cdff" />
      <pointLight position={[0, -2.4, 3.2]} intensity={lighting.ambient * 1.4} color="#ffffff" />
      <Environment resolution={256} frames={1} environmentIntensity={lighting.envIntensity} background={false}>
        <color attach="background" args={['#0a0c10']} />
        <Lightformer
          form="rect"
          intensity={2.4}
          color="#ffffff"
          position={[0, 5, -6]}
          scale={[12, 6, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.5}
          color="#e8eeff"
          position={[-6, 1.5, 2]}
          rotation={[0, Math.PI / 2, 0]}
          scale={[8, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={1.8}
          color="#ffe1b0"
          position={[6, 0.5, 3]}
          rotation={[0, -Math.PI / 2, 0]}
          scale={[8, 4, 1]}
        />
        <Lightformer
          form="ring"
          intensity={1.2}
          color="#ffffff"
          position={[0, 6, 2]}
          scale={[4, 4, 1]}
        />
        <Lightformer
          form="rect"
          intensity={0.55}
          color="#8fa8d8"
          position={[0, -4, -5]}
          scale={[10, 3, 1]}
        />
      </Environment>
      <mesh
        position={[0, -1.43, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        receiveShadow
        visible={lighting.shadows && !exporting}
      >
        <planeGeometry args={[16, 16]} />
        <shadowMaterial transparent opacity={0.42} color="#000000" />
      </mesh>
      {lighting.grid && !exporting && (
        <Grid
          position={[0, -1.42, 0]}
          args={[24, 24]}
          cellSize={0.25}
          cellThickness={0.55}
          cellColor="#20242c"
          sectionSize={1}
          sectionThickness={1}
          sectionColor="#2d333e"
          fadeDistance={11}
          fadeStrength={1.7}
          infiniteGrid
        />
      )}
    </>
  );
}

/* ------------------------------------------------------------------ */
/* Playback & render invalidation                                      */
/* ------------------------------------------------------------------ */

function PlaybackDriver() {
  useFrame((_, delta) => {
    const state = useStudio.getState();
    if (!state.playing) return;
    const { duration, speed, loop } = state.project.animation;
    const step = Math.min(0.1, delta) * speed;
    let next = state.time + step;
    if (next >= duration) {
      if (loop && duration > 0.05) {
        next = next % duration;
      } else {
        state.setTime(duration);
        state.pause();
        return;
      }
    }
    state.setTime(next);
  });
  return null;
}

function StoreInvalidator() {
  const invalidate = useThree((state) => state.invalidate);
  useEffect(() => {
    return useStudio.subscribe((state, previous) => {
      if (
        state.project !== previous.project ||
        state.time !== previous.time ||
        state.exporting !== previous.exporting ||
        state.previewQuality !== previous.previewQuality
      ) {
        invalidate();
      }
    });
  }, [invalidate]);
  return null;
}

/* ------------------------------------------------------------------ */
/* Scene                                                               */
/* ------------------------------------------------------------------ */

export function Scene() {
  const playing = useStudio((state) => state.playing);
  const exporting = useStudio((state) => state.exporting);
  const previewQuality = useStudio((state) => state.previewQuality);

  return (
    <Canvas
      shadows
      dpr={Math.min(2, Math.max(0.75, previewQuality))}
      frameloop={playing && !exporting ? 'always' : 'demand'}
      camera={{ fov: 35, position: [3.1, 2.1, 3.5], near: 0.05, far: 200 }}
      gl={{
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      }}
      onCreated={({ gl, scene, camera, invalidate }) => {
        gl.toneMapping = THREE.ACESFilmicToneMapping;
        gl.toneMappingExposure = 1.05;
        gl.outputColorSpace = THREE.SRGBColorSpace;
        gl.shadowMap.type = THREE.PCFSoftShadowMap;
        gl.setClearAlpha(0);
        viewport.gl = gl;
        viewport.scene = scene;
        viewport.camera = camera as THREE.PerspectiveCamera;
        viewport.canvas = gl.domElement;
        viewport.invalidate = invalidate;
        invalidate();
      }}
    >
      <SceneBackground />
      <SceneEnvironment />
      <CameraRig />
      <LogoObject />
      <PlaybackDriver />
      <StoreInvalidator />
      {!exporting && (
        <GizmoHelper alignment="bottom-right" margin={[74, 78]}>
          <GizmoViewport
            axisColors={['#d96b62', '#6fbf8f', '#5b8de2']}
            labelColor="#e8eaef"
            scale={0.72}
          />
        </GizmoHelper>
      )}
    </Canvas>
  );
}
