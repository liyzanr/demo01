const PAGE_SIZE = 5;
let current = 1, filtered = [];

const agents = [
  {name:'智能客服Agent', type:'对话型', status:'running', success:98.5, calls:12847, version:'v1.3', desc:'处理客户咨询和问题解答'},
  {name:'代码审查Agent', type:'工具型', status:'running', success:97.1, calls:8234, version:'v1.2', desc:'自动化代码审查和质量检查'},
  {name:'数据分析Agent', type:'分析型', status:'running', success:95.2, calls:5632, version:'v1.1', desc:'数据分析与可视化报告生成'},
  {name:'翻译助手Agent', type:'创作型', status:'stopped', success:99.1, calls:4521, version:'v1.0', desc:'多语言翻译与本地化服务'},
  {name:'内容生成Agent', type:'创作型', status:'running', success:92.8, calls:3876, version:'v0.9', desc:'营销文案和社媒内容生成'},
  {name:'工单处理Agent', type:'对话型', status:'running', success:96.3, calls:3654, version:'v1.4', desc:'工单自动分类与处理流程'},
  {name:'会议纪要Agent', type:'工具型', status:'running', success:94.7, calls:2980, version:'v1.0', desc:'语音转文字与会议摘要生成'},
  {name:'数据清洗Agent', type:'工作流', status:'stopped', success:93.1, calls:2765, version:'v0.8', desc:'批量数据清洗与格式转换'},
  {name:'推荐引擎Agent', type:'分析型', status:'running', success:97.8, calls:2543, version:'v2.0', desc:'用户行为分析与个性化推荐'},
  {name:'文档摘要Agent', type:'工具型', status:'error', success:88.5, calls:2134, version:'v1.1', desc:'长文档智能摘要提取'},
  {name:'安全审计Agent', type:'分析型', status:'running', success:99.2, calls:1890, version:'v1.0', desc:'系统日志安全审计与告警'},
  {name:'知识图谱Agent', type:'工作流', status:'stopped', success:91.4, calls:1567, version:'v0.7', desc:'实体关系抽取与图谱构建'},
];

function formatNumber(n) { return n.toLocaleString(); }
function statusBadge(s) {
  const map = {
    running: ['运行中', 'success-bg'],
    stopped: ['已停止', 'default-bg'],
    error: ['异常', 'danger-bg']
  };
  const [label, cls] = map[s] || ['草稿', 'warning-bg'];
  return `<span class="badge ${cls}">${label}</span>`;
}

function render() {
  const tbody = document.querySelector('#agent-table tbody');
  const term = document.getElementById('search').value.toLowerCase();
  filtered = agents.filter(a => a.name.toLowerCase().includes(term) || a.type.includes(term));
  current = Math.min(current, Math.ceil(filtered.length / PAGE_SIZE) || 1);
  const start = (current - 1) * PAGE_SIZE;
  const page = filtered.slice(start, start + PAGE_SIZE);
  document.getElementById('total-count').textContent = filtered.length;
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  document.getElementById('page-info').textContent = `${current} / ${totalPages}`;
  document.getElementById('prev-btn').disabled = current <= 1;
  document.getElementById('next-btn').disabled = current >= totalPages;
  tbody.innerHTML = page.map(a => `<tr>
    <td>
      <div>${a.name}</div>
      <div class="text-meta">${a.desc}</div>
    </td>
    <td>${a.type}</td>
    <td>${statusBadge(a.status)}</td>
    <td><span class="text-success font-semibold">${a.success}%</span></td>
    <td>${formatNumber(a.calls)}</td>
    <td>${a.version}</td>
    <td class="actions">
      <button title="${a.status==='running'?'停止':'启动'}">${a.status==='running'?'⏸':'▶'}</button>
      <button title="编辑">✏</button>
      <button class="primary" title="查看">🔍</button>
    </td>
  </tr>`).join('');
}

document.getElementById('search').addEventListener('input', () => { current = 1; render(); });
document.getElementById('prev-btn').onclick = () => { if(current > 1){ current--; render(); } };
document.getElementById('next-btn').onclick = () => { const p = Math.ceil(filtered.length/PAGE_SIZE)||1; if(current < p){ current++; render(); } };
render();
