import InstanceBadge, { useInstanceInfo } from '../../components/InstanceBadge';
import { useEffect, useMemo, useState } from 'react';
import { Drawer, IconButton, Menu, MenuItem } from '@mui/material';
import { lookupSource, PortalContext, portalSource } from './portalSource';
import {
  Bell,
  BookOpen,
  CalendarCheck,
  CalendarDays,
  ClipboardList,
  CreditCard,
  Eye,
  HelpCircle,
  FileText,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu as MenuIcon,
  ShoppingBag,
  Trophy,
  UserRound,
  Video,
  Wallet,
} from 'lucide-react';
import logo from '../../assets/logo.png';
import WelcomeDialog, { openWelcomeGuide } from '../../components/WelcomeDialog';
import { systemDate } from '../../utils/systemDate';
import {
  setAuthToken,
} from '../../services/api';
import PortalAcademics from './PortalAcademics';
import PortalAchievements from './PortalAchievements';
import PortalAttendance from './PortalAttendance';
import PortalCourses from './PortalCourses';
import PortalDashboard from './PortalDashboard';
import PortalDocuments from './PortalDocuments';
import PortalNotificationDialog from './PortalNotificationDialog';
import PortalNotifications from './PortalNotifications';
import PortalOnlineClasses from './PortalOnlineClasses';
import PortalPautas from './PortalPautas';
import PortalPayments from './PortalPayments';
import PortalProfile from './PortalProfile';
import PortalRequests from './PortalRequests';
import PortalServices from './PortalServices';
import {
  errorMessage,
  initials,
  readPortalTheme,
  readSeenNotifications,
  savePortalTheme,
  saveSeenNotifications,
} from './portalUtils';
import './portal.css';

const groups = [
  [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'profile', label: 'Minha informação', icon: UserRound },
    { id: 'courses', label: 'Cursos', icon: BookOpen },
    { id: 'online-classes', label: 'Aulas online', icon: Video },
  ],
  [
    { id: 'payments', label: 'Pagamentos', icon: Wallet },
    { id: 'academics', label: 'Notas', icon: GraduationCap },
    { id: 'pautas', label: 'Pautas', icon: FileText },
    { id: 'achievements', label: 'Achievements', icon: Trophy },
  ],
  [
    { id: 'attendance', label: 'Presenças', icon: CalendarCheck },
    { id: 'requests', label: 'Pedidos', icon: ClipboardList },
    { id: 'services', label: 'Serviços', icon: ShoppingBag },
    { id: 'notifications', label: 'Notificações', icon: Bell },
    { id: 'documents', label: 'Cartão e carta', icon: CreditCard },
  ],
];

const signOut = () => {
  setAuthToken(null);
  window.location.reload();
};

