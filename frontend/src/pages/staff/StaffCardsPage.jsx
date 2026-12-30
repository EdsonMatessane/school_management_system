import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Alert, Button, Checkbox, Dialog, DialogActions, DialogContent, DialogTitle, IconButton,
  TableCell, TableRow, Tooltip,
} from '@mui/material';
import { Camera, CreditCard, Eye, FileDown, Trash2 } from 'lucide-react';
import DigitalCard from '../../components/DigitalCard';
import SearchField from '../../components/SearchField';
import StandardTable from '../../components/StandardTable';
import {
  getStaff,
  getStaffCardPhotos,
  recordStaffCardsIssued,
  removeStaffCardPhoto,
  saveStaffCardPhoto,
} from '../../services/api';
import { staffCardData } from '../../utils/cardData';
import { displayText } from '../../utils/displayText';
import { preparePhoto } from '../../utils/photo';
import { loadCardInstitution } from '../../utils/reportHeader';
import { filterBySearch } from '../../utils/search';

const types = { hr: 'RH', teachers: 'Professor', secretary: 'Secretaria', other: 'Staff' };
const columns = [
  { key: 'select', label: 'Escolher' },
  { key: 'photo', label: 'Fotografia' },
  { key: 'code', label: 'Código' },
  { key: 'name', label: 'Nome' },
  { key: 'type', label: 'Tipo' },
  { key: 'actions', label: 'Ações', align: 'right' },
];

const errorText = (error, fallback) => error?.response?.data?.message || error?.message || fallback;
const nameOf = (member) => [member.firstName, member.surname].filter(Boolean).join(' ');

