'use client';

import { useSecretSanta } from './SecretSantaStatusProvider';

/** One live campaign figure as plain text, for a server-rendered section to drop in. */
export function LiveFigure({ figure }: { figure: 'claimed' | 'remaining' }) {
  const live = useSecretSanta();
  return <>{live[figure]}</>;
}
