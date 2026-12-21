import { useEffect, useMemo, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent } from '@mui/material';
import {
  CheckCircle2,
  Circle,
  Flag,
  GraduationCap,
  PartyPopper,
  TrendingUp,
  Trophy,
  UserX,
} from 'lucide-react';
import { toDisplayDate } from '../utils/date';
import { displayText } from '../utils/displayText';
import './CourseProgressDialog.css';

const MILESTONES = [
  { label: 'Inscrito', icon: GraduationCap },
  { label: 'Em progresso', icon: TrendingUp },
  { label: 'Partially Finished', icon: Flag },
  { label: 'Concluído', icon: Trophy },
];

const REACHED = { NOT_STARTED: 0, IN_PROGRESS: 1, PARTIALLY_FINISHED: 2, COMPLETED: 3 };
const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

/** Estado e barra de progresso de um curso, para as tabelas. */
export function CourseProgressMini({ progress, onOpen }) {
  if (!progress) return <span>—</span>;
  return (
    <div className="cp-mini">
      <span className={`cp-chip ${progress.status}`}>{progress.statusLabel}</span>
      <div className={`cp-mini-bar ${progress.status}`}>
        <span style={{ width: `${progress.percent}%` }} />
      </div>
      <span className="cp-mini-percent">{progress.percent}%</span>
      {onOpen && (
        <Button size="small" variant="outlined" onClick={() => onOpen(progress)}>
          Ver progresso
        </Button>
      )}
    </div>
  );
}

/** Progresso de um curso: anel, etapas e cada teste/exame do modelo de notas. */
export default function CourseProgressDialog({ progress, onClose }) {
  const [shown, setShown] = useState(0);

  useEffect(() => {
    setShown(0);
    if (!progress) return undefined;
    const timer = window.setTimeout(() => setShown(progress.percent), 120);
    return () => window.clearTimeout(timer);
  }, [progress]);

  const groups = useMemo(() => {
    const result = [];
    (progress?.steps ?? []).forEach((step) => {
      const name = step.group || 'Avaliações';
      let group = result.find((item) => item.name === name);
      if (!group) {
        group = { name, steps: [] };
        result.push(group);
      }
      group.steps.push(step);
    });
    return result;
  }, [progress]);

  const reached = progress ? REACHED[progress.status] : 0;
  let order = 0;

  return (
    <Dialog
      open={Boolean(progress)}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      className="cp-dialog"
    >
      {progress && (
        <>
          <div className={`cp-hero ${progress.status}`}>
            <div className="cp-ring">
              <svg viewBox="0 0 120 120" aria-hidden="true">
                <circle className="cp-ring-track" cx="60" cy="60" r={RADIUS} />
                <circle
                  className="cp-ring-value"
                  cx="60"
                  cy="60"
                  r={RADIUS}
                  strokeDasharray={CIRCUMFERENCE}
                  strokeDashoffset={CIRCUMFERENCE * (1 - shown / 100)}
                />
              </svg>
              <div className="cp-ring-label">
                <strong>{progress.percent}%</strong>
                <span>{progress.graded}/{progress.total} avaliações</span>
              </div>
            </div>
            <div className="cp-hero-text">
              <h2>{displayText(progress.courseName)}</h2>
              <p className="cp-hero-meta">
                {[progress.categoryName, progress.levelName, progress.modalityName]
                  .filter(Boolean).map(displayText).join(' · ')}
              </p>
              <span className={`cp-chip ${progress.status}`}>{progress.statusLabel}</span>
            </div>
          </div>

          <DialogContent className="cp-body">
            <div className="cp-track">
              <div
                className="cp-track-fill"
                style={{ width: `${(reached / (MILESTONES.length - 1)) * 75}%` }}
              />
              {MILESTONES.map(({ label, icon: Icon }, index) => (
                <div
                  key={label}
                  className={`cp-milestone${index <= reached ? ' reached' : ''}${
                    index === reached ? ' current' : ''}${
                    progress.status === 'COMPLETED' ? ' done' : ''}`}
                >
                  <span className="cp-milestone-dot">
                    <Icon size={19} aria-hidden="true" />
                  </span>
                  {label}
                </div>
              ))}
            </div>

            {progress.status === 'COMPLETED' && (
              <div className="cp-done-card">
                <PartyPopper size={26} aria-hidden="true" />
                <span>
                  Curso concluído
                  {progress.certificateNumber ? ` · ${progress.certificateNumber}` : ''}
                  {progress.completedAt ? ` · ${toDisplayDate(progress.completedAt.slice(0, 10))}` : ''}
                </span>
              </div>
            )}

            {groups.length === 0 && (
              <p className="cp-empty">Este curso ainda não tem avaliações definidas.</p>
            )}
            {groups.map((group) => (
              <div className="cp-section" key={group.name}>
                <h3>{displayText(group.name)}</h3>
                {group.steps.map((step) => {
                  order += 1;
                  const state = step.done ? 'done' : step.absent ? 'absent' : '';
                  return (
                    <div
                      key={step.code}
                      className={`cp-step ${state}`}
                      style={{ animationDelay: `${order * 45}ms` }}
                    >
                      <span className="cp-step-icon">
                        {step.done && <CheckCircle2 size={21} aria-hidden="true" />}
                        {step.absent && <UserX size={21} aria-hidden="true" />}
                        {!step.done && !step.absent && <Circle size={21} aria-hidden="true" />}
                      </span>
                      <span className="cp-step-label">{displayText(step.label)}</span>
                      {step.done && <span className="cp-step-grade">{step.grade}</span>}
                      {step.absent && <span className="cp-step-note">Faltou</span>}
                    </div>
                  );
                })}
              </div>
            ))}
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={onClose}>Fechar</Button>
          </DialogActions>
        </>
      )}
    </Dialog>
  );
}