/** Funcionários › Gestão de Cartões: todos os cartões, para descarregar um, vários ou todos. */
export default function StaffCardsPage() {
  const [staff, setStaff] = useState([]);
  const [photos, setPhotos] = useState({});
  const [institution, setInstitution] = useState({});
  const [selected, setSelected] = useState(() => new Set());
  const [viewing, setViewing] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const fileInput = useRef(null);
  const uploadFor = useRef(null);

  useEffect(() => {
    let mounted = true;
    Promise.all([
      Promise.all(Object.keys(types).map((type) => getStaff(type))),
      getStaffCardPhotos(),
      loadCardInstitution(),
    ])
      .then(([lists, loadedPhotos, loadedInstitution]) => {
        if (!mounted) return;
        setStaff(lists.flat());
        setPhotos(loadedPhotos);
        setInstitution(loadedInstitution);
      })
      .catch((loadError) => { if (mounted) setError(errorText(loadError, 'Não foi possível carregar os cartões.')); })
      .finally(() => { if (mounted) setLoading(false); });
    return () => { mounted = false; };
  }, []);

  const rows = useMemo(
    () => filterBySearch(staff, searchTerm, (member) => [member.staffCode, nameOf(member)]),
    [staff, searchTerm],
  );
  const cardOf = (member) => staffCardData(member, institution, photos[member.id]);

  const toggle = (id) => setSelected((current) => {
    const next = new Set(current);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const run = async (action, fallback) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (actionError) {
      setError(errorText(actionError, fallback));
    } finally {
      setBusy(false);
    }
  };

  const exportMany = (members, fileName) => run(async () => {
    const { exportCardsSheet } = await import('../../utils/cardPdf');
    exportCardsSheet(members.map(cardOf), fileName);
    recordStaffCardsIssued(members.map((member) => member.id));
  }, 'Não foi possível gerar os cartões.');

  const exportOne = (member) => run(async () => {
    const { exportCardA5 } = await import('../../utils/cardPdf');
    exportCardA5(cardOf(member));
    recordStaffCardsIssued([member.id]);
  }, 'Não foi possível gerar o cartão.');

  const onFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    const member = uploadFor.current;
    if (!file || !member) return;
    run(async () => {
      const photo = await preparePhoto(file);
      await saveStaffCardPhoto(member.id, photo);
      setPhotos((current) => ({ ...current, [member.id]: photo }));
      setNotice(`Fotografia de ${member.staffCode} guardada.`);
    }, 'Não foi possível guardar a fotografia.');
  };

  const removePhoto = (member) => run(async () => {
    await removeStaffCardPhoto(member.id);
    setPhotos((current) => ({ ...current, [member.id]: undefined }));
    setNotice(`Fotografia de ${member.staffCode} removida.`);
  }, 'Não foi possível remover a fotografia.');

  const chosen = staff.filter((member) => selected.has(member.id));

  return (
    <section className="cacoin-course-page cacoin-tasks-page cacoin-task-dashboard">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Funcionários</p>
          <h1>Gestão de Cartões</h1>
        </div>
      </header>
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      {notice && <Alert severity="success" sx={{ mb: 2 }}>{notice}</Alert>}
      <section className="cacoin-task-dashboard-panel">
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <SearchField label="Código ou nome" value={searchTerm} onChange={setSearchTerm} />
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <Button onClick={() => setSelected(new Set(rows.map((member) => member.id)))} disabled={!rows.length}>
              Seleccionar todos
            </Button>
            <Button onClick={() => setSelected(new Set())} disabled={!selected.size}>Limpar</Button>
            <Button
              variant="outlined"
              startIcon={<FileDown size={17} />}
              disabled={busy || !chosen.length}
              onClick={() => exportMany(chosen, 'cartoes-funcionarios-seleccionados')}
            >
              Exportar seleccionados · {chosen.length}
            </Button>
            <Button
              variant="contained"
              startIcon={<CreditCard size={17} />}
              disabled={busy || !staff.length}
              onClick={() => exportMany(staff, 'cartoes-funcionarios')}
            >
              Exportar todos · {staff.length}
            </Button>
          </div>
        </div>
        <input ref={fileInput} type="file" accept="image/*" hidden onChange={onFile} />
        <StandardTable
          ariaLabel="Cartões dos funcionários"
          columns={columns}
          rows={rows}
          emptyMessage={loading ? 'A carregar cartões…' : 'Sem funcionários.'}
          renderRow={(member, rowNumber) => (
            <TableRow key={member.id} hover>
              <TableCell>{rowNumber}</TableCell>
              <TableCell>
                <Checkbox
                  size="small"
                  checked={selected.has(member.id)}
                  onChange={() => toggle(member.id)}
                  slotProps={{ input: { 'aria-label': `Escolher ${member.staffCode}` } }}
                />
              </TableCell>
              <TableCell>
                {photos[member.id]
                  ? <img src={photos[member.id]} alt="" width="38" height="48" style={{ objectFit: 'cover', display: 'block' }} />
                  : <span style={{ color: '#64748b' }}>Sem fotografia</span>}
              </TableCell>
              <TableCell>{member.staffCode}</TableCell>
              <TableCell>{displayText(nameOf(member))}</TableCell>
              <TableCell>{types[member.staffType]}</TableCell>
              <TableCell align="right">
                <Tooltip title="Ver cartão">
                  <IconButton aria-label={`Ver cartão de ${member.staffCode}`} onClick={() => setViewing(member)}>
                    <Eye size={18} />
                  </IconButton>
                </Tooltip>
                <Tooltip title={photos[member.id] ? 'Alterar fotografia' : 'Carregar fotografia'}>
                  <IconButton
                    aria-label={`Carregar fotografia de ${member.staffCode}`}
                    disabled={busy}
                    onClick={() => { uploadFor.current = member; fileInput.current?.click(); }}
                  >
                    <Camera size={18} />
                  </IconButton>
                </Tooltip>
                {photos[member.id] && (
                  <Tooltip title="Remover fotografia">
                    <IconButton color="error" aria-label={`Remover fotografia de ${member.staffCode}`} disabled={busy} onClick={() => removePhoto(member)}>
                      <Trash2 size={18} />
                    </IconButton>
                  </Tooltip>
                )}
                <Tooltip title="Exportar cartão (PDF, A5)">
                  <IconButton aria-label={`Exportar cartão de ${member.staffCode}`} disabled={busy} onClick={() => exportOne(member)}>
                    <FileDown size={18} />
                  </IconButton>
                </Tooltip>
              </TableCell>
            </TableRow>
          )}
        />
      </section>
      <Dialog open={Boolean(viewing)} onClose={() => setViewing(null)} fullWidth maxWidth="sm">
        <DialogTitle>Cartão de funcionário</DialogTitle>
        <DialogContent>
          {viewing && (
            <DigitalCard card={cardOf(viewing)} onDownloaded={() => recordStaffCardsIssued([viewing.id])} />
          )}
        </DialogContent>
        <DialogActions><Button onClick={() => setViewing(null)}>Fechar</Button></DialogActions>
      </Dialog>
    </section>
  );
}
