import { useEffect, useState } from 'react';
import {
  Button, Tab, Table, TableBody, TableCell, TableHead, TableRow, Tabs,
} from '@mui/material';
import FloatingPanel from '../../components/FloatingPanel';
import { certificateModels, isDeclaration, isDiploma } from '../../utils/certificateModels';

const groups = [
  { label: 'Certificados', includes: (model) => !isDeclaration(model) && !isDiploma(model) },
  { label: 'Declarações', includes: isDeclaration },
  { label: 'Diplomas', includes: isDiploma },
];

/** Escolha do modelo numa janela que se pode arrastar, minimizar e redimensionar. */
export default function ModelPickerDialog({ open, selected, onSelect, onClose }) {
  const [tab, setTab] = useState(0);

  useEffect(() => {
    if (!open) return;
    setTab(selected ? Math.max(0, groups.findIndex((group) => group.includes(selected))) : 0);
  }, [open]);

  return (
    <FloatingPanel
      open={open}
      title="Seleccionar modelo"
      onClose={onClose}
      width={720}
      height={480}
      initialOffset={{ x: 0, y: 0 }}
      resizable
    >
      <Tabs value={tab} onChange={(_, next) => setTab(next)} variant="fullWidth">
        {groups.map((group) => <Tab key={group.label} label={group.label} />)}
      </Tabs>
      <Table size="small" stickyHeader aria-label={groups[tab].label}>
        <TableHead>
          <TableRow>
            <TableCell>N.º</TableCell>
            <TableCell>Modelo</TableCell>
            <TableCell align="right">Ação</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {certificateModels.filter(groups[tab].includes).map((model, index) => (
            <TableRow key={model.code} hover selected={selected?.code === model.code}>
              <TableCell>{index + 1}</TableCell>
              <TableCell>{model.name}</TableCell>
              <TableCell align="right">
                <Button type="button" size="small" variant="outlined" onClick={() => onSelect(model)}>
                  Seleccionar
                </Button>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </FloatingPanel>
  );
}
