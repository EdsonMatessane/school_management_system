import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Step,
  StepLabel,
  Stepper,
  Typography,
} from '@mui/material';
import { formatInstant } from './certificateListUtils';

/** Progresso do certificado/declaração: gerado, reencaminhado, recebido, impresso e entregue. */
export default function CertificateStageDialog({ certificate, onClose }) {
  const steps = certificate ? [
    { label: 'Gerado', at: certificate.createdAt },
    {
      label: certificate.sharedToName
        ? `Reencaminhado ao RH — ${certificate.sharedToName}` : 'Reencaminhado ao RH',
      at: certificate.sharedAt,
    },
    { label: 'Recebido pelo RH', at: certificate.receivedAt },
    { label: 'Impresso', at: certificate.printedAt },
    { label: 'Entregue', at: certificate.deliveredAt },
  ] : [];
  const done = steps.filter((step) => step.at).length;

  return (
    <Dialog open={Boolean(certificate)} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>{certificate ? `${certificate.number} — Estágio` : ''}</DialogTitle>
      <DialogContent>
        <Stepper activeStep={done} orientation="vertical">
          {steps.map((step) => (
            <Step key={step.label} completed={Boolean(step.at)}>
              <StepLabel
                optional={(
                  <Typography variant="caption">{formatInstant(step.at) || 'Pendente'}</Typography>
                )}
              >
                {step.label}
              </StepLabel>
            </Step>
          ))}
        </Stepper>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
}
