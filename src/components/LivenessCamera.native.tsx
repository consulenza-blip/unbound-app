import React, { useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { Camera, type Face } from 'react-native-vision-camera-face-detector';
import type { FaceLike } from '../lib/liveness';

/**
 * Fotocamera frontale con il riconoscimento del volto fatto sul telefono (Google ML Kit).
 * Passa alla schermata solo angoli e probabilità: le immagini non vengono salvate né inviate.
 * Funziona nell'app installata (APK o build), non in Expo Go.
 */
export default function LivenessCamera({ active, onFaces, onError }: {
  active: boolean;
  onFaces: (faces: FaceLike[]) => void;
  onError: (message: string) => void;
}) {
  const handleFaces = useCallback(
    (faces: Face[]) => {
      // I volti sono oggetti nativi: si copiano solo i valori che servono
      onFaces(
        faces.map((f) => ({
          yawAngle: f.yawAngle,
          pitchAngle: f.pitchAngle,
          smilingProbability: f.smilingProbability,
          leftEyeOpenProbability: f.leftEyeOpenProbability,
          rightEyeOpenProbability: f.rightEyeOpenProbability,
          trackingId: f.trackingId,
          bounds: { width: f.bounds.width, height: f.bounds.height },
          frameWidth: f.frameWidth,
          frameHeight: f.frameHeight,
        })),
      );
    },
    [onFaces],
  );

  return (
    <Camera
      style={StyleSheet.absoluteFill}
      device="front"
      isActive={active}
      runClassifications
      trackingEnabled
      performanceMode="fast"
      onFacesDetected={handleFaces}
      onError={(e: Error) => onError(e?.message ?? String(e))}
    />
  );
}
