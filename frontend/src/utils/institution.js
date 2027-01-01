const API_BASE_KEY = 'cacoin.apiBase';
const INSTITUTIONS_KEY = 'cacoin.institutions';
const PROFILE_KEY = 'cacoin.schoolProfile';

export const defaultApiBase = import.meta.env.VITE_API_URL || 'http://localhost:8080/api';

/** Uma repartição é alcançada pelo backend principal, sem abrir outra porta ao público. */
export const partitionApiBase = (port) => `${defaultApiBase}/gateway/${port}`;

// Endereços guardados antes (servidor:porta) passam para o caminho actual.
const current = (base) => {
  const port = /:(8[1-9]\d\d)\/api$/.exec(base || '')?.[1];
  return port && base !== defaultApiBase ? partitionApiBase(port) : base;
};

/** Backend da instituição escolhida no ecrã de entrada (o principal por omissão). */
export const getApiBase = () => {
  try {
    return current(window.localStorage.getItem(API_BASE_KEY)) || defaultApiBase;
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
  const port = isPartitionBase() ? /\/gateway\/(\d+)$/.exec(getApiBase())?.[1] : '';
  // Repartição com serviço próprio: leva o número dela na lista do sistema principal.
  const id = !port && isPartitionBase()
    ? readInstitutionOptions().find((option) => option.apiBase === getApiBase())?.key
    : '';
  const rep = port || (id ? `i${id}` : '');
  return `${window.location.origin}/?${query}${rep ? `&rep=${rep}` : ''}`;
};

/**
 * Backend de uma página pública, decidido só pelo endereço aberto. Aceita apenas o número de
 * uma repartição do mesmo sistema, nunca um endereço qualquer.
 */
export const publicApiBase = (params) => {
  const port = Number(params.get('rep'));
  return Number.isInteger(port) && port >= 8100 && port < 9000
    ? partitionApiBase(port)
    : defaultApiBase;
};

const storedInstitutionOptions = () => {
  try {
    const stored = JSON.parse(window.localStorage.getItem(INSTITUTIONS_KEY) ?? '[]');
    return Array.isArray(stored) ? stored : [];
  } catch {
    return [];
  }
};

export const readInstitutionOptions = () =>
  storedInstitutionOptions().map((option) => ({ ...option, apiBase: current(option.apiBase) }));

export const saveInstitutionOptions = (options) => {
  try {
    window.localStorage.setItem(INSTITUTIONS_KEY, JSON.stringify(options));
  } catch {
    // a lista volta a ser pedida ao sistema principal
  }
};
