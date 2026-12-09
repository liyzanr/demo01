const conversations = [
  {id:'#12847',agent:'智能客服Agent',user:'user_1',turns:4,tokens:800,cost:0.80,time:32,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 10:12'},
  {id:'#12846',agent:'代码审查Agent',user:'user_2',turns:6,tokens:1230,cost:1.20,time:48,status:'completed',satisfaction:'negative',annotated:true,start:'2026-09-29 11:03'},
  {id:'#12845',agent:'数据分析Agent',user:'user_3',turns:3,tokens:420,cost:0.40,time:24,status:'active',satisfaction:'positive',annotated:false,start:'2026-09-29 12:20'},
  {id:'#12844',agent:'智能客服Agent',user:'user_4',turns:2,tokens:320,cost:0.30,time:18,status:'error',satisfaction:'negative',annotated:false,start:'2026-09-29 13:45'},
  {id:'#12843',agent:'翻译助手Agent',user:'user_1',turns:1,tokens:180,cost:0.15,time:12,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 13:30'},
  {id:'#12842',agent:'内容生成Agent',user:'user_5',turns:8,tokens:2100,cost:2.10,time:56,status:'completed',satisfaction:'positive',annotated:true,start:'2026-09-29 14:15'},
  {id:'#12841',agent:'智能客服Agent',user:'user_6',turns:5,tokens:950,cost:0.90,time:41,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 14:32'},
  {id:'#12840',agent:'代码审查Agent',user:'user_7',turns:4,tokens:780,cost:0.75,time:35,status:'active',satisfaction:'none',annotated:false,start:'2026-09-29 14:45'},
  {id:'#12839',agent:'数据分析Agent',user:'user_2',turns:6,tokens:1450,cost:1.40,time:52,status:'completed',satisfaction:'positive',annotated:true,start:'2026-09-29 15:10'},
  {id:'#12838',agent:'翻译助手Agent',user:'user_8',turns:2,tokens:280,cost:0.28,time:15,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 15:25'},
  {id:'#12837',agent:'内容生成Agent',user:'user_3',turns:7,tokens:1890,cost:1.80,time:48,status:'error',satisfaction:'negative',annotated:true,start:'2026-09-29 15:40'},
  {id:'#12836',agent:'智能客服Agent',user:'user_9',turns:3,tokens:560,cost:0.55,time:28,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 15:55'},
  {id:'#12835',agent:'代码审查Agent',user:'user_1',turns:5,tokens:1120,cost:1.10,time:45,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 16:10'},
  {id:'#12834',agent:'数据分析Agent',user:'user_4',turns:9,tokens:2340,cost:2.30,time:62,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 16:25'},
  {id:'#12833',agent:'翻译助手Agent',user:'user_5',turns:1,tokens:150,cost:0.12,time:10,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 16:40'},
  {id:'#12832',agent:'内容生成Agent',user:'user_6',turns:6,tokens:1670,cost:1.60,time:50,status:'completed',satisfaction:'negative',annotated:true,start:'2026-09-29 16:55'},
  {id:'#12831',agent:'智能客服Agent',user:'user_7',turns:4,tokens:890,cost:0.85,time:38,status:'active',satisfaction:'none',annotated:false,start:'2026-09-29 17:10'},
  {id:'#12830',agent:'代码审查Agent',user:'user_8',turns:5,tokens:1020,cost:0.98,time:42,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 17:25'},
  {id:'#12829',agent:'数据分析Agent',user:'user_9',turns:3,tokens:480,cost:0.45,time:22,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 17:40'},
  {id:'#12828',agent:'翻译助手Agent',user:'user_2',turns:2,tokens:320,cost:0.28,time:14,status:'completed',satisfaction:'positive',annotated:true,start:'2026-09-29 17:55'},
  {id:'#12827',agent:'内容生成Agent',user:'user_3',turns:8,tokens:2050,cost:1.95,time:54,status:'error',satisfaction:'negative',annotated:false,start:'2026-09-29 18:10'},
  {id:'#12826',agent:'智能客服Agent',user:'user_4',turns:4,tokens:780,cost:0.75,time:33,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 18:25'},
  {id:'#12825',agent:'代码审查Agent',user:'user_5',turns:6,tokens:1340,cost:1.25,time:49,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 18:40'},
  {id:'#12824',agent:'数据分析Agent',user:'user_6',turns:5,tokens:980,cost:0.92,time:40,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 18:55'},
  {id:'#12823',agent:'翻译助手Agent',user:'user_7',turns:2,tokens:260,cost:0.22,time:13,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 19:10'},
  {id:'#12822',agent:'内容生成Agent',user:'user_8',turns:7,tokens:1890,cost:1.78,time:51,status:'active',satisfaction:'positive',annotated:true,start:'2026-09-29 19:25'},
  {id:'#12821',agent:'智能客服Agent',user:'user_9',turns:3,tokens:520,cost:0.50,time:26,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 19:40'},
  {id:'#12820',agent:'代码审查Agent',user:'user_1',turns:4,tokens:860,cost:0.82,time:37,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 19:55'},
  {id:'#12819',agent:'数据分析Agent',user:'user_2',turns:6,tokens:1280,cost:1.20,time:47,status:'completed',satisfaction:'negative',annotated:false,start:'2026-09-29 20:10'},
  {id:'#12818',agent:'翻译助手Agent',user:'user_3',turns:1,tokens:140,cost:0.10,time:8,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 20:25'},
  {id:'#12817',agent:'内容生成Agent',user:'user_4',turns:9,tokens:2450,cost:2.40,time:60,status:'completed',satisfaction:'positive',annotated:true,start:'2026-09-29 20:40'},
  {id:'#12816',agent:'智能客服Agent',user:'user_5',turns:5,tokens:980,cost:0.95,time:41,status:'error',satisfaction:'none',annotated:false,start:'2026-09-29 20:55'},
  {id:'#12815',agent:'代码审查Agent',user:'user_6',turns:4,tokens:790,cost:0.76,time:34,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 21:10'},
  {id:'#12814',agent:'数据分析Agent',user:'user_7',turns:3,tokens:450,cost:0.42,time:20,status:'completed',satisfaction:'none',annotated:false,start:'2026-09-29 21:25'},
  {id:'#12813',agent:'翻译助手Agent',user:'user_8',turns:2,tokens:290,cost:0.26,time:12,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 21:40'},
  {id:'#12812',agent:'内容生成Agent',user:'user_9',turns:6,tokens:1560,cost:1.48,time:46,status:'completed',satisfaction:'none',annotated:true,start:'2026-09-29 21:55'},
  {id:'#12811',agent:'智能客服Agent',user:'user_1',turns:4,tokens:820,cost:0.78,time:32,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 22:10'},
  {id:'#12810',agent:'代码审查Agent',user:'user_2',turns:5,tokens:1080,cost:1.02,time:43,status:'active',satisfaction:'none',annotated:false,start:'2026-09-29 22:25'},
  {id:'#12809',agent:'数据分析Agent',user:'user_3',turns:7,tokens:1780,cost:1.68,time:53,status:'completed',satisfaction:'negative',annotated:false,start:'2026-09-29 22:40'},
  {id:'#12808',agent:'翻译助手Agent',user:'user_4',turns:1,tokens:160,cost:0.14,time:9,status:'completed',satisfaction:'positive',annotated:false,start:'2026-09-29 22:55'}
];

const PAGE_SIZE = 20;
let current = 1;
let filtered = [];

const statusMap = {completed:['已完成','success-bg'],active:['进行中','warning-bg'],error:['异常','danger-bg']};
const satisfactionMap = {positive:['满意','success-bg'],negative:['不满意','danger-bg'],none:['未评价','default-bg']};
const annotationMap = {true:['已标注','success-bg'],false:['未标注','default-bg']};

function statusBadge(s){const m=statusMap[s]||['未知','default-bg'];return `<span class="badge ${m[1]}">${m[0]}</span>`;}
function satisfactionBadge(s){const m=satisfactionMap[s]||['未评价','default-bg'];return `<span class="badge ${m[1]}">${m[0]}</span>`;}
function annotationBadge(a){const m=annotationMap[a]||['未标注','default-bg'];return `<span class="badge ${m[1]}">${m[0]}</span>`;}
function formatTime(seconds){return Math.round(seconds)+'s';}
function formatCost(c){return '¥'+c.toFixed(2);}

function renderStats(){
  document.getElementById('stat-total').textContent=conversations.length;
  const avgTurns=conversations.reduce((s,c)=>s+c.turns,0)/conversations.length;
  document.getElementById('stat-turns').textContent=avgTurns.toFixed(1)+'轮';
  const avgTime=conversations.reduce((s,c)=>s+c.time,0)/conversations.length;
  document.getElementById('stat-duration').textContent=avgTime.toFixed(1)+'s';
  const satisfied=conversations.filter(c=>c.satisfaction==='positive').length/conversations.filter(c=>c.satisfaction!=='none').length;
  document.getElementById('stat-satisfaction').textContent=(satisfied*100).toFixed(0)+'%';
}

function doFilter(){
  const term=document.getElementById('search').value.toLowerCase();
  const agentF=document.getElementById('agentFilter').value;
  const statusF=document.getElementById('statusFilter').value;
  const satF=document.getElementById('satisfactionFilter').value;
  filtered=conversations.filter(c=>{
    const matchTerm=c.id.toLowerCase().includes(term)||c.agent.toLowerCase().includes(term)||c.user.toLowerCase().includes(term);
    const matchAgent=agentF==='all'||c.agent===agentF;
    const matchStatus=statusF==='all'||c.status===statusF;
    const matchSat=satF==='all'||c.satisfaction===satF;
    return matchTerm&&matchAgent&&matchStatus&&matchSat;
  });
  current=1;
  renderTable();
}

function renderTable(){
  const tbody=document.querySelector('#conv-table tbody');
  const start=(current-1)*PAGE_SIZE;
  const end=start+PAGE_SIZE;
  const page=filtered.slice(start,end);
  document.getElementById('total-count').textContent=filtered.length;
  const totalPages=Math.ceil(filtered.length/PAGE_SIZE)||1;
  document.getElementById('page-info').textContent=`${current} / ${totalPages}`;
  document.getElementById('prev').disabled=current<=1;
  document.getElementById('next').disabled=current>=totalPages;
  tbody.innerHTML=page.map(c=>`<tr>
    <td class="font-mono text-small">${c.id}</td>
    <td>${c.agent}</td>
    <td>${c.user}</td>
    <td>${c.turns}</td>
    <td>${statusBadge(c.status)}</td>
    <td>${c.tokens.toLocaleString()}</td>
    <td>${formatTime(c.time)}</td>
    <td>${satisfactionBadge(c.satisfaction)}</td>
    <td>${annotationBadge(c.annotated)}</td>
    <td>${c.start}</td>
    <td class="actions">
      <button title="查看详情">🔍</button>
      <button title="标注">🏷</button>
      <button class="primary" title="导出">📤</button>
    </td>
  </tr>`).join('');
}

document.getElementById('prev').onclick=()=>{if(current>1){current--;renderTable();}};
document.getElementById('next').onclick=()=>{const tp=Math.ceil(filtered.length/PAGE_SIZE)||1;if(current<tp){current++;renderTable();}};
document.getElementById('search').addEventListener('input',doFilter);
document.getElementById('agentFilter').addEventListener('change',doFilter);
document.getElementById('statusFilter').addEventListener('change',doFilter);
document.getElementById('satisfactionFilter').addEventListener('change',doFilter);
document.getElementById('exportBtn').onclick=()=>{alert('导出功能开发中');};

renderStats();
doFilter();
