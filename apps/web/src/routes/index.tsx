import { lazy } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AppLayout, OrgOnly, ProtectedRoute, RoleRoute } from '@/layouts/AppLayout';
import { getAuthUser } from '@/utils/auth';

const HomePage = lazy(() => import('@/pages/public/HomePage'));
const VisitorPage = lazy(() => import('@/pages/public/VisitorPage'));
const LoginPage = lazy(() => import('@/pages/auth/LoginPage'));
const RegisterPage = lazy(() => import('@/pages/auth/RegisterPage'));
const ForgotPasswordPage = lazy(() => import('@/pages/auth/ForgotPasswordPage'));
const DashboardPage = lazy(() => import('@/pages/DashboardPage'));
const ChampionshipsPage = lazy(() => import('@/pages/championships/ChampionshipsPage'));
const CreateChampionshipPage = lazy(() => import('@/pages/championships/CreateChampionshipPage'));
const ChampionshipShell = lazy(() => import('@/pages/championships/ChampionshipShell'));
const ChampionshipOverview = lazy(() => import('@/pages/championships/ChampionshipOverview'));
const ChampionshipMatchesPage = lazy(() => import('@/pages/championships/ChampionshipMatchesPage'));
const ChampionshipStandingsPage = lazy(() => import('@/pages/championships/ChampionshipStandingsPage'));
const ChampionshipTopScorersPage = lazy(() => import('@/pages/championships/ChampionshipTopScorersPage'));
const ChampionshipStatsPage = lazy(() => import('@/pages/championships/ChampionshipStatsPage'));
const ChampionshipReportsPage = lazy(() => import('@/pages/championships/ChampionshipReportsPage'));
const ChampionshipYouthConfigPage = lazy(() => import('@/pages/championships/ChampionshipYouthConfigPage'));
const ChampionshipRegistrationsPage = lazy(() => import('@/pages/championships/ChampionshipRegistrationsPage'));
const ChampionshipAttendancePage = lazy(() => import('@/pages/championships/ChampionshipAttendancePage'));
const EditChampionshipPage = lazy(() => import('@/pages/championships/EditChampionshipPage'));
const BracketPage = lazy(() => import('@/pages/championships/BracketPage'));
const JoinChampionshipPage = lazy(() => import('@/pages/championships/JoinChampionshipPage'));
const PublicRegistrationPage = lazy(() => import('@/pages/public/PublicRegistrationPage'));
const ComprovantePage = lazy(() => import('@/pages/public/ComprovantePage'));
const TeamsPage = lazy(() => import('@/pages/teams/TeamsPage'));
const CreateTeamPage = lazy(() => import('@/pages/teams/CreateTeamPage'));
const EditTeamPage = lazy(() => import('@/pages/teams/EditTeamPage'));
const TeamManagementPage = lazy(() => import('@/pages/teams/TeamManagementPage'));
const PlayersPage = lazy(() => import('@/pages/players/PlayersPage'));
const CreatePlayerPage = lazy(() => import('@/pages/players/CreatePlayerPage'));
const EditPlayerPage = lazy(() => import('@/pages/players/EditPlayerPage'));
const CoachesPage = lazy(() => import('@/pages/coaches/CoachesPage'));
const CreateCoachPage = lazy(() => import('@/pages/coaches/CreateCoachPage'));
const EditCoachPage = lazy(() => import('@/pages/coaches/EditCoachPage'));
const CreateMatchPage = lazy(() => import('@/pages/matches/CreateMatchPage'));
const EditMatchPage = lazy(() => import('@/pages/matches/EditMatchPage'));
const MatchSheetPage = lazy(() => import('@/pages/matches/MatchSheetPage'));
const EditStandingPage = lazy(() => import('@/pages/standings/EditStandingPage'));
const EditGoalPage = lazy(() => import('@/pages/standings/EditGoalPage'));
const PublicPage = lazy(() => import('@/pages/public/PublicPage'));
const TutorialPage = lazy(() => import('@/pages/TutorialPage'));
const AdminPlansPage = lazy(() => import('@/pages/admin/AdminPlansPage'));
const PlansPage = lazy(() => import('@/pages/PlansPage'));
const ChangePasswordPage = lazy(() => import('@/pages/auth/ChangePasswordPage'));

