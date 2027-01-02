import { useEffect, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { dismissWelcome, getInstanceInfo, getWelcome } from '../services/api';
import { welcomeContent } from './welcomeContent';

const OPEN_EVENT = 'cacoin:open-welcome';

const SYSTEM_LOGO = `${import.meta.env.BASE_URL}lhuvuka.png`;
const SYSTEM_GREEN = '#04ad04';
const SYSTEM_INFO = [
  ['System Name', 'LhuvuKa'],
  ['Developer', 'Edson Matessane'],
  ['Contact', '+258 87 743 6364'],
  ['Alt Contact', '+258 85 023 0115'],
  ['E-mail', 'edssonmatessane@gmail.com'],
  ['Development Year', '2026'],
  ['Version', '1.0'],
];

/** Volta a abrir a nota «Como usar o sistema» (menu de ajuda de cada portal). */
export const openWelcomeGuide = () => window.dispatchEvent(new Event(OPEN_EVENT));

/**
 * Nota de boas-vindas. Abre sozinha no primeiro acesso (o servidor diz se está pendente; ao
 * fechar fica registada como vista) e pode ser aberta quando se quiser em «Como usar o sistema».
 */
const label = (text) => <strong style={{ color: SYSTEM_GREEN }}>{text}:</strong>;
const greenLine = <hr style={{ border: 0, borderTop: `3px solid ${SYSTEM_GREEN}`, margin: '20px 0' }} />;

export default function WelcomeDialog({ onOpenDocuments }) {
  const [welcome, setWelcome] = useState(null);
  const [open, setOpen] = useState(false);
  const [instance, setInstance] = useState(null);

  useEffect(() => {
    let active = true;
    getWelcome()
      .then((result) => {
        if (!active || !result?.pending) return;
        setWelcome(result);
        setOpen(true);
      })
      .catch(() => {});
    const reopen = () => {
      getWelcome()
        .then((result) => { if (active && result) { setWelcome(result); setOpen(true); } })
        .catch(() => {});
    };
    window.addEventListener(OPEN_EVENT, reopen);
    return () => {
      active = false;
      window.removeEventListener(OPEN_EVENT, reopen);
    };
  }, []);

  // Principal ou repartição: diz-no o próprio servidor a que se está ligado.
  useEffect(() => {
    if (!open) return;
    getInstanceInfo().then(setInstance).catch(() => {});
  }, [open]);

  const close = () => {
    setOpen(false);
    if (welcome?.pending) {
      dismissWelcome().catch(() => {});
      setWelcome({ ...welcome, pending: false });
    }
  };

  const content = welcome ? welcomeContent[welcome.audience] ?? welcomeContent.other : null;
  if (!content) return null;
  const firstName = (welcome.name ?? '').split(' ')[0];

  return (
    <Dialog open={open} onClose={close} fullWidth maxWidth="md" scroll="paper">
      <DialogContent dividers>
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', gap: 32 }}>
          <img src={SYSTEM_LOGO} alt="LhuvuKa" style={{ width: 220, maxWidth: '100%', height: 'auto' }} />
          <div aria-hidden="true" style={{ alignSelf: 'stretch', borderLeft: `3px solid ${SYSTEM_GREEN}` }} />
          <div style={{ lineHeight: 1.7, textAlign: 'left' }}>
            {SYSTEM_INFO.map(([title, value]) => (
              <div key={title}>{label(title)} {value}</div>
            ))}
          </div>
        </div>
        {greenLine}
        <DialogTitle sx={{ p: 0, mb: 1.5 }}>
          {content.title}{welcome.pending && firstName ? `, ${firstName}` : ''}!
        </DialogTitle>
        <p style={{ marginTop: 0 }}>
          O <strong>LhuvuKa</strong> é um sistema de gestão escolar desenvolvido para dinamizar o dia-a-dia
          das instituições de ensino. Reúne num só lugar as inscrições, os cursos, os estudantes, os
          funcionários, as aulas, as avaliações, os pagamentos e os relatórios, com menos papel, mais
          rapidez e informação segura sempre à mão. Como o trevo do nosso símbolo, queremos trazer boa
          sorte a quem aprende, a quem ensina e a quem administra a escola.
        </p>
        {greenLine}
        <div style={{ marginBottom: 16, lineHeight: 1.7 }}>
          <div>{label('Institution Name')} {welcome.institutionName || instance?.institutionName || '—'}</div>
          {instance && <div>{label('Type')} {instance.partition ? 'Partition' : 'Main'}</div>}
        </div>
        <p style={{ marginTop: 0 }}>{content.intro}</p>
        <ol style={{ paddingLeft: 20, display: 'grid', gap: 10 }}>
          {content.steps.map(([title, text]) => (
            <li key={title}><strong>{title}.</strong> {text}</li>
          ))}
        </ol>
        <p style={{ marginBottom: 4 }}><strong>Boas práticas</strong></p>
        <ul style={{ marginTop: 0, paddingLeft: 20 }}>
          {content.tips.map((tip) => <li key={tip}>{tip}</li>)}
          <li>Mantenha a sua palavra-passe em segredo e não a partilhe com ninguém.</li>
        </ul>
      </DialogContent>
      <DialogActions>
        {onOpenDocuments && welcome.audience === 'student' && (
          <Button onClick={() => { close(); onOpenDocuments(); }}>Ver cartão e carta</Button>
        )}
        <Button variant="contained" onClick={close}>{welcome.pending ? 'Começar' : 'Fechar'}</Button>
      </DialogActions>
    </Dialog>
  );
}
