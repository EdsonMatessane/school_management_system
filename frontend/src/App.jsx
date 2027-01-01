import { syncInstitutionProfile } from './services/api';
import { isHrProfileSection } from './components/teacherNav';
import { getPortalKind, setPersonalScope, setTeacherMode } from './utils/teacherMode';
import { Suspense, lazy, useEffect, useState } from 'react';
import Layout from './components/Layout';
import StaffShell from './pages/staffportal/StaffShell';
import './styles.css';
import {
  StudentLookUpSearch,
  ModulesManagement,
  StudentEnrollmentPage,
  StudentManagementPage,
  StudentCardsPage,
  StudentFeesManagement,
  StudentEnrollmentPayments,
  StudentExamCreatePage,
  StudentExamManagementPage,
  TestDashboardPage,
  TestRegistrationPage,
  TestSettingsManagement,
  ExamDashboardPage,
  ExamRegistrationPage,
  ExamSettingsManagement,
  UniformDashboardPage,
  UniformOrderPage,
  UniformSettingsManagement,
  GraduationDashboardPage,
  GraduationRegistrationPage,
  GraduationParticipantsPage,
  GraduationGraduatesPage,
  GraduationSettingsManagement,
  SuspensionDashboardPage,
  SuspensionRegistrationPage,
  SuspensionSettingsManagement,
  AttendanceDashboardPage,
  AttendanceRegisterPage,
  AttendanceTablesPage,
  AssessmentNewRecordPage,
  AssessmentPendingPage,
  AssessmentGradesPage,
  PautaDashboardPage,
  PautaNewPage,
  PautaListPage,
  PautaPendingPage,
  PautaRejectedPage,
  PautaSettingsManagement,
  StaffDocumentTypesPage,
  StaffExpirationPage,
  FinanceDashboardPage,
  SalaryRegistrationPage,
  SalaryPaymentsPage,
  SalaryPendingPage,
  SalaryDebtsPage,
  SalaryReportsPage,
  FinanceSettingsManagement,
  PositionSettingsManagement,
  OnlineClassesPage,
  OnlineClassesDashboardPage,
  OnlineClassPlatformPage,
  OnlineClassesRegistrationPage,
  OnlineClassesSettingsManagement,
  OnlineAttendanceSettingsManagement,
  LeaveDashboardPage,
  LeaveRequestPage,
  BackupManagement,
  PartitionSettingsManagement,
  FineSettingsManagement,
  LeaveSettingsManagement,
  MobileMoneySettingsManagement,
  MobileMoneyPayPage,
  MobileMoneyTransactionsPage,
  DashboardPage,
  UserAccountsPage,
  UserDashboardPage,
  UserLogsManagement,
  UserSettingsManagement,
  StudentRequestDashboardPage,
  StudentRequestPage,
  RequestSettingsManagement,
  ExpensesDashboardPage,
  ExpenseRecordsPage,
  ReturnRequestPage,
  ExpenseSettingsManagement,
  NotificationDashboardPage,
  NotificationMessagesPage,
  NotificationSettingsManagement,
  StaffAttendanceDashboardPage,
  StaffAttendanceRegisterPage,
  StaffAttendanceTablesPage,
} from './lazyPages';
import {
  availableThemes,
  themeStorageKey,
  logoStorageKey,
  staffEnrollmentPages,
  staffManagementPages,
  studentSectionLabels,
  studentFeeViews,
  staffSection,
  testRegistrationSection,
  examRegistrationSection,
  uniformOrderSection,
  graduationRegistrationSection,
  suspensionSection,
  attendanceTableSection,
  financePaymentModes,
  financeRegistrationSection,
  staffAttendanceSection,
  expenseRecordSections,
  schoolSectionLabels,
} from './appSections';

