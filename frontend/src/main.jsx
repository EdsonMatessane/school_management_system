import { publicApiBase, schoolProfileKey } from './utils/institution';
import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import FrontPage from './pages/auth/FrontPage';
import LoginPage from './pages/auth/LoginPage';
import FolderManagement from './pages/FolderManagement';
import StudentLookUp from './pages/lookup/StudentLookUp';
import CardLandingPage from './pages/public/CardLandingPage';
import ReceiptVerificationPage from './pages/public/ReceiptVerificationPage';
import VerificationLandingPage from './pages/public/VerificationLandingPage';
import PortalApp from './pages/portal/PortalApp';
import LicenseGate from './components/LicenseGate';
import WelcomeDialog from './components/WelcomeDialog';
import {
  api,
  getAuthStatus,
  getInstitutions,
  getAuthToken,
  getAuthTokenKind,
  getInstanceInfo,
  getInstitutionWebsite,
  getSystemSettings,
  getTeacherProfile,
  pullInstitutionProfile,
} from './services/api';
import { setSystemYear } from './utils/systemDate';
import { setPortalKind, setTeacherMode } from './utils/teacherMode';

const root = createRoot(document.getElementById('root'));
const SETUP_KEY = 'cacoin.setup';
const FRONT_PAGE_SKIP_KEY = 'cacoin.skipFrontPage';

const render = (element) => root.render(<React.StrictMode>{element}</React.StrictMode>);

// Contas de funcionários que são professores abrem o portal do professor.
const personalPortalKind = async () => {
  if (getAuthTokenKind() !== 'STAFF') return null;
  try {
    const profile = await getTeacherProfile();
    return profile?.staff?.staffType ?? null;
  } catch {
    return null;
  }
};

// Uma repartição nasce só com o nome e o endereço da instituição: passam para o perfil da escola.
const seedInstitution = async () => {
  try {
    const info = await getInstanceInfo();
    if (!info?.partition) return;
    const key = schoolProfileKey();
    const saved = JSON.parse(window.localStorage.getItem(key) ?? '{}') ?? {};
    if (!saved.institutionName) {
      window.localStorage.setItem(key, JSON.stringify({
        ...saved,
        institutionName: info.institutionName ?? '',
        institutionAddress: info.address ?? '',
      }));
    }
  } catch {
    // sem identidade da instalação: o perfil da escola fica como está
  }
};

const openApp = async () => {
  const kind = await personalPortalKind();
  const teacher = kind === 'teachers' || kind === 'other';
  const hr = kind === 'hr';
  const secretary = kind === 'secretary';
  setTeacherMode(teacher);
  setPortalKind(kind);
  try {
    const settings = await getSystemSettings();
    setSystemYear(settings.previousYearEnabled ? settings.systemYear : null);
  } catch {
    setSystemYear(null);
  }
  // O servidor é a fonte do cabeçalho/rodapé dos relatórios: este navegador adopta-os antes de abrir.
  await pullInstitutionProfile();
  render(<><App teacher={teacher} hr={hr} secretary={secretary} /><WelcomeDialog /><LicenseGate /></>);
  window.loginLoader?.hide();
};

const openStandalone = async (element) => {
  let required;
  try {
    required = (await getAuthStatus()).required;
  } catch {
    required = false;
  }
  if (required && !getAuthToken()) return false;
  render(<>{element}<LicenseGate /></>);
  return true;
};

const start = async () => {
  const query = new URLSearchParams(window.location.search);
  // Páginas públicas: a instituição vem do endereço, não da escolhida neste navegador.
  if (query.has('card') || query.has('verify')) {
    api.defaults.baseURL = publicApiBase(query);
    const rep = /^i(\d+)$/.exec(query.get('rep') ?? '')?.[1];
    if (rep) {
      // Serviço próprio: o endereço vem sempre da lista do sistema principal, nunca do link.
      const list = await getInstitutions().catch(() => []);
      const url = list.find((item) => String(item.id) === rep)?.url;
      if (url) api.defaults.baseURL = `${url}/api`;
    }
  } else await seedInstitution();
  // Página pública aberta pelo QR code dos cartões (não exige sessão)
  const cardType = query.get('card');
  if ((cardType === 'student' || cardType === 'staff') && query.get('code')) {
    render(<CardLandingPage type={cardType} code={query.get('code')} />);
    return;
  }
  // Página pública aberta pelo QR code dos certificados e das declarações (não exige sessão)
  const verifyType = query.get('verify');
  if (verifyType === 'receipt' && query.get('code')) {
    render(<ReceiptVerificationPage code={query.get('code')} />);
    return;
  }
  if ((verifyType === 'certificate' || verifyType === 'declaration') && query.get('code')) {
    render(<VerificationLandingPage type={verifyType} code={query.get('code')} />);
    return;
  }
  const lookupCode = query.get('lookup');
  if (lookupCode && getAuthTokenKind() !== 'STUDENT' && await openStandalone(<StudentLookUp code={lookupCode} />)) {
    return;
  }
  // Pastas: janela completa, aberta num novo separador pelo menu "Pastas"
  if (query.has('folders') && getAuthTokenKind() !== 'STUDENT' && await openStandalone(<FolderManagement />)) {
    return;
  }
  if (getAuthToken() && getAuthTokenKind() === 'STUDENT') {
    render(<><PortalApp /><LicenseGate /></>);
    window.loginLoader?.hide();
    return;
  }
  let required;
  try {
    required = (await getAuthStatus()).required;
  } catch {
    render(<App />);
    return;
  }
  if (required && getAuthToken()) {
    await openApp();
    return;
  }
  if (!required && window.sessionStorage.getItem(SETUP_KEY)) {
    await openApp();
    return;
  }
  const showLogin = () => {
    window.loginLoader?.hide(); // sessão recusada: volta ao login
    render(
      <LoginPage
        setupMode={!required}
        onSetup={() => {
          window.sessionStorage.setItem(SETUP_KEY, '1');
          openApp();
        }}
      />,
    );
  };
  // Com website definido, é ele a página inicial; «Prosseguir» leva ao login. Trocar de
  // instituição no login recarrega a página e não deve voltar a mostrá-la.
  const skipFrontPage = window.sessionStorage.getItem(FRONT_PAGE_SKIP_KEY) === '1';
  window.sessionStorage.removeItem(FRONT_PAGE_SKIP_KEY);
  let website = '';
  if (!skipFrontPage) {
    try {
      website = await getInstitutionWebsite();
    } catch {
      website = '';
    }
  }
  if (website) {
    render(<FrontPage website={website} onProceed={showLogin} />);
    return;
  }
  showLogin();
};

start();
