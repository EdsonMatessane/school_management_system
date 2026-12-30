// O texto é mostrado como foi escrito. Só os códigos internos do sistema são tornados legíveis.
const SYSTEM_CODES = new Set([
  'ABSENT', 'ACTIVE', 'ADMITTED', 'ADVANCE', 'APPROVED', 'BLOCKED', 'BONUSED', 'CANCELLED', 'CARD',
  'CASH', 'COMPLETE', 'COMPLETED', 'CREATED', 'DAILY', 'DEBT', 'DELIVERED', 'DONE', 'DRAFT',
  'ENROLLED', 'ENROLLMENT', 'EXCLUDED', 'FAILED', 'FINISHED', 'FREE', 'FULL', 'GRADUATED',
  'INACTIVE', 'ISSUED', 'JUSTIFIED', 'LINK', 'LIQUIDATED', 'LIVE', 'MANUAL', 'MISSING', 'MONTHLY',
  'NONE', 'NORMAL', 'OTHER', 'OVERDUE', 'PAID', 'PARTIAL', 'PENDING', 'PRESENT', 'PRINTED',
  'PROCESSED', 'PROCESSING', 'RECEIVED', 'RECORDING', 'RECOVERY', 'REFUNDED', 'REJECTED',
  'REQUESTED', 'RETURNED', 'SCHEDULED', 'SENT', 'SHARED', 'SPECIAL', 'STANDARD', 'SUBMITTED',
  'SUCCESS', 'SUSPENDED', 'TEAMS', 'TEXT', 'UNPAID', 'UPDATED', 'VIDEO', 'WEEKLY', 'ZOOM',
]);

const isSystemCode = (value) => SYSTEM_CODES.has(value) || /^[A-Z]+(_[A-Z]+)+$/.test(value);

export const displayText = (value) => {
  if (value == null || value === '') return '—';
  if (typeof value !== 'string' || !isSystemCode(value)) return value;
  const words = value.replaceAll('_', ' ').toLowerCase();
  return words.charAt(0).toUpperCase() + words.slice(1);
};
