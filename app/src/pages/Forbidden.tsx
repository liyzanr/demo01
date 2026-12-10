import { Link } from 'react-router-dom'
import { ShieldAlert } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function Forbidden() {
  return (
    <div className="min-h-[60vh] flex flex-col items-center justify-center text-center px-6">
      <div className="w-14 h-14 rounded-2xl bg-red-50 flex items-center justify-center">
        <ShieldAlert className="w-7 h-7 text-red-500" />
      </div>
      <h1 className="mt-5 text-2xl font-semibold text-gray-900">无访问权限</h1>
      <p className="mt-2 text-sm text-gray-500 max-w-md">
        当前账号没有访问该页面的权限。如需开通，请联系管理员在「角色管理」中授予对应权限。
      </p>
      <div className="mt-6 flex gap-3">
        <Link to="/">
          <Button variant="outline">返回工作台</Button>
        </Link>
        <Link to="/profile">
          <Button>查看我的账号</Button>
        </Link>
      </div>
    </div>
  )
}
