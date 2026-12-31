import StudentCoursesPanel from '../../components/StudentCoursesPanel';
import DetailList from '../../components/DetailList';
import { Fragment, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check, Eye, MessageSquareText, Pencil, Plus, Power, Trash2, UsersRound, X,
} from 'lucide-react';
import {
  Alert,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Stack,
  Tab,
  Tabs,
  TextField,
  TableCell,
  TableRow,
  Tooltip,
} from '@mui/material';
import SearchField from '../../components/SearchField';
import StandardTable from '../../components/StandardTable';
import DataExportMenu from '../../components/DataExportMenu';
import {
  approveStudentApplication,
  deleteStudent,
  deleteStudentApplication,
  getStudentApplications,
  getStudents,
  rejectStudentApplication,
  setStudentActive,
} from '../../services/api';
import WelcomeLetterDialog from '../../components/WelcomeLetterDialog';
import { initialPasswordOf } from '../../utils/welcomeLetter';
import { filterBySearch } from '../../utils/search';
import { toDisplayDate } from '../../utils/date';
import { formatMoney as formatMoneyValue } from '../../utils/money';

const columns = [
  { key: 'studentCode', label: 'Código do Estudante' },
  { key: 'name', label: 'Nome' },
  { key: 'fatherName', label: 'Nome do Pai' },
  { key: 'motherName', label: 'Nome da Mãe' },
  { key: 'gender', label: 'Género' },
  { key: 'birthDate', label: 'Data de Nascimento' },
  { key: 'biNumber', label: 'Número de BI' },
  { key: 'issueDate', label: 'Data de Emissão' },
  { key: 'expiryDate', label: 'Data de Validade' },
  { key: 'nuit', label: 'NUIT' },
  { key: 'country', label: 'País' },
  { key: 'naturality', label: 'Naturalidade' },
  { key: 'addressProvince', label: 'Província' },
  { key: 'addressDistrict', label: 'Distrito' },
  { key: 'address', label: 'Endereço' },
  { key: 'phone', label: 'Telefone' },
  { key: 'email', label: 'Email' },
  { key: 'whatsappNumber', label: 'WhatsApp' },
  { key: 'smsNumber', label: 'SMS' },
  { key: 'courseName', label: 'Curso' },
  { key: 'categoryName', label: 'Categoria' },
  { key: 'levelName', label: 'Nível' },
  { key: 'modalityName', label: 'Modalidade' },
  { key: 'duration', label: 'Duração' },
  { key: 'enrollmentDate', label: 'Data de Inscrição' },
  { key: 'monthlyFeeAmount', label: 'Mensalidade' },
  { key: 'monthlyFeeType', label: 'Tipo de Mensalidade' },
  { key: 'enrollmentFeeAmount', label: 'Taxa de Inscrição' },
  { key: 'enrollmentFeeType', label: 'Tipo de Taxa de Inscrição' },
  { key: 'manualFeeType', label: 'Tipo de Valor do Manual' },
  { key: 'manualFeeAmount', label: 'Valor do Manual' },
  { key: 'status', label: 'Estado' },
  { key: 'actions', label: 'Ações', align: 'right' },
];

const exportColumns = columns.filter(({ key }) => key !== 'actions');

const personalDetailFields = [
  ['Código do Estudante', (student) => student.studentCode],
  ['Nome', (student) => [student.firstName, student.surname].filter(Boolean).join(' ')],
  ['Nome do Pai', (student) => student.fatherName],
  ['Nome da Mãe', (student) => student.motherName],
  ['Género', (student) => student.gender],
  ['Data de Nascimento', (student) => formatDate(student.birthDate)],
  ['Número de BI', (student) => student.biNumber],
  ['Data de Emissão', (student) => formatDate(student.issueDate)],
  ['Data de Validade', (student) => formatDate(student.expiryDate)],
  ['NUIT', (student) => student.nuit],
  ['País', (student) => student.country],
  ['Naturalidade', (student) => joinLocation(student.birthDistrict, student.birthProvince)],
];

