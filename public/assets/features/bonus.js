// Module: Tính thưởng SI & cấu hình thưởng (tách từ app.js dòng 1458-1565)

function bonusResultHtml(r){
  const labels=r.scheme==='MC'?['A · Doanh số','B · Target','C · Bảo hiểm']:['A · Doanh số','B · Target','C · Ngành hàng','D · Bảo hiểm']
  const values=r.scheme==='MC'?[r.components.A,r.components.B,r.components.C]:[r.components.A,r.components.B,r.components.C,r.components.D]
  const details=r.details||{}
  return '<div class="grid four">'+labels.map((l,i)=>stat(l,money(values[i]),i===0?'Sau hệ số PR / HSRR':i===1?'Mức thưởng × hệ số target':i===2&&r.scheme==='MC'?'Tổng thưởng bảo hiểm':'Theo bảng chính sách','₫')).join('')+'</div><div class="card"><div class="between"><div><span class="caption">TỔNG THƯỞNG SI · '+esc(r.scheme)+' · '+esc(r.period)+'</span><div class="number mono" style="font-size:32px">'+money(r.total)+'</div></div><span class="pill green">Đã lưu DB · v'+esc(r.configVersion)+'</span></div><p class="caption">'+esc(r.formula)+'</p></div><div class="grid two">'+card('Chi tiết hệ số','<p>Thưởng doanh số trước hệ số: <b>'+money(details.rawSales)+'</b></p>'+(r.scheme==='MC'?'<p>HSRR PR3/PR6: <b>'+esc(details.hsrr)+'</b></p>':'<p>Hệ số PR3/PR6: <b>'+esc(details.prCoefficient)+'</b></p><p>Hệ số ngành hàng: <b>'+esc(details.industryCoefficient)+'</b></p>')+'<p>Target: <b>'+num(details.target?.targetAmount)+' triệu</b> · Thực đạt: <b>'+num(details.target?.actualAmount)+' triệu</b></p><p>% đạt: <b>'+num(details.target?.achievementPercent)+'%</b> · Mức thưởng: <b>'+money(details.target?.baseReward)+' × '+esc(details.target?.multiplier)+'</b></p>')+card('Hợp đồng được tính',table(['Mã HĐ','Nhóm','Giải ngân','Kỳ hạn','Tỷ lệ gốc','Tỷ lệ áp dụng',...(r.scheme==='MC'?['HĐ lễ']:[]),'Thưởng DS','Thưởng BH'],r.contracts.map(c=>[esc(c.contractNo),esc(c.group),money(c.disbursedAmount),num(c.tenor)+' tháng',num(c.commissionRate)+'%',num(c.appliedRate)+'%',...(r.scheme==='MC'?[c.holiday?'300%':'—']:[]),money(c.salesBonus),money(c.insuranceBonus)])))+'</div>'
}
async function bonusPage(v){
  const period=bonusPeriod||month||today.slice(0,7),scheme=bonusScheme
  bonusPeriod=period;month=period
  const [data,history]=await Promise.all([api('/bonus/contracts?period='+encodeURIComponent(period)+'&scheme='+scheme),api('/bonus/history?scheme='+scheme)])
  const isMC=scheme==='MC',ready=data.items.filter(x=>x.ready).length
  const metricHtml=isMC
    ? '<p>PR3 / PR6: <b>'+esc(data.metrics.pr3NA?'N/A':data.metrics.pr3+'%')+' / '+esc(data.metrics.pr6NA?'N/A':data.metrics.pr6+'%')+'</b></p>'
    : '<p>PR3 / PR6: <b>'+esc(data.metrics.pr3NA?'N/A':data.metrics.pr3+'%')+' / '+esc(data.metrics.pr6NA?'N/A':data.metrics.pr6+'%')+'</b></p><p>Target ngành hàng chính: <b>'+num(data.metrics.mainIndustryPercent)+'%</b> · Target tổng: <b>'+num(data.metrics.totalPercent)+'%</b></p>'
  const contractRows=data.items.map(c=>'<tr><td><input type="checkbox" data-bonus-customer="'+esc(c.id)+'" '+(c.ready?'checked':'disabled')+' aria-label="Chọn hợp đồng"></td><td><b>'+esc(c.name)+'</b><span class="caption">'+esc(c.contract_code||'Chưa có mã HĐ')+'</span></td><td>'+money(c.loan)+'</td><td>'+esc(c.bonus_group||'—')+'</td><td>'+num(c.tenor||0)+' tháng</td><td>'+(c.insured?'Có':'Không')+'</td>'+(isMC?'<td>'+(c.holiday?'300%':'—')+'</td>':'')+'<td>'+(c.ready?'<span class="pill green">Đủ dữ liệu</span>':'<span class="pill amber">'+esc(c.issue)+'</span> <button class="btn sm" type="button" data-bonus-edit="'+esc(c.id)+'">Sửa hồ sơ</button>')+'</td></tr>').join('')
  const tableHtml=data.items.length?'<div class="tablewrap"><table><thead><tr><th>Chọn</th><th>Khách hàng / Mã HĐ</th><th>Giải ngân</th><th>Nhóm</th><th>Kỳ hạn</th><th>Bảo hiểm</th>'+(isMC?'<th>HĐ lễ</th>':'')+'<th>Trạng thái</th></tr></thead><tbody>'+contractRows+'</tbody></table></div>':empty('Chưa có hợp đồng giải ngân','Hãy kiểm tra mục Khách hàng và ngày giải ngân của tháng này.')
  const targetLabel=isMC?'Target MC + DL':'Target DL'
  const actualLabel=isMC?'Doanh số giải ngân MC + DL':'Doanh số giải ngân DL'
  const summary=card('Dữ liệu tự động lấy từ CRM','<div class="grid three">'+stat(targetLabel,num(data.targetAmount)+' triệu','Lấy từ mục Chỉ tiêu','◎')+stat(actualLabel,num(data.actualAmount)+' triệu','Tự cộng theo ngày giải ngân','✓')+stat('Hợp đồng đủ dữ liệu',num(ready)+' / '+num(data.items.length),'Từ danh sách khách hàng','▤')+'</div>'+metricHtml+'<p class="caption">'+(isMC?'Target và doanh số thực tế dùng tổng MC + DL.':'Target và doanh số thực tế dùng riêng DL.')+' Các PR và tỷ lệ ngành hàng lấy từ mục Chỉ tiêu của tháng.</p>')
  const form='<form class="form" id="bonusForm">'+field('Kỳ tính thưởng','period','month',period,'required id="bonusPeriod"')+summary+'<div class="between"><div><h3>Hợp đồng đã giải ngân</h3><p class="caption">Tự lấy từ Khách hàng theo tháng giải ngân và scheme. Không cần nhập lại thông tin hợp đồng.</p></div>'+btn('Chọn / bỏ chọn tất cả','id="bonusSelectAll"')+'</div>'+tableHtml+(data.items.some(x=>!x.ready)?note('Một số hồ sơ thiếu nhóm thưởng hoặc kỳ hạn. Hãy vào Khách hàng → Sửa để bổ sung; không cần nhập lại ở đây.',true):'')+(data.targetAmount<=0?note('Chưa có chỉ tiêu tháng. Vào mục Chỉ tiêu để nhập target trước khi tính thưởng.',true):'')+submit('Tính thưởng và lưu kỳ')+'</form>'
  if(!content(heading('Tính thưởng SI','Tự động lấy hợp đồng, target và hệ số đã nhập trong CRM / Chỉ tiêu.')+'<div class="toolbar">'+btn('MC – Xe máy','id="bonusTabMC" '+(isMC?'disabled':''),isMC)+btn('DL – Tiền mặt','id="bonusTabDL" '+(!isMC?'disabled':''),!isMC)+'</div>'+card('Thông tin kỳ tính thưởng',form)+'<div id="bonusResult"></div>'+card('Lịch sử tính thưởng gần đây',table(['Kỳ','Scheme','Phiên bản','Tổng thưởng','Thời gian'],history.map(x=>[esc(x.period),esc(x.scheme_code),'v'+esc(x.scheme_version),money(x.total_amount),date(x.created_at)]))),v))return
  action('bonusTabMC',()=>{bonusScheme='MC';render()})
  action('bonusTabDL',()=>{bonusScheme='DL';render()})
  action('bonusSelectAll',()=>{const boxes=[...document.querySelectorAll('[data-bonus-customer]:not(:disabled)')],all=boxes.every(x=>x.checked);boxes.forEach(x=>x.checked=!all)})
  document.querySelectorAll('[data-bonus-edit]').forEach(b=>b.onclick=async()=>{try{customerModal(await api('/customers/'+b.dataset.bonusEdit))}catch(e){toast(e.message,true)}})
  $('#bonusPeriod').onchange=e=>{bonusPeriod=e.target.value;month=bonusPeriod;render()}
  bindForm('bonusForm',async(b,f)=>{
    const customerIds=[...f.querySelectorAll('[data-bonus-customer]:checked')].map(x=>x.dataset.bonusCustomer)
    if(!customerIds.length)throw Error('Chọn ít nhất một hợp đồng đủ dữ liệu để tính thưởng')
    const result=await api('/bonus/calculate','POST',{scheme,period:b.period,customerIds})
    $('#bonusResult').innerHTML=bonusResultHtml(result)
    toast('Đã tính và lưu kết quả thưởng SI')
  })
}

