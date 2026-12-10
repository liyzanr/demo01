import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom'
import {
  Bot,
  Settings,
  Database,
  FileText,
  LayoutDashboard,
  Brain,
  Wrench,
  MessageSquare,
  BarChart3,
  ChevronRight,
  ChevronDown,
  User,
  LogOut,
  Circle,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { useState } from 'react'
import { usePermission } from '@/contexts/PermissionContext'
import { authService } from '@/services/auth'
import type { MenuNode } from '@/types/permission'

/** 后端返回图标名 → Lucide 组件白名单 */
const ICONS: Record<string, LucideIcon> = {
  LayoutDashboard,
  Bot,
  Brain,
  FileText,
  Database,
  Wrench,
  MessageSquare,
  BarChart3,
  Settings,
}

function MenuIcon({ name, className }: { name: string | null; className?: string }) {
  const Icon = (name && ICONS[name]) || Circle
  return <Icon className={className} />
}

export default function DashboardLayout() {
  const location = useLocation()
  const navigate = useNavigate()
  const { menus, user, loading } = usePermission()
  const [systemMenuOpen, setSystemMenuOpen] = useState(false)
  // 访问系统管理路由时强制展开，无需额外 effect
  const systemOpen = systemMenuOpen || location.pathname.startsWith('/system')

  // 父级容器只做展开/收起；主区域只渲染顶层菜单
  const systemMenu = menus.find((m) => m.code === 'system:menu')
  const mainMenus = menus.filter((m) => m.code !== 'system:menu')

  const isPathActive = (path: string | null) => {
    if (!path) return false
    if (path === '/') return location.pathname === '/'
    return location.pathname === path || location.pathname.startsWith(path + '/')
  }

  const isGroupActive = (node: MenuNode) =>
    node.children.some((child) => isPathActive(child.path))

  // 面包屑：基于当前路由与菜单树生成
  const getBreadcrumbs = () => {
    const crumbs: Array<{ label: string; path: string | null }> = [{ label: '首页', path: '/' }]
    const walk = (nodes: MenuNode[], acc: MenuNode[]): MenuNode[] | null => {
      for (const node of nodes) {
        const chain = [...acc, node]
        // 先下探子菜单，命中后把父级一起加入链路（多级面包屑）
        const found = walk(node.children, chain)
        if (found) return found
        if (node.children.length === 0 && isPathActive(node.path)) return chain
      }
      return null
    }
    const chain = walk(menus, [])
    if (chain) {
      chain.forEach((node) => {
        if (node.code !== 'dashboard:menu') crumbs.push({ label: node.name, path: node.path })
      })
    }
    return crumbs
  }

  const breadcrumbs = getBreadcrumbs()
  const displayName = user?.username || '未登录'
  const displayEmail = user?.email || ''
  const avatarFallback = displayName.slice(0, 1).toUpperCase()

  const handleLogout = async () => {
    await authService.logout()
    navigate('/login')
  }

  return (
    <div className="flex h-screen bg-gray-50">
      {/* Left Sidebar */}
      <aside className="w-64 bg-white border-r border-gray-200 flex flex-col">
        {/* Logo Area */}
        <div className="h-16 flex items-center px-6 border-b border-gray-200">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-lg flex items-center justify-center shadow-sm">
              <Bot className="w-5 h-5 text-white" />
            </div>
            <div>
              <div className="font-bold text-base text-gray-900">辰光 Agent</div>
              <div className="text-xs text-gray-500">Enterprise</div>
            </div>
          </div>
        </div>

        {/* Navigation Menu - 由后端菜单树驱动 */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          <div className="text-xs font-semibold text-gray-400 px-3 mb-2">平台功能</div>

          {loading && <div className="px-3 py-2 text-sm text-gray-400">菜单加载中…</div>}

          {!loading && mainMenus.map((item) => {
            const active = isPathActive(item.path)
            return (
              <Link key={item.code} to={item.path || '/'}>
                <div
                  className={`
                    relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all cursor-pointer
                    ${active ? 'bg-blue-500 text-white' : 'text-gray-700 hover:bg-gray-100'}
                  `}
                >
                  {active && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-600 rounded-r-full" />
                  )}
                  <MenuIcon name={item.icon} className="h-5 w-5 flex-shrink-0" />
                  <span className="text-sm font-medium">{item.name}</span>
                </div>
              </Link>
            )
          })}

          {/* System Menu with Submenu */}
          {systemMenu && (
            <div className="pt-4">
              <div className="text-xs font-semibold text-gray-400 px-3 mb-2">系统设置</div>
              <div>
                <div
                  className={`
                    relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all cursor-pointer
                    ${isGroupActive(systemMenu) ? 'bg-blue-500 text-white' : 'text-gray-700 hover:bg-gray-100'}
                  `}
                  onClick={() => setSystemMenuOpen(!systemMenuOpen)}
                >
                  {isGroupActive(systemMenu) && (
                    <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-6 bg-blue-600 rounded-r-full" />
                  )}
                  <Settings className="h-5 w-5 flex-shrink-0" />
                  <span className="text-sm font-medium flex-1">{systemMenu.name}</span>
                  {systemOpen ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </div>

                {systemOpen && (
                  <div className="mt-1 ml-8 space-y-1">
                    {systemMenu.children.map((item) => {
                      const active = isPathActive(item.path)
                      return (
                        <Link key={item.code} to={item.path || '#'}>
                          <div
                            className={`
                              px-3 py-2 rounded-lg text-sm transition-all cursor-pointer
                              ${active ? 'bg-blue-500 text-white' : 'text-gray-600 hover:bg-gray-100'}
                            `}
                          >
                            {item.name}
                          </div>
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </nav>

        {/* User Area at Bottom */}
        <div className="p-3 border-t border-gray-200">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <div className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-gray-100 cursor-pointer transition-all">
                <Avatar className="h-9 w-9 border-2 border-gray-200">
                  <AvatarImage src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${displayName}`} />
                  <AvatarFallback className="bg-gradient-to-br from-blue-500 to-purple-600 text-white">
                    {avatarFallback}
                  </AvatarFallback>
                </Avatar>
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium text-gray-900 truncate">{displayName}</div>
                  <div className="text-xs text-gray-500 truncate">{displayEmail}</div>
                </div>
                <ChevronRight className="h-4 w-4 text-gray-400" />
              </div>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56">
              <DropdownMenuLabel>我的账户</DropdownMenuLabel>
              <DropdownMenuSeparator />
              <DropdownMenuItem onClick={() => navigate('/profile')}>
                <User className="mr-2 h-4 w-4" />
                <span>个人资料</span>
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => navigate('/settings')}>
                <Settings className="mr-2 h-4 w-4" />
                <span>账户设置</span>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem className="text-red-600" onClick={handleLogout}>
                <LogOut className="mr-2 h-4 w-4" />
                <span>退出登录</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </aside>

      {/* Right Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Top Breadcrumb Bar */}
        <header className="h-16 bg-white border-b border-gray-200 flex items-center px-6">
          <div className="flex items-center gap-2 text-sm">
            {breadcrumbs.map((crumb, index) => (
              <div key={`${crumb.label}-${index}`} className="flex items-center gap-2">
                {index > 0 && <ChevronRight className="h-4 w-4 text-gray-400" />}
                {index === breadcrumbs.length - 1 ? (
                  <span className="text-gray-900 font-medium">{crumb.label}</span>
                ) : (
                  <Link to={crumb.path || '/'} className="text-gray-500 hover:text-gray-900">
                    {crumb.label}
                  </Link>
                )}
              </div>
            ))}
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 overflow-y-auto">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
