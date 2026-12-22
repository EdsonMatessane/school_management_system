import { usePortal } from './portalSource';
import DocumentsPanel from './DocumentsPanel';

export default function PortalDocuments() {
  const { source, readOnly } = usePortal();
  return <DocumentsPanel loader={source.documents} readOnly={readOnly} />;
}
