import type { OfflineCanvas, OfflineDraft } from "../offline-drafts";
import { useCanvasRoom } from "../use-canvas-room";

export function useDbmlRoom(canvas: OfflineCanvas, local?: OfflineDraft) {
  return useCanvasRoom(canvas, local, { trackDrag: true });
}
