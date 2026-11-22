"use client";

import { Canvas, createPortal, useFrame, useThree } from "@react-three/fiber";
import type { MotionValue } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Color, HalfFloatType, LinearFilter, MeshBasicMaterial, NoToneMapping,
  OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial, SRGBColorSpace,
  TextureLoader, Vector2, WebGLRenderTarget,
} from "three";
import type { Texture } from "three";
import { fragmentShader, vertexShader } from "./flare-shader";
import { fitImage, FLARE, GRID, gridPosition, sampleRoute, viewSize } from "./model";
import type { GridImage } from "./model";

interface SceneProps {
  images: GridImage[];
  progress: MotionValue<number>;
  active: boolean;
  onReady: (loaded: boolean) => void;
  onError: () => void;
}

const OVERSCAN = 1.35;

function Composition({ images, textures, progress, onReady }: SceneProps & { textures: Texture[] }) {
  const { gl, size, viewport, invalidate } = useThree();
  const view = viewSize(size.width, size.height);
  const resources = useMemo(() => {
    const scene = new Scene();
    scene.background = new Color("black");
    const camera = new OrthographicCamera(-1, 1, 1, -1, 0.1, 10);
    camera.position.z = 5;
    const target = new WebGLRenderTarget(1, 1, {
      type: HalfFloatType,
      minFilter: LinearFilter,
      magFilter: LinearFilter,
      depthBuffer: false,
      stencilBuffer: false,
    });
    const geometry = new PlaneGeometry(1, 1);
    const screenGeometry = new PlaneGeometry(2, 2);
    const materials = textures.map((map) => new MeshBasicMaterial({ map, toneMapped: false }));
    const flare = new ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        uScene: { value: target.texture },
        uViewSize: { value: new Vector2() },
        uVelocity: { value: new Vector2() },
        uStrength: { value: 0 },
        uAmount: { value: FLARE.amount },
        uReach: { value: FLARE.reach },
        uSmear: { value: FLARE.smear },
        uSplit: { value: FLARE.split },
        uOverscan: { value: OVERSCAN },
      },
    });
    return { scene, camera, target, geometry, screenGeometry, materials, flare };
  }, [textures]);
  const resourcesRef = useRef(resources);

  useEffect(() => {
    resourcesRef.current = resources;
    const { camera, target, flare } = resourcesRef.current;
    camera.left = -view.width * OVERSCAN / 2;
    camera.right = view.width * OVERSCAN / 2;
    camera.top = view.height * OVERSCAN / 2;
    camera.bottom = -view.height * OVERSCAN / 2;
    camera.updateProjectionMatrix();
    target.setSize(
      Math.round(size.width * viewport.dpr * OVERSCAN),
      Math.round(size.height * viewport.dpr * OVERSCAN),
    );
    flare.uniforms.uViewSize.value.set(view.width, view.height);
    invalidate();
  }, [invalidate, resources, size.width, size.height, viewport.dpr, view.width, view.height]);

  useEffect(() => {
    onReady(true);
    return () => {
      onReady(false);
      resources.target.dispose();
      resources.geometry.dispose();
      resources.screenGeometry.dispose();
      resources.flare.dispose();
      resources.materials.forEach((material) => material.dispose());
    };
  }, [onReady, resources]);

  useFrame((state) => {
    const frame = sampleRoute(progress.get());
    const current = resourcesRef.current;
    current.camera.position.set(frame.x, frame.y, 5);
    current.flare.uniforms.uVelocity.value.set(-frame.vx, -frame.vy);
    current.flare.uniforms.uStrength.value = frame.strength;
    const previousTarget = gl.getRenderTarget();
    gl.setRenderTarget(current.target);
    gl.clear();
    gl.render(current.scene, current.camera);
    gl.setRenderTarget(previousTarget);
    gl.render(state.scene, state.camera);
  }, 1);

  return (
    <>
      {createPortal(
        <group dispose={null}>
          {Array.from({ length: GRID.rows * GRID.columns }, (_, index) => {
            const imageIndex = index % images.length;
            const point = gridPosition(index % GRID.columns + 1, Math.floor(index / GRID.columns) + 1);
            return (
              <mesh
                key={index}
                geometry={resources.geometry}
                material={resources.materials[imageIndex]}
                position={[point.x, point.y, 0]}
                scale={fitImage(images[imageIndex])}
              />
            );
          })}
        </group>,
        resources.scene,
      )}
      <mesh geometry={resources.screenGeometry} material={resources.flare} frustumCulled={false} dispose={null} />
    </>
  );
}

function LoadedGrid(props: SceneProps) {
  const { images, onError } = props;
  const { gl } = useThree();
  const [textures, setTextures] = useState<Texture[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const loaded: Texture[] = [];
    const loader = new TextureLoader();
    Promise.all(images.map(async (image) => {
      const texture = await loader.loadAsync(image.src);
      texture.colorSpace = SRGBColorSpace;
      if (cancelled) texture.dispose();
      else loaded.push(texture);
      return texture;
    })).then((result) => {
      if (!cancelled) setTextures(result);
    }).catch(() => {
      if (!cancelled) onError();
    });
    return () => {
      cancelled = true;
      loaded.forEach((texture) => texture.dispose());
    };
  }, [images, onError]);

  useEffect(() => {
    const canvas = gl.domElement;
    const onContextLost = (event: Event) => {
      event.preventDefault();
      onError();
    };
    canvas.addEventListener("webglcontextlost", onContextLost);
    return () => canvas.removeEventListener("webglcontextlost", onContextLost);
  }, [gl, onError]);

  return textures ? <Composition {...props} textures={textures} /> : null;
}

export default function GridFlareScene(props: SceneProps) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      frameloop={props.active ? "always" : "demand"}
      gl={{ antialias: false, alpha: false, toneMapping: NoToneMapping, powerPreference: "high-performance" }}
      fallback={null}
    >
      <LoadedGrid {...props} />
    </Canvas>
  );
}