const addressDetailFields = [
  ['Província', (student) => student.addressProvince],
  ['Distrito', (student) => student.addressDistrict],
  ['Endereço', (student) => student.address],
  ['Telefone', (student) => student.phone],
  ['Email', (student) => student.email],
];

const notificationDetailFields = [
  ['WhatsApp', (student) => student.whatsappNumber],
  ['SMS', (student) => student.smsNumber],
];

const courseDetailFields = [
  ['Curso', (student) => student.courseName],
  ['Categoria', (student) => student.categoryName],
  ['Nível', (student) => student.levelName],
  ['Modalidade', (student) => student.modalityName],
  ['Duração', (student) => formatDuration(student.durationMonths)],
  ['Mensalidade', (student) => formatMoney(student.monthlyFeeAmount)],
  ['Tipo de Mensalidade', (student) => student.monthlyFeeType],
  ['Taxa de Inscrição', (student) => formatMoney(student.enrollmentFeeAmount)],
  ['Tipo de Taxa de Inscrição', (student) => student.enrollmentFeeType],
  ['Tipo de Valor do Manual', (student) => student.manualFeeType],
  ['Valor do Manual', (student) => formatMoney(student.manualFeeAmount)],
];

const studentColumns = columns.slice(0, columns.findIndex(({ key }) => key === 'courseName'));
const courseColumns = exportColumns.slice(studentColumns.length).filter(({ key }) => key !== 'status');

const statusColors = {
  Ativo: 'success', Inativo: 'default', Pendente: 'warning', Rejeitado: 'error',
};

const statusOf = (student) => {
  if (student.applicationId) return student.status === 'REJECTED' ? 'Rejeitado' : 'Pendente';
  return student.active ? 'Ativo' : 'Inativo';
};

// Gerir: ativos e por aprovar. Histórico: inativos e rejeitados.
const views = {
  manage: { title: 'Gerir', states: ['Ativo', 'Pendente'], file: 'estudantes', export: 'Lista de Estudantes' },
  history: { title: 'Histórico', states: ['Inativo', 'Rejeitado'], file: 'historico-estudantes', export: 'Histórico de Estudantes' },
  pending: { title: 'Pendentes', states: ['Pendente'], file: 'estudantes-pendentes', export: 'Estudantes Pendentes' },
  rejected: { title: 'Rejeitados', states: ['Rejeitado'], file: 'estudantes-rejeitados', export: 'Estudantes Rejeitados' },
};

/** Uma inscrição por aprovar apresentada como uma linha de estudante (ainda sem código). */
const fromApplication = ({ student, ...application }) => ({
  ...student,
  ...application,
  id: `inscricao-${application.applicationId}`,
  studentCode: null,
  active: false,
});

const fullName = (student) => [student?.firstName, student?.surname].filter(Boolean).join(' ');
const labelOf = (student) => student?.studentCode || fullName(student) || 'esta inscrição';

// Uma linha por curso; estudantes sem inscrição ficam com uma linha vazia.
const coursesOf = (student) => (student.courses?.length ? student.courses : [null]);

const studentValues = (student) => ({
  studentCode: displayValue(student.studentCode),
  name: displayValue([student.firstName, student.surname].filter(Boolean).join(' ')),
  fatherName: displayValue(student.fatherName),
  motherName: displayValue(student.motherName),
  gender: displayValue(student.gender),
  birthDate: displayValue(formatDate(student.birthDate)),
  biNumber: displayValue(student.biNumber),
  issueDate: displayValue(formatDate(student.issueDate)),
  expiryDate: displayValue(formatDate(student.expiryDate)),
  nuit: displayValue(student.nuit),
  country: displayValue(student.country),
  naturality: displayValue(joinLocation(student.birthDistrict, student.birthProvince)),
  addressProvince: displayValue(student.addressProvince),
  addressDistrict: displayValue(student.addressDistrict),
  address: displayValue(student.address),
  phone: displayValue(student.phone),
  email: displayValue(student.email),
  whatsappNumber: displayValue(student.whatsappNumber),
  smsNumber: displayValue(student.smsNumber),
  status: statusOf(student),
});

