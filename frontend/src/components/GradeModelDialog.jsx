import {
  Alert,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Button,
} from '@mui/material';
import { FileSpreadsheet } from 'lucide-react';

export default function GradeModelDialog({
  open,
  models,
  loading,
  error,
  selected,
  onSelect,
  onClose,
}) {
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Modelo</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" sx={{ mb: 1 }}>{error}</Alert>}
        <List disablePadding>
          {models.map((model) => (
            <ListItemButton
              key={model.code}
              selected={selected?.code === model.code}
              onClick={() => onSelect(model)}
            >
              <ListItemIcon sx={{ minWidth: 36 }}>
                <FileSpreadsheet size={18} aria-hidden="true" />
              </ListItemIcon>
              <ListItemText primary={model.name} />
            </ListItemButton>
          ))}
          {!loading && models.length === 0 && !error && (
            <ListItemText primary="Não existem modelos." />
          )}
        </List>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Fechar</Button>
      </DialogActions>
    </Dialog>
  );
}
