import { useEffect, useRef } from "react";
import type { Cabinet, PanelItem, Settings } from "../types";
import { CabinetViewer } from "../three/scene";
import { useDebounced } from "../lib/useDebounced";
import * as THREE from "three";

export function ThreeCanvas({
  cabinets,
  settings,
  spacing = 0,
  showDims = true,
  doorsOpen = false,
  drawersOpen = false,
  exploded = false,
  followLayout = false,
  panels = [],
  quality = "default",
  onReady,
  onCabinetClick,
  className,
}: {
  cabinets: Cabinet[];
  settings: Settings;
  spacing?: number;
  showDims?: boolean;
  doorsOpen?: boolean;
  drawersOpen?: boolean;
  /** slide every part out of its seat (true) / back in (false) */
  exploded?: boolean;
  followLayout?: boolean;
  panels?: PanelItem[];
  quality?: "default" | "light";
  onReady?: (v: CabinetViewer) => void;
  onCabinetClick?: (cab: Cabinet | null) => void;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const viewerRef = useRef<CabinetViewer | null>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;
  const clickRef = useRef(onCabinetClick);
  clickRef.current = onCabinetClick;
  const explodedRef = useRef(exploded);
  explodedRef.current = exploded;

  useEffect(() => {
    if (!ref.current) return;
    const v = new CabinetViewer(ref.current, quality);
    viewerRef.current = v;
    readyRef.current?.(v);
    return () => {
      v.dispose();
      viewerRef.current = null;
    };
  }, [quality]);

  // raycasting: detect which cabinet was clicked
  const raycaster = useRef(new THREE.Raycaster());
  const mouse = useRef(new THREE.Vector2());
  const onClick = (e: React.MouseEvent) => {
    const viewer = viewerRef.current;
    if (!viewer || !clickRef.current || !ref.current) return;
    const rect = ref.current.getBoundingClientRect();
    mouse.current.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.current.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.current.setFromCamera(mouse.current, viewer.camera as THREE.Camera);
    const hits = raycaster.current.intersectObjects(viewer.scene.children, true);
    let found: Cabinet | null = null;
    for (const h of hits) {
      let obj: THREE.Object3D | null = h.object;
      while (obj) {
        if (obj.userData?.cabId && obj.userData?.cab) { found = obj.userData.cab as Cabinet; break; }
        obj = obj.parent;
      }
      if (found) break;
    }
    clickRef.current(found);
  };

  // rebuilding the scene is expensive — wait for typing/dragging to settle
  const dCabinets = useDebounced(cabinets, 80);
  const dSettings = useDebounced(settings, 80);
  const dSpacing = useDebounced(spacing, 80);
  const dFollow = useDebounced(followLayout, 80);
  const dPanels = useDebounced(panels, 80);

  useEffect(() => {
    const v = viewerRef.current;
    if (!v) return;
    v.setData(dCabinets, dSettings, { spacing: dSpacing, showDims, followLayout: dFollow, panels: dPanels });
    // setData rebuilt the meshes — re-apply the current explode state
    v.setExploded(explodedRef.current ? 1 : 0);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dCabinets, dSettings, dSpacing, dFollow, dPanels]);

  useEffect(() => {
    viewerRef.current?.setShowDims(showDims);
  }, [showDims]);

  useEffect(() => {
    viewerRef.current?.setDoorsOpen(doorsOpen);
  }, [doorsOpen]);

  useEffect(() => {
    viewerRef.current?.setDrawersOpen(drawersOpen);
  }, [drawersOpen]);

  useEffect(() => {
    viewerRef.current?.setExploded(exploded ? 1 : 0);
  }, [exploded]);

  const sceneLabel = cabinets.length
    ? `3D preview showing ${cabinets.length} cabinet${cabinets.length === 1 ? "" : "s"}${panels.length ? ` and ${panels.length} raw panel${panels.length === 1 ? "" : "s"}` : ""}. Use the camera controls to change the view.${onCabinetClick ? " Click a cabinet to select it." : ""}`
    : panels.length
      ? `3D preview showing ${panels.length} raw panel${panels.length === 1 ? "" : "s"}.`
      : "Empty 3D cabinet preview.";
  return (
    <div
      ref={ref}
      role="img"
      aria-label={sceneLabel}
      className={className}
      style={{ cursor: onCabinetClick ? "pointer" : "default" }}
      onClick={onCabinetClick ? onClick : undefined}
    />
  );
}

export function getViewer(ref: React.RefObject<CabinetViewer | null>) {
  return ref.current;
}
