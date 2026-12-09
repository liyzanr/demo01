const knowledgeBases = [
  {name:'产品知识库',description:'公司产品信息和特性文档',embedding:'text-embedding-3-small',docs:1247,vectors:45678,storage:'2.3 GB',status:'ready',updated:'2026-02-07',agents:5},
  {name:'客服FAQ',description:'常见问题和标准答案库',embedding:'text-embedding-3-small',docs:856,vectors:12340,storage:'156 MB',status:'ready',updated:'2026-02-06',agents:3},
  {name:'技术文档',description:'系统架构和技术规范文档',embedding:'text-embedding-3-large',docs:634,vectors:28901,storage:'1.8 GB',status:'indexing',updated:'2026-02-07',agents:2},
  {name:'营销素材',description:'营销文案和素材库',embedding:'text-embedding-3-small',docs:423,vectors:19234,storage:'5.6 GB',status:'ready',updated:'2026-02-05',agents:4},
  {name:'法律条款',description:'合同条款和法律文档',embedding:'text-embedding-3-small',docs:234,vectors:8765,storage:'89 MB',status:'error',updated:'2026-02-04',agents:1},
  {name:'培训资料',description:'员工培训和学习资料',embedding:'text-embedding-3-small',docs:567,vectors:23456,storage:'1.2 GB',status:'ready',updated:'2026-02-03',agents:2},
  {name:'行业报告',description:'行业分析和市场研究报告',embedding:'text-embedding-3-large',docs:189,vectors:7890,storage:'456 MB',status:'ready',updated:'2026-02-01',agents:1},
  {name:'API文档',description:'API接口文档和示例代码',embedding:'text-embedding-3-small',docs:0,vectors:0,storage:'0 MB',status:'empty',updated:'2026-01-28',agents:0}
];

const statusMap = {
  ready: ['就绪', 'success-bg'],
  indexing: ['索引中', 'warning-bg'],
  error: ['错误', 'danger-bg'],
  empty: ['空', 'default-bg']
};

const PAGE_SIZE = 5;
let current = 1;
let filtered = [...knowledgeBases];

function formatNumber(num) { return num.toLocaleString(); }

function statusBadge(status) {
  const [label, cls] = statusMap[status] || ['未知', 'default-bg'];
  return `<span class="badge ${cls}">${label}</span>`;
}

function renderTable() {
  const tbody = document.querySelector('#kb-table tbody');
  const start = (current - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE;
  const page = filtered.slice(start, end);
  document.getElementById('total-count').textContent = filtered.length;
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  document.getElementById('page-info').textContent = `${current} / ${totalPages}`;
  document.getElementById('prev').disabled = current <= 1;
  document.getElementById('next').disabled = current >= totalPages;

  tbody.innerHTML = page.map(kb => `<tr>
    <td><strong>${kb.name}</strong></td>
    <td class="text-muted">${kb.description}</td>
    <td><span class="badge default-bg">${kb.embedding}</span></td>
    <td>${formatNumber(kb.docs)}</td>
    <td>${formatNumber(kb.vectors)}</td>
    <td>${kb.storage}</td>
    <td>${statusBadge(kb.status)}</td>
    <td>${kb.updated}</td>
    <td class="actions">
      <button title="查看">🔍</button>
      <button title="编辑">✏</button>
      <button title="配置">⚙</button>
      <button title="删除" class="text-danger">✕</button>
    </td>
  </tr>`).join('');
}

function doFilter() {
  const term = document.getElementById('search').value.toLowerCase();
  filtered = knowledgeBases.filter(kb =>
    kb.name.toLowerCase().includes(term) ||
    kb.description.toLowerCase().includes(term) ||
    kb.embedding.toLowerCase().includes(term)
  );
  current = 1;
  renderTable();
}

document.getElementById('prev').onclick = () => {
  if (current > 1) { current--; renderTable(); }
};
document.getElementById('next').onclick = () => {
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE);
  if (current < totalPages) { current++; renderTable(); }
};
document.getElementById('search').addEventListener('input', doFilter);

renderTable();
