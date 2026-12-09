const PAGE_SIZE = 10;
let current = 1, filtered = [];

const tools = [
  {id:1,name:'网页搜索',desc:'搜索互联网获取最新信息',type:'builtin',status:'enabled',calls:8234,success:98.2,delay:230,agentCount:8},
  {id:2,name:'代码执行',desc:'执行Python/JS代码片段',type:'builtin',status:'enabled',calls:5678,success:95.1,delay:850,agentCount:12},
  {id:3,name:'图片生成',desc:'调用DALL-E生成图片',type:'builtin',status:'enabled',calls:3456,success:97.5,delay:3200,agentCount:6},
  {id:4,name:'文件读取',desc:'读取上传的文件内容',type:'builtin',status:'enabled',calls:2345,success:99.0,delay:50,agentCount:10},
  {id:5,name:'天气查询',desc:'查询城市天气信息',type:'http_api',status:'enabled',calls:3456,success:99.5,delay:120,agentCount:5},
  {id:6,name:'汇率转换',desc:'实时汇率查询和转换',type:'http_api',status:'enabled',calls:1890,success:98.7,delay:95,agentCount:3},
  {id:7,name:'数据库查询',desc:'查询业务数据库',type:'custom_function',status:'enabled',calls:2345,success:94.3,delay:450,agentCount:7},
  {id:8,name:'邮件发送',desc:'发送邮件通知',type:'http_api',status:'enabled',calls:1234,success:96.8,delay:680,agentCount:4},
  {id:9,name:'日程管理',desc:'管理日程和提醒',type:'http_api',status:'disabled',calls:987,success:93.5,delay:340,agentCount:2},
  {id:10,name:'知识图谱',desc:'查询知识图谱实体关系',type:'custom_function',status:'enabled',calls:876,success:91.2,delay:1200,agentCount:3},
  {id:11,name:'OCR识别',desc:'图片文字识别',type:'http_api',status:'error',calls:654,success:88.5,delay:2100,agentCount:4},
  {id:12,name:'语音转文字',desc:'语音识别转文字',type:'http_api',status:'enabled',calls:5432,success:92.1,delay:1800,agentCount:6}
];

const typeLabels = {builtin:'内置工具',http_api:'HTTP API',custom_function:'自定义函数'};
const statusMap = {enabled:['启用','success-bg'],disabled:['禁用','default-bg'],error:['错误','danger-bg']};

function formatNumber(num){return num.toLocaleString();}
function statusBadge(s){const m=statusMap[s]||['草稿','warning-bg'];return `<span class="badge ${m[1]}">${m[0]}</span>`;}
function typeBadge(t){const labels={builtin:'内置',http_api:'HTTP API',custom_function:'自定义函数'};return `<span class="badge default-bg">${labels[t]||t}</span>`;}

function renderStats(){
  document.getElementById('stat-total').textContent=tools.length;
  document.getElementById('stat-enabled').textContent=tools.filter(t=>t.status==='enabled').length;
  document.getElementById('stat-calls').textContent=formatNumber(tools.reduce((s,t)=>s+t.calls,0));
  const avg=tools.reduce((s,t)=>s+t.success,0)/tools.length;
  document.getElementById('stat-success').textContent=avg.toFixed(1)+'%';
}

function doFilter(){
  const term=document.getElementById('search').value.toLowerCase();
  const typeF=document.getElementById('typeFilter').value;
  const statusF=document.getElementById('statusFilter').value;
  filtered=tools.filter(t=>
    (t.name.toLowerCase().includes(term)||t.desc.toLowerCase().includes(term)||t.type.includes(term))&&
    (typeF==='all'||t.type===typeF)&&
    (statusF==='all'||t.status===statusF)
  );
  current=1;
  renderTable();
}

function renderTable(){
  const tbody=document.querySelector('#tool-table tbody');
  const start=(current-1)*PAGE_SIZE;
  const end=start+PAGE_SIZE;
  const page=filtered.slice(start,end);
  document.getElementById('total-count').textContent=filtered.length;
  const totalPages=Math.ceil(filtered.length/PAGE_SIZE)||1;
  document.getElementById('page-info').textContent=`${current} / ${totalPages}`;
  document.getElementById('prev').disabled=current<=1;
  document.getElementById('next').disabled=current>=totalPages;
  tbody.innerHTML=page.map(t=>`<tr>
    <td><div>${t.name}</div><div class="text-meta">${t.desc}</div></td>
    <td>${typeBadge(t.type)}</td>
    <td>${statusBadge(t.status)}</td>
    <td>${formatNumber(t.calls)}</td>
    <td>${t.success}%</td>
    <td>${t.delay}ms</td>
    <td>${t.agentCount}</td>
    <td class="actions">
      <button title="测试">🔍</button>
      <button title="编辑">✏</button>
      <button title="${t.status==='enabled'?'停用':'启用'}">${t.status==='enabled'?'⏸':'▶'}</button>
      <button title="删除" class="text-danger">🗑</button>
    </td>
  </tr>`).join('');
}

document.getElementById('prev').onclick=()=>{if(current>1){current--;renderTable();}};
document.getElementById('next').onclick=()=>{const tp=Math.ceil(filtered.length/PAGE_SIZE)||1;if(current<tp){current++;renderTable();}};
document.getElementById('search').addEventListener('input',doFilter);
document.getElementById('typeFilter').addEventListener('change',doFilter);
document.getElementById('statusFilter').addEventListener('change',doFilter);
document.getElementById('createBtn').onclick=()=>{alert('注册工具功能开发中');};

renderStats();
doFilter();
