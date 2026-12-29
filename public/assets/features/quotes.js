// Module: Báo giá, PDF canvas & in ấn (tách từ app.js dòng 2789-3101)

function renderQuoteDocs (r, input) {
  const el = $('#docResult')
  if (!el) return
  if (!r) { el.innerHTML = empty('Chưa kiểm tra','Nhập lại thông tin để kiểm tra.'); return }
  const summary = '<div class="caption" style="margin-bottom:14px">Vay '+money(input.price-input.down)+' · DP '+(100*input.down/input.price).toFixed(1)+'% · '+(input.vehicleType==='low_risk'?'Rủi ro thấp':'Thông thường')+'</div>'
  el.innerHTML = summary + (r.available ?
    '<div class="check-list">'+r.documents.map((x,i)=>check(esc(x),'doc'+i)).join('')+'</div><p style="margin-top:15px">'+esc(r.message)+'</p>'
    : note(r.message,true))
}
// Normalize legacy single-term records and selected rows from the new API.
function quoteTerms (q) {
  if (!q) return []
  const source=Array.isArray(q.terms)&&q.terms.length?q.terms:[{tenor:q.tenor,monthly:q.monthly,total:q.total}]
  const terms=source.map(t=>({tenor:Number(t.tenor),monthly:Number(t.monthly),total:Number(t.total)}))
  if(terms.some(t=>!Number.isInteger(t.tenor)||t.tenor<1||t.tenor>120||!Number.isSafeInteger(t.monthly)||t.monthly<=0||!Number.isSafeInteger(t.total)||t.total!==t.monthly*t.tenor)||new Set(terms.map(t=>t.tenor)).size!==terms.length)throw Error('Dữ liệu kỳ hạn báo giá không hợp lệ.')
  return terms.slice().sort((a,b)=>a.tenor-b.tenor)
}
function resultTerms (result) {
  // A duplicate tenor in older rate configurations keeps the original first matching option.
  return [...new Map((result?.rows||[]).slice().reverse().map(r=>[r.tenor,r])).values()].sort((a,b)=>a.tenor-b.tenor)
}
function calcResult () {
  if (!calcState?.result || !$('#calcResult')) return
  const r=calcState.result,terms=resultTerms(r)
  $('#calcResult').innerHTML=(r.demo?note('Lãi suất minh họa — không phải chương trình tín dụng chính thức.',true):'')+
    '<div class="summary"><div><span>Khoản vay</span><strong>'+money(r.loan)+'</strong></div><div><span>Trả trước</span><strong>'+r.dp.toFixed(1)+'%</strong></div><div><span>Tuổi</span><strong>'+(r.age===null?'—':Math.floor(r.age/12)+'t '+r.age%12+'th')+'</strong></div></div>'+
    '<div style="margin:16px 0" class="caption">'+esc(r.label)+' · '+terms.length+' kỳ hạn phù hợp</div>'+
    (terms.length&&allowed('finance')?
      '<div class="grid '+(allowed('quotations')?'two':'')+'" style="margin-bottom:14px;gap:10px">'+
        '<button type="button" class="btn primary full" id="exportSalesQuotePdf">Xuất báo giá PDF</button>'+
        (allowed('quotations')?'<button type="button" class="btn full" id="saveAllTerms">Lưu báo giá</button>':'')+
      '</div>':'')+
    '<div class="grid">'+(terms.length?terms.map(x=>'<div class="term-card"><div><h3>'+x.tenor+' tháng</h3><div class="caption">Tổng góp '+money(x.total)+'</div><div class="caption">Chênh lệch so với vay '+money(x.extra)+'</div></div><div class="right"><b class="pay">'+money(x.monthly)+'</b><div class="caption">/ tháng</div></div></div>').join(''):empty('Không có kỳ hạn phù hợp','Kiểm tra tuổi, trả trước, khoản vay hoặc loại bảo hiểm.'))+'</div>'
  action('saveAllTerms',()=>quoteModal())
  action('exportSalesQuotePdf',()=>{
    const snapshot=calcState
    if(!allowed('finance'))throw Error('Gói thuê hiện tại chưa có quyền tính trả góp.')
    openQuoteExportModal(makeSalesQuote(snapshot),{isCurrent:()=>calcState===snapshot&&allowed('finance')})
  })
}
function makeSalesQuote(snapshot){
  const input=snapshot?.input,r=snapshot?.result
  if(!input||!r||!resultTerms(r).length)throw Error('Vui lòng tính trả góp trước khi xuất báo giá.')
  const price=Number(r.price),down=Number(r.down)
  if(!Number.isSafeInteger(price)||!Number.isSafeInteger(down)||price<=0||down<0||down>=price||
    price!==input.price||down!==input.down||Number(r.loan)!==price-down)
    throw Error('Kết quả đã thay đổi. Vui lòng tính lại trước khi xuất báo giá.')
  const terms=quoteTerms({terms:resultTerms(r)})
  // Do not carry customer details, age, DOB or documents into the sales PDF.
  return {kind:'sales-preview',price,down,terms,package_id:input.packageId,package_label:r.label||input.packageId,
    insured:!!input.insured,demo:!!r.demo,created_at:snapshot.calculatedAt||new Date().toISOString()}
}
// Phí chỉ dùng cho bản xuất; không cộng vào khoản vay, không ghi lại báo giá trong DB.
function quoteFees(q,paperFee=0,paintFee=0){
  const down=Number(q?.down),price=Number(q?.price)
  if(!Number.isSafeInteger(price)||price<=0||!Number.isSafeInteger(down)||down<0||down>=price)throw Error('Thông tin khoản vay không hợp lệ.')
  if(![paperFee,paintFee].every(v=>Number.isSafeInteger(v)&&v>=0&&v<=1000000000))throw Error('Tiền giấy tờ và màu sơn phải là số nguyên VNĐ từ 0 đến 1.000.000.000.')
  const total=down+paperFee+paintFee
  if(!Number.isSafeInteger(total))throw Error('Tổng trả trước không hợp lệ.')
  return {paper_fee:paperFee,paint_fee:paintFee,total_upfront:total}
}
function quoteAccount(account=user){
  const name=String(account?.name||'').trim(),username=String(account?.username||'').trim()
  return name&&username&&name!==username?name+' ('+username+')':(name||username||'—')
}
function openQuoteExportModal(q,{mode='pdf',isCurrent=()=>true,onSuccess}={}){
  if(!q||(!user||!isCurrent()))throw Error('Không tìm thấy dữ liệu báo giá hoặc quyền xuất không hợp lệ.')
  const owner=user,title=mode==='print'?'Thông tin in báo giá':'Thông tin xuất báo giá PDF'
  const initial=quoteFees(q)
  const count=quoteTerms(q).length
  if(!count)throw Error('Báo giá không có kỳ hạn.')
  showModal(title,'<form class="form" id="quotePdfFeesForm">'+
    '<div class="summary"><div><span>Giá xe</span><strong>'+money(q.price)+'</strong></div><div><span>Trả trước</span><strong>'+money(q.down)+'</strong></div><div><span>Vay lại</span><strong>'+money(Number(q.price)-Number(q.down))+'</strong></div></div>'+
    field('Tiền giấy tờ (VNĐ)','paperFee','money',0,'min="0" max="1000000000"')+
    field('Tiền màu sơn (VNĐ)','paintFee','money',0,'min="0" max="1000000000"')+
    '<div class="note" aria-live="polite"><div class="between" style="gap:12px;align-items:center"><b>Tổng trả trước</b><strong id="quoteTotalUpfront" style="font-size:21px;text-align:right">'+money(initial.total_upfront)+'</strong></div><p class="caption" style="margin:6px 0 0">Trả trước + giấy tờ + màu sơn. Khoản vay và số tiền góp không thay đổi.</p></div>'+
    '<label style="display:flex;align-items:center;gap:10px;cursor:pointer"><input type="checkbox" name="showTotals" value="1" checked> <span>Hiển thị tổng góp và chênh lệch</span></label>'+
    '<p class="caption">Tài khoản: '+esc(quoteAccount(owner))+' · '+count+' kỳ hạn</p>'+
    '<div class="actions"><button type="button" class="btn" id="cancelQuoteExport">Hủy</button><button type="submit" class="btn primary">'+(mode==='print'?'In báo giá':'Xuất PDF')+'</button></div></form>')
  const f=$('#quotePdfFeesForm')
  const active=()=>dlg.open&&$('#quotePdfFeesForm')===f&&user===owner&&!!user&&isCurrent()
  function preview(){
    const a=moneyNumber(f.elements.paperFee.value),b=moneyNumber(f.elements.paintFee.value)
    try{$('#quoteTotalUpfront').textContent=money(quoteFees(q,a,b).total_upfront)}
    catch{$('#quoteTotalUpfront').textContent='—'}
  }
  f.elements.paperFee.oninput=preview
  f.elements.paintFee.oninput=preview
  action('cancelQuoteExport',closeModal)
  bindForm('quotePdfFeesForm',async(b)=>{
    if(!active())throw Error('Thông tin đã thay đổi. Vui lòng mở lại báo giá.')
    const fees=quoteFees(q,moneyNumber(b.paperFee),moneyNumber(b.paintFee))
    const exportQuote={...q,...fees,account_name:quoteAccount(owner),show_totals:!!f.elements.showTotals.checked}
    if(mode==='print')printQuote(exportQuote)
    else await downloadQuotePdf(exportQuote,active)
    if(!active())return
    closeModal()
    toast(mode==='print'?'Đã mở báo giá để in.':'Đã tải PDF báo giá.')
    if(onSuccess)onSuccess()
  })
  preview()
}
function quoteModal () {
  const snapshot=calcState,rows=resultTerms(snapshot?.result)
  if(!rows.length){toast('Vui lòng tính lại phương án trả góp.',true);return}
  showModal('Lưu báo giá nhiều kỳ hạn',
    '<form class="form" id="quoteForm">'+
    field('Tên khách hàng (tùy chọn)','customer','text','','maxlength="100"')+
    field('Tên xe','vehicle','text','','required maxlength="100"')+
    '<div class="between"><b>Kỳ hạn đưa vào báo giá</b><label style="display:flex;align-items:center;gap:8px"><input type="checkbox" id="selectAllTerms" checked> Tất cả</label></div>'+
    '<div class="grid" style="gap:8px;max-height:300px;overflow:auto">'+rows.map(x=>'<label class="term-card" style="display:flex;align-items:center;gap:10px;padding:10px 12px;cursor:pointer"><input type="checkbox" name="tenors" value="'+x.tenor+'" checked><span style="flex:1"><b>'+x.tenor+' tháng</b></span><strong>'+money(x.monthly)+' / tháng</strong></label>').join('')+'</div>'+
    '<p class="caption" id="chosenTermsCount" aria-live="polite">Đã chọn '+rows.length+' kỳ hạn.</p>'+
    '<div class="actions"><button class="btn" type="submit" value="save">Lưu báo giá</button><button class="btn primary" type="submit" value="pdf">Lưu & tải PDF</button></div></form>')
  const f=$('#quoteForm'),all=$('#selectAllTerms'),inputs=Array.from(f.querySelectorAll('input[name="tenors"]'))
  const update=()=>{
    const count=inputs.filter(x=>x.checked).length
    all.checked=count===inputs.length
    all.indeterminate=count>0&&count<inputs.length
    $('#chosenTermsCount').textContent='Đã chọn '+count+' kỳ hạn.'
  }
  all.onchange=()=>{inputs.forEach(x=>x.checked=all.checked);update()}
  inputs.forEach(x=>x.onchange=update)
  bindForm('quoteForm',async(b,f,submitter)=>{
    const tenors=inputs.filter(x=>x.checked).map(x=>Number(x.value))
    if(!tenors.length)throw Error('Vui lòng chọn ít nhất một kỳ hạn.')
    const source=snapshot.input
    const saved=await api('/quotes','POST',{price:source.price,down:source.down,packageId:source.packageId,dob:source.dob,insured:source.insured,customer:b.customer,vehicle:b.vehicle,tenors})
    if(!saved.id||!Array.isArray(saved.terms)||saved.terms.length!==tenors.length)throw Error('Máy chủ chưa hỗ trợ lưu nhiều kỳ hạn. Cần cập nhật backend và migration.')
    const savedTerms=quoteTerms(saved)
    if(tenors.some(t=>!savedTerms.some(row=>row.tenor===t)))throw Error('Máy chủ trả sai kỳ hạn đã lưu.')
    if(submitter?.value==='pdf'){
      toast('Đã lưu báo giá '+savedTerms.length+' kỳ hạn. Nhập phí để xuất PDF.')
      openQuoteExportModal(saved,{isCurrent:()=>allowed('quotations'),onSuccess:()=>{location.hash='quotes'}})
    }else{
      closeModal()
      toast('Đã lưu báo giá '+savedTerms.length+' kỳ hạn')
      location.hash='quotes'
    }
  })
}
function quoteDetails(q){
  if(!q){toast('Không tìm thấy báo giá.',true);return}
  const loan=Number(q.price)-Number(q.down),terms=quoteTerms(q)
  showModal('Báo giá #'+esc(q.id),
    '<div class="form"><div><b>'+esc(q.vehicle)+'</b><p class="caption">'+esc(q.customer||'Khách hàng')+'</p></div>'+
    '<div class="summary"><div><span>Giá xe</span><strong>'+money(q.price)+'</strong></div><div><span>Trả trước</span><strong>'+money(q.down)+'</strong></div><div><span>Khoản vay</span><strong>'+money(loan)+'</strong></div></div>'+
    '<p class="caption">Chương trình '+esc(q.package_id)+' · Bảo hiểm: '+(q.insured?'Có':'Không')+'</p>'+
    table(['Kỳ hạn','Góp tháng','Tổng góp','Chênh lệch'],terms.map(t=>[t.tenor+' tháng','<b>'+money(t.monthly)+'</b>',money(t.total),money(t.total-loan)]))+
    '<div class="actions"><button class="btn" id="quoteDetailPrint">In</button><button class="btn primary" id="quoteDetailPDF">Tải PDF</button></div></div>')
  action('quoteDetailPrint',()=>openQuoteExportModal(q,{mode:'print',isCurrent:()=>allowed('quotations')}))
  action('quoteDetailPDF',()=>openQuoteExportModal(q,{isCurrent:()=>allowed('quotations')}))
}
// True multipage A4 PDF, generated locally from canvases (Vietnamese system fonts).
function buildQuoteImagePdf (images, width, height) {
  if(!Array.isArray(images)||!images.length||images.some(j=>!(j instanceof Uint8Array)||j[0]!==255||j[1]!==216))throw Error('Không tạo được ảnh báo giá.')
  const enc=new TextEncoder(),chunks=[],offsets=[0];let length=0
  function append(part){const bytes=typeof part==='string'?enc.encode(part):part;chunks.push(bytes);length+=bytes.length}
  function object(n,parts){offsets[n]=length;append(n+' 0 obj\n');parts.forEach(append);append('\nendobj\n')}
  append('%PDF-1.4\n');append(new Uint8Array([37,226,227,207,211,10]))
  object(1,['<< /Type /Catalog /Pages 2 0 R >>'])
  const kids=images.map((_,i)=>(3+i*3)+' 0 R').join(' ')
  object(2,['<< /Type /Pages /Kids ['+kids+'] /Count '+images.length+' >>'])
  images.forEach((jpeg,i)=>{
    const p=3+i*3,im=p+1,content=p+2
    object(p,['<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im0 '+im+' 0 R >> >> /Contents '+content+' 0 R >>'])
    object(im,['<< /Type /XObject /Subtype /Image /Width '+width+' /Height '+height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length '+jpeg.length+' >>\nstream\n',jpeg,'\nendstream'])
    const drawing='q\n595.28 0 0 841.89 0 0 cm\n/Im0 Do\nQ\n'
    object(content,['<< /Length '+enc.encode(drawing).length+' >>\nstream\n',drawing,'endstream'])
  })
  const xref=length,count=3+images.length*3
  append('xref\n0 '+count+'\n0000000000 65535 f \n')
  for(let i=1;i<count;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n')
  append('trailer\n<< /Size '+count+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n')
  const bytes=new Uint8Array(length);let pos=0;for(const part of chunks){bytes.set(part,pos);pos+=part.length}
  return bytes
}
function drawQuoteCanvas(q,terms,page,pages){
  if(!q||!terms?.length)throw Error('Báo giá không hợp lệ.')
  const fees=quoteFees(q,q.paper_fee??0,q.paint_fee??0)
  const canvas=document.createElement('canvas');canvas.width=1240;canvas.height=1754
  const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Trình duyệt không hỗ trợ tạo PDF.')
  const ink='#162849',muted='#61728b',accent='#255fe9',line='#dce4ef',pale='#f1f5fc',x=84,w=1072,right=x+w
  const font=(size,weight)=>weight+' '+size+'px -apple-system,BlinkMacSystemFont,"Segoe UI",Arial,sans-serif'
  function rect(px,py,pw,ph,color){ctx.fillStyle=color;ctx.fillRect(px,py,pw,ph)}
  function txt(value,px,py,size=28,color=ink,weight=400,align='left',maxWidth){
    const text=String(value??'');ctx.font=font(size,weight)
    if(maxWidth&&ctx.measureText(text).width>maxWidth)ctx.font=font(Math.max(12,Math.floor(size*maxWidth/ctx.measureText(text).width)),weight)
    ctx.fillStyle=color;ctx.textAlign=align;ctx.textBaseline='alphabetic';ctx.fillText(text,px,py)
  }
  function wrap(value,maxWidth,size=30,weight=500){
    ctx.font=font(size,weight)
    const words=String(value||'—').split(/\s+/);let rows=[],current=''
    for(const word of words){
      const candidate=current?current+' '+word:word
      if(ctx.measureText(candidate).width<=maxWidth){current=candidate;continue}
      if(current){rows.push(current);current=''}
      for(const ch of Array.from(word)){
        if(current&&ctx.measureText(current+ch).width>maxWidth){rows.push(current);current=ch}
        else current+=ch
      }
    }
    if(current)rows.push(current)
    return rows.length?rows:['—']
  }
  const salesPreview=q.kind==='sales-preview'
  rect(0,0,1240,1754,'#ffffff')
  // Plain title, no logo or application branding.
  rect(x,52,w,5,accent)
  txt('BÁO GIÁ TRẢ GÓP',x,112,48,ink,750)
  txt((salesPreview?'Ngày báo giá: ':'Báo giá #'+q.id+' · ')+(q.created_at?date(q.created_at):'—'),x,153,24,muted,500,'left',w-160)
  txt('Trang '+page+'/'+pages,right,153,24,muted,500,'right')
  let y=197
  function infoLine(value,size=25,weight=550){
    for(const row of wrap(value,w,size,weight)){
      txt(row,x,y,size,ink,weight);y+=size+8
    }
  }
  infoLine('Tài khoản: '+String(q.account_name||quoteAccount()),26,650)
  if(!salesPreview){
    if(q.customer)infoLine('Khách hàng: '+q.customer)
    if(q.vehicle)infoLine('Xe / Sản phẩm: '+q.vehicle)
  }
  y+=12;rect(x,y,w,2,line);y+=43
  txt('1. GIÁ XE VÀ TRẢ TRƯỚC',x,y,29,accent,700);y+=40
  const loan=Number(q.price)-Number(q.down),dp=Number(q.down)/Number(q.price)*100
  function valueRow(label,value,highlight=false){
    rect(x,y-29,w,45,highlight?'#eaf0ff':'#f6f8fc')
    txt(label,x+16,y,27,highlight?accent:ink,highlight?750:500,'left',w-425)
    txt(value,right-16,y,highlight?31:28,highlight?accent:ink,highlight?800:650,'right',w-465)
    y+=51
  }
  valueRow('Giá xe',money(q.price))
  valueRow('Trả trước ('+dp.toFixed(1)+'%)',money(q.down))
  valueRow('Giấy tờ',money(fees.paper_fee))
  valueRow('Màu sơn',money(fees.paint_fee))
  valueRow('Tổng trả trước',money(fees.total_upfront),true)
  valueRow('Khoản vay lại',money(loan))
  y+=10;txt('2. PHƯƠNG ÁN TRẢ GÓP',x,y,29,accent,700);y+=39
  const program='Chương trình: '+String(q.package_label||q.package_id||'—')+' · Bảo hiểm: '+(q.insured?'Có':'Không')
  for(const row of wrap(program,w,23,500)){txt(row,x,y,23,muted,500);y+=28}
  y+=6
  const rowHeight=salesPreview?74:62,tableHeader=56,footerY=1570
  // Pagination adapts to long account, customer, vehicle or program names.
  if(y+tableHeader+rowHeight*terms.length+22>footerY){
    throw Object.assign(Error('Nội dung báo giá quá dài để bố trí trên một trang.'),{code:'QUOTE_PAGE_OVERFLOW'})
  }
  rect(x,y,w,tableHeader,'#234fc1')
  const showTotals=q.show_totals!==false
  const col=showTotals?[x+16,x+460,x+750,right-16]:[x+24,right-24]
  txt('KỲ HẠN',col[0],y+35,23,'#fff',700,'left',showTotals?150:300)
  txt('GÓP / THÁNG',col[1],y+35,23,'#fff',700,'right',showTotals?270:470)
  if(showTotals){
    txt('TỔNG GÓP',col[2],y+35,23,'#fff',700,'right',275)
    txt('CHÊNH LỆCH',col[3],y+25,23,'#fff',700,'right',280)
    txt('(so với vay)',col[3],y+45,18,'#dbe6ff',500,'right',280)
  }
  y+=tableHeader
  terms.forEach((t,i)=>{
    const baseline=y+Math.round(rowHeight*0.65)
    rect(x,y,w,rowHeight,i%2===0?pale:'#ffffff')
    txt(t.tenor+' tháng',col[0],baseline,showTotals?28:30,ink,700,'left',showTotals?150:300)
    txt(money(t.monthly),col[1],baseline,showTotals?(salesPreview?31:28):(salesPreview?37:32),accent,800,'right',showTotals?275:470)
    if(showTotals){
      txt(money(t.total),col[2],baseline,27,ink,600,'right',275)
      txt(money(t.total-loan),col[3],baseline,27,ink,500,'right',280)
    }
    y+=rowHeight
  })
  rect(x,y,w,2,line)
  rect(x,footerY,w,2,line);let fy=footerY+34
  const warning=(q.demo||q.package_id==='demo'?'Lãi suất minh họa. ':'')+
    (salesPreview?'Số liệu tư vấn tại thời điểm tính; ':'Số liệu dự kiến tại thời điểm lưu; ')+
    'không thay thế hợp đồng tín dụng hoặc xác nhận phê duyệt. Vui lòng đối chiếu điều kiện hiện hành.'
  for(const row of wrap(warning,w,22,400)){txt(row,x,fy,22,muted);fy+=29}
  return canvas
}
async function downloadQuotePdf(q,isCurrent=()=>true){
  if(document.fonts?.ready)await document.fonts.ready
  if(!isCurrent())throw Error('Thông tin đã thay đổi. Vui lòng mở lại báo giá.')
  const terms=quoteTerms(q);if(!terms.length)throw Error('Báo giá không có kỳ hạn.')
  let pageSize=Math.min(8,terms.length),firstCanvas
  // Measure the first page and reduce the row count if an unusually long name needs more room.
  for(;;){
    try{firstCanvas=drawQuoteCanvas(q,terms.slice(0,pageSize),1,Math.ceil(terms.length/pageSize));break}
    catch(e){if(e.code!=='QUOTE_PAGE_OVERFLOW'||pageSize===1)throw e;pageSize--}
  }
  const pageCount=Math.ceil(terms.length/pageSize),images=[]
  for(let n=0;n<pageCount;n++){
    if(!isCurrent())throw Error('Thông tin đã thay đổi. Vui lòng mở lại báo giá.')
    const canvas=n===0?firstCanvas:drawQuoteCanvas(q,terms.slice(n*pageSize,(n+1)*pageSize),n+1,pageCount)
    const jpeg=await new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Không tạo được ảnh PDF.')),'image/jpeg',0.96))
    images.push(new Uint8Array(await jpeg.arrayBuffer()))
  }
  const bytes=buildQuoteImagePdf(images,1240,1754)
  if(!isCurrent())throw Error('Thông tin đã thay đổi. Vui lòng mở lại báo giá.')
  const url=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'})),a=document.createElement('a')
  const suffix=q.kind==='sales-preview'?
    new Date(Date.parse(q.created_at)+7*3600000).toISOString().slice(0,19).replace(/[:T]/g,'-'):
    String(q.id??'').replace(/[^a-zA-Z0-9_-]/g,'')
  a.href=url;a.download=(q.kind==='sales-preview'?'BaoGia-TuVan-':'BaoGia-')+suffix+'.pdf'
  document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000)
}
function printQuote(q){
  const terms=quoteTerms(q),loan=Number(q.price)-Number(q.down),fees=quoteFees(q,q.paper_fee??0,q.paint_fee??0),w=window.open('','_blank')
  if(!w)throw Error('Cho phép mở cửa sổ in.')
  const showTotals=q.show_totals!==false
  const rows=[['Giá xe',q.price],['Trả trước ('+(100*Number(q.down)/Number(q.price)).toFixed(1)+'%)',q.down],['Giấy tờ',fees.paper_fee],['Màu sơn',fees.paint_fee],['Tổng trả trước',fees.total_upfront],['Khoản vay lại',loan]]
  const info=(q.kind==='sales-preview'?'':'<p>'+esc(q.vehicle||'')+(q.customer?' · '+esc(q.customer):'')+'</p>')+'<p>Ngày báo giá: '+esc(date(q.created_at))+'<br>Tài khoản: '+esc(q.account_name||quoteAccount())+'</p>'
  w.document.write('<!doctype html><html lang="vi"><meta charset="utf-8"><title>Phiếu báo giá</title><style>@page{size:A4;margin:15mm}body{font:14px system-ui;color:#182946;max-width:760px;margin:24px auto;padding:10px}h1{color:#162849;margin:0;border-top:3px solid #255fe9;padding-top:13px}h2{margin:22px 0 8px;font-size:17px;color:#255fe9}table{width:100%;border-collapse:collapse}td,th{padding:10px;border-bottom:1px solid #dce4ef;text-align:right}td:first-child,th:first-child{text-align:left}th{background:#f0f4fb}thead{display:table-header-group}tr{break-inside:avoid}p{line-height:1.55}.footer{font-size:12px;color:#667}.emphasis{background:#eaf0ff;color:#255fe9;font-weight:700}</style><body><h1>BÁO GIÁ TRẢ GÓP</h1>'+info+
    '<h2>1. Giá xe và trả trước</h2><table>'+rows.map(([k,v])=>'<tr'+(k==='Tổng trả trước'?' class="emphasis"':'')+'><td>'+k+'</td><td><b>'+money(v)+'</b></td></tr>').join('')+'</table>'+
    '<h2>2. Phương án trả góp</h2><p>Chương trình: '+esc(q.package_label||q.package_id)+' · Bảo hiểm: '+(q.insured?'Có':'Không')+'</p><table><thead><tr><th>Kỳ hạn</th><th>Góp / tháng</th>'+(showTotals?'<th>Tổng góp</th><th>Chênh lệch so với vay</th>':'')+'</tr></thead><tbody>'+terms.map(t=>'<tr><td>'+t.tenor+' tháng</td><td><b>'+money(t.monthly)+'</b></td>'+(showTotals?'<td>'+money(t.total)+'</td><td>'+money(t.total-loan)+'</td>':'')+'</tr>').join('')+'</tbody></table><p class="footer">'+(q.demo||q.package_id==='demo'?'Lãi suất minh họa. ':'')+'Số liệu dự kiến, không thay thế hợp đồng tín dụng hoặc xác nhận phê duyệt.</p></body></html>')
  w.document.close();w.focus();w.print()
}