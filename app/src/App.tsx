import { BrowserRouter, Navigate, Routes, Route } from 'react-router-dom'
import DashboardLayout from './layouts/DashboardLayout'
import AuthGuard from './components/AuthGuard'
import PermissionGuard from './components/PermissionGuard'
import Dashboard from './pages/Dashboard'
import Login from './pages/Login'
import Profile from './pages/Profile'
import Settings from './pages/Settings'
import Forbidden from './pages/Forbidden'
import { usePermission } from './contexts/PermissionContext'
import { ROUTE_PERMISSIONS } from './constants/permissions'
import { AgentList, AgentCreate, AgentDetail, AgentTest, AgentVersions, AgentMonitor } from './pages/agent'
import { ModelList, ModelProviders, ModelCreate, ModelTest } from './pages/model'
import { PromptList, PromptCreate, PromptVersions } from './pages/prompt'
import { KnowledgeList, KnowledgeCreate, KnowledgeDetail, KnowledgeDocuments, KnowledgeSegments, KnowledgeTest } from './pages/knowledge'
import { ToolList, ToolCreate, ToolDetail } from './pages/tool'
import { ConversationList, ConversationDetail } from './pages/conversation'
import { AnalyticsUsage, AnalyticsCosts, AnalyticsEvaluation } from './pages/analytics'
import { SystemUsers, SystemRoles, SystemPermissions, SystemApiKeys, SystemAudit, SystemAlerts, SystemSettings } from './pages/system'