const courseValues = (student, course) => ({
  courseName: displayValue(course?.courseName),
  categoryName: displayValue(course?.categoryName),
  levelName: displayValue(course?.levelName),
  modalityName: displayValue(course?.modalityName),
  duration: displayValue(formatDuration(course?.durationMonths)),
  enrollmentDate: displayValue(formatDate(course?.enrollmentDate ?? student.enrollmentDate)),
  monthlyFeeAmount: displayValue(formatMoney(course?.monthlyFeeAmount)),
  monthlyFeeType: displayValue(course?.monthlyFeeType),
  enrollmentFeeAmount: displayValue(formatMoney(course?.enrollmentFeeAmount)),
  enrollmentFeeType: displayValue(course?.enrollmentFeeType),
  manualFeeType: displayValue(course?.manualFeeType),
  manualFeeAmount: displayValue(formatMoney(course?.manualFeeAmount)),
});

const getErrorMessage = (error) =>
  error.response?.data?.message || error.message || 'Não foi possível carregar os estudantes.';

function displayValue(value) {
  return value == null || value === '' ? '—' : value;
}

function formatDate(value) {
  return toDisplayDate(value);
}

function joinLocation(district, province) {
  return [district, province].filter(Boolean).join(', ');
}

function formatDuration(months) {
  if (!months) return '';
  const years = Math.floor(months / 12);
  const remainingMonths = months % 12;
  if (years && remainingMonths) {
    return `${years} ${years === 1 ? 'ano' : 'anos'} e ${remainingMonths} ${remainingMonths === 1 ? 'mês' : 'meses'}`;
  }
  if (years) return `${years} ${years === 1 ? 'ano' : 'anos'}`;
  return `${months} ${months === 1 ? 'mês' : 'meses'}`;
}

const formatMoney = (value) => formatMoneyValue(value, { empty: '' });

