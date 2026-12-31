const API_BASE_KEY = 'cacoin.apiBase';
const INSTITUTIONS_KEY = 'cacoin.institutions';
const PROFILE_KEY = 'cacoin.schoolProfile';

export const defaultApiBase = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

/** Backend da instituição escolhida no ecrã de entrada (o principal por omissão). */
export const getApiBase = () => {
  try {
    return window.localStorage.getItem(API_BASE_KEY) || defaultApiBase;
  } catch {
    return defaultApiBase;
  }
};

export const setApiBase = (base) => {
  try {
    if (!base || base === defaultApiBase) window.localStorage.removeItem(API_BASE_KEY);
    else window.localStorage.setItem(API_BASE_KEY, base);
  } catch {
    // sem armazenamento: fica o sistema principal
  }
};

export const isPartitionBase = () => getApiBase() !== defaultApiBase;

/** O perfil da escola é guardado por instituição, para não se misturarem. */
export const schoolProfileKey = () => (
  isPartitionBase() ? `${PROFILE_KEY}:${getApiBase()}` : PROFILE_KEY
);

// Logótipo e rodapé também são por instituição, para os do principal não passarem a uma repartição.
const scopedKey = (key) => (isPartitionBase() ? `${key}:${getApiBase()}` : key);
export const logoKey = () => scopedKey('cacoin.logo');
export const reportFooterKey = () => scopedKey('cacoin.schoolReportFooter');

/**
 * Endereço de uma página pública (QR codes de cartões e certificados). Numa repartição leva a
 * porta dela (`rep`), para quem lê o código consultar a instituição certa.
 */
export const publicPageUrl = (query) => {
  const port = isPartitionBase() ? new URL(getApiBase(), window.location.href).port : '';
  return `${window.location.origin}/?${query}${port ? `&rep=${port}` : ''}`;
};

/**
 * Backend de uma página pública, decidido só pelo endereço aberto. Aceita apenas uma porta de
 * repartição no mesmo servidor, nunca um endereço qualquer.
 */
export const publicApiBase = (params) => {
  const port = Number(params.get('rep'));
  return Number.isInteger(port) && port >= 8100 && port < 9000
    ? `${window.location.protocol}//${window.location.hostname}:${port}/api`
    : defaultApiBase;
};

export const readInstitutionOptions = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(INSTITUTIONS_KEY) ?? '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

export const saveInstitutionOptions = (options) => {
  try {
    window.localStorage.setItem(INSTITUTIONS_KEY, JSON.stringify(options));
  } catch {
    // a lista volta a ser pedida ao sistema principal
  }
};
