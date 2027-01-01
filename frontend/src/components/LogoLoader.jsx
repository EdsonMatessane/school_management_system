import { useEffect } from 'react';
import { startBusy } from '../utils/busyLoader';

/** Enquanto uma página está a ser aberta: logótipo sobre a página desfocada. */
export function PageLoader() {
  useEffect(() => startBusy(), []);
  return null;
}

/** Carregamento de uma parte da página ou de um diálogo: o logótipo no próprio lugar. */
export function LogoSpinner({ size = 64, ...props }) {
  return <img src="/lhuvuka.png" alt="A carregar" className="logo-spinner" width={size} {...props} />;
}
