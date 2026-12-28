import type { FaceLike } from '../lib/liveness';

/** Nel browser la verifica con la fotocamera non c'è: si fa dall'app sul telefono */
export default function LivenessCamera(_props: {
  active: boolean;
  onFaces: (faces: FaceLike[]) => void;
  onError: (message: string) => void;
}) {
  return null;
}