// Páginas carregadas só quando se abrem, para o ficheiro inicial ser mais leve.
const ReportsPage = lazy(() => import('./pages/reports/ReportsPage'));
const CoursesManagement = lazy(() => import('./pages/courses/courses/CoursesManagement'));
const CategoriesManagement = lazy(() => import('./pages/courses/categories/CategoriesManagement'));
const EnrollmentFeesManagement = lazy(() => import('./pages/courses/enrollmentfees/EnrollmentFeesManagement'));
const LevelsManagement = lazy(() => import('./pages/courses/levels/LevelsManagement'));
const ManualFeesManagement = lazy(() => import('./pages/courses/manualfees/ManualFeesManagement'));
const ModalitiesManagement = lazy(() => import('./pages/courses/modalities/ModalitiesManagement'));
const MonthlyFeesManagement = lazy(() => import('./pages/courses/monthlyfees/MonthlyFeesManagement'));
const DisciplinesManagement = lazy(() => import('./pages/modules/disciplines/DisciplinesManagement'));
const SettingsManagement = lazy(() => import('./pages/settings/SettingsManagement'));
const PaymentMethodsManagement = lazy(() => import('./pages/settings/payments/PaymentMethodsManagement'));
const PaymentPeriodManagement = lazy(() => import('./pages/settings/payments/PaymentPeriodManagement'));
const SchoolManagement = lazy(() => import('./pages/settings/myschool/SchoolManagement'));
const SchoolCustomization = lazy(() => import('./pages/settings/myschool/SchoolCustomization'));
const SchoolReportManagement = lazy(() => import('./pages/settings/myschool/SchoolReportManagement'));
const WelcomeLetterManagement = lazy(() => import('./pages/settings/myschool/WelcomeLetterManagement'));
const StaffCardsPage = lazy(() => import('./pages/staff/StaffCardsPage'));
const LicenseSettings = lazy(() => import('./pages/settings/LicenseSettings'));
const TasksManagement = lazy(() => import('./pages/tasks/TasksManagement'));
const TaskDashboard = lazy(() => import('./pages/tasks/TaskDashboard'));
const ForwardedTasksPage = lazy(() => import('./pages/staffportal/ForwardedTasksPage'));
const CertificateManagementPage = lazy(() => import('./pages/certificates/CertificateManagementPage'));
const SharedCertificatesPage = lazy(() => import('./pages/certificates/SharedCertificatesPage'));

// Menus de certificados: secção -> estágio mostrado na página.
const certificateAdminStages = {
  'certificates-manage': 'all',
  'certificates-to-print': 'toPrint',
  'certificates-to-deliver': 'toDeliver',
  'certificates-printed': 'printed',
  'certificates-delivered': 'delivered',
};
const certificateHrStages = {
  'certificates-shared': 'shared',
  'shared-to-print': 'toPrint',
  'shared-to-deliver': 'toDeliver',
  'shared-printed': 'printed',
  'shared-delivered': 'delivered',
};
const SecretaryDashboardPage = lazy(() => import('./pages/secretary/SecretaryDashboardPage'));
const TeacherCoursesPage = lazy(() => import('./pages/teacher/TeacherCoursesPage'));
const TeacherDocumentsPage = lazy(() => import('./pages/teacher/TeacherDocumentsPage'));
const TeacherNotificationsPage = lazy(() => import('./pages/teacher/TeacherNotificationsPage'));
const TeacherProfilePage = lazy(() => import('./pages/teacher/TeacherProfilePage'));
const TeacherStudentsPage = lazy(() => import('./pages/teacher/TeacherStudentsPage'));

const studentViews = {
  'student-manage': 'manage',
  'student-history': 'history',
  'student-pending': 'pending',
  'student-rejected': 'rejected',
};

// Secção de onde veio o estudante que está a ser editado.
const studentSectionOf = (student) => {
  if (student?.applicationId) {
    return student.status === 'REJECTED' ? 'student-rejected' : 'student-pending';
  }
  return student?.active === false ? 'student-history' : 'student-manage';
};

