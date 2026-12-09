// Data mock based on docs markdown
const stats = {
  todayCalls: 12487,
  tokenUsage: 2345678,
  cost: 1234,
  activeAgents: 8,
  totalAgents: 12,
  todayCallsTrend: 12.5,
  tokenUsageTrend: 8.3,
  costTrend: 5.2
};

const agents = [
  {name:'智能客服Agent',type:'对话型',status:'running',success:98.5,calls:12847,version:'v1.3'},
  {name:'代码审查Agent',type:'工具型',status:'running',success:97.1,calls:8234,version:'v1.2'},
  {name:'数据分析Agent',type:'分析型',status:'stopped',success:95.2,calls:5632,version:'v1.1'},
  {name:'翻译助手Agent',type:'创作型',status:'error',success:99.1,calls:4521,version:'v1.0'},
  {name:'内容生成Agent',type:'创作型',status:'running',success:92.8,calls:3876,version:'v0.9'}
];

const PAGE_SIZE = 5;
let current = 1, filtered = [];

function formatNumber(num) { return num.toLocaleString(); }
function statusBadge(s) {
  const map = {
    running: ['运行中', 'success-bg'],
    stopped: ['已停止', 'default-bg'],
    error: ['异常', 'danger-bg']
  };
  const [label, cls] = map[s] || ['草稿', 'warning-bg'];
  return `<span class="badge ${cls}">${label}</span>`;
}

function renderStats() {
  document.getElementById('stat-calls').textContent = formatNumber(stats.todayCalls);
  document.getElementById('callsTrend').textContent = `较昨日 +${stats.todayCallsTrend}%`;
  document.getElementById('stat-tokens').textContent = formatNumber(stats.tokenUsage);
  document.getElementById('tokensTrend').textContent = `较昨日 +${stats.tokenUsageTrend}%`;
  document.getElementById('stat-cost').textContent = `¥${formatNumber(stats.cost)}`;
  document.getElementById('costTrend').textContent = `较昨日 +${stats.costTrend}%`;
  document.getElementById('stat-agents').textContent = `${stats.activeAgents}/${stats.totalAgents}`;
  document.getElementById('agentsTrend').textContent = `较昨日 0`;
}

function doFilter() {
  const term = document.getElementById('search').value.toLowerCase();
  filtered = agents.filter(a => a.name.toLowerCase().includes(term) || a.type.toLowerCase().includes(term));
  current = 1;
  renderTable();
}

function renderTable() {
  const tbody = document.querySelector('#agent-table tbody');
  const start = (current - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE;
  const page = filtered.slice(start, end);
  document.getElementById('total-count').textContent = filtered.length;
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  document.getElementById('page-info').textContent = `${current} / ${totalPages}`;
  document.getElementById('prev').disabled = current <= 1;
  document.getElementById('next').disabled = current >= totalPages;
  tbody.innerHTML = page.map(a => `<tr>
    <td>${a.name}</td>
    <td>${a.type}</td>
    <td>${statusBadge(a.status)}</td>
    <td>${a.success}%</td>
    <td>${formatNumber(a.calls)}</td>
    <td>${a.version}</td>
    <td class="actions">
      <button title="${a.status === 'running' ? '停止' : '启动'}">${a.status === 'running' ? '⏸' : '▶'}</button>
      <button title="编辑">✏</button>
      <button class="primary" title="查看">🔍</button>
    </td>
  </tr>`).join('');
}

document.getElementById('prev').onclick = () => {
  if (current > 1) {
    current--;
    renderTable();
  }
};

document.getElementById('next').onclick = () => {
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  if (current < totalPages) {
    current++;
    renderTable();
  }
};

document.getElementById('search').addEventListener('input', doFilter);

renderStats();
doFilter();
