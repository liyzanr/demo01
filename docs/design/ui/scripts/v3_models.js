const PAGE_SIZE = 5;
let current = 1, filtered = [];

const models = [
  {name:'GPT-4o', id:'gpt-4o', provider:'OpenAI', caps:['chat','vision','function_calling'], context:128000, inputPrice:'$2.50', outputPrice:'$10.00', status:'available'},
  {name:'GPT-4o-mini', id:'gpt-4o-mini', provider:'OpenAI', caps:['chat','vision'], context:128000, inputPrice:'$0.15', outputPrice:'$0.60', status:'available'},
  {name:'GPT-3.5-turbo', id:'gpt-3.5-turbo', provider:'OpenAI', caps:['chat'], context:16385, inputPrice:'$0.50', outputPrice:'$1.50', status:'available'},
  {name:'Claude-3.5-Sonnet', id:'claude-3-5-sonnet', provider:'Anthropic', caps:['chat','vision','function_calling','long_context'], context:200000, inputPrice:'$3.00', outputPrice:'$15.00', status:'available'},
  {name:'Claude-3-Haiku', id:'claude-3-haiku', provider:'Anthropic', caps:['chat','vision'], context:200000, inputPrice:'$0.25', outputPrice:'$1.25', status:'available'},
  {name:'Qwen-72B-Chat', id:'qwen-72b-chat', provider:'阿里云', caps:['chat','function_calling'], context:32768, inputPrice:'¥20', outputPrice:'¥20', status:'available'},
  {name:'Qwen-14B-Chat', id:'qwen-14b-chat', provider:'阿里云', caps:['chat'], context:32768, inputPrice:'¥8', outputPrice:'¥8', status:'available'},
  {name:'Llama-3-70B', id:'llama-3-70b', provider:'本地部署', caps:['chat','function_calling'], context:8192, inputPrice:'免费', outputPrice:'免费', status:'available'},
];

function statusBadge(s) {
  const map = {
    available: ['可用', 'success-bg'],
    unavailable: ['不可用', 'default-bg'],
    rate_limited: ['限流中', 'danger-bg']
  };
  const [label, cls] = map[s] || ['草稿', 'warning-bg'];
  return `<span class="badge ${cls}">${label}</span>`;
}

function render() {
  const tbody = document.querySelector('#model-table tbody');
  const term = document.getElementById('search').value.toLowerCase();
  filtered = models.filter(m => m.name.toLowerCase().includes(term) || m.provider.includes(term));
  current = Math.min(current, Math.ceil(filtered.length / PAGE_SIZE) || 1);
  const start = (current - 1) * PAGE_SIZE;
  const page = filtered.slice(start, start + PAGE_SIZE);
  document.getElementById('total-count').textContent = filtered.length;
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  document.getElementById('page-info').textContent = `${current} / ${totalPages}`;
  document.getElementById('prev-btn').disabled = current <= 1;
  document.getElementById('next-btn').disabled = current >= totalPages;
  tbody.innerHTML = page.map(m => `<tr>
    <td>${m.name}</td>
    <td class="text-meta is-mono">${m.id}</td>
    <td>${m.provider}</td>
    <td>${m.caps.map(c => `<span class="badge outline badge-tight">${c}</span>`).join('')}</td>
    <td>${m.context.toLocaleString()}</td>
    <td class="text-small">${m.inputPrice}/in<br>${m.outputPrice}/out</td>
    <td>${statusBadge(m.status)}</td>
    <td class="actions">
      <button title="测试">🔍</button>
      <button title="编辑">✏</button>
      <button title="删除" class="text-danger">🗑</button>
    </td>
  </tr>`).join('');
}

document.getElementById('search').addEventListener('input', () => { current = 1; render(); });
document.getElementById('prev-btn').onclick = () => { if(current > 1){ current--; render(); } };
document.getElementById('next-btn').onclick = () => { const p = Math.ceil(filtered.length/PAGE_SIZE)||1; if(current < p){ current++; render(); } };
render();