/** /system 重定向到第一个可见子菜单，避免落入兜底路由 */
function SystemIndexRedirect() {
  const { menus, loading } = usePermission()
  if (loading) return null
  const system = menus.find((m) => m.code === 'system:menu')
  const first = system?.children.find((c) => c.path)
  return <Navigate to={first?.path || '/'} replace />
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Login Route - Outside DashboardLayout */}
        <Route path="/login" element={<Login />} />

        {/* Main App Routes - Inside DashboardLayout, protected by AuthGuard */}
        <Route path="/" element={<AuthGuard><DashboardLayout /></AuthGuard>}>
          <Route index element={<PermissionGuard code={ROUTE_PERMISSIONS['/']}><Dashboard /></PermissionGuard>} />

          {/* User Routes */}
          <Route path="profile" element={<Profile />} />
          <Route path="settings" element={<Settings />} />
          <Route path="403" element={<Forbidden />} />

          {/* Agent Routes */}
          <Route path="agents" element={<PermissionGuard code={ROUTE_PERMISSIONS['/agents']}><AgentList /></PermissionGuard>} />
          <Route path="agents/create" element={<PermissionGuard code={ROUTE_PERMISSIONS['/agents/create']}><AgentCreate /></PermissionGuard>} />
          <Route path="agents/:id" element={<PermissionGuard code={ROUTE_PERMISSIONS['/agents']}><AgentDetail /></PermissionGuard>} />
          <Route path="agents/:id/edit" element={<PermissionGuard code={ROUTE_PERMISSIONS['/agents/:id/edit']}><AgentCreate /></PermissionGuard>} />
          <Route path="agents/:id/test" element={<PermissionGuard code={ROUTE_PERMISSIONS['/agents/:id/test']}><AgentTest /></PermissionGuard>} />
          <Route path="agents/:id/versions" element={<PermissionGuard code={ROUTE_PERMISSIONS['/agents']}><AgentVersions /></PermissionGuard>} />
          <Route path="agents/:id/monitor" element={<PermissionGuard code={ROUTE_PERMISSIONS['/agents/:id/monitor']}><AgentMonitor /></PermissionGuard>} />

          {/* Model Routes */}
          <Route path="models" element={<PermissionGuard code={ROUTE_PERMISSIONS['/models']}><ModelList /></PermissionGuard>} />
          <Route path="models/create" element={<PermissionGuard code={ROUTE_PERMISSIONS['/models/create']}><ModelCreate /></PermissionGuard>} />
          <Route path="models/:id/edit" element={<PermissionGuard code={ROUTE_PERMISSIONS['/models/:id/edit']}><ModelCreate /></PermissionGuard>} />
          <Route path="models/:id/test" element={<PermissionGuard code={ROUTE_PERMISSIONS['/models/:id/test']}><ModelTest /></PermissionGuard>} />
          <Route path="models/providers" element={<PermissionGuard code={ROUTE_PERMISSIONS['/models/providers']}><ModelProviders /></PermissionGuard>} />

          {/* Prompt Routes */}
          <Route path="prompts" element={<PermissionGuard code={ROUTE_PERMISSIONS['/prompts']}><PromptList /></PermissionGuard>} />
          <Route path="prompts/create" element={<PermissionGuard code={ROUTE_PERMISSIONS['/prompts/create']}><PromptCreate /></PermissionGuard>} />
          <Route path="prompts/:id/edit" element={<PermissionGuard code={ROUTE_PERMISSIONS['/prompts/:id/edit']}><PromptCreate /></PermissionGuard>} />
          <Route path="prompts/:id/versions" element={<PermissionGuard code={ROUTE_PERMISSIONS['/prompts']}><PromptVersions /></PermissionGuard>} />

          {/* Knowledge Routes */}
          <Route path="knowledge" element={<PermissionGuard code={ROUTE_PERMISSIONS['/knowledge']}><KnowledgeList /></PermissionGuard>} />
          <Route path="knowledge/create" element={<PermissionGuard code={ROUTE_PERMISSIONS['/knowledge/create']}><KnowledgeCreate /></PermissionGuard>} />
          <Route path="knowledge/:id" element={<PermissionGuard code={ROUTE_PERMISSIONS['/knowledge']}><KnowledgeDetail /></PermissionGuard>} />
          <Route path="knowledge/:id/documents" element={<PermissionGuard code={ROUTE_PERMISSIONS['/knowledge']}><KnowledgeDocuments /></PermissionGuard>} />
          <Route path="knowledge/:id/segments" element={<PermissionGuard code={ROUTE_PERMISSIONS['/knowledge']}><KnowledgeSegments /></PermissionGuard>} />
          <Route path="knowledge/:id/test" element={<PermissionGuard code={ROUTE_PERMISSIONS['/knowledge/:id/test']}><KnowledgeTest /></PermissionGuard>} />

          {/* Tool Routes */}
          <Route path="tools" element={<PermissionGuard code={ROUTE_PERMISSIONS['/tools']}><ToolList /></PermissionGuard>} />
          <Route path="tools/create" element={<PermissionGuard code={ROUTE_PERMISSIONS['/tools/create']}><ToolCreate /></PermissionGuard>} />
          <Route path="tools/:id" element={<PermissionGuard code={ROUTE_PERMISSIONS['/tools']}><ToolDetail /></PermissionGuard>} />

          {/* Conversation Routes */}
          <Route path="conversations" element={<PermissionGuard code={ROUTE_PERMISSIONS['/conversations']}><ConversationList /></PermissionGuard>} />
          <Route path="conversations/:id" element={<PermissionGuard code={ROUTE_PERMISSIONS['/conversations']}><ConversationDetail /></PermissionGuard>} />

          {/* Analytics Routes */}
          <Route path="analytics" element={<PermissionGuard code={ROUTE_PERMISSIONS['/analytics']}><AnalyticsUsage /></PermissionGuard>} />
          <Route path="analytics/costs" element={<PermissionGuard code={ROUTE_PERMISSIONS['/analytics/costs']}><AnalyticsCosts /></PermissionGuard>} />
          <Route path="analytics/evaluation" element={<PermissionGuard code={ROUTE_PERMISSIONS['/analytics/evaluation']}><AnalyticsEvaluation /></PermissionGuard>} />

          {/* System Routes */}
          <Route path="system" element={<SystemIndexRedirect />} />
          <Route path="system/users" element={<PermissionGuard code={ROUTE_PERMISSIONS['/system/users']}><SystemUsers /></PermissionGuard>} />
          <Route path="system/roles" element={<PermissionGuard code={ROUTE_PERMISSIONS['/system/roles']}><SystemRoles /></PermissionGuard>} />
          <Route path="system/permissions" element={<PermissionGuard code={ROUTE_PERMISSIONS['/system/permissions']}><SystemPermissions /></PermissionGuard>} />
          <Route path="system/api-keys" element={<PermissionGuard code={ROUTE_PERMISSIONS['/system/api-keys']}><SystemApiKeys /></PermissionGuard>} />
          <Route path="system/audit" element={<PermissionGuard code={ROUTE_PERMISSIONS['/system/audit']}><SystemAudit /></PermissionGuard>} />
          <Route path="system/alerts" element={<PermissionGuard code={ROUTE_PERMISSIONS['/system/alerts']}><SystemAlerts /></PermissionGuard>} />
          <Route path="system/settings" element={<PermissionGuard code={ROUTE_PERMISSIONS['/system/settings']}><SystemSettings /></PermissionGuard>} />
          <Route path="*" element={<div className="p-6 text-center text-muted-foreground">页面开发中...</div>} />
        </Route>
      </Routes>
    </BrowserRouter>
  )
}

export default App
