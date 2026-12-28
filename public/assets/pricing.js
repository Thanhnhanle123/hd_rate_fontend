'use strict';
// /api được Cloudflare Pages Function chuyển tiếp tới https://hd-rate.onrender.com.
// Giữ cùng origin để cookie đăng nhập hoạt động và PROXY_SECRET không lộ ra trình duyệt.
const featureLabels={
  finance:'Tính trả góp',
  documents:'Kiểm tra chứng từ',
  crm:'Quản lý khách hàng',
  quotations:'Lưu báo giá',
  targets:'Quản lý chỉ tiêu',
  schedule:'Lịch làm việc',
  address:'Chuyển đổi địa chỉ',
  links:'Liên kết hỗ trợ'
};
const $=id=>document.getElementById(id);
const grid=$('plan-grid'),status=$('pricing-status'),message=$('status-message'),retry=$('retry'),comparison=$('comparison'),comparisonTable=$('comparison-table');
const contact=$('contact-link');
const money=n=>new Intl.NumberFormat('vi-VN',{maximumFractionDigits:0}).format(n)+' đ';
const make=(tag,cls,text)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!==undefined)el.textContent=String(text);
  return el;
};
function normalize(plan){
  const price=Number(plan?.price),sessions=Number(plan?.max_sessions);
  if(typeof plan?.name!=='string'||!plan.name.trim()||!Number.isSafeInteger(price)||price<0||
    !Number.isInteger(sessions)||sessions<1||!Array.isArray(plan.features))throw Error('Dữ liệu gói dịch vụ không hợp lệ.');
  return {name:plan.name,price,max_sessions:sessions,features:Object.keys(featureLabels).filter(key=>plan.features.includes(key))};
}
function publicUrl(raw){
  if(typeof raw!=='string'||!raw)return null;
  try{const url=new URL(raw);return url.protocol==='https:'&&!url.username&&!url.password?url.href:null}catch{return null}
}
function displayContact(raw){
  const url=publicUrl(raw);
  contact.hidden=!url;
  if(url)contact.href=url;else contact.removeAttribute('href');
}
function renderPlans(plans){
  grid.replaceChildren();
  if(!plans.length){grid.hidden=true;return}
  for(const p of plans){
    const article=make('article','plan-card');
    const title=make('h2','',p.name);
    const cost=make('div','price');
    cost.append(make('strong','',money(p.price)),make('span','','/ tháng'));
    const sessions=make('div','plan-session');
    sessions.append(make('strong','',p.max_sessions+' phiên'),' đăng nhập đồng thời');
    const features=make('ul','feature-list');
    for(const key of p.features){
      const li=make('li'),mark=make('span','feature-mark','✓');
      mark.setAttribute('aria-hidden','true');
      li.append(mark,make('span','',featureLabels[key]));features.append(li);
    }
    article.append(title,cost,sessions);
    if(p.features.length)article.append(features);
    else article.append(make('p','plan-empty','Gói này chưa có tính năng được cấp.'));
    grid.append(article);
  }
  grid.hidden=false;
}
function renderComparison(plans){
  comparisonTable.replaceChildren();comparison.hidden=plans.length<2;
  if(plans.length<2)return;
  const table=make('table'),thead=make('thead'),head=make('tr');
  const first=make('th','','Tính năng');first.scope='col';head.append(first);
  for(const p of plans){const th=make('th','',p.name);th.scope='col';head.append(th)}
  thead.append(head);table.append(thead);
  const tbody=make('tbody');
  function row(label,cells){
    const tr=make('tr'),th=make('th','',label);th.scope='row';tr.append(th);
    for(const cell of cells)tr.append(cell);
    tbody.append(tr);
  }
  row('Giá mỗi tháng',plans.map(p=>make('td','',money(p.price))));
  row('Phiên đồng thời',plans.map(p=>make('td','',p.max_sessions)));
  for(const [key,label] of Object.entries(featureLabels)){
    row(label,plans.map(p=>{
      const enabled=p.features.includes(key),td=make('td',enabled?'yes':'no',enabled?'✓':'—');
      td.setAttribute('aria-label',enabled?'Có hỗ trợ':'Không có');
      return td;
    }));
  }
  table.append(tbody);comparisonTable.append(table);
}
async function loadPlans(){
  retry.disabled=true;retry.hidden=true;status.hidden=false;
  grid.hidden=true;comparison.hidden=true;displayContact(null);
  $('pricing-status').classList.add('loading');
  message.textContent='Đang tải bảng giá…';
  const dot=status.querySelector('.loading-dot');dot.hidden=false;
  try{
    const response=await fetch('/api/public/plans',{method:'GET',credentials:'omit',cache:'no-store',headers:{Accept:'application/json'}});
    if(!response.ok)throw Error('Không tải được bảng giá.');
    const data=await response.json();
    if(!Array.isArray(data.plans))throw Error('Dữ liệu bảng giá không hợp lệ.');
    const plans=data.plans.map(normalize);
    renderPlans(plans);renderComparison(plans);displayContact(data.contactUrl);
    if(plans.length)status.hidden=true;
    else message.textContent='Hiện chưa có gói dịch vụ đang mở. Vui lòng liên hệ quản trị viên.';
  }catch{
    message.textContent='Không tải được bảng giá. Vui lòng thử lại sau.';
    retry.hidden=false;
  }finally{dot.hidden=true;status.classList.remove('loading');retry.disabled=false}
}
retry.addEventListener('click',loadPlans);
loadPlans();
