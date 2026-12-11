// Plantilla raíz. Lee la cabecera para que cada página se genere en cada petición y reciba el nonce (ADR-0007).
import type { ReactNode } from 'react';
import { headers } from 'next/headers';

export const metadata = { title: 'LABDEN 2.0' };

export default async function PlantillaRaiz({ children }: { children: ReactNode }) {
  await headers();
  return (
    <html lang="es-MX">
      <body>{children}</body>
    </html>
  );
}
