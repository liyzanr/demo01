import type { PermissionNode } from '@/types/permission'

interface PermissionTreeSelectProps {
  nodes: PermissionNode[]
  selected: number[]
  onChange: (ids: number[]) => void
  depth?: number
  ancestors?: number[]
}

function descendantIds(node: PermissionNode): number[] {
  return [node.id, ...node.children.flatMap(descendantIds)]
}

/** 树形权限多选：勾选父级联动子级，勾选子级自动补齐祖先 */
export default function PermissionTreeSelect({
  nodes,
  selected,
  onChange,
  depth = 0,
  ancestors = [],
}: PermissionTreeSelectProps) {
  const selectedSet = new Set(selected)

  const toggle = (node: PermissionNode, checked: boolean) => {
    const next = new Set(selected)
    const chain = [...ancestors, node.id]
    if (checked) {
      chain.forEach((id) => next.add(id))
      descendantIds(node).forEach((id) => next.add(id))
    } else {
      descendantIds(node).forEach((id) => next.delete(id))
    }
    onChange(Array.from(next))
  }

  return (
    <div className="space-y-1">
      {nodes.map((node) => {
        const checked = selectedSet.has(node.id)
        return (
          <div key={node.code}>
            <label
              className="flex items-center gap-2 py-1 cursor-pointer"
              style={{ paddingLeft: depth * 18 }}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={(e) => toggle(node, e.target.checked)}
              />
              <span className="text-sm">{node.name}</span>
              <span className="text-xs text-muted-foreground">{node.code}</span>
              {node.type === 'menu' && <span className="text-xs text-blue-600">菜单</span>}
              {node.legacy && <span className="text-xs text-amber-600">兼容</span>}
            </label>
            {node.children.length > 0 && (
              <PermissionTreeSelect
                nodes={node.children}
                selected={selected}
                onChange={onChange}
                depth={depth + 1}
                ancestors={[...ancestors, node.id]}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