export default function StudentManagementPage({
  view = 'manage',
  // Secretaria: só inscrições; não aprova, não rejeita e não vê os estudantes já aprovados.
  registrar = false,
  onEdit,
  onEnroll,
  onStatusChanged,
  successMessage,
}) {
  const { title, file, export: exportTitle } = views[view];
  const [studentToApprove, setStudentToApprove] = useState(null);
  const [studentToReject, setStudentToReject] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [reasonOf, setReasonOf] = useState(null);
  const [deciding, setDeciding] = useState(false);
  const [welcomeStudent, setWelcomeStudent] = useState(null);
  const [notice, setNotice] = useState('');
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedStudent, setSelectedStudent] = useState(null);
  const [detailsTab, setDetailsTab] = useState(0);
  const [studentToDelete, setStudentToDelete] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [actionError, setActionError] = useState('');
  const [updatingStatusId, setUpdatingStatusId] = useState(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [approved, applications] = await Promise.all([
        registrar ? [] : getStudents(),
        getStudentApplications(),
      ]);
      setStudents([...applications.map(fromApplication), ...approved]);
    } catch (loadError) {
      setError(getErrorMessage(loadError));
    } finally {
      setLoading(false);
    }
  }, [registrar]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const filteredStudents = useMemo(
    () => filterBySearch(
      students.filter((student) => views[view].states.includes(statusOf(student))),
      searchTerm,
      (student) => [
      ...Object.values(student).filter((value) => value != null && typeof value !== 'object'),
      statusOf(student),
      joinLocation(student.birthDistrict, student.birthProvince),
      ...coursesOf(student).flatMap((course) => Object.values(courseValues(student, course))),
      ],
    ),
    [students, searchTerm, view],
  );

  const exportRows = useMemo(() => filteredStudents.flatMap((student) => {
    const values = studentValues(student);
    return coursesOf(student).map((course) => ({ ...values, ...courseValues(student, course) }));
  }), [filteredStudents]);

  const confirmDelete = async () => {
    if (!studentToDelete) return;
    setDeleting(true);
    setActionError('');
    try {
      if (studentToDelete.applicationId) {
        await deleteStudentApplication(studentToDelete.applicationId);
      } else {
        await deleteStudent(studentToDelete.id);
      }
      setStudentToDelete(null);
      await loadStudents();
    } catch (deleteError) {
      setActionError(getErrorMessage(deleteError));
    } finally {
      setDeleting(false);
    }
  };

  const approve = async () => {
    const student = studentToApprove;
    setDeciding(true);
    setActionError('');
    try {
      const result = await approveStudentApplication(student.applicationId);
      setNotice(`${result.studentName} foi aprovado. Código: ${result.studentCode}.`);
      setWelcomeStudent({
        code: result.studentCode,
        name: result.studentName,
        password: initialPasswordOf(student.phone, student.whatsappNumber, student.smsNumber),
      });
      await loadStudents();
    } catch (approveError) {
      setActionError(getErrorMessage(approveError));
    } finally {
      setDeciding(false);
      setStudentToApprove(null);
    }
  };

  const reject = async () => {
    setDeciding(true);
    setActionError('');
    try {
      await rejectStudentApplication(studentToReject.applicationId, rejectionReason.trim());
      setNotice(`A inscrição de ${fullName(studentToReject)} foi rejeitada.`);
      await loadStudents();
    } catch (rejectError) {
      setActionError(getErrorMessage(rejectError));
    } finally {
      setDeciding(false);
      setStudentToReject(null);
    }
  };

  const toggleStudentStatus = async (student) => {
    setUpdatingStatusId(student.id);
    setActionError('');
    try {
      await setStudentActive(student.id, !student.active);
      onStatusChanged?.(student, !student.active);
    } catch (statusError) {
      setActionError(getErrorMessage(statusError));
    } finally {
      setUpdatingStatusId(null);
    }
  };

  return (
    <section className="cacoin-course-page">
      <header className="cacoin-page-heading">
        <div>
          <p className="cacoin-eyebrow">Estudantes</p>
          <h1>{title}</h1>
        </div>
        <div className="cacoin-page-heading-actions">
          <SearchField value={searchTerm} onChange={setSearchTerm} />
          <DataExportMenu
            columns={exportColumns}
            rows={exportRows}
            filename={file}
            title={exportTitle}
            disabled={loading}
            onError={(exportError) => setActionError(exportError.message)}
          />
          {view === 'manage' && (
            <Button variant="contained" startIcon={<Plus size={17} />} onClick={onEnroll}>
              Inscrever estudante
            </Button>
          )}
        </div>
      </header>

      {(notice || successMessage) && (
        <Alert severity="success" sx={{ mb: 2 }}>
          {notice || successMessage}
        </Alert>
      )}
      {actionError && <Alert severity="error" sx={{ mb: 2 }}>{actionError}</Alert>}
      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}

      <StandardTable
        className="cacoin-grouped-table"
        // Uma inscrição por aprovar ainda não é estudante: a auditoria é a da inscrição.
        audit={(row) => (row.applicationId
          ? { entity: 'StudentApplication', id: row.applicationId }
          : { entity: 'Student', id: row.id })}
        ariaLabel="Lista de estudantes"
        columns={columns}
        emptyMessage={error
          ? 'Não foi possível carregar os estudantes.'
          : searchTerm.trim()
            ? 'Nenhum estudante corresponde à pesquisa.'
            : {
              manage: 'Ainda não existem estudantes ativos.',
              history: 'Ainda não existem estudantes no histórico.',
              pending: 'Não existem estudantes pendentes.',
              rejected: 'Não existem estudantes rejeitados.',
            }[view]}
        loading={loading}
        rows={filteredStudents}
        renderRow={(student, rowNumber) => {
          const courses = coursesOf(student);
          const span = courses.length;
          const values = studentValues(student);
          return (
            <Fragment key={student.id}>
              {courses.map((course, index) => {
                const details = courseValues(student, course);
                return (
                  <TableRow key={course?.enrollmentId ?? course?.courseId ?? 'none'} className="cacoin-grouped-row">
                    {index === 0 && (
                      <>
                        <TableCell rowSpan={span}>{rowNumber}</TableCell>
                        {studentColumns.map(({ key }) => (
                          <TableCell key={key} rowSpan={span}>
                            {key === 'name' ? (
                              <span className="cacoin-level-name">
                                <UsersRound size={17} aria-hidden="true" />
                                {values.name}
                              </span>
                            ) : values[key]}
                          </TableCell>
                        ))}
                      </>
                    )}
                    {courseColumns.map(({ key }) => <TableCell key={key}>{details[key]}</TableCell>)}
                    {index === 0 && (
                      <TableCell rowSpan={span}>
                        <Chip size="small" label={values.status} color={statusColors[values.status]} />
                      </TableCell>
                    )}
                    {index === 0 && (
                    <TableCell align="right" rowSpan={span}>
                      <Stack direction="row" justifyContent="flex-end" spacing={0.5}>
                        <Tooltip title="Ver dados do estudante">
                          <IconButton
                            aria-label={`Ver dados de ${labelOf(student)}`}
                            onClick={() => {
                              setDetailsTab(0);
                              setSelectedStudent(student);
                            }}
                          >
                            <Eye size={17} />
                          </IconButton>
                        </Tooltip>
                        <Tooltip title="Editar estudante">
                          <IconButton
                            aria-label={`Editar ${labelOf(student)}`}
                            onClick={() => onEdit(student)}
                          >
                            <Pencil size={17} />
                          </IconButton>
                        </Tooltip>
                        {student.status === 'REJECTED' && (
                          <Tooltip title="Ver motivo da rejeição">
                            <IconButton
                              aria-label={`Ver motivo da rejeição de ${labelOf(student)}`}
                              onClick={() => setReasonOf(student)}
                            >
                              <MessageSquareText size={17} />
                            </IconButton>
                          </Tooltip>
                        )}
                        {!registrar && student.applicationId && (view === 'pending' || view === 'rejected') && (
                          <Tooltip title={student.canDecide
                            ? 'Aprovar'
                            : 'A aprovação tem de ser feita por outro utilizador'}
                          >
                            <span>
                              <IconButton
                                color="success"
                                aria-label={`Aprovar ${labelOf(student)}`}
                                disabled={!student.canDecide}
                                onClick={() => setStudentToApprove(student)}
                              >
                                <Check size={17} />
                              </IconButton>
                            </span>
                          </Tooltip>
                        )}
                        {!registrar && view === 'pending' && student.canDecide && (
                          <Tooltip title="Rejeitar">
                            <IconButton
                              color="error"
                              aria-label={`Rejeitar ${labelOf(student)}`}
                              onClick={() => {
                                setRejectionReason('');
                                setStudentToReject(student);
                              }}
                            >
                              <X size={17} />
                            </IconButton>
                          </Tooltip>
                        )}
                        {!student.applicationId && (
                        <Tooltip title={student.active ? 'Desativar estudante' : 'Ativar estudante'}>
                          <span>
                            <IconButton
                              className={student.active
                                ? 'cacoin-table-action-deactivate'
                                : 'cacoin-table-action-activate'}
                              aria-label={`${student.active ? 'Desativar' : 'Ativar'} ${student.studentCode}`}
                              onClick={() => toggleStudentStatus(student)}
                              disabled={updatingStatusId === student.id}
                            >
                              <Power size={17} />
                            </IconButton>
                          </span>
                        </Tooltip>
                        )}
                        {student.canDelete && (
                          <Tooltip title="Apagar estudante">
                            <IconButton
                              className="cacoin-table-action-delete"
                              aria-label={`Apagar ${labelOf(student)}`}
                              color="error"
                              onClick={() => setStudentToDelete(student)}
                            >
                              <Trash2 size={17} />
                            </IconButton>
                          </Tooltip>
                        )}
                      </Stack>
                    </TableCell>
                    )}
                  </TableRow>
                );
              })}
            </Fragment>
          );
        }}
      />

      <Dialog
        open={Boolean(selectedStudent)}
        onClose={() => setSelectedStudent(null)}
        fullWidth
        maxWidth="md"
      >
        <DialogTitle>
          Dados do estudante — {labelOf(selectedStudent)}
        </DialogTitle>
        <DialogContent>
          <Tabs
            value={detailsTab}
            onChange={(_, value) => setDetailsTab(value)}
            aria-label="Separadores dos dados do estudante"
            sx={{ mb: 2, borderBottom: 1, borderColor: 'divider' }}
          >
            <Tab label="Dados Pessoais" />
            <Tab label="Endereço" />
            <Tab label="Detalhes do Curso" />
            <Tab label="Notificações" />
          </Tabs>
          <DetailList
            rows={[personalDetailFields, addressDetailFields, courseDetailFields, notificationDetailFields][detailsTab]
              .map(([label, getValue]) => [label, displayValue(getValue(selectedStudent ?? {}))])}
          />
          {detailsTab === 2 && selectedStudent && !selectedStudent.applicationId && (
            <StudentCoursesPanel studentId={selectedStudent.id} />
          )}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSelectedStudent(null)}>Fechar</Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={Boolean(studentToDelete)}
        onClose={() => !deleting && setStudentToDelete(null)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle>Apagar estudante</DialogTitle>
        <DialogContent>
          Tem a certeza de que pretende apagar {labelOf(studentToDelete)}?
          {!studentToDelete?.applicationId && ' As inscrições associadas também serão apagadas.'}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStudentToDelete(null)} disabled={deleting}>
            Cancelar
          </Button>
          <Button color="error" variant="contained" onClick={confirmDelete} disabled={deleting}>
            {deleting ? 'A apagar…' : 'Apagar'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(studentToApprove)} onClose={() => !deciding && setStudentToApprove(null)} fullWidth maxWidth="xs">
        <DialogTitle>Aprovar estudante</DialogTitle>
        <DialogContent>
          Aprovar a inscrição de {fullName(studentToApprove)}? O código será gerado e o estudante
          ficará ativo.
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStudentToApprove(null)} disabled={deciding}>Cancelar</Button>
          <Button color="success" variant="contained" onClick={approve} disabled={deciding}>
            {deciding ? 'A aprovar…' : 'Aprovar'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(studentToReject)} onClose={() => !deciding && setStudentToReject(null)} fullWidth maxWidth="sm">
        <DialogTitle>Rejeitar — {fullName(studentToReject)}</DialogTitle>
        <DialogContent>
          <TextField
            autoFocus
            fullWidth
            required
            multiline
            minRows={3}
            margin="dense"
            label="Motivo da rejeição"
            value={rejectionReason}
            onChange={(event) => setRejectionReason(event.target.value)}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setStudentToReject(null)} disabled={deciding}>Cancelar</Button>
          <Button
            color="error"
            variant="contained"
            onClick={reject}
            disabled={deciding || !rejectionReason.trim()}
          >
            {deciding ? 'A rejeitar…' : 'Rejeitar'}
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog open={Boolean(reasonOf)} onClose={() => setReasonOf(null)} fullWidth maxWidth="sm">
        <DialogTitle>Motivo da rejeição — {fullName(reasonOf)}</DialogTitle>
        <DialogContent>
          <p style={{ whiteSpace: 'pre-wrap' }}>{reasonOf?.rejectionReason}</p>
          {reasonOf?.rejectedBy && <p>Rejeitado por {[reasonOf.rejectedBy, reasonOf.rejectedByName].filter(Boolean).join(' - ')}</p>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setReasonOf(null)}>Fechar</Button>
        </DialogActions>
      </Dialog>

      <WelcomeLetterDialog student={welcomeStudent} onClose={() => setWelcomeStudent(null)} />
    </section>
  );
}
