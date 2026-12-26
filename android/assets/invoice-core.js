/* OCHAGWU Invoice core — pure logic, no DOM. Shared by Android, Windows, tests.
   By Isaac Ochagwu Ijachi. Fully offline; no third-party code. */
(function (global) {
  'use strict';
  var CURRENCIES = [
    ['NGN','₦','Nigerian Naira'],['USD','$','US Dollar'],['GBP','£','British Pound'],
    ['EUR','€','Euro'],['GHS','GH₵','Ghanaian Cedi'],['KES','KSh','Kenyan Shilling'],
    ['ZAR','R','South African Rand'],['CAD','$','Canadian Dollar'],['AUD','$','Australian Dollar'],
    ['JPY','¥','Japanese Yen'],['CNY','¥','Chinese Yuan'],['INR','₹','Indian Rupee'],
    ['AED','د.إ','UAE Dirham'],['CHF','CHF','Swiss Franc'],['XOF','CFA','West African CFA'],
    ['EGP','E£','Egyptian Pound'],['MAD','MAD','Moroccan Dirham'],['BRL','R$','Brazilian Real']
  ].map(function(c){return {code:c[0],symbol:c[1],name:c[2]};});
  function currency(code){ code=String(code||'').toUpperCase(); for(var i=0;i<CURRENCIES.length;i++) if(CURRENCIES[i].code===code) return CURRENCIES[i]; return CURRENCIES[1]; }
  function round2(n){ n=Number(n); return isFinite(n)?Math.round(n*100)/100:0; } /* Infinity/NaN money must never reach a total or PDF */
  function fmtMoney(amount, code){
    var c=currency(code), v=round2(amount), neg=v<0; v=Math.abs(v);
    var parts=v.toFixed(2).split('.');
    parts[0]=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');
    return (neg?'-':'')+c.symbol+parts.join('.');
  }
  /* doc: {items:[{name,qty,price}], discountType:'percent'|'fixed', discount,
           taxRate (%), shipping, amountPaid} */
  function computeTotals(doc){
    doc=doc||{}; var items=Array.isArray(doc.items)?doc.items:[];
    var subtotal=0, lines=items.map(function(it){
      it=it||{}; var q=Number(it.qty), pr=Number(it.price);
      var qty=isFinite(q)?Math.max(0,q):0, price=isFinite(pr)?Math.max(0,pr):0;
      var total=round2(qty*price); subtotal+=total;
      return {name:String(it.name||''),qty:qty,price:price,total:total};
    });
    subtotal=round2(subtotal);
    var discount = doc.discountType==='fixed'
      ? Math.min(subtotal, Math.max(0,Number(doc.discount)||0))
      : round2(subtotal*Math.min(100,Math.max(0,Number(doc.discount)||0))/100);
    discount=round2(discount);
    var taxable=round2(subtotal-discount);
    var taxRate=Math.min(100,Math.max(0,Number(doc.taxRate)||0));
    var tax=round2(taxable*taxRate/100);
    var shipping=round2(Math.max(0,Number(doc.shipping)||0));
    var total=round2(taxable+tax+shipping);
    var paid=round2(Math.max(0,Number(doc.amountPaid)||0));
    var balance=round2(Math.max(0,total-paid));
    return {lines:lines,subtotal:subtotal,discount:discount,taxable:taxable,
      taxRate:taxRate,tax:tax,shipping:shipping,total:total,paid:paid,balance:balance};
  }
  function deriveStatus(doc, today){
    var t=computeTotals(doc);
    if (doc && doc.status==='draft') return 'Draft';
    if (t.total>0 && t.balance<=0) return 'Paid';
    if (t.paid>0) return 'Partly paid';
    if (doc && doc.dueDate && today && doc.dueDate < today) return 'Overdue';
    return 'Unpaid';
  }
  function nextNumber(prefix, existing){
    // Only numbers in this prefix's own series count: QUO-0099 used to push
    // the next invoice to INV-0100 instead of INV-0001.
    var p=prefix||'INV', max=0;
    var re=new RegExp('^'+p.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'-?(\\d+)\\s*$','i');
    (existing||[]).forEach(function(n){
      var m=String(n).trim().match(re); if(m) max=Math.max(max,parseInt(m[1],10));
    });
    var num=String(max+1); while(num.length<4) num='0'+num;
    return p+'-'+num;
  }
  function defaultsForMode(mode){
    return mode==='nigeria'
      ? {mode:'nigeria',currency:'NGN',taxLabel:'VAT',taxRate:7.5,country:'Nigeria'}
      : {mode:'world',currency:'USD',taxLabel:'Tax',taxRate:0,country:''};
  }
  function whatsappLink(phone, text){
    var digits=String(phone||'').replace(/[^\d]/g,'');
    if (digits.charAt(0)==='0' && digits.length===11) digits='234'+digits.slice(1); // NG local -> intl
    return 'https://wa.me/'+digits+'?text='+encodeURIComponent(text||'');
  }
  function summaryText(doc){
    var t=computeTotals(doc), type=doc.type||'Invoice';
    var lines=[type+' '+(doc.number||''),'From: '+(doc.businessName||''),
      'To: '+(doc.clientName||''),'Date: '+(doc.issueDate||'')];
    t.lines.forEach(function(l){ lines.push('• '+l.name+' x'+l.qty+' — '+fmtMoney(l.total,doc.currency)); });
    lines.push('Total: '+fmtMoney(t.total,doc.currency));
    if (t.balance>0 && t.paid>0) lines.push('Balance due: '+fmtMoney(t.balance,doc.currency));
    if (doc.bankName||doc.accountNumber) lines.push('Pay to: '+(doc.bankName||'')+' '+(doc.accountNumber||'')+' '+(doc.accountName||''));
    lines.push('Made with OCHAGWU Invoice by Isaac Ochagwu Ijachi');
    return lines.join('\n');
  }
  /* ---- Minimal, valid PDF 1.4 writer (Helvetica, A4, multi-page) ---- */
  function pdfEscape(s){ return String(s==null?'':s).replace(/[^\x20-\x7E]/g,function(ch){
      var map={'₦':'NGN ','£':'GBP ','€':'EUR ','¥':'JPY ','₹':'Rs ','•':'-','—':'-','–':'-'};
      return map[ch]||''; }).replace(/\\/g,'\\\\').replace(/\(/g,'\\(').replace(/\)/g,'\\)'); }
  function buildPdf(doc){
    var t=computeTotals(doc), cur=doc.currency||'USD';
    var rows=[]; // [text,size,bold,x]
    function push(text,size,bold,x){ rows.push([String(text==null?'':text),size||11,!!bold,x||48]); }
    push((doc.type||'Invoice').toUpperCase()+'  '+(doc.number||''),22,true);
    push(doc.businessName||'Your Business',13,true);
    [doc.businessAddress,doc.businessEmail,doc.businessPhone].forEach(function(l){ if(l) push(l,10); });
    push('',10); push('Billed to: '+(doc.clientName||''),12,true);
    [doc.clientAddress,doc.clientEmail,doc.clientPhone].forEach(function(l){ if(l) push(l,10); });
    push('Issue date: '+(doc.issueDate||'')+(doc.dueDate?'    Due date: '+doc.dueDate:''),10);
    push('Status: '+deriveStatus(doc, doc._today),10,true); push('',10);
    push('Item                         Qty        Price          Amount',11,true);
    push('--------------------------------------------------------------------------',10);
    t.lines.forEach(function(l){
      var name=(l.name||'Item').slice(0,28); while(name.length<28) name+=' ';
      push(name+' '+String(l.qty).padStart(4)+'  '+fmtMoney(l.price,cur).padStart(12)+'  '+fmtMoney(l.total,cur).padStart(12),11);
    });
    push('--------------------------------------------------------------------------',10);
    push('Subtotal: '+fmtMoney(t.subtotal,cur),11,false,340);
    if(t.discount>0) push('Discount: -'+fmtMoney(t.discount,cur),11,false,340);
    if(t.tax>0||t.taxRate>0) push((doc.taxLabel||'Tax')+' ('+t.taxRate+'%): '+fmtMoney(t.tax,cur),11,false,340);
    if(t.shipping>0) push('Shipping: '+fmtMoney(t.shipping,cur),11,false,340);
    push('TOTAL: '+fmtMoney(t.total,cur),14,true,340);
    if(t.paid>0) push('Paid: '+fmtMoney(t.paid,cur),11,false,340);
    if(t.balance>0) push('Balance due: '+fmtMoney(t.balance,cur),12,true,340);
    push('',10);
    if(doc.bankName||doc.accountNumber){ push('Payment details',12,true);
      push([doc.bankName,doc.accountName,doc.accountNumber].filter(Boolean).join('  |  '),11); }
    if(doc.notes){ push('',10); push('Notes: '+doc.notes,10); }
    push('',10); push('Made with OCHAGWU Invoice by Isaac Ochagwu Ijachi',9);
    // paginate: 42 rows/page
    var pages=[]; for(var i=0;i<rows.length;i+=42) pages.push(rows.slice(i,i+42));
    if(!pages.length) pages=[[]];
    var objects=[]; // 1 catalog 2 pages 3 font 4 fontBold, then per page: page+content
    var pageIds=pages.map(function(_,i){ return 5+i*2; });
    objects[1]='<< /Type /Catalog /Pages 2 0 R >>';
    objects[2]='<< /Type /Pages /Kids ['+pageIds.map(function(id){return id+' 0 R';}).join(' ')+'] /Count '+pages.length+' >>';
    objects[3]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>';
    objects[4]='<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>';
    pages.forEach(function(pageRows,pi){
      var stream=''; var y=792;
      pageRows.forEach(function(r){
        stream+='BT /F'+(r[2]?'2':'1')+' '+r[1]+' Tf '+r[3]+' '+y+' Td ('+pdfEscape(r[0])+') Tj ET\n';
        y-=Math.max(15,r[1]+5);
      });
      var contentId=6+pi*2;
      objects[pageIds[pi]]='<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] '+
        '/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+contentId+' 0 R >>';
      objects[contentId]='<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream';
    });
    var out='%PDF-1.4\n', offsets=[0];
    for(var id=1;id<objects.length;id++){ offsets[id]=out.length; out+=id+' 0 obj\n'+objects[id]+'\nendobj\n'; }
    var xref=out.length;
    out+='xref\n0 '+objects.length+'\n0000000000 65535 f \n';
    for(var j=1;j<objects.length;j++) out+=String(offsets[j]).padStart(10,'0')+' 00000 n \n';
    out+='trailer\n<< /Size '+objects.length+' /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF';
    var bytes=new Uint8Array(out.length);
    for(var k=0;k<out.length;k++) bytes[k]=out.charCodeAt(k)&0xff;
    return bytes;
  }
  var api={CURRENCIES:CURRENCIES,currency:currency,round2:round2,fmtMoney:fmtMoney,
    computeTotals:computeTotals,deriveStatus:deriveStatus,nextNumber:nextNumber,
    defaultsForMode:defaultsForMode,whatsappLink:whatsappLink,summaryText:summaryText,buildPdf:buildPdf};
  if (typeof module!=='undefined' && module.exports) module.exports=api;
  global.InvoiceCore=api;
})(typeof window!=='undefined'?window:globalThis);
