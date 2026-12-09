const prompts = [
  {name:'客服对话模板',category:'客服',tags:['客服','通用'],version:'v1.2',usage:12847,agents:5,creator:'admin',updated:'2026-02-07',status:'published'},
  {name:'投诉处理指南',category:'客服',tags:['客服','售后'],version:'v2.1',usage:8432,agents:3,creator:'admin',updated:'2026-02-05',status:'published'},
  {name:'售后服务流程',category:'客服',tags:['客服','售后'],version:'v1.0',usage:5621,agents:2,creator:'zhangsan',updated:'2026-02-01',status:'published'},
  {name:'FAQ 智能回答',category:'客服',tags:['客服','自动化'],version:'v1.5',usage:3890,agents:4,creator:'admin',updated:'2026-01-28',status:'draft'},
  {name:'代码审查提示词',category:'开发',tags:['代码','审查'],version:'v2.0',usage:8234,agents:6,creator:'lisi',updated:'2026-02-06',status:'published'},
  {name:'Bug 分析助手',category:'开发',tags:['调试','分析'],version:'v1.3',usage:4567,agents:3,creator:'admin',updated:'2026-02-03',status:'published'},
  {name:'技术文档生成器',category:'开发',tags:['文档','写作'],version:'v1.1',usage:2345,agents:2,creator:'wangwu',updated:'2026-01-25',status:'published'},
  {name:'营销文案生成',category:'营销',tags:['文案','创意'],version:'v2.2',usage:6789,agents:4,creator:'admin',updated:'2026-02-07',status:'published'},
  {name:'社交媒体内容',category:'营销',tags:['社媒','运营'],version:'v1.0',usage:3456,agents:2,creator:'zhangsan',updated:'2026-01-30',status:'draft'},
  {name:'邮件营销模板',category:'营销',tags:['邮件','营销'],version:'v1.4',usage:2134,agents:1,creator:'admin',updated:'2026-01-22',status:'published'},
  {name:'数据报告分析',category:'分析',tags:['分析','报告'],version:'v1.2',usage:4321,agents:3,creator:'lisi',updated:'2026-02-04',status:'published'},
  {name:'商业洞察生成',category:'分析',tags:['商业','洞察'],version:'v1.0',usage:1876,agents:2,creator:'admin',updated:'2026-01-18',status:'published'},
  {name:'多语言翻译助手',category:'工具',tags:['翻译','语言'],version:'v2.0',usage:9876,agents:7,creator:'wangwu',updated:'2026-02-06',status:'published'},
  {name:'文本摘要提取',category:'工具',tags:['摘要','NLP'],version:'v1.1',usage:3210,agents:3,creator:'admin',updated:'2026-01-29',status:'draft'},
  {name:'通用对话助手',category:'通用',tags:['通用','对话'],version:'v1.0',usage:15678,agents:8,creator:'admin',updated:'2026-02-07',status:'published'},
  {name:'产品说明书生成',category:'开发',tags:['文档','产品'],version:'v1.2',usage:2100,agents:2,creator:'zhangsan',updated:'2026-02-02',status:'published'},
  {name:'竞品分析报告',category:'分析',tags:['竞品','分析'],version:'v1.0',usage:980,agents:1,creator:'admin',updated:'2026-01-15',status:'draft'},
  {name:'活动策划模板',category:'营销',tags:['活动','策划'],version:'v1.3',usage:1543,agents:2,creator:'lisi',updated:'2026-01-20',status:'published'},
  {name:'合同条款审核',category:'工具',tags:['法律','审核'],version:'v1.0',usage:756,agents:1,creator:'wangwu',updated:'2026-01-10',status:'published'},
  {name:'用户反馈收集',category:'客服',tags:['反馈','用户'],version:'v1.1',usage:2345,agents:3,creator:'admin',updated:'2026-02-01',status:'draft'},
  {name:'API 接口文档',category:'开发',tags:['API','文档'],version:'v2.0',usage:4567,agents:4,creator:'lisi',updated:'2026-02-05',status:'published'},
  {name:'节日问候模板',category:'营销',tags:['节日','问候'],version:'v1.0',usage:890,agents:1,creator:'admin',updated:'2026-01-08',status:'published'},
  {name:'会议记录生成',category:'工具',tags:['会议','记录'],version:'v1.2',usage:3456,agents:3,creator:'wangwu',updated:'2026-01-26',status:'draft'},
  {name:'代码重构建议',category:'开发',tags:['重构','优化'],version:'v1.0',usage:1234,agents:2,creator:'admin',updated:'2026-01-12',status:'published'}
];

const PAGE_SIZE = 10;
let current = 1;
let filtered = [...prompts];

function formatNumber(num) { return num.toLocaleString(); }

function renderTable() {
  const tbody = document.querySelector('#prompt-table tbody');
  const start = (current - 1) * PAGE_SIZE;
  const end = start + PAGE_SIZE;
  const page = filtered.slice(start, end);
  document.getElementById('total-count').textContent = filtered.length;
  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1;
  document.getElementById('page-info').textContent = `${current} / ${totalPages}`;
  document.getElementById('prev').disabled = current <= 1;
  document.getElementById('next').disabled = current >= totalPages;

  tbody.innerHTML = page.map(p => `<tr>
    <td>${p.name}</td>
    <td><span class="badge default-bg">${p.category}</span></td>
    <td>${p.tags.map(t => `<span class="badge success-bg badge-gap">${t}</span>`).join('')}</td>
    <td><strong>${p.version}</strong></td>
    <td>${formatNumber(p.usage)}</td>
    <td>${p.agents}</td>
    <td>${p.creator}</td>
    <td>${p.updated}</td>
    <td class="actions">
      <button title="编辑">✏</button>
      <button title="复制">⎘</button>
      <button title="查看版本">V</button>
      <button title="删除" class="text-danger">✕</button>
    </td>
  </tr>`).join('');
}

function doFilter() {
  const term = document.getElementById('search').value.toLowerCase();
  filtered = prompts.filter(p =>
    p.name.toLowerCase().includes(term) ||
    p.category.toLowerCase().includes(term) ||
    p.tags.some(t => t.toLowerCase().includes(term))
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