const cfgKey=path=>'cfg_'+path.replaceAll('.','_')
function cfgInput(path,value,step='any'){
  return '<input type="number" required min="0" step="'+step+'" name="'+cfgKey(path)+'" value="'+esc(value)+'" style="min-width:76px;text-align:right">'
}
function cfgArrayEditor(title,path,labels,values){
  return card(title,'<div class="tablewrap"><table><thead><tr><th>Thông số</th>'+labels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody><tr><th>Giá trị</th>'+values.map((v,i)=>'<td>'+cfgInput(path+'.'+i,v)+'</td>').join('')+'</tr></tbody></table></div>')
}
function cfgPairedEditor(title,thresholdPath,rewardPath,thresholds,rewards,labels,rewardLabel='Mức thưởng / hệ số'){
  return card(title,'<div class="tablewrap"><table><thead><tr><th>Thông số</th>'+labels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody><tr><th>Ngưỡng (triệu / %)</th>'+thresholds.map((v,i)=>'<td>'+cfgInput(thresholdPath+'.'+i,v)+'</td>').join('')+'</tr><tr><th>'+esc(rewardLabel)+'</th>'+rewards.map((v,i)=>'<td>'+cfgInput(rewardPath+'.'+i,v)+'</td>').join('')+'</tr></tbody></table></div>')
}
function cfgMatrixEditor(title,path,rowLabels,colLabels,values){
  return card(title,'<div class="tablewrap"><table><thead><tr><th>Hàng / Cột</th>'+colLabels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rowLabels.map((label,r)=>'<tr><th>'+esc(label)+'</th>'+colLabels.map((_,c)=>'<td>'+cfgInput(path+'.'+r+'.'+c,values[r][c])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>')
}
function cfgGroupMatrixEditor(title,path,groups,colLabels,values){
  return card(title,'<div class="tablewrap"><table><thead><tr><th>Nhóm / Kỳ hạn</th>'+colLabels.map(x=>'<th>'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+groups.map((g,r)=>'<tr><th>'+esc(g)+'</th>'+colLabels.map((_,c)=>'<td>'+cfgInput(path+'.'+g+'.'+c,values[r][c])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>')
}
function cfgThresholdAndMatrix(title,threshold1Path,threshold1,threshold1Label,threshold2Path,threshold2,threshold2Label,matrixPath,rowLabels,colLabels,values){
  return card(title,'<div class="grid two">'+cfgArrayEditor(threshold1Label,threshold1Path,threshold1.map((_,i)=>'Mốc '+(i+1)),threshold1)+cfgArrayEditor(threshold2Label,threshold2Path,threshold2.map((_,i)=>'Mốc '+(i+1)),threshold2)+'</div>'+cfgMatrixEditor('Bảng hệ số',matrixPath,rowLabels,colLabels,values))
}
function bonusConfigEditor(scheme,cfg){
  const common=cfgPairedEditor('A. Thưởng target theo doanh số giải ngân (triệu đồng)','target.baseThresholds','target.baseRewards',cfg.target.baseThresholds,cfg.target.baseRewards,cfg.target.baseThresholds.map(x=>'≥ '+x),'Mức thưởng (VNĐ)')+
    cfgPairedEditor('B. Hệ số vượt target','target.achievementThresholds','target.achievementMultipliers',cfg.target.achievementThresholds,cfg.target.achievementMultipliers,cfg.target.achievementThresholds.map(x=>'≥ '+x+'%'),'Hệ số vượt target')
  if(scheme==='MC'){
    const tenors=['<9','9','10','11','12','13','14','15','16','17','18','>18']
    return cfgGroupMatrixEditor('A. Tỷ lệ thưởng doanh số theo nhóm và kỳ hạn (%)','commission.rates',['A','B','C','D','E'],tenors,['A','B','C','D','E'].map(g=>cfg.commission.rates[g]))+
      cfgThresholdAndMatrix('B. Ma trận HSRR MC','hsrr.pr3',cfg.hsrr.pr3,'Ngưỡng PR3 (%)','hsrr.pr6',cfg.hsrr.pr6,'Ngưỡng PR6 (%)','hsrr.values',['<'+cfg.hsrr.pr3[0],...cfg.hsrr.pr3.map(x=>'≥'+x),'N/A'],['<'+cfg.hsrr.pr6[0],...cfg.hsrr.pr6.map(x=>'≥'+x),'N/A'],cfg.hsrr.values)+
      common+
      cfgArrayEditor('Ngưỡng khoản vay bảo hiểm (triệu đồng)','insurance.loanThresholds',cfg.insurance.loanThresholds.map(x=>'Mốc '+x),cfg.insurance.loanThresholds)+cfgMatrixEditor('C. Bảng thưởng bảo hiểm MC (VNĐ)','insurance.rewards',['Dưới 12 triệu','Từ 12 triệu','Từ 25 triệu','Từ 50 triệu'],['Kỳ hạn <12','Kỳ hạn ≥12'],cfg.insurance.rewards)
  }
  const tenors=['<12','≥12','≥15','≥18','≥24']
  return cfgArrayEditor('Ngưỡng kỳ hạn áp dụng cho thưởng doanh số DL (tháng)','commission.tenorThresholds',cfg.commission.tenorThresholds.map(x=>'≥ '+x+' tháng'),cfg.commission.tenorThresholds)+cfgGroupMatrixEditor('A. Tỷ lệ thưởng doanh số theo nhóm và kỳ hạn (%)','commission.rates',['A','B','C','D'],tenors,['A','B','C','D'].map(g=>cfg.commission.rates[g]))+
    cfgThresholdAndMatrix('B. Ma trận PR3 / PR6','pr.pr3',cfg.pr.pr3,'Ngưỡng PR3 (%)','pr.pr6',cfg.pr.pr6,'Ngưỡng PR6 (%)','pr.values',['<'+cfg.pr.pr3[0],...cfg.pr.pr3.map(x=>'≥'+x),'N/A'],['<'+cfg.pr.pr6[0],...cfg.pr.pr6.map(x=>'≥'+x),'N/A'],cfg.pr.values)+
    common+
    cfgThresholdAndMatrix('C. Hệ số ngành hàng chính và tổng','industry.mainThresholds',cfg.industry.mainThresholds,'Ngưỡng ngành hàng chính (%)','industry.totalThresholds',cfg.industry.totalThresholds,'Ngưỡng target tổng (%)','industry.values',['<'+cfg.industry.mainThresholds[0],...cfg.industry.mainThresholds.map(x=>'≥'+x)],['<'+cfg.industry.totalThresholds[0],...cfg.industry.totalThresholds.map(x=>'≥'+x)],cfg.industry.values)+
    cfgThresholdAndMatrix('D. Thưởng bảo hiểm DL (VNĐ)','insurance.loanThresholds',cfg.insurance.loanThresholds,'Ngưỡng khoản vay (triệu)','insurance.tenorThresholds',cfg.insurance.tenorThresholds,'Ngưỡng kỳ hạn (tháng)','insurance.rewards',['Dưới 12 triệu','Từ 12 triệu','Từ 25 triệu','Từ 50 triệu'],['≥12 tháng','≥15 tháng','≥18 tháng'],cfg.insurance.rewards)
}
function readBonusConfig(f,base,scheme){
  const cfg=JSON.parse(JSON.stringify(base))
  const val=path=>{const el=f.elements[cfgKey(path)];if(!el||el.value==='')throw Error('Thiếu dữ liệu cấu hình: '+path);const n=Number(el.value);if(!Number.isFinite(n)||n<0)throw Error('Giá trị cấu hình không hợp lệ: '+path);return n}
  const arr=(path,values)=>values.map((_,i)=>val(path+'.'+i))
  const matrix=(path,values)=>values.map((row,r)=>row.map((_,c)=>val(path+'.'+r+'.'+c)))
  cfg.name=f.elements.policyName.value.trim();if(!cfg.name)throw Error('Vui lòng nhập tên chính sách')
  if(scheme==='MC'){
    for(const g of ['A','B','C','D','E'])cfg.commission.rates[g]=arr('commission.rates.'+g,cfg.commission.rates[g])
    cfg.hsrr.pr3=arr('hsrr.pr3',cfg.hsrr.pr3);cfg.hsrr.pr6=arr('hsrr.pr6',cfg.hsrr.pr6);cfg.hsrr.values=matrix('hsrr.values',cfg.hsrr.values)
    cfg.target.baseThresholds=arr('target.baseThresholds',cfg.target.baseThresholds);cfg.target.baseRewards=arr('target.baseRewards',cfg.target.baseRewards);cfg.target.achievementThresholds=arr('target.achievementThresholds',cfg.target.achievementThresholds);cfg.target.achievementMultipliers=arr('target.achievementMultipliers',cfg.target.achievementMultipliers)
    cfg.insurance.loanThresholds=arr('insurance.loanThresholds',cfg.insurance.loanThresholds);cfg.insurance.rewards=matrix('insurance.rewards',cfg.insurance.rewards)
  }else{
    for(const g of ['A','B','C','D'])cfg.commission.rates[g]=arr('commission.rates.'+g,cfg.commission.rates[g])
    cfg.commission.tenorThresholds=arr('commission.tenorThresholds',cfg.commission.tenorThresholds)
    cfg.pr.pr3=arr('pr.pr3',cfg.pr.pr3);cfg.pr.pr6=arr('pr.pr6',cfg.pr.pr6);cfg.pr.values=matrix('pr.values',cfg.pr.values)
    cfg.target.baseThresholds=arr('target.baseThresholds',cfg.target.baseThresholds);cfg.target.baseRewards=arr('target.baseRewards',cfg.target.baseRewards);cfg.target.achievementThresholds=arr('target.achievementThresholds',cfg.target.achievementThresholds);cfg.target.achievementMultipliers=arr('target.achievementMultipliers',cfg.target.achievementMultipliers)
    cfg.industry.mainThresholds=arr('industry.mainThresholds',cfg.industry.mainThresholds);cfg.industry.totalThresholds=arr('industry.totalThresholds',cfg.industry.totalThresholds);cfg.industry.values=matrix('industry.values',cfg.industry.values)
    cfg.insurance.loanThresholds=arr('insurance.loanThresholds',cfg.insurance.loanThresholds);cfg.insurance.tenorThresholds=arr('insurance.tenorThresholds',cfg.insurance.tenorThresholds);cfg.insurance.rewards=matrix('insurance.rewards',cfg.insurance.rewards)
  }
  return cfg
}
async function adminBonus(v){
  const all=await api('/admin/bonus/config'),active=all.filter(x=>x.active),scheme=bonusScheme,selected=active.find(x=>x.scheme_code===scheme)||active[0]
  if(!selected){content(card('Chưa có cấu hình thưởng',note('Chạy migration database để khởi tạo bảng thưởng SI.',true)),v);return}
  const next=new Date();next.setDate(1);next.setMonth(next.getMonth()+1);const effectiveDefault=next.getFullYear()+'-'+String(next.getMonth()+1).padStart(2,'0')+'-01'
  const editor=bonusConfigEditor(scheme,selected.config)
  if(!content(heading('Cấu hình thưởng SI','Nhập trực tiếp vào bảng tỷ lệ và hệ số. Không cần biết JSON.')+'<div class="toolbar">'+btn('MC – Xe máy','id="adminBonusMC" '+(scheme==='MC'?'disabled':''),scheme==='MC')+btn('DL – Tiền mặt','id="adminBonusDL" '+(scheme==='DL'?'disabled':''),scheme==='DL')+'</div>'+card('Chính sách đang áp dụng','<p><b>'+esc(selected.name)+'</b> · phiên bản v'+esc(selected.version)+' · hiệu lực từ '+date(selected.effective_from)+'</p><p class="caption">Mỗi lần lưu sẽ tạo phiên bản mới. Các kỳ thưởng đã chốt vẫn giữ nguyên chính sách cũ.</p>')+'<form class="form" id="bonusConfigForm">'+card('Thông tin phiên bản',field('Tên chính sách','policyName','text',selected.name,'required maxlength="150"')+field('Ngày hiệu lực (phải là ngày đầu tháng)','effectiveFrom','date',effectiveDefault,'required'))+editor+card('Xác nhận áp dụng',check('Tôi đã kiểm tra các bảng tỷ lệ và xác nhận tạo phiên bản mới.','permission')+submit('Lưu cấu hình thưởng'))+'</form>'+card('Lịch sử phiên bản',table(['Scheme','Phiên bản','Hiệu lực từ','Trạng thái','Tên cấu hình'],all.map(x=>[esc(x.scheme_code),'v'+esc(x.version),date(x.effective_from),pill(x.active?'Đang áp dụng':'Lưu trữ'),esc(x.name)]))),v))return
  action('adminBonusMC',()=>{bonusScheme='MC';render()})
  action('adminBonusDL',()=>{bonusScheme='DL';render()})
  bindForm('bonusConfigForm',async(b,f)=>{
    if(!f.elements.permission.checked)throw Error('Vui lòng xác nhận đã kiểm tra chính sách')
    const config=readBonusConfig(f,selected.config,scheme)
    await api('/admin/bonus/config/'+scheme,'PUT',{expectedVersion:Number(selected.version),effectiveFrom:b.effectiveFrom,config})
    toast('Đã tạo phiên bản chính sách mới')
    render()
  })
}