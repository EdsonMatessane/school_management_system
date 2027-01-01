// Conta o que está em curso e mostra o logótipo enquanto houver alguma coisa por terminar.
const DELAY = 300; // leituras rápidas não chegam a mostrar nada (evita o «piscar»)
const MINIMUM = 500; // depois de aparecer, fica o tempo de se ver

let pending = 0;
let shownAt = 0;
let showTimer = null;
let hideTimer = null;

const element = () => document.getElementById('busy-loader');

const show = () => {
  clearTimeout(showTimer);
  showTimer = null;
  const loader = element();
  if (loader?.hidden) {
    loader.hidden = false;
    shownAt = Date.now();
  }
};

/** Marca o início de um trabalho; devolve a função que o dá por terminado. */
export const startBusy = ({ immediate = false } = {}) => {
  pending += 1;
  clearTimeout(hideTimer);
  if (immediate) show();
  else if (!showTimer && element()?.hidden) showTimer = setTimeout(show, DELAY);

  let done = false;
  return () => {
    if (done) return;
    done = true;
    pending -= 1;
    if (pending > 0) return;
    clearTimeout(showTimer);
    showTimer = null;
    hideTimer = setTimeout(() => {
      const loader = element();
      if (loader) loader.hidden = true;
    }, Math.max(0, MINIMUM - (Date.now() - shownAt)));
  };
};

// Verificações automáticas em segundo plano: não devem tapar o ecrã.
const BACKGROUND = [
  /^\/(tasks|teacher|portal)\/notifications$/,
  /^\/auth\/license$/,
  /^\/mobile-money\/transactions\/[^/]+$/,
];

const isSilent = (config) =>
  // Quem acompanha a percentagem (cópias de segurança) já mostra a sua própria barra.
  Boolean(config.onUploadProgress || config.onDownloadProgress)
  || ((config.method ?? 'get') === 'get' && BACKGROUND.some((path) => path.test(config.url ?? '')));

/** Liga o logótipo a todos os pedidos: gravar, apagar e aprovar mostram-no logo. */
export const attachBusyLoader = (client) => {
  client.interceptors.request.use((config) => {
    if (!isSilent(config)) {
      config.stopBusy = startBusy({ immediate: (config.method ?? 'get') !== 'get' });
    }
    return config;
  });
  client.interceptors.response.use(
    (response) => {
      response.config.stopBusy?.();
      return response;
    },
    (error) => {
      error.config?.stopBusy?.();
      return Promise.reject(error);
    },
  );
};