export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '/visitante', element: <VisitorPage /> },
  { path: '/login', element: <LoginPage /> },
  { path: '/register', element: <RegisterPage /> },
  { path: '/forgot-password', element: <ForgotPasswordPage /> },
  { path: '/p/:slug', element: <PublicPage /> },
  { path: '/inscricao/:id', element: <PublicRegistrationPage /> },
  { path: '/comprovante/:token', element: <ComprovantePage /> },
  {
    path: '/change-password',
    element: (
      <ProtectedRoute>
        <ChangePasswordPage />
      </ProtectedRoute>
    ),
  },
  {
    element: (
      <ProtectedRoute>
        <AppLayout />
      </ProtectedRoute>
    ),
    children: [
      { path: '/dashboard', element: <DashboardPage /> },
      { path: '/planos', element: <PlansPage /> },
      { path: '/tutorial', element: <TutorialPage /> },
      {
        path: '/admin/planos',
        element: (
          <RoleRoute allow={['ADMIN']}>
            <AdminPlansPage />
          </RoleRoute>
        ),
      },
      { path: '/championships', element: <ChampionshipsPage /> },
      {
        path: '/championships/new',
        element: (
          <OrgOnly>
            <CreateChampionshipPage />
          </OrgOnly>
        ),
      },
      {
        path: '/championships/join',
        element: (
          <RoleRoute allow={['TEAM']}>
            <JoinChampionshipPage />
          </RoleRoute>
        ),
      },
      {
        path: '/championships/:id/edit',
        element: (
          <OrgOnly>
            <EditChampionshipPage />
          </OrgOnly>
        ),
      },
      {
        path: '/championships/:id',
        element: <ChampionshipShell />,
        children: [
          { index: true, element: <ChampionshipOverview /> },
          { path: 'partidas', element: <ChampionshipMatchesPage /> },
          {
            path: 'partidas/nova',
            element: (
              <OrgOnly>
                <CreateMatchPage />
              </OrgOnly>
            ),
          },
          { path: 'classificacao', element: <ChampionshipStandingsPage /> },
          { path: 'artilharia', element: <ChampionshipTopScorersPage /> },
          {
            path: 'estatisticas',
            element: (
              <OrgOnly>
                <ChampionshipStatsPage />
              </OrgOnly>
            ),
          },
          {
            path: 'chaveamento',
            element: (
              <OrgOnly>
                <BracketPage />
              </OrgOnly>
            ),
          },
          {
            path: 'relatorios',
            element: (
              <OrgOnly>
                <ChampionshipReportsPage />
              </OrgOnly>
            ),
          },
          {
            path: 'inscricoes',
            element: (
              <OrgOnly>
                <ChampionshipRegistrationsPage />
              </OrgOnly>
            ),
          },
          {
            path: 'config-juventude',
            element: (
              <OrgOnly>
                <ChampionshipYouthConfigPage />
              </OrgOnly>
            ),
          },
          {
            path: 'presenca',
            element: (
              <RoleRoute allow={['ADMIN', 'ORGANIZER', 'STAFF']}>
                <ChampionshipAttendancePage />
              </RoleRoute>
            ),
          },
        ],
      },
      {
        path: '/teams',
        element: (
          <OrgOnly>
            <TeamsPage />
          </OrgOnly>
        ),
      },
      {
        path: '/teams/new',
        element: (
          <RoleRoute allow={['TEAM', 'ORGANIZER', 'ADMIN']}>
            <CreateTeamPage />
          </RoleRoute>
        ),
      },
      { path: '/meu-time', element: <TeamRedirect /> },
      { path: '/teams/:id/edit', element: <EditTeamPage /> },
      { path: '/teams/:id', element: <TeamManagementPage /> },
      {
        path: '/players',
        element: (
          <RoleRoute allow={['TEAM', 'ADMIN']}>
            <PlayersPage />
          </RoleRoute>
        ),
      },
      { path: '/players/new', element: <CreatePlayerPage /> },
      { path: '/players/:id/edit', element: <EditPlayerPage /> },
      {
        path: '/coaches',
        element: (
          <RoleRoute allow={['TEAM', 'ADMIN']}>
            <CoachesPage />
          </RoleRoute>
        ),
      },
      { path: '/coaches/new', element: <CreateCoachPage /> },
      { path: '/coaches/:id/edit', element: <EditCoachPage /> },
      // Atalhos antigos → fluxo por torneio
      { path: '/matches', element: <Navigate to="/championships" replace /> },
      { path: '/matches/new', element: <Navigate to="/championships" replace /> },
      { path: '/standings', element: <Navigate to="/championships" replace /> },
      { path: '/top-scorers', element: <Navigate to="/championships" replace /> },
      { path: '/statistics', element: <Navigate to="/championships" replace /> },
      { path: '/reports', element: <Navigate to="/championships" replace /> },
      { path: '/matches/:id/sheet', element: <MatchSheetPage /> },
      {
        path: '/matches/:id/edit',
        element: (
          <OrgOnly>
            <EditMatchPage />
          </OrgOnly>
        ),
      },
      {
        path: '/standings/:id/edit',
        element: (
          <OrgOnly>
            <EditStandingPage />
          </OrgOnly>
        ),
      },
      {
        path: '/goals/:id/edit',
        element: (
          <OrgOnly>
            <EditGoalPage />
          </OrgOnly>
        ),
      },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);

function TeamRedirect() {
  const user = getAuthUser();
  if (user?.teamId) return <Navigate to={`/teams/${user.teamId}`} replace />;
  return <Navigate to="/teams/new" replace />;
}