export default function App({ teacher = false, hr = false, secretary = false }) {
  const [activeSection, setActiveSection] = useState(
    secretary ? 'secretary-dashboard' : teacher || hr ? 'teacher-info' : 'dashboard',
  );
  // RH e Secretaria: as páginas de «Meu Perfil» são pessoais; as outras são o sistema.
  const personalPage = (hr || secretary) && isHrProfileSection(activeSection);
  if (hr || secretary) {
    setTeacherMode(personalPage);
    setPersonalScope(personalPage);
  }
  const [studentNotice, setStudentNotice] = useState('');
  const [editingStudent, setEditingStudent] = useState(null);
  const [examNotice, setExamNotice] = useState('');
  const [editingExam, setEditingExam] = useState(null);
  const [staffNotice, setStaffNotice] = useState('');
  const [editingStaff, setEditingStaff] = useState(null);
  const [editingOnlineLesson, setEditingOnlineLesson] = useState(null);
  const [theme, setTheme] = useState(() => {
    const savedTheme = window.localStorage.getItem(themeStorageKey);
    return availableThemes.includes(savedTheme) ? savedTheme : 'blue';
  });
  const [logo, setLogo] = useState(
    () => window.localStorage.getItem(logoStorageKey) || '',
  );
  const currentStaffSection = staffSection(activeSection);
  const currentTestRegistrationSection = testRegistrationSection(activeSection);
  const currentExamRegistrationSection = examRegistrationSection(activeSection);
  const currentUniformOrderSection = uniformOrderSection(activeSection);
  const currentGraduationRegistrationSection =
    graduationRegistrationSection(activeSection);
  const currentSuspensionSection = suspensionSection(activeSection);
  const currentFinanceRegistrationSection =
    financeRegistrationSection(activeSection);
  const currentFinancePaymentMode = financePaymentModes[activeSection];
  const currentAttendanceTableSection = attendanceTableSection(activeSection);
  const currentExpenseRecordSection = expenseRecordSections[activeSection];
  const currentStaffAttendanceSection = staffAttendanceSection(activeSection);
  const CurrentStaffEnrollmentPage = currentStaffSection
    ? staffEnrollmentPages[currentStaffSection.type]
    : null;
  const CurrentStaffManagementPage = currentStaffSection
    ? staffManagementPages[currentStaffSection.type]
    : null;

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  const changeSection = (section) => {
    // Abrir uma página pelo menu não mantém a inscrição que estava a ser editada.
    setEditingStudent(null);
    setStudentNotice('');
    setEditingOnlineLesson(null);
    setEditingExam(null);
    setExamNotice('');
    setActiveSection(section);
  };

  const saveTheme = (newTheme) => {
    if (!availableThemes.includes(newTheme)) {
      throw new Error('O tema selecionado não é válido.');
    }
    window.localStorage.setItem(themeStorageKey, newTheme);
    setTheme(newTheme);
  };

  const saveLogo = (newLogo) => {
    if (newLogo) {
      window.localStorage.setItem(logoStorageKey, newLogo);
    } else {
      window.localStorage.removeItem(logoStorageKey);
    }
    setLogo(newLogo);
    syncInstitutionProfile();
  };

  const teacherPages = {
    'teacher-info': <TeacherProfilePage theme={theme} onThemeChange={saveTheme} />,
    'teacher-courses': <TeacherCoursesPage />,
    'teacher-students': <TeacherStudentsPage />,
    'teacher-documents': <TeacherDocumentsPage />,
    'teacher-notifications': <TeacherNotificationsPage />,
    'profile-finance-dashboard': <FinanceDashboardPage />,
    'profile-finance-processed': <SalaryPaymentsPage mode="processed" />,
    'staff-forwarded-todo': <ForwardedTasksPage />,
    'staff-forwarded-done': <ForwardedTasksPage done />,
  };

  // O portal dos funcionários «outros» usa a estrutura do portal do estudante.
  const Shell = teacher && getPortalKind() === 'other' ? StaffShell : Layout;

  return (
    <Shell
      activeSection={activeSection}
      onSectionChange={changeSection}
      logo={logo}
      teacher={teacher}
      hr={hr}
      secretary={secretary}
    >
      <Suspense fallback={<p>A carregar…</p>}>
      {(teacher || hr || secretary) && teacherPages[activeSection] ? teacherPages[activeSection] : activeSection === 'secretary-dashboard' && secretary ? (
        <SecretaryDashboardPage />
      ) : activeSection === 'staff-cards' && !teacher ? (
        <StaffCardsPage />
      ) : activeSection === 'settings-license' ? (
        <LicenseSettings />
      ) : activeSection === 'settings' ||
      activeSection === 'settings-form' ||
      activeSection === 'staff-form' ? (
        <SettingsManagement
          formMode={
            activeSection === 'settings-form' || activeSection === 'staff-form'
          }
          formType={activeSection === 'staff-form' ? 'staff' : 'student'}
        />
      ) : activeSection === 'payment-methods' ? (
        <PaymentMethodsManagement />
      ) : activeSection === 'payment-period' ? (
        <PaymentPeriodManagement />
      ) : activeSection.startsWith('settings-tests-') ? (
        <Suspense fallback={<p>A carregar as definições de testes…</p>}>
          <TestSettingsManagement
            mode={activeSection.slice('settings-tests-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-exams-') ? (
        <Suspense fallback={<p>A carregar as definições de exames…</p>}>
          <ExamSettingsManagement
            mode={activeSection.slice('settings-exams-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-uniforms-') ? (
        <Suspense fallback={<p>A carregar as definições de uniforme…</p>}>
          <UniformSettingsManagement
            mode={activeSection.slice('settings-uniforms-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-graduations-') ? (
        <Suspense fallback={<p>A carregar as definições de graduação…</p>}>
          <GraduationSettingsManagement
            mode={activeSection.slice('settings-graduations-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-suspensions-') ? (
        <Suspense fallback={<p>A carregar as definições de trancamento…</p>}>
          <SuspensionSettingsManagement
            mode={activeSection.slice('settings-suspensions-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-pautas-') ? (
        <Suspense fallback={<p>A carregar as definições de pautas…</p>}>
          <PautaSettingsManagement
            mode={activeSection.slice('settings-pautas-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-finance-') ? (
        <Suspense fallback={<p>A carregar as definições de finanças…</p>}>
          <FinanceSettingsManagement
            mode={activeSection.slice('settings-finance-'.length)}
          />
        </Suspense>
      ) : activeSection === 'settings-positions-list' ? (
        <Suspense fallback={<p>A carregar os cargos…</p>}>
          <PositionSettingsManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-online-classes-') ? (
        <Suspense fallback={<p>A carregar as definições das aulas online…</p>}>
          <OnlineClassesSettingsManagement
            mode={activeSection.slice('settings-online-classes-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-online-attendance-') ? (
        <Suspense fallback={<p>A carregar as definições das presenças…</p>}>
          <OnlineAttendanceSettingsManagement
            mode={activeSection.slice('settings-online-attendance-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-backup-') ? (
        <Suspense fallback={<p>A carregar os backups…</p>}>
          <BackupManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-partitions-') ? (
        <Suspense fallback={<p>A carregar a repartição…</p>}>
          <PartitionSettingsManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-fines-') ? (
        <Suspense fallback={<p>A carregar as definições das multas…</p>}>
          <FineSettingsManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-leaves-') ? (
        <Suspense fallback={<p>A carregar as definições dos pedidos de saída…</p>}>
          <LeaveSettingsManagement
            mode={activeSection.slice('settings-leaves-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-mobile-money-') ? (
        <Suspense fallback={<p>A carregar as definições do Mobile Money…</p>}>
          <MobileMoneySettingsManagement
            mode={activeSection.slice('settings-mobile-money-'.length)}
          />
        </Suspense>
      ) : activeSection === 'mobile-money-pay' ? (
        <Suspense fallback={<p>A carregar o Mobile Money…</p>}>
          <MobileMoneyPayPage />
        </Suspense>
      ) : activeSection.startsWith('mobile-money-') ? (
        <Suspense fallback={<p>A carregar o Mobile Money…</p>}>
          <MobileMoneyTransactionsPage
            key={activeSection}
            mode={activeSection.slice('mobile-money-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('reports-') ? (
        <Suspense fallback={<p>A carregar…</p>}>
          <ReportsPage key={activeSection} annual={activeSection === 'reports-annual'} />
        </Suspense>
      ) : activeSection === 'dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard…</p>}>
          <DashboardPage />
        </Suspense>
      ) : activeSection === 'settings-users-logs' ? (
        <Suspense fallback={<p>A carregar os logs…</p>}>
          <UserLogsManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-users-') ? (
        <Suspense fallback={<p>A carregar as definições dos usuários…</p>}>
          <UserSettingsManagement
            mode={activeSection.slice('settings-users-'.length)}
          />
        </Suspense>
      ) : activeSection === 'users-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard dos usuários…</p>}>
          <UserDashboardPage />
        </Suspense>
      ) : activeSection.startsWith('users-students-') ? (
        <Suspense fallback={<p>A carregar os usuários…</p>}>
          {activeSection === 'users-students-dashboard' ? (
            <UserDashboardPage scope="students" />
          ) : (
            <UserAccountsPage
              key={activeSection}
              kind="STUDENT"
              status={activeSection.slice('users-students-'.length)}
            />
          )}
        </Suspense>
      ) : activeSection.startsWith('users-staff-') ? (
        <Suspense fallback={<p>A carregar os usuários…</p>}>
          {activeSection === 'users-staff-dashboard' ? (
            <UserDashboardPage scope="staff" />
          ) : (
            <UserAccountsPage
              key={activeSection}
              kind="STAFF"
              status={activeSection.slice('users-staff-'.length)}
            />
          )}
        </Suspense>
      ) : activeSection.startsWith('settings-requests-') ? (
        <Suspense fallback={<p>A carregar as definições dos pedidos…</p>}>
          <RequestSettingsManagement
            mode={activeSection.slice('settings-requests-'.length)}
          />
        </Suspense>
      ) : activeSection === 'student-requests-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard dos pedidos…</p>}>
          <StudentRequestDashboardPage />
        </Suspense>
      ) : activeSection.startsWith('student-requests-') ? (
        <Suspense fallback={<p>A carregar os pedidos…</p>}>
          <StudentRequestPage
            key={activeSection}
            mode={activeSection.slice('student-requests-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-expenses-') ? (
        <Suspense fallback={<p>A carregar as definições das despesas…</p>}>
          <ExpenseSettingsManagement
            mode={activeSection.slice('settings-expenses-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-notifications-') ? (
        <Suspense fallback={<p>A carregar as definições das notificações…</p>}>
          <NotificationSettingsManagement
            mode={activeSection.slice('settings-notifications-'.length)}
          />
        </Suspense>
      ) : currentStaffAttendanceSection ? (
        <Suspense fallback={<p>A carregar as presenças dos funcionários…</p>}>
          {currentStaffAttendanceSection.page === 'dashboard' ? (
            <StaffAttendanceDashboardPage
              key={currentStaffAttendanceSection.type}
              type={currentStaffAttendanceSection.type}
            />
          ) : currentStaffAttendanceSection.page === 'register' ? (
            <StaffAttendanceRegisterPage
              key={currentStaffAttendanceSection.type}
              type={currentStaffAttendanceSection.type}
            />
          ) : (
            <StaffAttendanceTablesPage
              key={activeSection}
              type={currentStaffAttendanceSection.type}
              mode={currentStaffAttendanceSection.page}
              readOnly={teacher || personalPage}
            />
          )}
        </Suspense>
      ) : activeSection === 'staff-leaves-dashboard' || activeSection === 'profile-leaves-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard dos pedidos de saída…</p>}>
          <LeaveDashboardPage />
        </Suspense>
      ) : activeSection === 'staff-leaves-request' ||
        activeSection === 'staff-leaves-list' ||
        activeSection === 'profile-leaves-request' ||
        activeSection === 'profile-leaves-list' ? (
        <Suspense fallback={<p>A carregar os pedidos de saída…</p>}>
          <LeaveRequestPage
            key={activeSection}
            mode={activeSection.endsWith('-leaves-request') ? 'request' : 'list'}
            teacher={teacher || personalPage}
          />
        </Suspense>
      ) : activeSection === 'expenses-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard das despesas…</p>}>
          <ExpensesDashboardPage />
        </Suspense>
      ) : activeSection === 'expenses-returns-new' ? (
        <Suspense fallback={<p>A carregar a devolução…</p>}>
          <ReturnRequestPage />
        </Suspense>
      ) : currentExpenseRecordSection ? (
        <Suspense fallback={<p>A carregar as despesas…</p>}>
          <ExpenseRecordsPage
            key={activeSection}
            {...currentExpenseRecordSection}
          />
        </Suspense>
      ) : activeSection === 'notifications-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard das notificações…</p>}>
          <NotificationDashboardPage />
        </Suspense>
      ) : activeSection === 'notifications-whatsapp' ||
        activeSection === 'notifications-sms' ? (
        <Suspense fallback={<p>A carregar as mensagens…</p>}>
          <NotificationMessagesPage
            key={activeSection}
            channelKey={activeSection.slice('notifications-'.length)}
          />
        </Suspense>
      ) : activeSection === 'school-info' ? (
        <SchoolManagement />
      ) : activeSection === 'school-customization' ? (
        <SchoolCustomization
          theme={theme}
          onThemeChange={saveTheme}
          logo={logo}
          onLogoChange={saveLogo}
        />
      ) : activeSection === 'school-welcome-letter' ? (
        <WelcomeLetterManagement />
      ) : activeSection === 'school-report-header' ||
        activeSection === 'school-report-footer' ? (
        <SchoolReportManagement
          mode={activeSection === 'school-report-header' ? 'header' : 'footer'}
          logo={logo}
        />
      ) : activeSection === 'tasks-dashboard' ? (
        <TaskDashboard onNavigate={setActiveSection} />
      ) : activeSection === 'tasks' || activeSection.startsWith('tasks-') ? (
        <TasksManagement
          view={
            activeSection === 'tasks'
              ? 'all'
              : activeSection.slice('tasks-'.length)
          }
        />
      ) : schoolSectionLabels[activeSection] ? (
        <section className="cacoin-course-page">
          <header className="cacoin-page-heading">
            <div>
              <p className="cacoin-eyebrow">Minha Escola</p>
              <h1>{schoolSectionLabels[activeSection]}</h1>
            </div>
          </header>
          <p>Esta área será implementada na próxima etapa.</p>
        </section>
      ) : activeSection in certificateAdminStages ? (
        <Suspense fallback={<p>A carregar os certificados…</p>}>
          <CertificateManagementPage stage={certificateAdminStages[activeSection]} />
        </Suspense>
      ) : activeSection in certificateHrStages ? (
        <Suspense fallback={<p>A carregar os certificados compartilhados…</p>}>
          <SharedCertificatesPage stage={certificateHrStages[activeSection]} />
        </Suspense>
      ) : activeSection === 'search-student' ? (
        <Suspense fallback={<p>A carregar a pesquisa…</p>}>
          <StudentLookUpSearch />
        </Suspense>
      ) : activeSection === 'student-enroll' ? (
        <Suspense fallback={<p>A carregar formulário de inscrição…</p>}>
          <StudentEnrollmentPage
            student={editingStudent}
            onCancel={() => {
              // A Secretaria não tem «Gerir»: sem inscrição em edição, volta a Pendentes.
              const returnSection = secretary && !editingStudent?.applicationId
                ? 'student-pending'
                : studentSectionOf(editingStudent);
              setEditingStudent(null);
              setActiveSection(returnSection);
            }}
            onEnrolled={() => {
              setEditingStudent(null);
              setStudentNotice('Inscrição guardada. Aguarda a aprovação de outro utilizador.');
              setActiveSection('student-pending');
            }}
            onUpdated={(studentCode) => {
              // Uma inscrição editada volta sempre a Pendentes.
              const returnSection = editingStudent?.applicationId
                ? 'student-pending'
                : studentSectionOf(editingStudent);
              setEditingStudent(null);
              setStudentNotice(studentCode
                ? `Estudante ${studentCode} atualizado com sucesso.`
                : 'Inscrição atualizada. Voltou a Pendentes.');
              setActiveSection(returnSection);
            }}
          />
        </Suspense>
      ) : activeSection === 'student-cards' ? (
        <Suspense fallback={<p>A carregar cartões…</p>}>
          <StudentCardsPage />
        </Suspense>
      ) : studentViews[activeSection] ? (
        <Suspense fallback={<p>A carregar estudantes…</p>}>
          <StudentManagementPage
            key={activeSection}
            view={studentViews[activeSection]}
            registrar={secretary}
            successMessage={studentNotice}
            onStatusChanged={(student, active) => {
              setStudentNotice(
                active
                  ? `${student.studentCode} foi ativado e voltou para Gerir.`
                  : `${student.studentCode} foi desativado e movido para Histórico.`,
              );
              setActiveSection(active ? 'student-manage' : 'student-history');
            }}
            onEdit={(student) => {
              setEditingStudent(student);
              setStudentNotice('');
              setActiveSection('student-enroll');
            }}
            onEnroll={() => {
              setEditingStudent(null);
              setStudentNotice('');
              setActiveSection('student-enroll');
            }}
          />
        </Suspense>
      ) : activeSection === 'student-enrollment-pending' ||
        activeSection === 'student-enrollment-paid' ? (
        <Suspense fallback={<p>A carregar pagamentos de inscrição…</p>}>
          <StudentEnrollmentPayments
            status={
              activeSection === 'student-enrollment-pending'
                ? 'PENDING'
                : 'PAID'
            }
            successMessage={studentNotice}
          />
        </Suspense>
      ) : studentFeeViews[activeSection] ? (
        <Suspense fallback={<p>A carregar cobranças dos estudantes…</p>}>
          <StudentFeesManagement
            {...studentFeeViews[activeSection]}
            successMessage={studentNotice}
          />
        </Suspense>
      ) : activeSection === 'student-tests-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard dos testes…</p>}>
          <TestDashboardPage />
        </Suspense>
      ) : currentTestRegistrationSection ? (
        <Suspense fallback={<p>A carregar inscrições dos testes…</p>}>
          <TestRegistrationPage
            key={`${currentTestRegistrationSection.testType}-${currentTestRegistrationSection.mode}`}
            {...currentTestRegistrationSection}
          />
        </Suspense>
      ) : activeSection === 'student-exams-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard dos exames…</p>}>
          <ExamDashboardPage />
        </Suspense>
      ) : currentExamRegistrationSection ? (
        <Suspense fallback={<p>A carregar inscrições dos exames…</p>}>
          <ExamRegistrationPage
            key={`${currentExamRegistrationSection.examType}-${currentExamRegistrationSection.mode}`}
            {...currentExamRegistrationSection}
          />
        </Suspense>
      ) : activeSection === 'student-uniforms-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard do uniforme…</p>}>
          <UniformDashboardPage />
        </Suspense>
      ) : currentUniformOrderSection ? (
        <Suspense fallback={<p>A carregar pedidos de uniforme…</p>}>
          <UniformOrderPage
            key={currentUniformOrderSection.mode}
            {...currentUniformOrderSection}
          />
        </Suspense>
      ) : activeSection === 'student-graduations-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard da graduação…</p>}>
          <GraduationDashboardPage />
        </Suspense>
      ) : currentGraduationRegistrationSection ? (
        <Suspense fallback={<p>A carregar inscrições na graduação…</p>}>
          <GraduationRegistrationPage
            key={currentGraduationRegistrationSection.mode}
            {...currentGraduationRegistrationSection}
          />
        </Suspense>
      ) : activeSection === 'student-graduations-ceremony' ? (
        <Suspense fallback={<p>A carregar a graduação…</p>}>
          <GraduationParticipantsPage />
        </Suspense>
      ) : activeSection === 'student-graduations-graduates' ? (
        <Suspense fallback={<p>A carregar os formados…</p>}>
          <GraduationGraduatesPage />
        </Suspense>
      ) : activeSection === 'student-suspensions-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard do trancamento…</p>}>
          <SuspensionDashboardPage />
        </Suspense>
      ) : currentSuspensionSection ? (
        <Suspense fallback={<p>A carregar trancamentos…</p>}>
          <SuspensionRegistrationPage
            key={currentSuspensionSection.mode}
            {...currentSuspensionSection}
          />
        </Suspense>
      ) : activeSection === 'student-attendances-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard das presenças…</p>}>
          <AttendanceDashboardPage />
        </Suspense>
      ) : activeSection === 'student-attendances-register' ? (
        <Suspense fallback={<p>A carregar o registo de presenças…</p>}>
          <AttendanceRegisterPage />
        </Suspense>
      ) : currentAttendanceTableSection ? (
        <Suspense fallback={<p>A carregar presenças…</p>}>
          <AttendanceTablesPage
            key={currentAttendanceTableSection.mode}
            {...currentAttendanceTableSection}
          />
        </Suspense>
      ) : activeSection === 'student-records-new' ? (
        <Suspense fallback={<p>A carregar o novo registo…</p>}>
          <AssessmentNewRecordPage />
        </Suspense>
      ) : activeSection === 'student-records-pending' ? (
        <Suspense fallback={<p>A carregar registos pendentes…</p>}>
          <AssessmentPendingPage />
        </Suspense>
      ) : activeSection === 'student-records-grades' ? (
        <Suspense fallback={<p>A carregar as notas…</p>}>
          <AssessmentGradesPage />
        </Suspense>
      ) : activeSection === 'student-records-history' ? (
        <Suspense fallback={<p>A carregar o histórico das notas…</p>}>
          <AssessmentGradesPage mode="history" />
        </Suspense>
      ) : activeSection === 'student-pautas-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard das pautas…</p>}>
          <PautaDashboardPage />
        </Suspense>
      ) : activeSection === 'student-pautas-new' ? (
        <Suspense fallback={<p>A carregar a nova pauta…</p>}>
          <PautaNewPage />
        </Suspense>
      ) : activeSection === 'student-pautas-list' ? (
        <Suspense fallback={<p>A carregar as pautas…</p>}>
          <PautaListPage />
        </Suspense>
      ) : activeSection === 'student-pautas-pending' ? (
        <Suspense fallback={<p>A carregar as pautas pendentes…</p>}>
          <PautaPendingPage />
        </Suspense>
      ) : activeSection === 'student-pautas-rejected' ? (
        <Suspense fallback={<p>A carregar as pautas rejeitadas…</p>}>
          <PautaRejectedPage />
        </Suspense>
      ) : activeSection === 'staff-documents-types' ? (
        <Suspense fallback={<p>A carregar os tipos de documento…</p>}>
          <StaffDocumentTypesPage />
        </Suspense>
      ) : activeSection === 'staff-documents-expiring' ? (
        <Suspense fallback={<p>A carregar os documentos a expirar…</p>}>
          <StaffExpirationPage mode="expiring" />
        </Suspense>
      ) : activeSection === 'staff-documents-expired' ? (
        <Suspense fallback={<p>A carregar os documentos expirados…</p>}>
          <StaffExpirationPage mode="expired" />
        </Suspense>
      ) : activeSection === 'finance-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard das finanças…</p>}>
          <FinanceDashboardPage />
        </Suspense>
      ) : currentFinanceRegistrationSection ? (
        <Suspense fallback={<p>A carregar o cadastro de salários…</p>}>
          <SalaryRegistrationPage
            key={currentFinanceRegistrationSection.mode}
            {...currentFinanceRegistrationSection}
          />
        </Suspense>
      ) : currentFinancePaymentMode ? (
        <Suspense fallback={<p>A carregar os pagamentos…</p>}>
          <SalaryPaymentsPage
            key={currentFinancePaymentMode}
            mode={currentFinancePaymentMode}
          />
        </Suspense>
      ) : activeSection === 'finance-pending' ? (
        <Suspense fallback={<p>A carregar salários pendentes…</p>}>
          <SalaryPendingPage />
        </Suspense>
      ) : activeSection === 'finance-debts-list' ? (
        <Suspense fallback={<p>A carregar dívidas…</p>}>
          <SalaryDebtsPage />
        </Suspense>
      ) : activeSection === 'finance-overview-reports' ? (
        <Suspense fallback={<p>A carregar relatórios…</p>}>
          <SalaryReportsPage />
        </Suspense>
      ) : activeSection === 'student-exam-create' ? (
        <Suspense fallback={<p>A carregar formulário do exame…</p>}>
          <StudentExamCreatePage
            key={editingExam?.id ?? 'new'}
            exam={editingExam}
            onCancel={() => {
              const returnSection = editingExam?.completed
                ? 'student-exam-history'
                : 'student-exam-manage';
              setEditingExam(null);
              setActiveSection(returnSection);
            }}
            onSaved={(savedExam, isUpdate) => {
              setEditingExam(null);
              setExamNotice(
                isUpdate
                  ? `O exame ${savedExam.name} foi atualizado com sucesso.`
                  : `O exame ${savedExam.name} foi criado com sucesso.`,
              );
              setActiveSection('student-exam-manage');
            }}
          />
        </Suspense>
      ) : activeSection === 'student-exam-manage' ||
        activeSection === 'student-exam-history' ? (
        <Suspense fallback={<p>A carregar exames…</p>}>
          <StudentExamManagementPage
            key={activeSection}
            historyMode={activeSection === 'student-exam-history'}
            successMessage={examNotice}
            onStatusChanged={(changedExam, completed) => {
              setExamNotice(
                completed
                  ? `O exame ${changedExam.name} foi concluído e movido para Histórico.`
                  : `O exame ${changedExam.name} foi reaberto e voltou para Gerir.`,
              );
              setActiveSection(
                completed ? 'student-exam-history' : 'student-exam-manage',
              );
            }}
            onEdit={(editedExam) => {
              setEditingExam(editedExam);
              setExamNotice('');
              setActiveSection('student-exam-create');
            }}
            onCreate={() => {
              setEditingExam(null);
              setExamNotice('');
              setActiveSection('student-exam-create');
            }}
          />
        </Suspense>
      ) : currentStaffSection?.action === 'enroll' ? (
        <Suspense fallback={<p>A carregar formulário do funcionário…</p>}>
          <CurrentStaffEnrollmentPage
            staff={editingStaff}
            onCancel={() => {
              const returnSection =
                editingStaff?.active === false
                  ? `staff-${editingStaff.staffType}-history`
                  : `staff-${editingStaff?.staffType ?? currentStaffSection.type}-manage`;
              setEditingStaff(null);
              setActiveSection(returnSection);
            }}
            onSaved={(member, isUpdate) => {
              setEditingStaff(null);
              setStaffNotice(
                isUpdate
                  ? `Funcionário ${member.staffCode} atualizado com sucesso.`
                  : `Funcionário inscrito com sucesso. Código: ${member.staffCode}.`,
              );
              setActiveSection(
                `staff-${member.staffType}-${member.active ? 'manage' : 'history'}`,
              );
            }}
          />
        </Suspense>
      ) : staffSection(activeSection)?.action === 'manage' ||
        staffSection(activeSection)?.action === 'history' ? (
        <Suspense fallback={<p>A carregar funcionários…</p>}>
          <CurrentStaffManagementPage
            historyMode={currentStaffSection.action === 'history'}
            successMessage={staffNotice}
            onStatusChanged={(member, active) => {
              setStaffNotice(
                active
                  ? `${member.staffCode} foi ativado e voltou para Gerir.`
                  : `${member.staffCode} foi desativado e movido para Histórico.`,
              );
              setActiveSection(
                `staff-${member.staffType}-${active ? 'manage' : 'history'}`,
              );
            }}
            onEdit={(member) => {
              setEditingStaff(member);
              setStaffNotice('');
              setActiveSection(`staff-${member.staffType}-enroll`);
            }}
            onEnroll={(type) => {
              setEditingStaff(null);
              setStaffNotice('');
              setActiveSection(`staff-${type}-enroll`);
            }}
          />
        </Suspense>
      ) : activeSection === 'modules' ? (
        <Suspense fallback={<p>A carregar módulos…</p>}>
          <ModulesManagement />
        </Suspense>
      ) : activeSection === 'disciplines' ? (
        <DisciplinesManagement />
      ) : activeSection === 'categories' ? (
        <CategoriesManagement />
      ) : activeSection === 'levels' ? (
        <LevelsManagement />
      ) : activeSection === 'modalities' ? (
        <ModalitiesManagement />
      ) : activeSection === 'monthlyfees' ? (
        <MonthlyFeesManagement />
      ) : activeSection === 'enrollmentfees' ? (
        <EnrollmentFeesManagement />
      ) : activeSection === 'manualfees' ? (
        <ManualFeesManagement />
      ) : activeSection === 'online-classes-dashboard' ? (
        <Suspense fallback={<p>A carregar o Dashboard das aulas online…</p>}>
          <OnlineClassesDashboardPage />
        </Suspense>
      ) : activeSection.startsWith('online-platform-') ? (
        <Suspense fallback={<p>A carregar a plataforma…</p>}>
          <OnlineClassPlatformPage
            platform={activeSection.slice('online-platform-'.length)}
          />
        </Suspense>
      ) : activeSection === 'online-classes-register' ? (
        <Suspense fallback={<p>A carregar o formulário da aula…</p>}>
          <OnlineClassesRegistrationPage
            lesson={editingOnlineLesson}
            onCancel={() => {
              setEditingOnlineLesson(null);
              setActiveSection('online-classes-registered');
            }}
            onSaved={() => {
              setEditingOnlineLesson(null);
              setActiveSection('online-classes-registered');
            }}
          />
        </Suspense>
      ) : activeSection === 'online-classes-registered' ? (
        <Suspense fallback={<p>A carregar aulas online…</p>}>
          <OnlineClassesPage
            onEditLesson={(lesson) => {
              setEditingOnlineLesson(lesson);
              setActiveSection('online-classes-register');
            }}
          />
        </Suspense>
      ) : studentSectionLabels[activeSection] ? (
        <section className="cacoin-course-page">
          <header className="cacoin-page-heading">
            <div>
              <p className="cacoin-eyebrow">Estudantes</p>
              <h1>{studentSectionLabels[activeSection]}</h1>
            </div>
          </header>
          <p>Esta área será implementada na próxima etapa.</p>
        </section>
      ) : (
        <CoursesManagement />
      )}
      </Suspense>
    </Shell>
  );
}
