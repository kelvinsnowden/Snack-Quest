'use client';

import { useSecretSanta } from './SecretSantaStatusProvider';

/** One campaign figure as plain text, for a server-rendered section to drop in. */
export function LiveFigure({ figure }: { figure: 'available' | 'total' }) {
  const live = useSecretSanta();
  return <>{live[figure]}</>;
}
