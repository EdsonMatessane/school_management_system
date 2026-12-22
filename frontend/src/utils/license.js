import { toDisplayDate } from './date';

export const LICENSE_EVENT = 'cacoin:license';

export const licenseStateLabels = {
  NOT_CONFIGURED: 'Não configurada',
  MISSING: 'Por activar',
  CLOCK: 'Relógio do servidor atrasado',
  ACTIVE: 'Activa',
  WARNING: 'A expirar',
  URGENT: 'A expirar',
  CRITICAL: 'A expirar',
  EXPIRED: 'Expirada',
};

export const expiryMessage = (license) => (
  `Caro(a) ${license.institution || 'instituição'}, a sua licença anual expira a `
  + `${toDisplayDate(license.validUntil)}. Renove a licença antes dessa data; depois do prazo não `
  + 'haverá acesso, nem para a administração nem para os estudantes.'
);
