import PortalApp from '../portal/PortalApp';

/** Consulta de estudante: o próprio portal do estudante, só de leitura. */
export default function StudentLookUp({ code }) {
  return <PortalApp consult={code} />;
}
