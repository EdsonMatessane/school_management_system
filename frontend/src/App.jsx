import { PageLoader } from './components/LogoLoader';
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
      <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
          <TestSettingsManagement
            mode={activeSection.slice('settings-tests-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-exams-') ? (
        <Suspense fallback={<PageLoader />}>
          <ExamSettingsManagement
            mode={activeSection.slice('settings-exams-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-uniforms-') ? (
        <Suspense fallback={<PageLoader />}>
          <UniformSettingsManagement
            mode={activeSection.slice('settings-uniforms-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-graduations-') ? (
        <Suspense fallback={<PageLoader />}>
          <GraduationSettingsManagement
            mode={activeSection.slice('settings-graduations-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-suspensions-') ? (
        <Suspense fallback={<PageLoader />}>
          <SuspensionSettingsManagement
            mode={activeSection.slice('settings-suspensions-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-pautas-') ? (
        <Suspense fallback={<PageLoader />}>
          <PautaSettingsManagement
            mode={activeSection.slice('settings-pautas-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-finance-') ? (
        <Suspense fallback={<PageLoader />}>
          <FinanceSettingsManagement
            mode={activeSection.slice('settings-finance-'.length)}
          />
        </Suspense>
      ) : activeSection === 'settings-positions-list' ? (
        <Suspense fallback={<PageLoader />}>
          <PositionSettingsManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-online-classes-') ? (
        <Suspense fallback={<PageLoader />}>
          <OnlineClassesSettingsManagement
            mode={activeSection.slice('settings-online-classes-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-online-attendance-') ? (
        <Suspense fallback={<PageLoader />}>
          <OnlineAttendanceSettingsManagement
            mode={activeSection.slice('settings-online-attendance-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-backup-') ? (
        <Suspense fallback={<PageLoader />}>
          <BackupManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-partitions-') ? (
        <Suspense fallback={<PageLoader />}>
          <PartitionSettingsManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-fines-') ? (
        <Suspense fallback={<PageLoader />}>
          <FineSettingsManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-leaves-') ? (
        <Suspense fallback={<PageLoader />}>
          <LeaveSettingsManagement
            mode={activeSection.slice('settings-leaves-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-mobile-money-') ? (
        <Suspense fallback={<PageLoader />}>
          <MobileMoneySettingsManagement
            mode={activeSection.slice('settings-mobile-money-'.length)}
          />
        </Suspense>
      ) : activeSection === 'mobile-money-pay' ? (
        <Suspense fallback={<PageLoader />}>
          <MobileMoneyPayPage />
        </Suspense>
      ) : activeSection.startsWith('mobile-money-') ? (
        <Suspense fallback={<PageLoader />}>
          <MobileMoneyTransactionsPage
            key={activeSection}
            mode={activeSection.slice('mobile-money-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('reports-') ? (
        <Suspense fallback={<PageLoader />}>
          <ReportsPage key={activeSection} annual={activeSection === 'reports-annual'} />
        </Suspense>
      ) : activeSection === 'dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <DashboardPage />
        </Suspense>
      ) : activeSection === 'settings-users-logs' ? (
        <Suspense fallback={<PageLoader />}>
          <UserLogsManagement />
        </Suspense>
      ) : activeSection.startsWith('settings-users-') ? (
        <Suspense fallback={<PageLoader />}>
          <UserSettingsManagement
            mode={activeSection.slice('settings-users-'.length)}
          />
        </Suspense>
      ) : activeSection === 'users-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <UserDashboardPage />
        </Suspense>
      ) : activeSection.startsWith('users-students-') ? (
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
          <RequestSettingsManagement
            mode={activeSection.slice('settings-requests-'.length)}
          />
        </Suspense>
      ) : activeSection === 'student-requests-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <StudentRequestDashboardPage />
        </Suspense>
      ) : activeSection.startsWith('student-requests-') ? (
        <Suspense fallback={<PageLoader />}>
          <StudentRequestPage
            key={activeSection}
            mode={activeSection.slice('student-requests-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-expenses-') ? (
        <Suspense fallback={<PageLoader />}>
          <ExpenseSettingsManagement
            mode={activeSection.slice('settings-expenses-'.length)}
          />
        </Suspense>
      ) : activeSection.startsWith('settings-notifications-') ? (
        <Suspense fallback={<PageLoader />}>
          <NotificationSettingsManagement
            mode={activeSection.slice('settings-notifications-'.length)}
          />
        </Suspense>
      ) : currentStaffAttendanceSection ? (
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
          <LeaveDashboardPage />
        </Suspense>
      ) : activeSection === 'staff-leaves-request' ||
        activeSection === 'staff-leaves-list' ||
        activeSection === 'profile-leaves-request' ||
        activeSection === 'profile-leaves-list' ? (
        <Suspense fallback={<PageLoader />}>
          <LeaveRequestPage
            key={activeSection}
            mode={activeSection.endsWith('-leaves-request') ? 'request' : 'list'}
            teacher={teacher || personalPage}
          />
        </Suspense>
      ) : activeSection === 'expenses-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <ExpensesDashboardPage />
        </Suspense>
      ) : activeSection === 'expenses-returns-new' ? (
        <Suspense fallback={<PageLoader />}>
          <ReturnRequestPage />
        </Suspense>
      ) : currentExpenseRecordSection ? (
        <Suspense fallback={<PageLoader />}>
          <ExpenseRecordsPage
            key={activeSection}
            {...currentExpenseRecordSection}
          />
        </Suspense>
      ) : activeSection === 'notifications-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <NotificationDashboardPage />
        </Suspense>
      ) : activeSection === 'notifications-whatsapp' ||
        activeSection === 'notifications-sms' ? (
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
          <CertificateManagementPage stage={certificateAdminStages[activeSection]} />
        </Suspense>
      ) : activeSection in certificateHrStages ? (
        <Suspense fallback={<PageLoader />}>
          <SharedCertificatesPage stage={certificateHrStages[activeSection]} />
        </Suspense>
      ) : activeSection === 'search-student' ? (
        <Suspense fallback={<PageLoader />}>
          <StudentLookUpSearch />
        </Suspense>
      ) : activeSection === 'student-enroll' ? (
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
          <StudentCardsPage />
        </Suspense>
      ) : studentViews[activeSection] ? (
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
          <StudentFeesManagement
            {...studentFeeViews[activeSection]}
            successMessage={studentNotice}
          />
        </Suspense>
      ) : activeSection === 'student-tests-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <TestDashboardPage />
        </Suspense>
      ) : currentTestRegistrationSection ? (
        <Suspense fallback={<PageLoader />}>
          <TestRegistrationPage
            key={`${currentTestRegistrationSection.testType}-${currentTestRegistrationSection.mode}`}
            {...currentTestRegistrationSection}
          />
        </Suspense>
      ) : activeSection === 'student-exams-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <ExamDashboardPage />
        </Suspense>
      ) : currentExamRegistrationSection ? (
        <Suspense fallback={<PageLoader />}>
          <ExamRegistrationPage
            key={`${currentExamRegistrationSection.examType}-${currentExamRegistrationSection.mode}`}
            {...currentExamRegistrationSection}
          />
        </Suspense>
      ) : activeSection === 'student-uniforms-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <UniformDashboardPage />
        </Suspense>
      ) : currentUniformOrderSection ? (
        <Suspense fallback={<PageLoader />}>
          <UniformOrderPage
            key={currentUniformOrderSection.mode}
            {...currentUniformOrderSection}
          />
        </Suspense>
      ) : activeSection === 'student-graduations-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <GraduationDashboardPage />
        </Suspense>
      ) : currentGraduationRegistrationSection ? (
        <Suspense fallback={<PageLoader />}>
          <GraduationRegistrationPage
            key={currentGraduationRegistrationSection.mode}
            {...currentGraduationRegistrationSection}
          />
        </Suspense>
      ) : activeSection === 'student-graduations-ceremony' ? (
        <Suspense fallback={<PageLoader />}>
          <GraduationParticipantsPage />
        </Suspense>
      ) : activeSection === 'student-graduations-graduates' ? (
        <Suspense fallback={<PageLoader />}>
          <GraduationGraduatesPage />
        </Suspense>
      ) : activeSection === 'student-suspensions-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <SuspensionDashboardPage />
        </Suspense>
      ) : currentSuspensionSection ? (
        <Suspense fallback={<PageLoader />}>
          <SuspensionRegistrationPage
            key={currentSuspensionSection.mode}
            {...currentSuspensionSection}
          />
        </Suspense>
      ) : activeSection === 'student-attendances-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <AttendanceDashboardPage />
        </Suspense>
      ) : activeSection === 'student-attendances-register' ? (
        <Suspense fallback={<PageLoader />}>
          <AttendanceRegisterPage />
        </Suspense>
      ) : currentAttendanceTableSection ? (
        <Suspense fallback={<PageLoader />}>
          <AttendanceTablesPage
            key={currentAttendanceTableSection.mode}
            {...currentAttendanceTableSection}
          />
        </Suspense>
      ) : activeSection === 'student-records-new' ? (
        <Suspense fallback={<PageLoader />}>
          <AssessmentNewRecordPage />
        </Suspense>
      ) : activeSection === 'student-records-pending' ? (
        <Suspense fallback={<PageLoader />}>
          <AssessmentPendingPage />
        </Suspense>
      ) : activeSection === 'student-records-grades' ? (
        <Suspense fallback={<PageLoader />}>
          <AssessmentGradesPage />
        </Suspense>
      ) : activeSection === 'student-records-history' ? (
        <Suspense fallback={<PageLoader />}>
          <AssessmentGradesPage mode="history" />
        </Suspense>
      ) : activeSection === 'student-pautas-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <PautaDashboardPage />
        </Suspense>
      ) : activeSection === 'student-pautas-new' ? (
        <Suspense fallback={<PageLoader />}>
          <PautaNewPage />
        </Suspense>
      ) : activeSection === 'student-pautas-list' ? (
        <Suspense fallback={<PageLoader />}>
          <PautaListPage />
        </Suspense>
      ) : activeSection === 'student-pautas-pending' ? (
        <Suspense fallback={<PageLoader />}>
          <PautaPendingPage />
        </Suspense>
      ) : activeSection === 'student-pautas-rejected' ? (
        <Suspense fallback={<PageLoader />}>
          <PautaRejectedPage />
        </Suspense>
      ) : activeSection === 'staff-documents-types' ? (
        <Suspense fallback={<PageLoader />}>
          <StaffDocumentTypesPage />
        </Suspense>
      ) : activeSection === 'staff-documents-expiring' ? (
        <Suspense fallback={<PageLoader />}>
          <StaffExpirationPage mode="expiring" />
        </Suspense>
      ) : activeSection === 'staff-documents-expired' ? (
        <Suspense fallback={<PageLoader />}>
          <StaffExpirationPage mode="expired" />
        </Suspense>
      ) : activeSection === 'finance-dashboard' ? (
        <Suspense fallback={<PageLoader />}>
          <FinanceDashboardPage />
        </Suspense>
      ) : currentFinanceRegistrationSection ? (
        <Suspense fallback={<PageLoader />}>
          <SalaryRegistrationPage
            key={currentFinanceRegistrationSection.mode}
            {...currentFinanceRegistrationSection}
          />
        </Suspense>
      ) : currentFinancePaymentMode ? (
        <Suspense fallback={<PageLoader />}>
          <SalaryPaymentsPage
            key={currentFinancePaymentMode}
            mode={currentFinancePaymentMode}
          />
        </Suspense>
      ) : activeSection === 'finance-pending' ? (
        <Suspense fallback={<PageLoader />}>
          <SalaryPendingPage />
        </Suspense>
      ) : activeSection === 'finance-debts-list' ? (
        <Suspense fallback={<PageLoader />}>
          <SalaryDebtsPage />
        </Suspense>
      ) : activeSection === 'finance-overview-reports' ? (
        <Suspense fallback={<PageLoader />}>
          <SalaryReportsPage />
        </Suspense>
      ) : activeSection === 'student-exam-create' ? (
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
          <OnlineClassesDashboardPage />
        </Suspense>
      ) : activeSection.startsWith('online-platform-') ? (
        <Suspense fallback={<PageLoader />}>
          <OnlineClassPlatformPage
            platform={activeSection.slice('online-platform-'.length)}
          />
        </Suspense>
      ) : activeSection === 'online-classes-register' ? (
        <Suspense fallback={<PageLoader />}>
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
        <Suspense fallback={<PageLoader />}>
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
