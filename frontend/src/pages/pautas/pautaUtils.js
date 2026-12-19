export { errorMessage, formatGrade } from '../assessments/assessmentUtils';
export { observationLabels, resultLabels, statusClass, statusLabel } from '../../utils/gradeModels';

export const resultClass = (result) => (result === 'APPROVED' ? 'paid' : 'pending');

export const frequencyLabel = (value) => (value == null ? '' : String(value));

/** Texto de uma coluna da pauta: nota formatada ou estado traduzido. */
export const fieldText = (field, format, label) => (
  field.kind === 'STATUS' ? (label(field.text) || '') : format(field.value)
);

export const approvalLabels = {
  DRAFT: 'Por concluir',
  PENDING: 'Pendente de aprovação',
  APPROVED: 'Aprovada',
  REJECTED: 'Rejeitada',
};

export const approvalClass = (status) => {
  if (status === 'APPROVED') return 'paid';
  return status === 'REJECTED' ? 'rejected' : 'pending';
};