/** `consult` é o código do estudante consultado: mesmas páginas, sem nenhuma acção. */
export default function PortalApp({ consult }) {
  const instanceInfo = useInstanceInfo();
  const readOnly = Boolean(consult);
  const source = useMemo(() => (consult ? lookupSource(consult) : portalSource), [consult]);
  const context = useMemo(() => ({ source, readOnly }), [source, readOnly]);
  const [loadError, setLoadError] = useState('');
  const [section, setSection] = useState('dashboard');
  const [profile, setProfile] = useState(null);
  const [anchor, setAnchor] = useState(null);
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [bellOpen, setBellOpen] = useState(false);
  const [notificationIds, setNotificationIds] = useState([]);
  const [seen, setSeen] = useState(() => new Set());
  const [achievementIds, setAchievementIds] = useState([]);
  const [achievementsSeen, setAchievementsSeen] = useState(() => new Set());
  const [theme, setTheme] = useState(() => readPortalTheme(null) ?? 'blue');

  useEffect(() => {
    if (!profile?.code) return;
    setSeen(readSeenNotifications(profile.code));
  }, [profile?.code]);

  useEffect(() => {
    if (!profile?.code) return undefined;
    let active = true;
    const load = () => {
      source.notifications()
        .then((result) => { if (active) setNotificationIds(result.items.map((item) => item.id)); })
        .catch(() => {});
      source.achievements()
        .then((result) => { if (active) setAchievementIds(result.items.map((item) => item.id)); })
        .catch(() => {});
    };
    load();
    const timer = window.setInterval(load, 120000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [profile?.code]);

  const achievementsKey = `cacoin.portal.achievementsSeen.${profile?.code ?? ''}`;
  useEffect(() => {
    if (!profile?.code) return;
    try {
      setAchievementsSeen(new Set(JSON.parse(window.localStorage.getItem(achievementsKey) ?? '[]')));
    } catch {
      setAchievementsSeen(new Set());
    }
  }, [profile?.code, achievementsKey]);

  const markAchievementsSeen = (ids) => {
    setAchievementIds(ids);
    setAchievementsSeen((current) => {
      const next = new Set([...current, ...ids]);
      try {
        window.localStorage.setItem(achievementsKey, JSON.stringify([...next]));
      } catch {
        // sem armazenamento: o aviso «Novo» volta a aparecer no próximo acesso
      }
      return next;
    });
  };
  const newAchievements = readOnly
    ? 0 : achievementIds.filter((id) => !achievementsSeen.has(id)).length;

  const markRead = (ids) => {
    setNotificationIds(ids);
    setSeen((current) => {
      const next = new Set([...current, ...ids]);
      saveSeenNotifications(profile?.code, next);
      return next;
    });
  };

  useEffect(() => {
    if (!profile?.code) return;
    const saved = readPortalTheme(profile.code);
    if (saved) setTheme(saved);
  }, [profile?.code]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const changeTheme = (value) => {
    setTheme(value);
    savePortalTheme(profile?.code, value);
  };

  const documentsKey = `cacoin.portal.documentsSeen.${profile?.code ?? ''}`;
  const [documentsSeen, setDocumentsSeen] = useState(true);
  useEffect(() => {
    if (!profile?.code) return;
    try {
      setDocumentsSeen(window.localStorage.getItem(documentsKey) === '1');
    } catch {
      setDocumentsSeen(true);
    }
  }, [profile?.code, documentsKey]);
  useEffect(() => {
    if (readOnly || section !== 'documents' || documentsSeen) return;
    setDocumentsSeen(true);
    try {
      window.localStorage.setItem(documentsKey, '1');
    } catch {
      // sem armazenamento: o aviso «Novo» volta a aparecer no próximo acesso
    }
  }, [section, documentsSeen, documentsKey, readOnly]);

  // Na consulta não há «novas»: nada se marca como lido em nome do estudante.
  const unread = readOnly ? 0 : notificationIds.filter((id) => !seen.has(id)).length;
  const badgeText = unread > 9 ? '9+' : String(unread);

  useEffect(() => {
    source.profile().then(setProfile).catch((error) => {
      setProfile(null);
      if (readOnly) setLoadError(errorMessage(error));
    });
  }, [source, readOnly]);

  useEffect(() => {
    if (consult) document.title = `${profile?.name ?? consult} — Consulta de estudante`;
  }, [consult, profile?.name]);

  const today = systemDate();
  const dateText = `${String(today.getDate()).padStart(2, '0')}/${String(today.getMonth() + 1).padStart(2, '0')}/${today.getFullYear()}`;

  const page = {
    dashboard: <PortalDashboard onNavigate={setSection} />,
    profile: <PortalProfile theme={theme} onThemeChange={changeTheme} />,
    courses: <PortalCourses />,
    'online-classes': <PortalOnlineClasses />,
    payments: <PortalPayments />,
    academics: <PortalAcademics />,
    pautas: <PortalPautas />,
    achievements: <PortalAchievements seen={achievementsSeen} onSeen={markAchievementsSeen} />,
    attendance: <PortalAttendance />,
    requests: <PortalRequests />,
    services: <PortalServices />,
    notifications: <PortalNotifications seen={seen} onRead={markRead} />,
    documents: <PortalDocuments />,
  }[section];

  if (loadError) {
    return (
      <div className="portal-app">
        <div className="portal-frame">
          <main className="portal-main"><p className="portal-error">{loadError}</p></main>
        </div>
      </div>
    );
  }

  return (
    <PortalContext.Provider value={context}>
    <div className="portal-app">
      <div className="portal-frame">
        <div className="portal-logo">
          <img src={logo} alt="Logótipo" />
        </div>

        <header className="portal-topbar">
          <IconButton
            className="portal-menu-toggle"
            aria-label="Abrir menu de navegação"
            aria-expanded={navigationOpen}
            onClick={() => setNavigationOpen(true)}
            size="large"
          >
            <MenuIcon size={22} aria-hidden="true" />
            {unread > 0 && <span className="portal-toggle-dot" aria-hidden="true" />}
          </IconButton>
          <div className="portal-topbar-right">
            <InstanceBadge info={instanceInfo} withInstitution />
            <IconButton
              className="portal-bell"
              aria-label={unread > 0 ? `Notificações (${unread} novas)` : 'Notificações'}
              onClick={() => setBellOpen(true)}
            >
              <Bell size={20} aria-hidden="true" />
              {unread > 0 && <span className="portal-badge portal-bell-badge" aria-hidden="true">{badgeText}</span>}
            </IconButton>
            <span className="portal-chip">
              <CalendarDays size={16} aria-hidden="true" />
              {dateText}
            </span>
            {readOnly && (
              <span className="portal-chip">
                <Eye size={16} aria-hidden="true" />
                Modo de consulta
              </span>
            )}
            <button
              type="button"
              className="portal-user"
              onClick={(event) => { if (!readOnly) setAnchor(event.currentTarget); }}
            >
              <span className="portal-avatar">{initials(profile?.name) || '?'}</span>
              <span className="portal-user-name">{profile?.name ?? ''}</span>
            </button>
            <Menu anchorEl={anchor} open={Boolean(anchor)} onClose={() => setAnchor(null)}>
              <MenuItem onClick={() => { setAnchor(null); setSection('profile'); }}>Minha informação</MenuItem>
              <MenuItem onClick={signOut}>Terminar sessão</MenuItem>
            </Menu>
          </div>
        </header>

        {!readOnly && <WelcomeDialog onOpenDocuments={() => setSection('documents')} />}

        <PortalNotificationDialog
          open={bellOpen}
          onClose={() => setBellOpen(false)}
          load={source.notifications}
          seen={seen}
          onRead={markRead}
          onViewAll={() => setSection('notifications')}
        />

        <Drawer
          anchor="left"
          open={navigationOpen}
          onClose={() => setNavigationOpen(false)}
          slotProps={{
            paper: {
              sx: {
                width: 280,
                px: 2,
                py: 2.5,
                backgroundColor: 'var(--portal-card)',
                color: 'var(--portal-ink)',
              },
            },
          }}
        >
          <div className="portal-drawer-logo">
            <img src={logo} alt="Logótipo" />
          </div>
          <nav aria-label="Navegação do portal">
            {groups.map((group, index) => (
              <div className="portal-drawer-group" key={group[0].id}>
                {index > 0 && <hr className="portal-drawer-divider" />}
                {group.map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    className={`portal-drawer-item${section === id ? ' active' : ''}`}
                    onClick={() => {
                      setSection(id);
                      setNavigationOpen(false);
                    }}
                  >
                    <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                    <span>{label}</span>
                    {id === 'notifications' && unread > 0 && (
                      <span className="portal-badge">{badgeText}</span>
                    )}
                    {!readOnly && id === 'documents' && !documentsSeen && (
                      <span className="portal-badge">Novo</span>
                    )}
                    {id === 'achievements' && newAchievements > 0 && (
                      <span className="portal-badge">{newAchievements > 9 ? '9+' : newAchievements}</span>
                    )}
                  </button>
                ))}
              </div>
            ))}
            {!readOnly && (<>
            <hr className="portal-drawer-divider" />
            <button
              type="button"
              className="portal-drawer-item"
              onClick={() => { setNavigationOpen(false); openWelcomeGuide(); }}
            >
              <HelpCircle size={19} aria-hidden="true" />
              <span>Como usar o sistema</span>
            </button>
            <button type="button" className="portal-drawer-item" onClick={signOut}>
              <LogOut size={19} aria-hidden="true" />
              <span>Sair</span>
            </button>
            </>)}
          </nav>
        </Drawer>

        <nav className="portal-sidebar" aria-label="Menu do portal">
          {groups.map((group, index) => (
            <div className="portal-nav-group" key={group[0].id}>
              {index > 0 && <hr className="portal-nav-divider" />}
              {group.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  className={`portal-nav-item${section === id ? ' active' : ''}`}
                  onClick={() => setSection(id)}
                  aria-label={label}
                  data-label={label}
                >
                  <Icon size={18} strokeWidth={1.5} aria-hidden="true" />
                  <span>{label}</span>
                  {id === 'notifications' && unread > 0 && (
                    <span className="portal-nav-badge">{badgeText}</span>
                  )}
                  {!readOnly && id === 'documents' && !documentsSeen && (
                    <span className="portal-nav-badge">Novo</span>
                  )}
                  {id === 'achievements' && newAchievements > 0 && (
                    <span className="portal-nav-badge">{newAchievements > 9 ? '9+' : newAchievements}</span>
                  )}
                </button>
              ))}
            </div>
          ))}
          {!readOnly && (
          <div className="portal-nav-group portal-nav-exit">
            <hr className="portal-nav-divider" />
            <button
              type="button"
              className="portal-nav-item"
              onClick={openWelcomeGuide}
              aria-label="Como usar o sistema"
              data-label="Como usar o sistema"
            >
              <HelpCircle size={19} aria-hidden="true" />
              <span>Como usar o sistema</span>
            </button>
            <button type="button" className="portal-nav-item" onClick={signOut} aria-label="Sair" data-label="Sair">
              <LogOut size={19} aria-hidden="true" />
              <span>Sair</span>
            </button>
          </div>
          )}
        </nav>

        <main className="portal-main">{page}</main>
      </div>
    </div>
    </PortalContext.Provider>
  );
}
