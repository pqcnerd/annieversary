// src/components/Canvas.tsx
// Finger-drawing canvas using react-native-svg

import React, {
  useRef,
  useState,
  useCallback,
  forwardRef,
  useImperativeHandle,
  useEffect,
} from "react";
import {
  View,
  StyleSheet,
  PanResponder,
  Dimensions,
  GestureResponderEvent,
} from "react-native";
import Svg, { Path, Rect } from "react-native-svg";
import ViewShot from "react-native-view-shot";

const { width: SCREEN_WIDTH } = Dimensions.get("window");
const CANVAS_SIZE = SCREEN_WIDTH - 48; // padding on each side

interface StrokePoint {
  x: number;
  y: number;
}

interface Stroke {
  points: StrokePoint[];
  color: string;
  width: number;
}

export interface CanvasRef {
  capture: () => Promise<string>;
  clear: () => void;
  undo: () => void;
  hasContent: () => boolean;
}

interface CanvasProps {
  brushColor: string;
  brushSize: number;
  backgroundColor: string;
}

const Canvas = forwardRef<CanvasRef, CanvasProps>(
  ({ brushColor, brushSize, backgroundColor }, ref) => {
    const [strokes, setStrokes] = useState<Stroke[]>([]);
    const [currentStroke, setCurrentStroke] = useState<Stroke | null>(null);
    const viewShotRef = useRef<ViewShot>(null);
    const brushColorRef = useRef(brushColor);
    const brushSizeRef = useRef(brushSize);

    // PanResponder is created once; keep latest brush values in refs.
    useEffect(() => {
      brushColorRef.current = brushColor;
      brushSizeRef.current = brushSize;
    }, [brushColor, brushSize]);

    // Convert touch coordinates to canvas-relative coordinates
    const getPoint = useCallback(
      (event: GestureResponderEvent): StrokePoint => {
        const { locationX, locationY } = event.nativeEvent;
        return {
          x: Math.max(0, Math.min(locationX, CANVAS_SIZE)),
          y: Math.max(0, Math.min(locationY, CANVAS_SIZE)),
        };
      },
      []
    );

    const panResponder = useRef(
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onPanResponderGrant: (event) => {
          const point = getPoint(event);
          setCurrentStroke({
            points: [point],
            color: brushColorRef.current,
            width: brushSizeRef.current,
          });
        },
        onPanResponderMove: (event) => {
          const point = getPoint(event);
          setCurrentStroke((prev) => {
            if (!prev) return null;
            return { ...prev, points: [...prev.points, point] };
          });
        },
        onPanResponderRelease: () => {
          setCurrentStroke((prev) => {
            if (prev && prev.points.length > 0) {
              setStrokes((s) => [...s, prev]);
            }
            return null;
          });
        },
      })
    ).current;

    // Build SVG path data from stroke points using quadratic curves for smoothness
    const buildPathData = useCallback((points: StrokePoint[]): string => {
      if (points.length === 0) return "";
      if (points.length === 1) {
        // Single dot
        return `M ${points[0].x} ${points[0].y} L ${points[0].x + 0.1} ${points[0].y + 0.1}`;
      }

      let d = `M ${points[0].x} ${points[0].y}`;

      if (points.length === 2) {
        d += ` L ${points[1].x} ${points[1].y}`;
        return d;
      }

      // Use quadratic bezier curves for smooth lines
      for (let i = 1; i < points.length - 1; i++) {
        const midX = (points[i].x + points[i + 1].x) / 2;
        const midY = (points[i].y + points[i + 1].y) / 2;
        d += ` Q ${points[i].x} ${points[i].y} ${midX} ${midY}`;
      }

      // Connect to the last point
      const last = points[points.length - 1];
      d += ` L ${last.x} ${last.y}`;

      return d;
    }, []);

    // Expose methods to parent
    useImperativeHandle(ref, () => ({
      capture: async (): Promise<string> => {
        if (!viewShotRef.current) throw new Error("ViewShot ref not ready");
        const uri = await (viewShotRef.current as any).capture();
        // Read the file and convert to base64
        const response = await fetch(uri);
        const blob = await response.blob();
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            const base64 = (reader.result as string).split(",")[1];
            resolve(base64);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      },
      clear: () => {
        setStrokes([]);
        setCurrentStroke(null);
      },
      undo: () => {
        setStrokes((prev) => prev.slice(0, -1));
      },
      hasContent: () => strokes.length > 0,
    }));

    return (
      <View style={styles.container}>
        <ViewShot
          ref={viewShotRef}
          options={{ format: "png", quality: 1.0 }}
          style={[styles.canvasWrapper, { backgroundColor }]}
        >
          <View {...panResponder.panHandlers} style={styles.touchLayer}>
            <Svg
              width={CANVAS_SIZE}
              height={CANVAS_SIZE}
              viewBox={`0 0 ${CANVAS_SIZE} ${CANVAS_SIZE}`}
            >
              <Rect
                x="0"
                y="0"
                width={CANVAS_SIZE}
                height={CANVAS_SIZE}
                fill={backgroundColor}
              />

              {/* Completed strokes */}
              {strokes.map((stroke, index) => (
                <Path
                  key={index}
                  d={buildPathData(stroke.points)}
                  stroke={stroke.color}
                  strokeWidth={stroke.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              ))}

              {/* Current stroke being drawn */}
              {currentStroke && (
                <Path
                  d={buildPathData(currentStroke.points)}
                  stroke={currentStroke.color}
                  strokeWidth={currentStroke.width}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              )}
            </Svg>
          </View>
        </ViewShot>
      </View>
    );
  }
);

const styles = StyleSheet.create({
  container: {
    alignItems: "center",
    justifyContent: "center",
  },
  canvasWrapper: {
    width: CANVAS_SIZE,
    height: CANVAS_SIZE,
    borderRadius: 20,
    overflow: "hidden",
    elevation: 8,
    shadowColor: "#E8587A",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
  },
  touchLayer: {
    width: CANVAS_SIZE,
    height: CANVAS_SIZE,
  },
});

export default Canvas;
