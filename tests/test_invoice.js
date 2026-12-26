const C=require('../invoice-core.js'), S=require('../seasonal.js');
let n=0,f=0; function eq(a,b,m){n++; if(a!==b){f++;console.log('FAIL',m,a,'!==',b);}}
function ok(v,m){n++; if(!v){f++;console.log('FAIL',m);}}
// totals/tax/discount
let t=C.computeTotals({items:[{name:'A',qty:2,price:100},{name:'B',qty:1,price:50}],discount:10,discountType:'percent',taxRate:7.5,shipping:20,amountPaid:100});
eq(t.subtotal,250,'subtotal'); eq(t.discount,25,'pct discount'); eq(t.taxable,225,'taxable');
eq(t.tax,16.88,'VAT 7.5 rounding'); eq(t.total,261.88,'total'); eq(t.balance,161.88,'balance');
t=C.computeTotals({items:[{name:'A',qty:1,price:1000}],discount:150,discountType:'fixed',taxRate:0});
eq(t.total,850,'fixed discount');
t=C.computeTotals({items:[{name:'A',qty:1,price:100}],discount:9999,discountType:'fixed',taxRate:200});
eq(t.discount,100,'discount capped'); eq(t.total,0,'tax capped no negative');
t=C.computeTotals({items:[{name:'x',qty:-3,price:-5},{name:'y',qty:'bad',price:null}]});
eq(t.total,0,'invalid/negative items safe');
eq(C.computeTotals({}).total,0,'empty doc');
eq(C.computeTotals({items:[{qty:3,price:33.333}]}).subtotal,100,'line rounding');
// currency
eq(C.fmtMoney(1234567.5,'NGN'),'₦1,234,567.50','NGN format');
eq(C.fmtMoney(99,'USD'),'$99.00','USD'); eq(C.fmtMoney(99,'GBP'),'£99.00','GBP');
eq(C.fmtMoney(99,'EUR'),'€99.00','EUR'); eq(C.fmtMoney(-5,'USD'),'-$5.00','negative');
ok(C.CURRENCIES.length>=15,'world currencies');
eq(C.defaultsForMode('nigeria').taxRate,7.5,'NG VAT default');
eq(C.defaultsForMode('nigeria').currency,'NGN','NG currency');
eq(C.defaultsForMode('world').currency,'USD','world currency');
// status / numbering / whatsapp
eq(C.deriveStatus({items:[{qty:1,price:10}],amountPaid:10}),'Paid','paid');
eq(C.deriveStatus({items:[{qty:1,price:10}],amountPaid:4}),'Partly paid','partial');
eq(C.deriveStatus({items:[{qty:1,price:10}],dueDate:'2026-01-01'},'2026-12-23'),'Overdue','overdue');
eq(C.deriveStatus({items:[{qty:1,price:10}]}),'Unpaid','unpaid');
eq(C.nextNumber('INV',['INV-0001','INV-0009','QUO-0003']),'INV-0010','next number');
ok(C.whatsappLink('08031234567','hi there').startsWith('https://wa.me/2348031234567?text=hi%20there'),'NG whatsapp intl');
ok(C.summaryText({type:'Invoice',number:'INV-1',currency:'NGN',items:[{name:'Design',qty:1,price:5000}],bankName:'GTBank',accountNumber:'0123456789'}).includes('₦5,000.00'),'summary total');
// PDF
const doc={type:'Invoice',number:'INV-0001',currency:'NGN',businessName:'OCHAGWU Tech',clientName:'Ada (Lagos) \\ Co',
 issueDate:'2026-12-23',taxLabel:'VAT',taxRate:7.5,items:[{name:'Website design',qty:1,price:150000},{name:'Hosting',qty:2,price:25000}],
 bankName:'GTBank',accountName:'Isaac Ochagwu Ijachi',accountNumber:'0123456789',notes:'Thank you!'};
const pdf=C.buildPdf(doc), s=Buffer.from(pdf).toString('latin1');
ok(s.startsWith('%PDF-1.4'),'PDF header'); ok(s.includes('%%EOF'),'PDF EOF');
ok(s.includes('INVOICE'),'PDF title'); ok(s.includes('NGN 215,000.00'),'PDF total w VAT: '+(s.match(/TOTAL[^)]*/)||[]));
ok(s.includes('Ada \\(Lagos\\)'),'PDF escaping'); ok(s.includes('/Type /Page'),'PDF page');
// xref offsets valid
const xrefAt=parseInt(s.match(/startxref\n(\d+)/)[1],10);
eq(s.slice(xrefAt,xrefAt+4),'xref','xref offset');
const big={type:'Invoice',number:'INV-2',currency:'USD',items:Array.from({length:80},(_,i)=>({name:'Item '+i,qty:1,price:1}))};
ok(Buffer.from(C.buildPdf(big)).toString('latin1').includes('/Count 3'),'PDF multi-page');
// seasonal Dec1-27 on, Dec28 off
eq(S.isChristmasSeason(new Date(2026,11,1)),true,'Dec1 on');
eq(S.isChristmasSeason(new Date(2026,11,27)),true,'Dec27 on');
eq(S.isChristmasSeason(new Date(2026,11,28)),false,'Dec28 off');
eq(S.isChristmasSeason(new Date(2026,10,30)),false,'Nov off');
// Edge cases (25 Dec 2026): non-finite money, null item, lower-case currency.
eq(C.fmtMoney(Infinity,'NGN'),'₦0.00','Infinity money formats as zero');
eq(C.fmtMoney(NaN,'usd'),'$0.00','NaN money + lower-case currency code');
eq(C.fmtMoney(99,'ngn'),'₦99.00','lower-case NGN recognised');
eq(C.computeTotals({items:[null,{name:'A',qty:Infinity,price:100},{name:'B',qty:1,price:Infinity}]}).total,0,'non-finite qty/price and null item safe');
// numbering is per-prefix series (26 Dec 2026): QUO-0099 must not push INV to 0100
eq(C.nextNumber('INV',['QUO-0099']),'INV-0001','other series ignored');
eq(C.nextNumber('QUO',['INV-0099','QUO-0003']),'QUO-0004','own series counted');
eq(C.nextNumber('INV',['inv-0007','INV-0002']),'INV-0008','lower-case prefix counted');
eq(C.nextNumber('INV',[]),'INV-0001','empty series starts at 1');
console.log(n+' tests, '+f+' failures'); process.exit(f?1:0);
