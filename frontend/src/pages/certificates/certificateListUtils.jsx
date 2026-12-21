import { TableCell } from '@mui/material';

/** Estágios (menus) dos certificados e declarações. */
export const certificateStages = {
  all: { label: 'Certificados', empty: 'Ainda não existem certificados.', match: () => true },
  shared: {
    label: 'Certificados recebidos',
    empty: 'Não existem certificados por receber.',
    match: (item) => item.status === 'SHARED',
  },
  toPrint: {
    label: 'Certificados por imprimir',
    empty: 'Não existem certificados por imprimir.',
    match: (item) => item.status === 'RECEIVED',
  },
  toDeliver: {
    label: 'Certificados por entregar',
    empty: 'Não existem certificados por entregar.',
    match: (item) => item.status === 'PRINTED',
  },
  printed: {
    label: 'Certificados Impressos',
    empty: 'Ainda não existem certificados impressos.',
    match: (item) => Boolean(item.printedAt),
  },
  delivered: {
    label: 'Certificados Entregues',
    empty: 'Ainda não existem certificados entregues.',
    match: (item) => item.status === 'DELIVERED',
  },
};

/** Colunas a seguir ao estudante: contacto e dados do curso. */
export const certificateCourseColumns = [
  { key: 'contact', label: 'Contacto' },
  { key: 'course', label: 'Curso' },
  { key: 'category', label: 'Categoria' },
  { key: 'level', label: 'Nível' },
  { key: 'modality', label: 'Modalidade' },
];

export function CertificateCourseCells({ row }) {
  return (
    <>
      <TableCell>{row.studentPhone || '—'}</TableCell>
      <TableCell>{row.courseName || '—'}</TableCell>
      <TableCell>{row.categoryName || '—'}</TableCell>
      <TableCell>{row.levelName || '—'}</TableCell>
      <TableCell>{row.modalityName || '—'}</TableCell>
    </>
  );
}

export const formatInstant = (instant) => (instant
  ? new Date(instant).toLocaleString('pt-PT', {
    timeZone: 'Africa/Maputo', dateStyle: 'short', timeStyle: 'short',
  })
  : '');
