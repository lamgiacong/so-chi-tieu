/* Sổ Chi Tiêu - web app quản lý thu chi cá nhân, lưu dữ liệu trên máy */
'use strict';

const APP_VERSION = '1.6.1';
const STORE_KEY = 'chitieu.v1';
const AUTO_KEY = 'chitieu.autobackup';   // bản sao lưu tự động bên trong app (ghi đè mỗi lần mở)
const REMIND_DAYS = 10;                  // số ngày nhắc lưu bản sao lưu ra Tệp
const AUTO_FILE = 'Sao lưu tự động - Sổ Chi Tiêu.json';
const SERIES = ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6', '--s7', '--s8'];
const ACC_KINDS = { bank: 'Ngân hàng', ewallet: 'Ví điện tử', cash: 'Tiền mặt', credit: 'Thẻ tín dụng' };
// Nhóm hiển thị trong trang Tài sản
const ACC_SECTIONS = [
  { id: 'money', name: 'Tiền và tài khoản', kinds: ['bank', 'ewallet', 'cash'] },
  { id: 'credit', name: 'Thẻ tín dụng', kinds: ['credit'] },
];


/* ================= Tiện ích ================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = (n) => String(n).padStart(2, '0');
const todayISO = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const ymOf = (iso) => iso.slice(0, 7);
const curYM = () => todayISO().slice(0, 7);
const ymLabel = (ym) => `Tháng ${+ym.slice(5, 7)}/${ym.slice(0, 4)}`;
const addMonths = (ym, k) => { let y = +ym.slice(0, 4), m = +ym.slice(5, 7) - 1 + k; y += Math.floor(m / 12); m = ((m % 12) + 12) % 12; return `${y}-${pad(m + 1)}`; };
const dmy = (iso) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
const WEEKDAYS = ['Chủ nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy'];
const dayLabel = (iso) => { const d = new Date(iso + 'T00:00:00'); return `${WEEKDAYS[d.getDay()]}, ${iso.slice(8, 10)}/${iso.slice(5, 7)}`; };
const num = (v) => Math.round(v || 0).toLocaleString('vi-VN');
const fmt = (v) => num(v) + 'đ';
const fmtSigned = (v) => (v > 0 ? '+' : v < 0 ? '−' : '') + num(Math.abs(v)) + 'đ';
function fmtShort(v) {
  const a = Math.abs(v), s = v < 0 ? '−' : '';
  const t = (x) => (Math.round(x * 10) / 10).toString().replace('.', ',');
  if (a >= 1e9) return s + t(a / 1e9) + ' tỷ';
  if (a >= 1e6) return s + t(a / 1e6) + 'tr';
  if (a >= 1e3) return s + Math.round(a / 1e3) + 'k';
  return s + Math.round(a);
}
// Ô nhập tiền: gõ theo nghìn đồng
const parseK = (str) => { const d = String(str || '').replace(/\D/g, ''); return d ? parseInt(d, 10) * 1000 : 0; };
const kStr = (v) => (v ? Math.round(Math.abs(v) / 1000).toLocaleString('vi-VN') : '');
function bindKInput(input, out) {
  const upd = () => {
    const d = input.value.replace(/\D/g, '').replace(/^0+/, '');
    input.value = d ? parseInt(d, 10).toLocaleString('vi-VN') : '';
    if (out) out.textContent = d ? '= ' + fmt(parseInt(d, 10) * 1000) : '';
  };
  input.addEventListener('input', upd);
  upd();
}
const CAT_ICONS = {
  luong: '💼', khach: '🤝', bo: '👴', thukhac: '💰',
  ads: '📢', quakh: '🎁', cvkhac: '🧾',
  xang: '⛽', baoduong: '🔧', thethao: '🏸', cafe: '☕', anuong: '🍜', quanao: '👔', docn: '🧴', giaitri: '🎬',
  doan: '🛒', diennuoc: '💡', dogd: '🏠', bome: '💊', coban: '🎊', khachchoi: '🍻', gdkhac: '📦',
  hocphi: '🎒', sua: '🍼', anuongcon: '🍱', quanaocon: '👕', dodungcon: '🧸',
  ngoai1: '👵', guitk: '🐷',
};
// Đoán biểu tượng theo tên cho mục anh tự thêm
const ICON_GUESS = [
  [/điện thoại|sim|cước/, '📱'], [/điện|nước|mạng|wifi|internet/, '💡'], [/xăng|dầu/, '⛽'], [/sửa xe|bảo dưỡng|rửa xe|gửi xe|vé xe|phí đường/, '🔧'],
  [/cafe|cà phê|trà/, '☕'], [/ăn|uống|nhậu|cơm|bún|phở/, '🍜'], [/chợ|siêu thị|thực phẩm|đồ ăn/, '🛒'], [/thuốc|khám|bệnh|viện|y tế|sức khỏe|sức khoẻ/, '💊'],
  [/học|sách|trường/, '🎒'], [/sữa|bỉm|tã/, '🍼'], [/quần|áo|giày|dép/, '👕'], [/mỹ phẩm|cắt tóc|làm đẹp/, '💇'], [/thể thao|gym|bóng|cầu lông|tennis|bơi/, '🏸'],
  [/du lịch|khách sạn|vé máy bay/, '✈️'], [/quà|biếu|tặng/, '🎁'], [/cưới|hiếu|hỷ|cỗ|giỗ|đám/, '🎊'], [/nhà|thuê|sửa nhà|nội thất/, '🏠'],
  [/bảo hiểm/, '🛡️'], [/lãi|trả góp|ngân hàng|vay|nợ/, '🏦'], [/tiết kiệm|đầu tư|vàng|chứng khoán/, '🐷'], [/quảng cáo|ads|marketing/, '📢'],
  [/lương|thưởng|hoa hồng/, '💼'], [/khách/, '🤝'], [/từ thiện|chùa|lễ/, '🙏'], [/thú cưng|chó|mèo/, '🐶'], [/giải trí|phim|game|karaoke/, '🎬'],
];
const ICON_CHOICES = ['💼','🤝','💰','💵','🏦','🐷','📈','🪙','📢','🎁','🧾','🚗','⛽','🔧','🅿️','🏍️','🏸','⚽','☕','🍜','🍻','🍱','🛒','🍎',
  '🏠','💡','💧','📶','📱','🧴','💇','👔','👕','👟','💊','🏥','🎒','📚','🍼','🧸','👴','👵','👨‍👩‍👧‍👦','🎊','🙏','✈️','🎬','🎮','🐶','🛡️','📦','❤️'];
function guessIcon(name) { const n = String(name).toLowerCase(); for (const [re, ic] of ICON_GUESS) if (re.test(n)) return ic; return ''; }
const catIcon = (c) => (c && c.icon) || (c && guessIcon(c.name)) || abbr(c ? c.name : '?');
const isEmoji = (s) => /\p{Extended_Pictographic}/u.test(s);
function catIc(c, type, cls = 'ic') {
  const ic = catIcon(c);
  const color = type === 'thu' ? 'var(--thu)' : catColor(c);
  return isEmoji(ic)
    ? `<span class="${cls} emo" style="background:color-mix(in srgb, ${color} 18%, var(--card))">${ic}</span>`
    : `<span class="${cls}" style="background:${color}">${esc(ic)}</span>`;
}
const abbr = (name) => { const w = String(name).trim().split(/\s+/).filter(Boolean); return ((w[0] || '?')[0] + (w[1] ? w[1][0] : (w[0][1] || ''))).toUpperCase(); };
const cssVar = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function toast(msg) {
  const t = document.createElement('div');
  t.className = 'toast'; t.textContent = msg;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 2200);
}

/* ================= Dữ liệu ================= */
function defaultData() {
  const groups = [
    { id: 'thu', name: 'Thu nhập', type: 'thu', color: 0 },
    { id: 'cv', name: 'Công việc', type: 'chi', color: 0 },
    { id: 'cn', name: 'Cá nhân', type: 'chi', color: 1 },
    { id: 'gd', name: 'Gia đình', type: 'chi', color: 2 },
    { id: 'con', name: 'Con', type: 'chi', color: 3 },
    { id: 'ngoai', name: 'Ngoại', type: 'chi', color: 4 },
  ];
  const c = (id, g, name, flags = {}) => ({ id, g, name, ...flags });
  const categories = [
    c('luong', 'thu', 'Lương công ty', { sales: true }),
    c('khach', 'thu', 'Thu trực tiếp từ khách', { sales: true }),
    c('bo', 'thu', 'Tiền bố gửi', { sep: true }),
    c('thukhac', 'thu', 'Thu khác'),
    c('ads', 'cv', 'Quảng cáo', { ads: true }),
    c('quakh', 'cv', 'Quà & tiếp khách'),
    c('cvkhac', 'cv', 'Công việc khác'),
    c('xang', 'cn', 'Xăng xe'),
    c('baoduong', 'cn', 'Bảo dưỡng xe'),
    c('thethao', 'cn', 'Thể thao'),
    c('cafe', 'cn', 'Cafe'),
    c('anuong', 'cn', 'Ăn uống cá nhân'),
    c('quanao', 'cn', 'Quần áo'),
    c('docn', 'cn', 'Đồ cá nhân'),
    c('giaitri', 'cn', 'Giải trí'),
    c('doan', 'gd', 'Mua đồ ăn'),
    c('diennuoc', 'gd', 'Điện nước mạng'),
    c('dogd', 'gd', 'Đồ gia đình'),
    c('bome', 'gd', 'Thuốc & sữa bố mẹ'),
    c('coban', 'gd', 'Cỗ bàn'),
    c('khachchoi', 'gd', 'Khách về chơi'),
    c('gdkhac', 'gd', 'Gia đình khác'),
    c('hocphi', 'con', 'Học phí', { kid: true }),
    c('sua', 'con', 'Sữa', { kid: true }),
    c('anuongcon', 'con', 'Ăn uống', { kid: true }),
    c('quanaocon', 'con', 'Quần áo', { kid: true }),
    c('dodungcon', 'con', 'Đồ dùng', { kid: true }),
    c('ngoai1', 'ngoai', 'Chi tiêu dưới ngoại'),
  ];
  const accounts = [
    { id: 'vcb', name: 'Vietcombank', kind: 'bank' },
    { id: 'bidv', name: 'BIDV', kind: 'bank' },
    { id: 'mb', name: 'MB', kind: 'bank' },
    { id: 'vtb', name: 'Vietinbank', kind: 'bank' },
    { id: 'momo', name: 'Momo', kind: 'ewallet' },
    { id: 'cash', name: 'Tiền mặt', kind: 'cash' },
    { id: 'hsbc', name: 'Thẻ tín dụng HSBC', kind: 'credit' },
  ];
  const kids = [{ id: 'k1', name: 'Củ Cải' }, { id: 'k2', name: 'Củ Lạc' }];
  return { v: 1, groups, categories, accounts, kids, tx: [], snapshots: [], debts: [], settings: { lastBackup: null, hideSep: false } };
}

// Dữ liệu mẫu giả lập 3 tháng gần nhất để xem trước
function sampleData(D) {
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  const pick = (a) => a[Math.floor(rnd() * a.length)];
  const between = (a, b, step = 5) => Math.round((a + rnd() * (b - a)) / step) * step * 1000;
  const today = todayISO();
  const months = [addMonths(curYM(), -2), addMonths(curYM(), -1), curYM()];
  const tx = [];
  const add = (ym, day, type, catId, amount, note = '', extra = {}) => {
    const date = `${ym}-${pad(day)}`;
    if (date > today) return;
    tx.push({ id: uid(), date, type, catId, amount, note, kid: null, card: false, sample: true, ...extra });
  };
  const salary = [18500, 9200, 26400];
  months.forEach((ym, mi) => {
    const days = new Date(+ym.slice(0, 4), +ym.slice(5, 7), 0).getDate();
    add(ym, 10, 'thu', 'luong', salary[mi] * 1000, 'Công ty thanh toán lương + thưởng xe');
    const nKhach = [3, 1, 4][mi];
    for (let i = 0; i < nKhach; i++) add(ym, 3 + Math.floor(rnd() * 24), 'thu', 'khach', between(1500, 5000, 100), pick(['Khách gửi phụ kiện', 'Hỗ trợ đăng ký xe', 'Khách gửi cảm ơn']));
    add(ym, 5, 'thu', 'bo', 8000000, 'Lương hưu bố gửi giữ hộ');
    add(ym, 3, 'chi', 'diennuoc', between(1300, 1800, 10), 'Điện, nước, mạng');
    add(ym, 5, 'chi', 'hocphi', 2500000, 'Học phí tháng', { kid: 'k1' });
    add(ym, 5, 'chi', 'hocphi', 1800000, 'Học phí tháng', { kid: 'k2' });
    add(ym, 8, 'chi', 'sua', 650000, 'Sữa', { kid: 'k2', card: true });
    add(ym, 20, 'chi', 'sua', 650000, 'Sữa', { kid: 'k2' });
    add(ym, 12, 'chi', 'bome', between(600, 1200, 10), 'Thuốc và sữa cho ông bà');
    add(ym, 15, 'chi', 'ngoai1', 1000000, 'Biếu ngoại');
    add(ym, 9, 'chi', 'ads', between(2500, 3500, 10), 'Nạp Google Ads', { card: true });
    add(ym, 23, 'chi', 'ads', between(2500, 3500, 10), 'Nạp Google Ads', { card: true });
    add(ym, 18, 'chi', 'quakh', between(200, 900, 10), pick(['Hoa tặng khách nhận xe', 'Mời khách cafe', 'Phim sàn tặng khách']));
    add(ym, 14, 'chi', 'coban', 500000, 'Đám cưới đồng nghiệp');
    if (mi !== 1) add(ym, 26, 'chi', 'coban', 300000, 'Mừng thọ');
    add(ym, 7 + mi * 6, 'chi', 'khachchoi', between(500, 1200, 10), 'Các bác về chơi cuối tuần');
    add(ym, 11, 'chi', 'quanaocon', between(300, 700, 10), 'Quần áo', { kid: pick(['k1', 'k2']) });
    add(ym, 21, 'chi', 'quanao', between(400, 900, 10), 'Áo sơ mi', { card: true });
    add(ym, 16, 'chi', 'dogd', between(200, 600, 10), pick(['Nồi chiên', 'Đồ vệ sinh', 'Bóng đèn']));
    add(ym, 2, 'chi', 'thethao', 200000, 'Tiền sân cầu lông');
    for (let d = 1; d <= days; d++) {
      if (d % 2 === 0) add(ym, d, 'chi', 'doan', between(100, 320, 10), pick(['Đi chợ', 'Đi chợ', 'Mua thức ăn', 'Hoa quả']));
      if (rnd() < 0.45) add(ym, d, 'chi', 'cafe', between(25, 50, 5), pick(['Cafe gặp khách', 'Cafe sáng']));
      if (rnd() < 0.35) add(ym, d, 'chi', 'anuong', between(35, 80, 5), pick(['Ăn trưa', 'Ăn sáng']));
      if (d % 6 === 1) add(ym, d, 'chi', 'xang', between(100, 150, 10), 'Đổ xăng');
      if (rnd() < 0.15) add(ym, d, 'chi', 'anuongcon', between(30, 80, 5), 'Quà vặt', { kid: pick(['k1', 'k2']) });
    }
  });
  const snaps = [
    [addMonths(curYM(), -3) + '-15', { vcb: 4200, bidv: 2100, mb: 71700, vtb: 5000, momo: 12500, cash: 2000, hsbc: -10000 }, ''],
    [addMonths(curYM(), -2) + '-16', { vcb: 4800, bidv: 2400, mb: 98000, vtb: 5000, momo: 15200, cash: 1500, hsbc: -8600 }, 'Có tiền bố gửi'],
    [addMonths(curYM(), -1) + '-17', { vcb: 6000, bidv: 0, mb: 91000, vtb: 4000, momo: 16400, cash: 3200, hsbc: -12000 }, 'Tháng ít xe'],
    [curYM() + '-15', { vcb: 8100, bidv: 0, mb: 112000, vtb: 4000, momo: 11300, cash: 1500, hsbc: -13000 }, ''],
  ].filter((s) => s[0] <= today)
    .map(([date, b, note]) => ({ id: uid(), date, balances: Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v * 1000])), note, sample: true }));
  const debts = [
    { id: uid(), dir: 'lend', person: 'Anh Tuấn (bạn)', amount: 10000000, date: addMonths(curYM(), -2) + '-20', note: 'Mượn sửa nhà', paid: false, sample: true, payments: [{ id: uid(), date: addMonths(curYM(), -1) + '-20', amount: 3000000, note: 'Trả lần 1' }] },
    { id: uid(), dir: 'lend', person: 'Em Hùng (đồng nghiệp)', amount: 2000000, date: addMonths(curYM(), -1) + '-05', note: '', paid: false, sample: true },
    { id: uid(), dir: 'borrow', person: 'Chị Hoa', amount: 5000000, date: addMonths(curYM(), -1) + '-12', note: 'Vay tạm', paid: false, sample: true },
    { id: uid(), dir: 'lend', person: 'Anh Nam', amount: 3000000, date: addMonths(curYM(), -3) + '-02', note: '', paid: true, sample: true },
  ];
  D.tx.push(...tx);
  D.snapshots.push(...snaps);
  D.debts.push(...debts);
  D.settings.sampleLoaded = true;
}

let D;
function load() {
  try { D = JSON.parse(localStorage.getItem(STORE_KEY)); } catch (e) { D = null; }
  if (!D || !D.v) { D = defaultData(); sampleData(D); }
  migrate();
  save();
}

// Nâng cấp dữ liệu từ phiên bản cũ (chạy khi mở app và khi khôi phục bản sao lưu)
function migrate() {
  const def = defaultData();
  D.groups = D.groups || def.groups;
  D.categories = D.categories || def.categories;
  D.accounts = D.accounts || def.accounts;
  D.kids = D.kids || def.kids;
  D.tx = D.tx || []; D.snapshots = D.snapshots || []; D.debts = D.debts || [];
  D.settings = Object.assign({ lastBackup: null, hideSep: false }, D.settings || {});
  D.debts.forEach((d) => { if (!Array.isArray(d.payments)) d.payments = []; });
  if (!D.settings.noSavingCat) {
    // Gửi tiết kiệm là chuyển tiền sang đầu tư, không phải chi tiêu
    const used = D.tx.some((t) => t.catId === 'guitk');
    if (used) { const c = D.categories.find((x) => x.id === 'guitk'); if (c) c.hidden = true; }
    else D.categories = D.categories.filter((x) => x.id !== 'guitk');
    if (!D.categories.some((x) => x.g === 'tk')) D.groups = D.groups.filter((g) => g.id !== 'tk');
    D.settings.noSavingCat = true;
  }
  if (!D.settings.investRemoved) {
    // Bỏ phần đầu tư: tài khoản đầu tư chưa có số dư thì xoá; đã có số dư thì giữ lại thành tài khoản thường để không mất số liệu
    const inv = D.accounts.filter((a) => a.kind === 'invest');
    for (const a of inv) {
      const hasValue = D.snapshots.some((x) => x.balances[a.id]);
      if (hasValue) { a.kind = 'bank'; delete a.cost; }
      else {
        D.accounts = D.accounts.filter((x) => x.id !== a.id);
        D.snapshots.forEach((x) => { delete x.balances[a.id]; });
      }
    }
    D.settings.investRemoved = true;
  }
  if (!D.settings.vangRemoved) {
    const ids = D.accounts.filter((a) => a.id === 'vang' || a.name.trim().toLowerCase() === 'vàng').map((a) => a.id);
    D.accounts = D.accounts.filter((a) => !ids.includes(a.id));
    D.snapshots.forEach((x) => ids.forEach((id) => delete x.balances[id]));
    D.settings.vangRemoved = true;
  }
  D.categories.forEach((c) => { if (c.icon === undefined) c.icon = CAT_ICONS[c.id] || guessIcon(c.name) || ''; });
}
function save() {
  try { localStorage.setItem(STORE_KEY, JSON.stringify(D)); }
  catch (e) { alert('Không lưu được dữ liệu: bộ nhớ trình duyệt đầy. Anh hãy sao lưu và xoá bớt dữ liệu mẫu.'); }
}

const grp = (id) => D.groups.find((g) => g.id === id);
const cat = (id) => D.categories.find((c) => c.id === id);
const kidName = (k) => (k === 'both' ? 'Cả hai bé' : (D.kids.find((x) => x.id === k) || {}).name || '');
const groupColor = (g) => (g ? `var(${SERIES[g.color % 8]})` : 'var(--text3)');
const catColor = (c) => groupColor(c && grp(c.g));
const hasSample = () => D.tx.some((t) => t.sample) || D.snapshots.some((s) => s.sample) || D.debts.some((d) => d.sample);

/* ================= Tính toán ================= */
function txOfMonth(ym) { return D.tx.filter((t) => ymOf(t.date) === ym); }
function txOfYear(y) { return D.tx.filter((t) => t.date.startsWith(y + '-')); }
function totals(list, hideSep = false) {
  let thu = 0, chi = 0, sep = 0;
  for (const t of list) {
    if (t.type === 'thu') { const c = cat(t.catId); if (c && c.sep) { sep += t.amount; if (hideSep) continue; } thu += t.amount; }
    else chi += t.amount;
  }
  return { thu, chi, net: thu - chi, sep };
}
function sumByCat(list, type = 'chi') {
  const m = new Map();
  for (const t of list) if (t.type === type) m.set(t.catId, (m.get(t.catId) || 0) + t.amount);
  return [...m.entries()].map(([id, v]) => ({ c: cat(id), id, v })).sort((a, b) => b.v - a.v);
}
function sumByGroup(list, type = 'chi') {
  const m = new Map();
  for (const t of list) if (t.type === type) { const c = cat(t.catId); const g = c ? c.g : '?'; m.set(g, (m.get(g) || 0) + t.amount); }
  return [...m.entries()].map(([id, v]) => ({ g: grp(id), id, v })).sort((a, b) => b.v - a.v);
}
const sortedSnaps = () => [...D.snapshots].sort((a, b) => a.date.localeCompare(b.date));
const accOf = (id) => D.accounts.find((a) => a.id === id);
const sectionOf = (id, v) => { const a = accOf(id); const k = a ? a.kind : (v < 0 ? 'credit' : 'bank'); return (ACC_SECTIONS.find((x) => x.kinds.includes(k)) || ACC_SECTIONS[0]).id; };
function snapParts(s) {
  const r = { money: 0, credit: 0 };
  for (const [id, v] of Object.entries(s.balances)) r[sectionOf(id, v)] += v || 0;
  return r;
}
const snapTotal = (s) => Object.values(s.balances).reduce((a, b) => a + (b || 0), 0);
// Đối chiếu tài sản với thu chi theo tháng: mỗi tháng lấy lần cập nhật số dư cuối cùng trong tháng
const RECON_OK = 100000; // lệch dưới 100.000đ coi là khớp
function monthlyRecon() {
  const byMonth = new Map();
  for (const x of sortedSnaps()) byMonth.set(ymOf(x.date), x);
  const ends = [...byMonth.values()];
  const rows = [];
  for (let i = 1; i < ends.length; i++) {
    const prev = ends[i - 1], cur = ends[i];
    const inRange = (date) => date > prev.date && date <= cur.date;
    const t = totals(D.tx.filter((x) => inRange(x.date)));
    let debt = 0;
    for (const d of D.debts) {
      if (inRange(d.date)) debt += d.dir === 'lend' ? -d.amount : d.amount;
      for (const p of d.payments || []) if (inRange(p.date)) debt += d.dir === 'lend' ? p.amount : -p.amount;
    }
    const assetDelta = snapTotal(cur) - snapTotal(prev);
    const expected = t.net + debt;
    rows.push({ ym: ymOf(cur.date), from: prev.date, to: cur.date, start: snapTotal(prev), end: snapTotal(cur), assetDelta, thu: t.thu, chi: t.chi, net: t.net, debt, expected, diff: assetDelta - expected });
  }
  return rows;
}
const kyLabel = (r) => `Kỳ ${dmy(r.from).slice(0, 5)} → ${dmy(r.to).slice(0, 5)}` + (r.from.slice(0, 4) !== r.to.slice(0, 4) || r.to.slice(0, 4) !== String(new Date().getFullYear()) ? '/' + r.to.slice(0, 4) : '');
const reconStatus = (r) => Math.abs(r.diff) < RECON_OK
  ? { ok: true, text: 'Khớp' }
  : { ok: false, text: r.diff > 0 ? `Lệch +${fmt(r.diff)}` : `Lệch −${fmt(-r.diff)}` };

const paidSum = (d) => (d.payments || []).reduce((a, p) => a + p.amount, 0);
const remain = (d) => Math.max(0, d.amount - paidSum(d));
function debtTotals() {
  let lend = 0, borrow = 0;
  for (const d of D.debts) if (!d.paid) { if (d.dir === 'lend') lend += remain(d); else borrow += remain(d); }
  return { lend, borrow };
}

/* ================= Biểu tượng ================= */
const ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/></svg>',
  book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 6h13M8 12h13M8 18h13"/><circle cx="3.5" cy="6" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="18" r="1"/></svg>',
  plus: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/></svg>',
  wallet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 7a2 2 0 0 1 2-2h13v4"/><path d="M3 7v11a2 2 0 0 0 2 2h15V9H5a2 2 0 0 1-2-2z"/><circle cx="16" cy="14.5" r="1.3" fill="currentColor"/></svg>',
  gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
};

/* ================= Trạng thái giao diện ================= */
const ui = { tab: 'home', month: curYM(), year: curYM().slice(0, 4), repMonth: curYM(), repScope: 'month', bookType: 'all', bookGroup: '', q: '', showPaid: false, openGroup: null };

function setTab(t) { ui.tab = t; render(); window.scrollTo(0, 0); }

function render() {
  const pages = { home: pageHome, book: pageBook, report: pageReport, assets: pageAssets, settings: pageSettings };
  $('#app').innerHTML = `<div class="page">${pages[ui.tab]()}</div>${tabbar()}`;
  bindCommon();
}

function tabbar() {
  const b = (id, icon, label) => `<button data-tab="${id}" class="${ui.tab === id ? 'on' : ''}">${ICONS[icon]}<span>${label}</span></button>`;
  return `<nav class="tabbar">${b('home', 'home', 'Tổng quan')}${b('book', 'book', 'Sổ thu chi')}
    <button class="add-btn" data-act="add" aria-label="Ghi khoản mới"><span class="plus">${ICONS.plus}</span></button>
    ${b('report', 'chart', 'Báo cáo')}${b('assets', 'wallet', 'Tài sản')}</nav>`;
}

function monthSwitch(key = 'month') {
  return `<div class="month-switch"><button data-act="month" data-k="${key}" data-d="-1" aria-label="Tháng trước">‹</button>
    <div class="label">${ymLabel(ui[key])}</div><button data-act="month" data-k="${key}" data-d="1" aria-label="Tháng sau">›</button></div>`;
}

/* ================= Trang Tổng quan ================= */
function pageHome() {
  const list = txOfMonth(ui.month);
  const t = totals(list);
  const top = sumByCat(list, 'chi').slice(0, 3);
  const snaps = sortedSnaps();
  const last = snaps[snaps.length - 1], prev = snaps[snaps.length - 2];
  const dt = debtTotals();
  const realTx = D.tx.filter((x) => !x.sample).length;
  let banners = '';
  if (hasSample()) banners += `<div class="banner">Đang hiển thị dữ liệu mẫu để anh xem thử.<button data-act="clear-sample">Xoá dữ liệu mẫu</button></div>`;
  if (realTx && backupDue()) banners += `<div class="banner"><span>${D.settings.lastBackup ? `Đã ${Math.floor((Date.now() - D.settings.lastBackup) / 864e5)} ngày chưa lưu sao lưu ra Tệp.` : 'Anh chưa lưu bản sao lưu nào ra Tệp.'}</span>
    <button data-act="auto-file">Lưu vào Tệp</button><button data-act="snooze">Để sau</button></div>`;

  const verdict = t.thu === 0 && t.chi === 0 ? '<span class="muted">Chưa có khoản nào trong tháng.</span>'
    : t.net >= 0 ? `<span class="pos">Thu nhiều hơn chi ${fmt(t.net)}</span>` : `<span class="neg">Chi nhiều hơn thu ${fmt(-t.net)}</span>`;

  const recent = [...list].sort((a, b) => b.date.localeCompare(a.date) || 0).slice(0, 5);
  const maxTop = top[0] ? top[0].v : 1;
  return `
  <div class="page-head"><h1>Tổng quan</h1><button class="icon-btn" data-tab="settings" aria-label="Cài đặt">${ICONS.gear}</button></div>
  ${banners}
  ${monthSwitch()}
  <div class="kpis">
    <div class="kpi"><div class="lbl"><i class="dot" style="background:var(--thu)"></i>Tổng thu</div><div class="val">${fmt(t.thu)}</div></div>
    <div class="kpi"><div class="lbl"><i class="dot" style="background:var(--chi)"></i>Tổng chi</div><div class="val">${fmt(t.chi)}</div></div>
    <div class="kpi wide"><div class="lbl">Còn lại</div><div class="val ${t.net < 0 ? 'neg' : ''}">${fmtSigned(t.net)}</div>
      <div class="verdict">${verdict}</div>
      ${t.sep ? `<div class="small muted" style="margin-top:4px">Trong tổng thu có ${fmt(t.sep)} thu tách riêng (tiền bố gửi). Không tính khoản này: còn lại ${fmtSigned(t.net - t.sep)}.</div>` : ''}
    </div>
  </div>
  <div class="card"><h2>Chi nhiều nhất tháng<span class="right" data-tab="report">Xem báo cáo</span></h2>
    ${top.length ? `<div class="barlist">${top.map((x) => `
      <div class="item"><div class="top"><span class="name">${x.c && isEmoji(catIcon(x.c)) ? catIcon(x.c) + ' ' : ''}${esc(x.c ? x.c.name : 'Mục đã xoá')} <span class="small muted">· ${esc(x.c && grp(x.c.g) ? grp(x.c.g).name : '')}</span></span><span class="amt">${fmt(x.v)}</span></div>
      <div class="track"><div class="fill" style="width:${(x.v / maxTop) * 100}%;background:${catColor(x.c)}"></div></div></div>`).join('')}</div>
      <div class="small muted">${top.length ? `3 mục này chiếm ${Math.round((top.reduce((a, b) => a + b.v, 0) / (t.chi || 1)) * 100)}% tổng chi tháng.` : ''}</div>`
      : '<div class="empty">Chưa có khoản chi.</div>'}
  </div>
  <div class="card" data-tab="assets"><h2>Tổng tài sản<span class="right">Chi tiết</span></h2>
    ${last ? `<div class="row between"><div style="font-size:24px;font-weight:700">${fmt(snapTotal(last))}</div>
      ${prev ? `<div class="${snapTotal(last) - snapTotal(prev) < 0 ? 'neg' : 'pos'}" style="font-weight:600">${fmtSigned(snapTotal(last) - snapTotal(prev))}</div>` : ''}</div>
      <div class="small muted">Cập nhật ${dmy(last.date)}${prev ? ` · so với ${dmy(prev.date)}` : ''}</div>`
      : '<div class="muted">Chưa cập nhật số dư. Bấm để nhập số dư các tài khoản.</div>'}
    <div class="row" style="margin-top:12px;gap:16px">
      <div class="grow"><div class="small muted">Người khác nợ tôi</div><div style="font-weight:600">${fmt(dt.lend)}</div></div>
      <div class="grow"><div class="small muted">Tôi đang nợ</div><div style="font-weight:600">${fmt(dt.borrow)}</div></div>
    </div>
  </div>
  <div class="section-title">Ghi gần đây</div>
  ${recent.length ? `<div class="tx-list">${recent.map(txRow).join('')}</div>` : '<div class="card empty">Bấm nút + ở dưới để ghi khoản đầu tiên.</div>'}
  `;
}

function txRow(t) {
  const c = cat(t.catId); const g = c && grp(c.g);
  const tags = (t.kid ? `<span class="tag">${esc(kidName(t.kid))}</span>` : '') + (t.card ? '<span class="tag">Thẻ TD</span>' : '') + (c && c.sep ? '<span class="tag">Tách riêng</span>' : '');
  return `<button class="tx" data-act="edit-tx" data-id="${t.id}">
    ${catIc(c, t.type)}
    <span class="main"><div class="t1">${esc(c ? c.name : 'Mục đã xoá')}${tags}</div><div class="t2">${esc(t.note || (g ? g.name : ''))}${ui.tab === 'home' ? ' · ' + dmy(t.date).slice(0, 5) : ''}</div></span>
    <span class="amt ${t.type === 'thu' ? 'pos' : ''}">${t.type === 'thu' ? '+' : '−'}${num(t.amount)}</span></button>`;
}

/* ================= Sổ thu chi ================= */
function pageBook() {
  const q = ui.q.trim().toLowerCase();
  let list = q ? D.tx : txOfMonth(ui.month);
  if (ui.bookType !== 'all') list = list.filter((t) => t.type === ui.bookType);
  if (ui.bookGroup) list = list.filter((t) => { const c = cat(t.catId); return c && c.g === ui.bookGroup; });
  if (ui.bookCat) list = list.filter((t) => t.catId === ui.bookCat);
  if (q) list = list.filter((t) => { const c = cat(t.catId); return (t.note || '').toLowerCase().includes(q) || (c && c.name.toLowerCase().includes(q)) || num(t.amount).includes(q); });
  list = [...list].sort((a, b) => b.date.localeCompare(a.date));
  const byDay = new Map();
  for (const t of list) { if (!byDay.has(t.date)) byDay.set(t.date, []); byDay.get(t.date).push(t); }
  const tt = totals(list);
  const chip = (k, v, label) => `<button class="chip ${ui[k] === v ? 'on' : ''}" data-act="filter" data-k="${k}" data-v="${v}">${esc(label)}</button>`;
  const groups = D.groups.filter((g) => ui.bookType === 'all' || g.type === ui.bookType);
  const catChip = ui.bookCat ? `<button class="chip on" data-act="filter" data-k="bookCat" data-v="">${esc((cat(ui.bookCat) || {}).name || '')} ✕</button>` : '';
  return `
  <div class="page-head"><h1>Sổ thu chi</h1></div>
  <input class="search" type="search" placeholder="Tìm theo ghi chú, mục, số tiền (mọi tháng)" value="${esc(ui.q)}" id="q">
  ${q ? `<div class="small muted" style="margin:0 4px 10px">Kết quả tìm kiếm trên toàn bộ sổ</div>` : monthSwitch()}
  <div class="filters">${catChip}${chip('bookType', 'all', 'Tất cả')}${chip('bookType', 'thu', 'Thu')}${chip('bookType', 'chi', 'Chi')}</div>
  <div class="filters">${chip('bookGroup', '', 'Mọi nhóm')}${groups.map((g) => chip('bookGroup', g.id, g.name)).join('')}</div>
  <div class="card row between" style="padding:10px 16px">
    <div><div class="small muted">Thu</div><div class="pos" style="font-weight:600">${fmt(tt.thu)}</div></div>
    <div><div class="small muted">Chi</div><div style="font-weight:600">${fmt(tt.chi)}</div></div>
    <div><div class="small muted">Chênh lệch</div><div class="${tt.net < 0 ? 'neg' : ''}" style="font-weight:600">${fmtSigned(tt.net)}</div></div>
  </div>
  ${list.length ? [...byDay.entries()].map(([d, arr]) => {
    const s = totals(arr);
    return `<div class="tx-day"><div class="tx-day-head"><span>${dayLabel(d)}${q ? '/' + d.slice(0, 4) : ''}</span><span>${s.thu ? '+' + num(s.thu) + ' ' : ''}${s.chi ? '−' + num(s.chi) : ''}</span></div>
      <div class="tx-list">${arr.map(txRow).join('')}</div></div>`;
  }).join('') : '<div class="card empty">Không có khoản nào.</div>'}
  `;
}

/* ================= Biểu đồ (SVG) ================= */
function niceScale(max) {
  if (!(max > 0)) return { max: 1, step: 0.25 };
  const raw = max / 4, mag = Math.pow(10, Math.floor(Math.log10(raw))), n = raw / mag;
  const step = (n <= 1 ? 1 : n <= 2 ? 2 : n <= 2.5 ? 2.5 : n <= 5 ? 5 : 10) * mag;
  return { max: step * Math.ceil(max / step), step };
}
function roundTopBar(x, yTop, w, yBase) {
  const h = yBase - yTop; if (h <= 0) return '';
  const r = Math.min(4, w / 2, h);
  return `M${x},${yBase}L${x},${yTop + r}Q${x},${yTop} ${x + r},${yTop}L${x + w - r},${yTop}Q${x + w},${yTop} ${x + w},${yTop + r}L${x + w},${yBase}Z`;
}
function legend(items) { return `<div class="legend">${items.map((i) => `<span><i class="dot" style="background:${i.color}"></i>${esc(i.name)}</span>`).join('')}</div>`; }

function barChart({ labels, series, tips, h = 190 }) {
  const W = 340, H = h, ml = 40, mr = 4, mt = 10, mb = 22;
  const pw = W - ml - mr, ph = H - mt - mb;
  const max = Math.max(0, ...series.flatMap((s) => s.values));
  const sc = niceScale(max);
  const y = (v) => mt + ph * (1 - v / sc.max);
  const n = labels.length, band = pw / n, gw = band * 0.74, k = series.length, gap = 2;
  const bw = (gw - gap * (k - 1)) / k;
  let g = '';
  for (let v = 0; v <= sc.max + 1e-9; v += sc.step) {
    g += `<line class="${v === 0 ? 'baseline' : 'gridline'}" x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}"/><text x="${ml - 6}" y="${y(v) + 3}" text-anchor="end">${fmtShort(v)}</text>`;
  }
  let bars = '', hits = '', xl = '';
  labels.forEach((lab, i) => {
    const x0 = ml + band * i + (band - gw) / 2;
    series.forEach((s, j) => { const v = s.values[i] || 0; if (v > 0) bars += `<path d="${roundTopBar(x0 + j * (bw + gap), y(v), bw, y(0))}" fill="${s.color}"/>`; });
    xl += `<text x="${ml + band * i + band / 2}" y="${H - 6}" text-anchor="middle">${esc(lab)}</text>`;
    hits += `<rect x="${ml + band * i}" y="${mt}" width="${band}" height="${ph + mb}" fill="transparent" data-tip="${esc(tips[i])}"/>`;
  });
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img"><g class="axis">${g}${xl}</g>${bars}${hits}</svg></div>`;
}

function lineChart({ labels, values, tips, color = 'var(--s1)', h = 180 }) {
  const W = 340, H = h, ml = 40, mr = 14, mt = 18, mb = 22;
  const pw = W - ml - mr, ph = H - mt - mb;
  const minV = Math.min(0, ...values), maxV = Math.max(0, ...values);
  const scHi = niceScale(maxV), scLo = minV < 0 ? niceScale(-minV) : { max: 0, step: scHi.step };
  const step = Math.max(scHi.step, scLo.step || 0), top = Math.ceil(maxV / step) * step || step, bot = -Math.ceil(-minV / step) * step;
  const y = (v) => mt + ph * (1 - (v - bot) / (top - bot));
  const n = values.length;
  const x = (i) => (n === 1 ? ml + pw / 2 : ml + (pw * i) / (n - 1));
  let g = '';
  for (let v = bot; v <= top + 1e-9; v += step) g += `<line class="${v === 0 ? 'baseline' : 'gridline'}" x1="${ml}" x2="${W - mr}" y1="${y(v)}" y2="${y(v)}"/><text x="${ml - 6}" y="${y(v) + 3}" text-anchor="end">${fmtShort(v)}</text>`;
  const every = Math.max(1, Math.ceil(n / 5));
  let xl = '';
  labels.forEach((l, i) => { if (i % every === 0 || i === n - 1) xl += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(l)}</text>`; });
  const path = values.map((v, i) => `${i ? 'L' : 'M'}${x(i)},${y(v)}`).join('');
  const dots = values.map((v, i) => `<circle cx="${x(i)}" cy="${y(v)}" r="4" fill="${color}" stroke="var(--card)" stroke-width="2"/>`).join('');
  const lastLbl = n ? `<text x="${x(n - 1)}" y="${y(values[n - 1]) - 9}" text-anchor="end" style="fill:var(--text);font-size:11px;font-weight:600">${fmtShort(values[n - 1])}</text>` : '';
  const hw = n > 1 ? pw / (n - 1) : pw;
  const hits = values.map((v, i) => `<rect x="${x(i) - hw / 2}" y="${mt - 10}" width="${hw}" height="${ph + mb + 10}" fill="transparent" data-tip="${esc(tips[i])}"/>`).join('');
  return `<div class="chart"><svg viewBox="0 0 ${W} ${H}" role="img"><g class="axis">${g}${xl}</g><path d="${path}" fill="none" stroke="${color}" stroke-width="2" stroke-linejoin="round"/>${dots}${lastLbl}${hits}</svg></div>`;
}

function donut(items, total, centerLabel) {
  const S = 150, cx = 75, cy = 75, R = 70, r = 46;
  let a0 = -Math.PI / 2, paths = '';
  const sum = items.reduce((a, b) => a + b.value, 0) || 1;
  const arc = (a1, a2) => {
    const large = a2 - a1 > Math.PI ? 1 : 0;
    const p = (rad, a) => `${cx + rad * Math.cos(a)},${cy + rad * Math.sin(a)}`;
    return `M${p(R, a1)}A${R},${R} 0 ${large} 1 ${p(R, a2)}L${p(r, a2)}A${r},${r} 0 ${large} 0 ${p(r, a1)}Z`;
  };
  items.forEach((it) => {
    let a = (it.value / sum) * Math.PI * 2;
    if (a >= Math.PI * 2 - 1e-6) a = Math.PI * 2 - 1e-4;
    paths += `<path d="${arc(a0, a0 + a)}" fill="${it.color}" stroke="var(--card)" stroke-width="2" data-tip="${esc(it.name + '\n' + fmt(it.value) + ' · ' + Math.round((it.value / sum) * 100) + '%')}"/>`;
    a0 += a;
  });
  if (!items.length) paths = `<circle cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="var(--grid)" stroke-width="${R - r}"/>`;
  return `<div class="chart"><svg viewBox="0 0 ${S} ${S}" role="img">${paths}
    <text x="${cx}" y="${cy - 3}" text-anchor="middle" class="donut-center">${esc(centerLabel)}</text>
    <text x="${cx}" y="${cy + 15}" text-anchor="middle" class="donut-center-val">${fmtShort(total)}</text></svg></div>`;
}

function tableToggle(id, html) {
  return `<button class="table-toggle" data-act="toggle-table" data-id="${id}">Xem bảng số liệu</button><div id="${id}" class="hidden">${html}</div>`;
}

/* ================= Báo cáo ================= */
function pageReport() {
  const Y = ui.year;
  const hide = D.settings.hideSep;
  const months = Array.from({ length: 12 }, (_, i) => `${Y}-${pad(i + 1)}`);
  const mt = months.map((m) => totals(txOfMonth(m), hide));
  const yt = totals(txOfYear(Y), hide);
  const labels = months.map((m, i) => 'T' + (i + 1));

  // 1. Thu chi 12 tháng
  const tips1 = mt.map((t, i) => `Tháng ${i + 1}\nThu: ${fmt(t.thu)}\nChi: ${fmt(t.chi)}\nCòn lại: ${fmtSigned(t.net)}`);
  const chart1 = barChart({ labels, series: [{ name: 'Thu', color: 'var(--thu)', values: mt.map((t) => t.thu) }, { name: 'Chi', color: 'var(--chi)', values: mt.map((t) => t.chi) }], tips: tips1 });
  const table1 = `<table class="data"><tr><th>Tháng</th><th>Thu</th><th>Chi</th><th>Còn lại</th></tr>${mt.map((t, i) => (t.thu || t.chi) ? `<tr><td>T${i + 1}</td><td>${num(t.thu)}</td><td>${num(t.chi)}</td><td class="${t.net < 0 ? 'neg' : ''}">${fmtSigned(t.net).replace('đ', '')}</td></tr>` : '').join('')}<tr><th>Cả năm</th><th>${num(yt.thu)}</th><th>${num(yt.chi)}</th><th>${fmtSigned(yt.net).replace('đ', '')}</th></tr></table>`;

  // 2. Chi theo nhóm
  const scopeList = ui.repScope === 'year' ? txOfYear(Y) : txOfMonth(ui.repMonth);
  let groups = sumByGroup(scopeList, 'chi');
  const chiTotal = groups.reduce((a, b) => a + b.v, 0);
  if (groups.length > 8) { const rest = groups.slice(7); groups = groups.slice(0, 7).concat([{ id: '_other', g: { name: 'Nhóm khác', color: 7 }, v: rest.reduce((a, b) => a + b.v, 0) }]); }
  const items = groups.map((x) => ({ name: x.g ? x.g.name : 'Khác', value: x.v, color: x.g ? groupColor(x.g) : 'var(--text3)', id: x.id }));
  const scopeSwitch = `<div class="seg" style="margin-bottom:8px"><button class="${ui.repScope === 'month' ? 'on' : ''}" data-act="rep-scope" data-v="month">Theo tháng</button><button class="${ui.repScope === 'year' ? 'on' : ''}" data-act="rep-scope" data-v="year">Cả năm ${Y}</button></div>`;
  const groupDetail = (id) => {
    const cats = sumByCat(scopeList.filter((t) => { const c = cat(t.catId); return c && c.g === id; }), 'chi');
    const mx = cats[0] ? cats[0].v : 1;
    let extra = '';
    if (id === 'con' || cats.some((x) => x.c && x.c.kid)) {
      const per = {}; D.kids.forEach((k) => (per[k.id] = 0));
      scopeList.forEach((t) => { const c = cat(t.catId); if (!c || c.g !== id || t.type !== 'chi') return; if (t.kid === 'both') D.kids.forEach((k) => (per[k.id] = (per[k.id] || 0) + t.amount / D.kids.length)); else if (t.kid) per[t.kid] = (per[t.kid] || 0) + t.amount; });
      extra = `<div class="row" style="gap:16px;margin:4px 0 8px">${D.kids.map((k) => `<div class="grow"><div class="small muted">${esc(k.name)}</div><div style="font-weight:600">${fmt(per[k.id] || 0)}</div></div>`).join('')}</div><div class="small muted" style="margin-bottom:6px">Khoản ghi "Cả hai bé" được chia đều.</div>`;
    }
    return `<div style="padding:4px 0 8px 18px">${extra}<div class="barlist">${cats.map((x) => `<div class="item clickable" data-act="cat-tx" data-id="${x.id}"><div class="top"><span class="name">${x.c && isEmoji(catIcon(x.c)) ? catIcon(x.c) + ' ' : ''}${esc(x.c ? x.c.name : 'Mục đã xoá')}</span><span class="amt">${fmt(x.v)} ›</span></div><div class="track"><div class="fill" style="width:${(x.v / mx) * 100}%;background:${catColor(x.c)}"></div></div></div>`).join('')}</div></div>`;
  };
  const groupList = items.map((it) => `
    <div class="item ${it.id === '_other' ? '' : 'clickable'}" data-act="open-group" data-id="${it.id}" style="padding:8px 0;border-bottom:1px solid var(--line)">
      <div class="row between"><span class="row"><i class="dot" style="background:${it.color}"></i>${esc(it.name)}</span>
      <span><b>${fmt(it.value)}</b> <span class="small muted">${Math.round((it.value / (chiTotal || 1)) * 100)}%</span> ${it.id === '_other' ? '' : ui.openGroup === it.id ? '▾' : '›'}</span></div>
    </div>${ui.openGroup === it.id ? groupDetail(it.id) : ''}`).join('');

  // 3. Tổng tài sản
  const snaps = sortedSnaps();
  const sv = snaps.map(snapTotal);
  const chart3 = snaps.length ? lineChart({ labels: snaps.map((s) => s.date.slice(5, 7) + '/' + s.date.slice(2, 4)), values: sv, tips: snaps.map((s, i) => `${dmy(s.date)}\nTổng: ${fmt(sv[i])}${i ? '\nThay đổi: ' + fmtSigned(sv[i] - sv[i - 1]) : ''}${s.note ? '\n' + s.note : ''}`) }) : '<div class="empty">Chưa có lần cập nhật số dư nào.</div>';
  const table3 = `<table class="data"><tr><th>Ngày</th><th>Tổng</th><th>Thay đổi</th></tr>${snaps.map((s, i) => `<tr><td>${dmy(s.date)}</td><td>${num(sv[i])}</td><td class="${i && sv[i] - sv[i - 1] < 0 ? 'neg' : ''}">${i ? fmtSigned(sv[i] - sv[i - 1]).replace('đ', '') : ''}</td></tr>`).join('')}</table>`;

  // 4. Quảng cáo vs thu bán xe
  const isAds = (t) => { const c = cat(t.catId); return t.type === 'chi' && c && c.ads; };
  const isSales = (t) => { const c = cat(t.catId); return t.type === 'thu' && c && c.sales; };
  const adsM = months.map((m) => txOfMonth(m).filter(isAds).reduce((a, t) => a + t.amount, 0));
  const salesM = months.map((m) => txOfMonth(m).filter(isSales).reduce((a, t) => a + t.amount, 0));
  const adsY = adsM.reduce((a, b) => a + b, 0), salesY = salesM.reduce((a, b) => a + b, 0);
  const tips4 = months.map((m, i) => `Tháng ${i + 1}\nThu bán xe: ${fmt(salesM[i])}\nQuảng cáo: ${fmt(adsM[i])}${adsM[i] ? '\n1đ quảng cáo → ' + (salesM[i] / adsM[i]).toFixed(1).replace('.', ',') + 'đ thu' : ''}`);
  const chart4 = barChart({ labels, series: [{ name: 'Thu bán xe', color: 'var(--thu)', values: salesM }, { name: 'Quảng cáo', color: 'var(--chi)', values: adsM }], tips: tips4 });
  const table4 = `<table class="data"><tr><th>Tháng</th><th>Thu bán xe</th><th>Quảng cáo</th><th>Tỉ lệ</th></tr>${months.map((m, i) => (adsM[i] || salesM[i]) ? `<tr><td>T${i + 1}</td><td>${num(salesM[i])}</td><td>${num(adsM[i])}</td><td>${adsM[i] ? (salesM[i] / adsM[i]).toFixed(1).replace('.', ',') : '–'}</td></tr>` : '').join('')}</table>`;
  const adsCats = D.categories.filter((c) => c.ads).map((c) => c.name).join(', ') || 'chưa chọn';
  const salesCats = D.categories.filter((c) => c.sales).map((c) => c.name).join(', ') || 'chưa chọn';

  return `
  <div class="page-head"><h1>Báo cáo</h1></div>
  <div class="month-switch"><button data-act="year" data-d="-1">‹</button><div class="label">Năm ${Y}</div><button data-act="year" data-d="1">›</button></div>
  <div class="card row between" style="padding:10px 16px"><span class="small">Không tính tiền thu tách riêng (tiền bố gửi)</span>
    <label class="toggle"><input type="checkbox" id="hideSep" ${hide ? 'checked' : ''}><span></span></label></div>

  <div class="card"><h2>Thu và chi theo tháng</h2>
    <div class="row" style="gap:16px;margin-bottom:6px">
      <div class="grow"><div class="small muted">Thu cả năm</div><div style="font-weight:700">${fmtShort(yt.thu)}</div></div>
      <div class="grow"><div class="small muted">Chi cả năm</div><div style="font-weight:700">${fmtShort(yt.chi)}</div></div>
      <div class="grow"><div class="small muted">Còn lại</div><div style="font-weight:700" class="${yt.net < 0 ? 'neg' : ''}">${fmtShort(yt.net)}</div></div>
    </div>
    ${legend([{ name: 'Thu', color: 'var(--thu)' }, { name: 'Chi', color: 'var(--chi)' }])}
    ${chart1}<div class="small muted">Chạm vào cột để xem số liệu.</div>${tableToggle('t1', table1)}
  </div>

  <div class="card"><h2>Chi vào đâu nhiều nhất</h2>
    ${scopeSwitch}
    ${ui.repScope === 'month' ? monthSwitch('repMonth') : ''}
    <div class="donut-wrap">${donut(items, chiTotal, 'Tổng chi')}
      <div class="grow small">${items.slice(0, 4).map((it) => `<div class="row" style="margin:4px 0"><i class="dot" style="background:${it.color}"></i><span class="grow">${esc(it.name)}</span><b>${Math.round((it.value / (chiTotal || 1)) * 100)}%</b></div>`).join('')}</div></div>
    <div style="margin-top:8px">${groupList || '<div class="empty">Chưa có khoản chi.</div>'}</div>
    <div class="small muted" style="margin-top:8px">Chạm vào nhóm để xem từng mục, chạm vào mục để xem từng khoản.</div>
  </div>

  <div class="card"><h2>Biến động tổng tài sản</h2>${chart3}${snaps.length ? tableToggle('t3', table3) : ''}</div>

  <div class="card"><h2>Quảng cáo và thu nhập bán xe</h2>
    <div class="row" style="gap:16px;margin-bottom:6px">
      <div class="grow"><div class="small muted">Thu bán xe ${Y}</div><div style="font-weight:700">${fmtShort(salesY)}</div></div>
      <div class="grow"><div class="small muted">Quảng cáo ${Y}</div><div style="font-weight:700">${fmtShort(adsY)}</div></div>
      <div class="grow"><div class="small muted">1đ quảng cáo</div><div style="font-weight:700">${adsY ? '→ ' + (salesY / adsY).toFixed(1).replace('.', ',') + 'đ' : '–'}</div></div>
    </div>
    ${legend([{ name: 'Thu bán xe', color: 'var(--thu)' }, { name: 'Quảng cáo', color: 'var(--chi)' }])}
    ${chart4}${tableToggle('t4', table4)}
    <div class="small muted" style="margin-top:6px">Thu bán xe tính từ: ${esc(salesCats)}. Quảng cáo tính từ: ${esc(adsCats)}. Đổi trong Cài đặt › Danh mục.</div>
  </div>`;
}

/* ================= Tài sản & Nợ ================= */
function pageAssets() {
  const snaps = sortedSnaps();
  const last = snaps[snaps.length - 1], prev = snaps[snaps.length - 2];
  const dt = debtTotals();
  const accName = (id) => (D.accounts.find((a) => a.id === id) || { name: 'Tài khoản đã xoá' }).name;
  const parts = last ? snapParts(last) : null;
  const accRows = last ? ACC_SECTIONS.map((sec) => {
    const rows = Object.entries(last.balances).filter(([id, v]) => sectionOf(id, v) === sec.id)
      .sort((a, b) => D.accounts.findIndex((x) => x.id === a[0]) - D.accounts.findIndex((x) => x.id === b[0]));
    if (!rows.length) return '';
    return `<div class="acc-sec"><span>${sec.name}</span><b class="${parts[sec.id] < 0 ? 'neg' : ''}">${fmt(parts[sec.id])}</b></div>` + rows.map(([id, v]) => {
      const d = prev && prev.balances[id] !== undefined ? v - prev.balances[id] : null;
      return `<div class="acc-row"><span class="k">${esc(accName(id))}</span><span><span class="v ${v < 0 ? 'neg' : ''}">${fmt(v)}</span>${d ? `<div class="small ${d < 0 ? 'neg' : 'pos'}" style="text-align:right">${fmtSigned(d)}</div>` : ''}</span></div>`;
    }).join('');
  }).join('') : '';
  const unpaid = D.debts.filter((d) => !d.paid).sort((a, b) => b.date.localeCompare(a.date));
  const paid = D.debts.filter((d) => d.paid);
  const debtRow = (d) => {
    const ps = paidSum(d);
    return `<button class="li" data-act="edit-debt" data-id="${d.id}"><span class="grow"><div>${esc(d.person)}</div><div class="sub">${d.dir === 'lend' ? 'Nợ tôi' : 'Tôi nợ'} · ${dmy(d.date)}${d.note ? ' · ' + esc(d.note) : ''}</div>
      ${ps && !d.paid ? `<div class="sub">Gốc ${fmt(d.amount)} · đã trả ${fmt(ps)} (${(d.payments || []).length} lần)</div><div class="debt-bar"><i style="width:${Math.min(100, (ps / d.amount) * 100)}%"></i></div>` : ''}</span>
    <span style="text-align:right"><b class="${d.paid ? 'muted' : d.dir === 'lend' ? 'pos' : 'neg'}">${fmt(d.paid ? d.amount : remain(d))}</b>${ps && !d.paid ? '<div class="sub">còn lại</div>' : ''}</span></button>`;
  };
  return `
  <div class="page-head"><h1>Tài sản</h1></div>
  <div class="card">
    <h2>${last ? 'Số dư ngày ' + dmy(last.date) : 'Số dư các tài khoản'}</h2>
    ${last ? accRows + `<div class="acc-total"><span>Tổng tài sản</span><span class="v">${fmt(snapTotal(last))}</span></div>
      ${prev ? `<div class="small ${snapTotal(last) - snapTotal(prev) < 0 ? 'neg' : 'pos'}" style="text-align:right">${fmtSigned(snapTotal(last) - snapTotal(prev))} so với ${dmy(prev.date)}</div>` : ''}
      ${last.note ? `<div class="small muted" style="margin-top:6px">Ghi chú: ${esc(last.note)}</div>` : ''}`
      : '<div class="muted" style="margin-bottom:8px">Anh nhập số dư hiện có của từng tài khoản để app tính tổng tài sản.</div>'}
    <div style="margin-top:12px"><button class="btn" data-act="new-snap">Cập nhật số dư</button></div>
  </div>
  ${reconCard()}
  ${snaps.length ? `<div class="section-title">Lịch sử cập nhật</div><div class="list">${[...snaps].reverse().map((s, i, arr) => {
    const p = arr[i + 1]; const d = p ? snapTotal(s) - snapTotal(p) : null;
    return `<button class="li" data-act="edit-snap" data-id="${s.id}"><span class="grow"><div>${dmy(s.date)}</div>${s.note ? `<div class="sub">${esc(s.note)}</div>` : ''}</span>
      <span style="text-align:right"><b>${fmt(snapTotal(s))}</b>${d !== null ? `<div class="small ${d < 0 ? 'neg' : 'pos'}">${fmtSigned(d)}</div>` : ''}</span></button>`;
  }).join('')}</div>` : ''}

  <div class="section-title">Sổ vay và cho vay</div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">Người khác nợ tôi</div><div class="val pos">${fmt(dt.lend)}</div></div>
    <div class="kpi"><div class="lbl">Tôi đang nợ</div><div class="val neg">${fmt(dt.borrow)}</div></div>
  </div>
  <div class="list">${unpaid.map(debtRow).join('') || '<div class="li muted">Không có khoản nợ nào đang mở.</div>'}
    <button class="li action" data-act="new-debt">+ Thêm khoản vay / cho vay</button></div>
  ${paid.length ? `<button class="table-toggle" data-act="toggle-paid">${ui.showPaid ? 'Ẩn' : 'Xem'} các khoản đã trả (${paid.length})</button>
    ${ui.showPaid ? `<div class="list" style="margin-top:8px">${paid.map(debtRow).join('')}</div>` : ''}` : ''}
  `;
}

function reconCard() {
  const rows = monthlyRecon().reverse();
  if (!rows.length) return `<div class="section-title">Tài sản theo tháng</div><div class="card small muted">Cần ít nhất 2 lần chốt số dư ở 2 tháng khác nhau để so sánh. Mỗi tháng anh bấm Cập nhật số dư một lần, nên vào ngày lương về (sau khi tiền đã vào tài khoản).</div>`;
  return `<div class="section-title">Tài sản theo kỳ · đối chiếu thu chi</div>
  <div class="list">${rows.map((r) => {
    const st = reconStatus(r);
    return `<button class="li" data-act="recon" data-ym="${r.ym}"><span class="grow"><div>${kyLabel(r)}</div>
      <div class="sub">Tài sản <b class="${r.assetDelta < 0 ? 'neg' : 'pos'}">${fmtSigned(r.assetDelta)}</b> · Thu − chi ${fmtSigned(r.net)}</div></span>
      <span class="recon-tag ${st.ok ? 'ok' : 'bad'}">${st.ok ? '✓ ' : ''}${st.text}</span></button>`;
  }).join('')}</div>
  <div class="small muted" style="margin:-4px 6px 12px">Mỗi kỳ tính từ lần chốt số dư này đến lần chốt sau (mỗi tháng lấy lần cập nhật cuối cùng). Chạm vào kỳ để xem từng khoản.</div>`;
}
function openRecon(ym) {
  const r = monthlyRecon().find((x) => x.ym === ym); if (!r) return;
  const st = reconStatus(r);
  const line = (label, v, cls = '', bold = false) => `<div class="acc-row"><span class="k">${label}</span><span class="v ${cls}" style="${bold ? '' : 'font-weight:500'}">${v}</span></div>`;
  const hint = st.ok ? `<div class="banner" style="background:color-mix(in srgb, var(--pos) 14%, var(--card));color:var(--pos)">Số liệu khớp: tài sản thay đổi đúng bằng thu chi đã ghi.</div>`
    : r.diff > 0
      ? `<div class="banner"><span>Tài sản tăng <b>nhiều hơn</b> thu chi đã ghi ${fmt(r.diff)}. Có thể do: <b>quên ghi khoản thu</b>, ghi chi bị thừa hoặc ghi trùng, hoặc nhập số dư bị sai.</span></div>`
      : `<div class="banner"><span>Tài sản giảm <b>nhiều hơn</b> thu chi đã ghi ${fmt(-r.diff)}. Có thể do: <b>quên ghi khoản chi</b>, cho vay mà chưa ghi sổ nợ, hoặc nhập số dư bị sai.</span></div>`;
  openSheet(`<div class="sheet-head"><button data-close>Đóng</button><h3>${kyLabel(r)}</h3><span style="width:40px"></span></div>
    <div class="small muted" style="margin:0 4px 8px">So sánh số dư chốt ngày ${dmy(r.from)} với ngày ${dmy(r.to)}. Thu chi tính các khoản ghi sau ngày ${dmy(r.from).slice(0, 5)} đến hết ngày ${dmy(r.to).slice(0, 5)}.</div>
    ${hint}
    <div class="card">
      <h2>Tài sản thực tế</h2>
      ${line('Tổng tài sản ' + dmy(r.from), fmt(r.start))}
      ${line('Tổng tài sản ' + dmy(r.to), fmt(r.end))}
      <div class="acc-total"><span>Tăng / giảm</span><span class="v ${r.assetDelta < 0 ? 'neg' : 'pos'}">${fmtSigned(r.assetDelta)}</span></div>
    </div>
    <div class="card">
      <h2>Theo sổ thu chi (${dmy(r.from).slice(0, 5)} → ${dmy(r.to).slice(0, 5)})</h2>
      ${line('Tổng thu', '+' + fmt(r.thu), 'pos')}
      ${line('Tổng chi', '−' + fmt(r.chi), 'neg')}
      ${line('Vay, cho vay, trả nợ', fmtSigned(r.debt))}
      <div class="acc-total"><span>Tài sản lẽ ra thay đổi</span><span class="v">${fmtSigned(r.expected)}</span></div>
    </div>
    <div class="card row between"><b>Chênh lệch</b><b class="${st.ok ? 'pos' : 'neg'}" style="font-size:20px">${st.ok ? '✓ Khớp' : fmtSigned(r.diff)}</b></div>
    ${kyLists(r)}`, (sh) => {
    $$('[data-act="edit-tx"]', sh).forEach((b) => b.addEventListener('click', () => openTx(b.dataset.id)));
    $$('[data-act="edit-debt"]', sh).forEach((b) => b.addEventListener('click', () => openDebt(b.dataset.id)));
    $$('[data-kyf]', sh).forEach((b) => b.addEventListener('click', () => {
      $$('[data-kyf]', sh).forEach((x) => x.classList.toggle('on', x === b));
      $$('.tx', $('#kyTx', sh)).forEach((t) => { t.style.display = b.dataset.kyf === 'all' || t.dataset.type === b.dataset.kyf ? '' : 'none'; });
    }));
  });
}
// Danh sách từng khoản thu chi và vay nợ trong một kỳ đối chiếu
function kyLists(r) {
  const inRange = (date) => date > r.from && date <= r.to;
  const tx = D.tx.filter((t) => inRange(t.date)).sort((a, b) => b.date.localeCompare(a.date) || b.amount - a.amount);
  const dm = [];
  for (const d of D.debts) {
    if (inRange(d.date)) dm.push({ d, date: d.date, amount: d.amount, v: d.dir === 'lend' ? -d.amount : d.amount, text: d.dir === 'lend' ? 'Cho vay' : 'Đi vay' });
    for (const p of d.payments || []) if (inRange(p.date)) dm.push({ d, date: p.date, amount: p.amount, v: d.dir === 'lend' ? p.amount : -p.amount, text: d.dir === 'lend' ? 'Người ta trả' : 'Tôi trả nợ' });
  }
  dm.sort((a, b) => b.date.localeCompare(a.date));
  const nThu = tx.filter((t) => t.type === 'thu').length;
  const txHtml = tx.length
    ? `<div class="seg" style="margin-top:4px"><button class="on" data-kyf="all">Tất cả (${tx.length})</button><button data-kyf="thu">Thu (${nThu})</button><button data-kyf="chi">Chi (${tx.length - nThu})</button></div>
      <div class="tx-list" id="kyTx">${tx.map((t) => txRow(t).replace('<button class="tx"', `<button class="tx" data-type="${t.type}"`).replace('<div class="t2">', `<div class="t2">${dmy(t.date).slice(0, 5)} · `)).join('')}</div>`
    : '<div class="card small muted">Chưa ghi khoản thu chi nào trong kỳ này.</div>';
  const dmHtml = dm.length ? `<div class="section-title">Vay nợ trong kỳ</div><div class="list">${dm.map((x) => `<button class="li" data-act="edit-debt" data-id="${x.d.id}"><span class="grow"><div>${esc(x.d.person)}</div><div class="sub">${dmy(x.date).slice(0, 5)} · ${x.text}</div></span><b class="${x.v < 0 ? 'neg' : 'pos'}">${fmtSigned(x.v)}</b></button>`).join('')}</div>` : '';
  return `<div class="section-title">Các khoản thu chi trong kỳ</div>${txHtml}${dmHtml}
    <div class="small muted" style="margin:4px 6px 12px">Chạm vào một khoản để sửa. Thiếu khoản nào thì bấm nút + ở màn hình chính để ghi bổ sung, chọn đúng ngày trong kỳ.</div>`;
}

/* ================= Cài đặt ================= */
function pageSettings() {
  const n = (type) => D.categories.filter((c) => (grp(c.g) || {}).type === type).length;
  return `
  <div class="page-head"><button class="icon-btn" data-tab="home" aria-label="Quay lại">${ICONS.back}</button><h1 class="grow" style="margin-left:6px">Cài đặt</h1></div>
  <div class="section-title">Danh mục và tài khoản</div>
  <div class="list">
    <button class="li" data-act="cat-list" data-type="chi"><span class="grow">Danh mục chi<div class="sub">${D.groups.filter((g) => g.type === 'chi').length} nhóm, ${n('chi')} mục</div></span><span class="chev">›</span></button>
    <button class="li" data-act="cat-list" data-type="thu"><span class="grow">Danh mục thu<div class="sub">${n('thu')} mục</div></span><span class="chev">›</span></button>
    <button class="li" data-act="acc-list"><span class="grow">Tài khoản, ví, thẻ<div class="sub">${D.accounts.filter((a) => !a.hidden).map((a) => a.name).join(', ')}</div></span><span class="chev">›</span></button>
    <button class="li" data-act="kids"><span class="grow">Tên các con<div class="sub">${D.kids.map((k) => k.name).join(', ')}</div></span><span class="chev">›</span></button>
  </div>
  <div class="section-title">Dữ liệu</div>
  <div class="list">
    <button class="li action" data-act="export-xlsx">Xuất báo cáo Excel</button>
    <button class="li action" data-act="backup"><span class="grow">Sao lưu thủ công<div class="sub">Tạo file mới có ngày giờ, không ghi đè</div></span></button>
    <button class="li action" data-act="auto-file"><span class="grow">Lưu bản sao lưu tự động vào Tệp<div class="sub">Tên file cố định, ghi đè bản trước · nhắc mỗi ${REMIND_DAYS} ngày</div></span></button>
    <button class="li action" data-act="restore">Khôi phục từ file sao lưu</button>
    ${autoInfo() ? `<button class="li action" data-act="restore-auto"><span class="grow">Khôi phục bản tự động trong app<div class="sub">Lưu lúc ${autoInfo()}</div></span></button>` : ''}
    ${hasSample() ? '<button class="li danger" data-act="clear-sample">Xoá dữ liệu mẫu</button>' : ''}
    <button class="li danger" data-act="wipe">Xoá toàn bộ dữ liệu</button>
  </div>
  <div class="small muted" style="margin:-4px 6px 12px">Lần lưu ra Tệp gần nhất: ${D.settings.lastBackup ? new Date(D.settings.lastBackup).toLocaleString('vi-VN') : 'chưa có'}</div>
  <div class="card help">
    <b>Nơi lưu sao lưu:</b> lần đầu, anh mở ứng dụng <b>Tệp</b> › <b>Trên iPhone của tôi</b>, bấm giữ chỗ trống › <b>Thư mục mới</b>, đặt tên <b>Sao lưu ứng dụng</b>.
    Mỗi lần lưu, chọn <b>Lưu vào Tệp</b> rồi chọn thư mục này. Với bản tự động, nếu iPhone hỏi trùng tên thì chọn <b>Thay thế</b>.
    <br>App tự lưu thêm một bản bên trong app mỗi lần mở; bản này mất nếu xoá app, nên vẫn cần lưu ra Tệp.
  </div>
  <input type="file" id="restoreFile" accept=".json,application/json" class="hidden">
  <div class="section-title">Cài lên iPhone</div>
  <div class="card help">
    <ol><li>Mở trang này bằng <b>Safari</b>.</li><li>Bấm nút <b>Chia sẻ</b> (ô vuông có mũi tên lên) ở thanh dưới.</li><li>Chọn <b>Thêm vào MH chính</b>, rồi bấm <b>Thêm</b>.</li></ol>
    Sau đó mở app từ biểu tượng trên màn hình chính, dùng được cả khi không có mạng. Dữ liệu chỉ lưu trên iPhone này: cứ 10 ngày app sẽ nhắc anh lưu bản sao lưu ra Tệp.
  </div>
  <div class="center small muted">Sổ Chi Tiêu · phiên bản ${APP_VERSION}</div>
  `;
}

/* ================= Sheet (cửa sổ trượt lên) ================= */
function openSheet(html, onMount) {
  closeSheet();
  const ov = document.createElement('div');
  ov.className = 'overlay'; ov.id = 'overlay';
  ov.innerHTML = `<div class="sheet" role="dialog">${html}</div>`;
  ov.addEventListener('click', (e) => { if (e.target === ov) closeSheet(); });
  document.body.appendChild(ov);
  document.body.style.overflow = 'hidden';
  const sh = $('.sheet', ov);
  $$('[data-close]', sh).forEach((b) => b.addEventListener('click', closeSheet));
  if (onMount) onMount(sh);
  return sh;
}
function closeSheet() { const o = $('#overlay'); if (o) o.remove(); document.body.style.overflow = ''; }
const sheetHead = (title, right = '') => `<div class="sheet-head"><button data-close>Huỷ</button><h3>${esc(title)}</h3>${right || '<span style="width:40px"></span>'}</div>`;

/* ---------- Ghi / sửa khoản thu chi ---------- */
function usageRank(type) {
  const since = addMonths(curYM(), -3);
  const cnt = {};
  D.tx.forEach((t) => { if (t.type === type && t.date >= since) cnt[t.catId] = (cnt[t.catId] || 0) + 1; });
  return cnt;
}
function openTx(id) {
  const ex = id ? D.tx.find((t) => t.id === id) : null;
  const st = ex ? { ...ex } : { type: 'chi', catId: null, amount: 0, date: todayISO(), note: '', kid: null, card: false };
  const sh = openSheet(`${sheetHead(ex ? 'Sửa khoản' : 'Ghi khoản mới', '<button class="strong" id="saveTx">Lưu</button>')}
    <div class="seg"><button class="thu" data-type="thu">Thu</button><button class="chi" data-type="chi">Chi</button></div>
    <div class="amount-box"><div class="in-row"><input id="amt" inputmode="numeric" autocomplete="off" placeholder="0" value="${kStr(st.amount)}"><span class="unit">nghìn đ</span></div><div class="full" id="amtFull"></div></div>
    <div id="cats"></div>
    <div id="kidBox"></div>
    <div class="field list" style="margin-top:12px">
      <label><span>Ngày</span><input type="date" id="date" value="${st.date}"></label>
      <label><span>Ghi chú</span><input id="note" placeholder="Không bắt buộc" value="${esc(st.note)}"></label>
      <label id="cardRow"><span class="grow" style="width:auto">Quẹt thẻ tín dụng</span><span class="toggle"><input type="checkbox" id="card" ${st.card ? 'checked' : ''}><span></span></span></label>
    </div>
    ${ex ? '<button class="btn danger" id="delTx">Xoá khoản này</button>' : ''}
    ${ex && ex.sample ? '<div class="small muted center">Đây là dữ liệu mẫu.</div>' : ''}
  `, (sh) => {
    const amt = $('#amt', sh);
    bindKInput(amt, $('#amtFull', sh));
    if (!ex) setTimeout(() => amt.focus(), 250);
    const drawType = () => {
      $$('.seg button', sh).forEach((b) => b.classList.toggle('on', b.dataset.type === st.type));
      $('#cardRow', sh).classList.toggle('hidden', st.type !== 'chi');
      drawCats();
    };
    const drawCats = () => {
      const rank = usageRank(st.type);
      const all = D.categories.filter((c) => !c.hidden && (grp(c.g) || {}).type === st.type);
      const fav = [...all].filter((c) => rank[c.id]).sort((a, b) => rank[b.id] - rank[a.id]).slice(0, 8);
      const btn = (c) => `<button class="cat ${st.catId === c.id ? 'on' : ''}" data-cat="${c.id}">${catIc(c, st.type)}${esc(c.name)}</button>`;
      let html = '';
      if (fav.length >= 4) html += `<div class="cat-group-name">Hay dùng</div><div class="cat-grid">${fav.map(btn).join('')}</div>`;
      D.groups.filter((g) => g.type === st.type).forEach((g) => {
        const cs = all.filter((c) => c.g === g.id);
        if (cs.length) html += `<div class="cat-group-name">${esc(g.name)}</div><div class="cat-grid">${cs.map(btn).join('')}</div>`;
      });
      if (st.catId && !all.find((c) => c.id === st.catId) && cat(st.catId)) html = `<div class="cat-group-name">Đang chọn</div><div class="cat-grid">${btn(cat(st.catId))}</div>` + html;
      $('#cats', sh).innerHTML = html;
      $$('[data-cat]', sh).forEach((b) => b.addEventListener('click', () => { st.catId = b.dataset.cat; drawCats(); drawKid(); }));
    };
    const drawKid = () => {
      const c = cat(st.catId);
      if (!c || !c.kid || st.type !== 'chi') { $('#kidBox', sh).innerHTML = ''; return; }
      const opts = [...D.kids.map((k) => [k.id, k.name]), ['both', 'Cả hai']];
      $('#kidBox', sh).innerHTML = `<div class="cat-group-name">Chi cho bé nào</div><div class="kid-row">${opts.map(([v, n]) => `<button class="chip ${st.kid === v ? 'on' : ''}" data-kid="${v}">${esc(n)}</button>`).join('')}</div>`;
      $$('[data-kid]', sh).forEach((b) => b.addEventListener('click', () => { st.kid = b.dataset.kid; drawKid(); }));
    };
    $$('.seg button', sh).forEach((b) => b.addEventListener('click', () => { if (st.type !== b.dataset.type) { st.type = b.dataset.type; st.catId = null; st.kid = null; drawType(); drawKid(); } }));
    drawType(); drawKid();
    $('#saveTx', sh).addEventListener('click', () => {
      st.amount = parseK(amt.value);
      st.date = $('#date', sh).value || todayISO();
      st.note = $('#note', sh).value.trim();
      st.card = st.type === 'chi' && $('#card', sh).checked;
      const c = cat(st.catId);
      if (!st.amount) { toast('Anh nhập số tiền'); amt.focus(); return; }
      if (!c) { toast('Anh chọn mục ' + (st.type === 'thu' ? 'thu' : 'chi')); return; }
      if (c.kid && st.type === 'chi' && !st.kid) { toast('Anh chọn chi cho bé nào'); return; }
      if (!c.kid) st.kid = null;
      if (ex) Object.assign(ex, st, { sample: ex.sample }); else D.tx.push({ ...st, id: uid() });
      save(); closeSheet(); render(); toast(ex ? 'Đã sửa' : 'Đã ghi ' + (st.type === 'thu' ? '+' : '−') + fmt(st.amount));
    });
    if (ex) $('#delTx', sh).addEventListener('click', () => {
      if (!confirm('Xoá khoản này?')) return;
      D.tx = D.tx.filter((t) => t.id !== ex.id); save(); closeSheet(); render(); toast('Đã xoá');
    });
  });
}

/* ---------- Danh sách giao dịch theo mục (từ báo cáo) ---------- */
function openCatTx(catId) {
  const c = cat(catId);
  const list = (ui.repScope === 'year' ? txOfYear(ui.year) : txOfMonth(ui.repMonth)).filter((t) => t.catId === catId).sort((a, b) => b.date.localeCompare(a.date));
  openSheet(`<div class="sheet-head"><button data-close>Đóng</button><h3>${esc(c ? c.name : '')}</h3><span style="width:40px"></span></div>
    <div class="small muted" style="margin:0 4px 8px">${ui.repScope === 'year' ? 'Năm ' + ui.year : ymLabel(ui.repMonth)} · ${list.length} khoản · ${fmt(list.reduce((a, t) => a + t.amount, 0))}</div>
    <div class="tx-list">${list.map((t) => txRow(t).replace('<div class="t2">', `<div class="t2">${dmy(t.date).slice(0, 5)} · `)).join('')}</div>`, (sh) => {
    $$('[data-act="edit-tx"]', sh).forEach((b) => b.addEventListener('click', () => openTx(b.dataset.id)));
  });
}

/* ---------- Cập nhật số dư ---------- */
function openSnap(id) {
  const ex = id ? D.snapshots.find((s) => s.id === id) : null;
  const snaps = sortedSnaps();
  const base = ex ? ex.balances : (snaps.length ? snaps[snaps.length - 1].balances : {});
  const accs = D.accounts.filter((a) => !a.hidden || (ex && ex.balances[a.id] !== undefined));
  const extraIds = ex ? Object.keys(ex.balances).filter((k) => !D.accounts.find((a) => a.id === k)) : [];
  openSheet(`${sheetHead(ex ? 'Sửa lần cập nhật' : 'Cập nhật số dư', '<button class="strong" id="saveSnap">Lưu</button>')}
    <div class="small muted" style="margin:0 4px 8px">Nhập số dư hiện có, đơn vị nghìn đồng. Thẻ tín dụng nhập số dư nợ (app tự trừ vào tổng).</div>
    <div class="field"><label><span>Ngày</span><input type="date" id="sdate" value="${ex ? ex.date : todayISO()}"></label></div>
    ${ACC_SECTIONS.map((sec) => { const list = accs.filter((a) => sec.kinds.includes(a.kind)); return list.length ? `<div class="cat-group-name">${sec.name}</div><div class="field list">${list.map((a) => `<label><span style="width:auto;flex:1">${esc(a.name)}${a.kind === 'credit' ? '<div class="small">dư nợ</div>' : ''}</span>
      <input inputmode="numeric" data-acc="${a.id}" data-credit="${a.kind === 'credit' ? 1 : ''}" value="${kStr(base[a.id] || 0)}" placeholder="0" style="max-width:45%"></label>`).join('')}</div>` : ''; }).join('')}
    <div class="field list">
      ${extraIds.map((k) => `<label><span style="width:auto;flex:1">Tài khoản đã xoá</span><input inputmode="numeric" data-acc="${k}" data-credit="${(ex.balances[k] || 0) < 0 ? 1 : ''}" value="${kStr(ex.balances[k])}" style="max-width:45%"></label>`).join('')}
    </div>
    <div class="card row between"><span>Tổng tài sản</span><b id="stotal" style="font-size:20px"></b></div>
    <div class="field"><label><span>Ghi chú</span><input id="snote" placeholder="Lý do tăng giảm (không bắt buộc)" value="${esc(ex ? ex.note : '')}"></label></div>
    ${ex ? '<button class="btn danger" id="delSnap">Xoá lần cập nhật này</button>' : ''}`, (sh) => {
    const inputs = $$('[data-acc]', sh);
    const read = () => { const b = {}; inputs.forEach((i) => { const v = parseK(i.value); b[i.dataset.acc] = i.dataset.credit ? -v : v; }); return b; };
    const upd = () => { $('#stotal', sh).textContent = fmt(Object.values(read()).reduce((a, b) => a + b, 0)); };
    inputs.forEach((i) => { bindKInput(i); i.addEventListener('input', upd); i.addEventListener('focus', () => i.select()); });
    upd();
    $('#saveSnap', sh).addEventListener('click', () => {
      const rec = { date: $('#sdate', sh).value || todayISO(), balances: read(), note: $('#snote', sh).value.trim() };
      if (ex) Object.assign(ex, rec); else D.snapshots.push({ id: uid(), ...rec });
      save(); closeSheet(); render(); toast('Đã lưu số dư');
    });
    if (ex) $('#delSnap', sh).addEventListener('click', () => { if (!confirm('Xoá lần cập nhật này?')) return; D.snapshots = D.snapshots.filter((s) => s.id !== ex.id); save(); closeSheet(); render(); });
  });
}

/* ---------- Vay / cho vay ---------- */
function openDebt(id) {
  const ex = id ? D.debts.find((d) => d.id === id) : null;
  const st = ex ? { ...ex } : { dir: 'lend', person: '', amount: 0, date: todayISO(), note: '', paid: false };
  openSheet(`${sheetHead(ex ? 'Sửa khoản nợ' : 'Thêm khoản nợ', '<button class="strong" id="saveDebt">Lưu</button>')}
    <div class="seg"><button data-dir="lend">Tôi cho vay</button><button data-dir="borrow">Tôi đi vay</button></div>
    <div class="amount-box"><div class="in-row"><input id="damt" inputmode="numeric" placeholder="0" value="${kStr(st.amount)}"><span class="unit">nghìn đ</span></div><div class="full" id="damtFull"></div></div>
    <div class="field list">
      <label><span>Người</span><input id="dperson" placeholder="Tên người" value="${esc(st.person)}"></label>
      <label><span>Ngày</span><input type="date" id="ddate" value="${st.date}"></label>
      <label><span>Ghi chú</span><input id="dnote" placeholder="Không bắt buộc" value="${esc(st.note)}"></label>
      <label><span class="grow" style="width:auto">Đã trả xong</span><span class="toggle"><input type="checkbox" id="dpaid" ${st.paid ? 'checked' : ''}><span></span></span></label>
    </div>
    ${ex ? `<div class="section-title">Các lần trả</div>
      <div class="card row" style="gap:12px">
        <div class="grow"><div class="small muted">Gốc</div><b>${fmt(ex.amount)}</b></div>
        <div class="grow"><div class="small muted">Đã trả</div><b class="pos">${fmt(paidSum(ex))}</b></div>
        <div class="grow"><div class="small muted">Còn lại</div><b class="${remain(ex) ? 'neg' : ''}">${fmt(remain(ex))}</b></div>
      </div>
      ${(ex.payments || []).length ? `<div class="list">${[...ex.payments].sort((a, b) => b.date.localeCompare(a.date)).map((p) => `<div class="li"><span class="grow">${dmy(p.date)}${p.note ? `<div class="sub">${esc(p.note)}</div>` : ''}</span><b>${fmt(p.amount)}</b><button class="mini-btn" data-editpay="${p.id}">Sửa</button></div>`).join('')}</div>` : ''}
      <button class="btn secondary" id="addPay" style="margin-bottom:12px">+ Ghi lần trả</button>
      <button class="btn danger" id="delDebt">Xoá khoản này</button>` : ''}`, (sh) => {
    if (ex) {
      $('#addPay', sh).addEventListener('click', () => openPayment(ex.id));
      $$('[data-editpay]', sh).forEach((b) => b.addEventListener('click', () => openPayment(ex.id, b.dataset.editpay)));
    }
    bindKInput($('#damt', sh), $('#damtFull', sh));
    const drawDir = () => $$('[data-dir]', sh).forEach((b) => b.classList.toggle('on', b.dataset.dir === st.dir));
    $$('[data-dir]', sh).forEach((b) => b.addEventListener('click', () => { st.dir = b.dataset.dir; drawDir(); }));
    drawDir();
    $('#saveDebt', sh).addEventListener('click', () => {
      st.amount = parseK($('#damt', sh).value); st.person = $('#dperson', sh).value.trim();
      st.date = $('#ddate', sh).value || todayISO(); st.note = $('#dnote', sh).value.trim(); st.paid = $('#dpaid', sh).checked;
      if (!st.amount || !st.person) { toast('Anh nhập tên người và số tiền'); return; }
      if (ex) { const pays = ex.payments; Object.assign(ex, st, { payments: pays }); } else D.debts.push({ id: uid(), ...st, payments: [] });
      save(); closeSheet(); render(); toast('Đã lưu');
    });
    if (ex) $('#delDebt', sh).addEventListener('click', () => { if (!confirm('Xoá khoản này?')) return; D.debts = D.debts.filter((d) => d.id !== ex.id); save(); closeSheet(); render(); });
  });
}

/* ---------- Ghi một lần trả nợ ---------- */
function openPayment(debtId, payId) {
  const d = D.debts.find((x) => x.id === debtId); if (!d) return;
  d.payments = d.payments || [];
  const ex = payId ? d.payments.find((p) => p.id === payId) : null;
  const left = remain(d) + (ex ? ex.amount : 0);
  openSheet(`${sheetHead(ex ? 'Sửa lần trả' : 'Ghi lần trả', '<button class="strong" id="savePay">Lưu</button>')}
    <div class="small muted" style="margin:0 4px 8px">${esc(d.person)} · ${d.dir === 'lend' ? 'trả cho tôi' : 'tôi trả'} · còn nợ ${fmt(left)}</div>
    <div class="amount-box"><div class="in-row"><input id="pamt" inputmode="numeric" placeholder="0" value="${kStr(ex ? ex.amount : 0)}"><span class="unit">nghìn đ</span></div><div class="full" id="pamtFull"></div></div>
    <button class="chip" id="payAll" style="margin-bottom:12px">Trả hết ${fmt(left)}</button>
    <div class="field list">
      <label><span>Ngày</span><input type="date" id="pdate" value="${ex ? ex.date : todayISO()}"></label>
      <label><span>Ghi chú</span><input id="pnote" placeholder="Ví dụ: chuyển khoản MB" value="${esc(ex ? ex.note : '')}"></label>
    </div>
    ${ex ? '<button class="btn danger" id="delPay">Xoá lần trả này</button>' : ''}`, (sh) => {
    const amt = $('#pamt', sh);
    bindKInput(amt, $('#pamtFull', sh));
    if (!ex) setTimeout(() => amt.focus(), 250);
    $('[data-close]', sh).addEventListener('click', () => setTimeout(() => openDebt(d.id)));
    $('#payAll', sh).addEventListener('click', () => { amt.value = kStr(left); amt.dispatchEvent(new Event('input')); });
    const finish = (msg) => {
      d.paid = remain(d) <= 0;
      save(); render(); openDebt(d.id);
      toast(d.paid ? 'Đã trả hết, chuyển sang mục đã trả' : msg);
    };
    $('#savePay', sh).addEventListener('click', () => {
      const amount = parseK(amt.value);
      if (!amount) { toast('Anh nhập số tiền trả'); return; }
      if (amount > left && !confirm(`Số tiền lớn hơn số còn nợ (${fmt(left)}). Vẫn lưu?`)) return;
      const rec = { amount, date: $('#pdate', sh).value || todayISO(), note: $('#pnote', sh).value.trim() };
      if (ex) Object.assign(ex, rec); else d.payments.push({ id: uid(), ...rec });
      finish('Đã ghi, còn nợ ' + fmt(remain(d)));
    });
    if (ex) $('#delPay', sh).addEventListener('click', () => {
      if (!confirm('Xoá lần trả này?')) return;
      d.payments = d.payments.filter((p) => p.id !== ex.id);
      finish('Đã xoá lần trả');
    });
  });
}

/* ---------- Cài đặt danh mục ---------- */
function openCatList(type) {
  const groups = D.groups.filter((g) => g.type === type);
  const used = (cid) => D.tx.filter((t) => t.catId === cid).length;
  openSheet(`<div class="sheet-head"><button data-close>Xong</button><h3>Danh mục ${type}</h3><span style="width:40px"></span></div>
    ${groups.map((g) => `
      <div class="section-title row between"><span class="row"><i class="dot" style="background:${type === 'thu' ? 'var(--thu)' : groupColor(g)}"></i>${esc(g.name)}</span><button class="mini-btn" data-editgroup="${g.id}">Sửa nhóm</button></div>
      <div class="list">${D.categories.filter((c) => c.g === g.id).map((c) => `<button class="li" data-editcat="${c.id}">${catIc(c, type, 'ic-s')}<span class="grow">${esc(c.name)}${c.hidden ? ' <span class="tag">Đang ẩn</span>' : ''}
        <div class="sub">${[c.kid ? 'Chọn bé' : '', c.ads ? 'Tính là quảng cáo' : '', c.sales ? 'Tính là thu bán xe' : '', c.sep ? 'Thu tách riêng' : '', used(c.id) + ' khoản'].filter(Boolean).join(' · ')}</div></span><span class="chev">›</span></button>`).join('')}
        <button class="li action" data-addcat="${g.id}">+ Thêm mục vào ${esc(g.name)}</button></div>`).join('')}
    <button class="btn secondary" id="addGroup">+ Thêm nhóm ${type} mới</button>`, (sh) => {
    $$('[data-editcat]', sh).forEach((b) => b.addEventListener('click', () => openCatEdit(b.dataset.editcat, null, type)));
    $$('[data-addcat]', sh).forEach((b) => b.addEventListener('click', () => openCatEdit(null, b.dataset.addcat, type)));
    $$('[data-editgroup]', sh).forEach((b) => b.addEventListener('click', () => openGroupEdit(b.dataset.editgroup, type)));
    $('#addGroup', sh).addEventListener('click', () => openGroupEdit(null, type));
  });
}
function openGroupEdit(id, type) {
  const g = id ? grp(id) : null;
  const nCats = g ? D.categories.filter((c) => c.g === g.id).length : 0;
  openSheet(`${sheetHead(g ? 'Sửa nhóm' : 'Nhóm mới', '<button class="strong" id="saveG">Lưu</button>')}
    <div class="field"><label><span>Tên nhóm</span><input id="gname" value="${esc(g ? g.name : '')}" placeholder="Ví dụ: Sức khoẻ"></label></div>
    ${g ? `<button class="btn danger" id="delG">Xoá nhóm</button><div class="small muted center">${nCats ? `Nhóm còn ${nCats} mục: xoá hoặc chuyển hết các mục sang nhóm khác trước.` : ''}</div>` : ''}`, (sh) => {
    $('[data-close]', sh).addEventListener('click', () => setTimeout(() => openCatList(type)));
    $('#saveG', sh).addEventListener('click', () => {
      const name = $('#gname', sh).value.trim(); if (!name) { toast('Anh nhập tên nhóm'); return; }
      if (g) g.name = name;
      else {
        const usedC = new Set(D.groups.filter((x) => x.type === type).map((x) => x.color));
        let color = 0; while (usedC.has(color) && color < 7) color++;
        D.groups.push({ id: uid(), name, type, color });
      }
      save(); render(); openCatList(type);
    });
    if (g) $('#delG', sh).addEventListener('click', () => {
      if (nCats) { toast('Nhóm còn mục bên trong'); return; }
      if (D.groups.filter((x) => x.type === type).length <= 1) { toast('Cần giữ ít nhất 1 nhóm'); return; }
      if (!confirm('Xoá nhóm ' + g.name + '?')) return;
      D.groups = D.groups.filter((x) => x.id !== g.id); save(); render(); openCatList(type);
    });
  });
}
function openCatEdit(id, groupId, type) {
  const c = id ? cat(id) : null;
  const st = c ? { ...c } : { name: '', g: groupId, kid: false, ads: false, sales: false, sep: false, hidden: false, icon: '' };
  const used = c ? D.tx.filter((t) => t.catId === c.id).length : 0;
  const groups = D.groups.filter((g) => g.type === type);
  const others = D.categories.filter((x) => x.id !== (c && c.id) && (grp(x.g) || {}).type === type);
  const tg = (key, label, sub) => `<label><span class="grow" style="width:auto">${label}<div class="small">${sub}</div></span><span class="toggle"><input type="checkbox" data-flag="${key}" ${st[key] ? 'checked' : ''}><span></span></span></label>`;
  openSheet(`${sheetHead(c ? 'Sửa mục' : 'Mục mới', '<button class="strong" id="saveC">Lưu</button>')}
    <div class="field list">
      <label><span>Tên mục</span><input id="cname" value="${esc(st.name)}" placeholder="Ví dụ: Tiền điện thoại"></label>
      <label><span>Biểu tượng</span><span class="grow" style="text-align:right;font-size:26px" id="iconNow"></span></label>
      <label><span>Nhóm</span><select id="cgroup">${groups.map((g) => `<option value="${g.id}" ${g.id === st.g ? 'selected' : ''}>${esc(g.name)}</option>`).join('')}</select></label>
    </div>
    <div class="cat-group-name">Chọn biểu tượng</div>
    <div class="icon-grid">${ICON_CHOICES.map((ic) => `<button class="icon-pick" data-icon="${ic}">${ic}</button>`).join('')}</div>
    <div class="field list">
      ${type === 'chi' ? tg('kid', 'Hỏi chi cho bé nào', 'Khi ghi sẽ chọn ' + D.kids.map((k) => k.name).join(' / ')) + tg('ads', 'Tính là chi phí quảng cáo', 'Dùng cho biểu đồ Quảng cáo và thu bán xe') : ''}
      ${type === 'thu' ? tg('sales', 'Tính là thu nhập bán xe', 'Dùng cho biểu đồ Quảng cáo và thu bán xe') + tg('sep', 'Thu tách riêng', 'Như tiền bố gửi: có thể ẩn khỏi báo cáo') : ''}
      ${c ? tg('hidden', 'Ẩn khi ghi khoản mới', 'Giữ lại số liệu cũ, không hiện trong danh sách chọn') : ''}
    </div>
    ${c ? `<div class="section-title">Xoá mục</div>
      ${used ? `<div class="field"><label><span style="width:auto;flex:1">Chuyển ${used} khoản sang</span><select id="moveTo">${others.map((o) => `<option value="${o.id}">${esc(o.name)}</option>`).join('')}</select></label></div>` : ''}
      <button class="btn danger" id="delC">Xoá mục ${esc(c.name)}</button>` : ''}`, (sh) => {
    $('[data-close]', sh).addEventListener('click', () => setTimeout(() => openCatList(type)));
    let picked = !!st.icon;
    const drawIcon = () => {
      const ic = st.icon || guessIcon($('#cname', sh).value) || abbr($('#cname', sh).value || '?');
      $('#iconNow', sh).textContent = ic;
      $$('.icon-pick', sh).forEach((b) => b.classList.toggle('on', b.dataset.icon === st.icon));
    };
    $$('.icon-pick', sh).forEach((b) => b.addEventListener('click', () => { st.icon = b.dataset.icon; picked = true; drawIcon(); }));
    $('#cname', sh).addEventListener('input', () => { if (!picked) { st.icon = guessIcon($('#cname', sh).value); } drawIcon(); });
    drawIcon();
    $('#saveC', sh).addEventListener('click', () => {
      const name = $('#cname', sh).value.trim(); if (!name) { toast('Anh nhập tên mục'); return; }
      const rec = { name, g: $('#cgroup', sh).value, icon: st.icon || guessIcon(name) || '' };
      $$('[data-flag]', sh).forEach((i) => (rec[i.dataset.flag] = i.checked));
      if (c) Object.assign(c, rec); else D.categories.push({ id: uid(), ...rec });
      save(); render(); openCatList(type); toast('Đã lưu');
    });
    if (c) $('#delC', sh).addEventListener('click', () => {
      if (used) {
        const to = $('#moveTo', sh) && $('#moveTo', sh).value; if (!to) { toast('Không có mục nào để chuyển sang'); return; }
        if (!confirm(`Chuyển ${used} khoản sang "${cat(to).name}" và xoá mục "${c.name}"?`)) return;
        D.tx.forEach((t) => { if (t.catId === c.id) t.catId = to; });
      } else if (!confirm('Xoá mục ' + c.name + '?')) return;
      D.categories = D.categories.filter((x) => x.id !== c.id); save(); render(); openCatList(type); toast('Đã xoá');
    });
  });
}

/* ---------- Cài đặt tài khoản ---------- */
function openAccList() {
  const usedIn = (id) => D.snapshots.some((s) => s.balances[id] !== undefined);
  openSheet(`<div class="sheet-head"><button data-close>Xong</button><h3>Tài khoản, ví, thẻ</h3><span style="width:40px"></span></div>
    <div class="small muted" style="margin:0 4px 8px">Thứ tự ở đây là thứ tự hiện khi cập nhật số dư.</div>
    <div class="list">${D.accounts.map((a, i) => `<div class="li"><span class="grow">${esc(a.name)}${a.hidden ? ' <span class="tag">Đã ngừng dùng</span>' : ''}<div class="sub">${ACC_KINDS[a.kind]}</div></span>
      <button class="mini-btn" data-up="${i}" ${i === 0 ? 'disabled' : ''} aria-label="Lên">↑</button>
      <button class="mini-btn" data-edit="${a.id}">Sửa</button></div>`).join('')}
      <button class="li action" id="addAcc">+ Thêm tài khoản</button></div>`, (sh) => {
    $$('[data-up]', sh).forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.up; if (i > 0) { [D.accounts[i - 1], D.accounts[i]] = [D.accounts[i], D.accounts[i - 1]]; save(); openAccList(); } }));
    $$('[data-edit]', sh).forEach((b) => b.addEventListener('click', () => openAccEdit(b.dataset.edit, usedIn(b.dataset.edit))));
    $('#addAcc', sh).addEventListener('click', () => openAccEdit(null, false));
  });
}
function openAccEdit(id, used) {
  const a = id ? D.accounts.find((x) => x.id === id) : null;
  openSheet(`${sheetHead(a ? 'Sửa tài khoản' : 'Tài khoản mới', '<button class="strong" id="saveA">Lưu</button>')}
    <div class="field list">
      <label><span>Tên</span><input id="aname" value="${esc(a ? a.name : '')}" placeholder="Ví dụ: Techcombank"></label>
      <label><span>Loại</span><select id="akind">${Object.entries(ACC_KINDS).map(([k, v]) => `<option value="${k}" ${a && a.kind === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
    </div>
    ${a ? `<button class="btn danger" id="delA">${a.hidden ? 'Dùng lại tài khoản này' : used ? 'Ngừng dùng tài khoản này' : 'Xoá tài khoản'}</button>
      ${used && !a.hidden ? '<div class="small muted center">Ngừng dùng: giữ số liệu cũ trong lịch sử, chỉ không hiện khi cập nhật mới.</div>' : ''}
      ${used ? '<button class="btn danger" id="purgeA" style="margin-top:8px">Xoá hẳn cả trong lịch sử</button><div class="small muted center">Xoá hẳn: tổng tài sản các lần cập nhật cũ sẽ tính lại không có tài khoản này.</div>' : ''}` : ''}`, (sh) => {
    $('[data-close]', sh).addEventListener('click', () => setTimeout(openAccList));
    $('#saveA', sh).addEventListener('click', () => {
      const name = $('#aname', sh).value.trim(); if (!name) { toast('Anh nhập tên tài khoản'); return; }
      const kind = $('#akind', sh).value;
      if (a) Object.assign(a, { name, kind }); else D.accounts.push({ id: uid(), name, kind });
      save(); render(); openAccList();
    });
    if (a) $('#delA', sh).addEventListener('click', () => {
      if (a.hidden) a.hidden = false;
      else if (used) a.hidden = true;
      else { if (!confirm('Xoá ' + a.name + '?')) return; D.accounts = D.accounts.filter((x) => x.id !== a.id); }
      save(); render(); openAccList();
    });
    if (a && used) $('#purgeA', sh).addEventListener('click', () => {
      if (!confirm(`Xoá hẳn "${a.name}" và số dư của nó trong mọi lần cập nhật? Không hoàn tác được nếu chưa sao lưu.`)) return;
      D.accounts = D.accounts.filter((x) => x.id !== a.id);
      D.snapshots.forEach((x) => delete x.balances[a.id]);
      save(); render(); openAccList(); toast('Đã xoá hẳn ' + a.name);
    });
  });
}
function openKids() {
  openSheet(`${sheetHead('Tên các con', '<button class="strong" id="saveK">Lưu</button>')}
    <div class="field list" id="kidList">${D.kids.map((k, i) => `<label><span>Bé ${i + 1}</span><input data-kid="${k.id}" value="${esc(k.name)}"></label>`).join('')}</div>
    <button class="btn secondary" id="addK">+ Thêm bé</button>
    <div class="small muted" style="margin-top:8px">Để trống tên để bỏ một bé (chỉ khi bé đó chưa có khoản chi nào).</div>`, (sh) => {
    $('#addK', sh).addEventListener('click', () => {
      const id = uid(); const l = document.createElement('label');
      l.innerHTML = `<span>Bé mới</span><input data-kid="${id}" placeholder="Tên bé">`; $('#kidList', sh).appendChild(l); $('input', l).focus();
    });
    $('#saveK', sh).addEventListener('click', () => {
      const next = [];
      for (const i of $$('[data-kid]', sh)) {
        const name = i.value.trim(); const id = i.dataset.kid;
        if (name) next.push({ id, name });
        else if (D.tx.some((t) => t.kid === id)) { toast('Bé đã có khoản chi, không bỏ được'); return; }
      }
      D.kids = next; save(); closeSheet(); render(); toast('Đã lưu');
    });
  });
}

/* ================= Sao lưu / khôi phục ================= */
async function deliverFile(blob, filename) {
  filename = filename.normalize('NFC');
  const file = new File([blob], filename, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return true; }
    catch (e) { if (e.name === 'AbortError') return false; }
  }
  // Tải xuống trực tiếp: dùng tên không dấu vì một số trình duyệt bỏ tên có dấu
  const plain = filename.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = plain;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}
const backupPayload = (kind) => ({ app: 'so-chi-tieu', kind, version: APP_VERSION, exportedAt: new Date().toISOString(), data: D });
const backupDue = () => {
  const now = Date.now();
  if (D.settings.snoozeUntil && now < D.settings.snoozeUntil) return false;
  return !D.settings.lastBackup || now - D.settings.lastBackup >= REMIND_DAYS * 864e5;
};
// Sao lưu thủ công: tên có ngày giờ, mỗi lần một file riêng
async function backup() {
  const d = new Date();
  const name = `Sao lưu thủ công - Sổ Chi Tiêu - ${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()} ${pad(d.getHours())}h${pad(d.getMinutes())}.json`;
  const blob = new Blob([JSON.stringify(backupPayload('thu-cong'))], { type: 'application/json' });
  const ok = await deliverFile(blob, name);
  if (ok) { D.settings.lastBackup = Date.now(); delete D.settings.snoozeUntil; save(); render(); toast('Chọn Lưu vào Tệp › thư mục Sao lưu ứng dụng'); }
}
// Bản sao lưu tự động ra Tệp: tên cố định để ghi đè bản trước
async function backupAutoFile() {
  const blob = new Blob([JSON.stringify(backupPayload('tu-dong'))], { type: 'application/json' });
  const ok = await deliverFile(blob, AUTO_FILE);
  if (ok) { D.settings.lastBackup = Date.now(); delete D.settings.snoozeUntil; save(); render(); toast(`Đã sao lưu. Lần nhắc sau: ${REMIND_DAYS} ngày nữa`); }
}
// Bản tự động bên trong app: lưu khi mở app, ghi đè bản trước
function autoBackupInternal() {
  if (!D.tx.some((t) => !t.sample) && !D.snapshots.some((x) => !x.sample) && !D.debts.some((x) => !x.sample)) return;
  try { localStorage.setItem(AUTO_KEY, JSON.stringify(backupPayload('trong-app'))); } catch (e) { /* bộ nhớ đầy: bỏ qua */ }
}
function autoInfo() {
  try { const p = JSON.parse(localStorage.getItem(AUTO_KEY)); return p && p.exportedAt ? new Date(p.exportedAt).toLocaleString('vi-VN') : ''; } catch (e) { return ''; }
}
function restorePayload(p) {
  if (!p || p.app !== 'so-chi-tieu' || !p.data || !p.data.v) throw new Error('bad');
  const label = p.kind === 'tu-dong' ? 'tự động' : p.kind === 'trong-app' ? 'tự động trong app' : 'thủ công';
  if (!confirm(`Khôi phục bản sao lưu ${label} lúc ${new Date(p.exportedAt).toLocaleString('vi-VN')} (${p.data.tx.length} khoản)? Dữ liệu hiện tại trên máy sẽ bị thay thế.`)) return;
  const keep = { lastBackup: D.settings.lastBackup, snoozeUntil: D.settings.snoozeUntil };
  D = JSON.parse(JSON.stringify(p.data)); migrate();
  D.settings.lastBackup = Math.max(keep.lastBackup || 0, D.settings.lastBackup || 0) || null;
  if (keep.snoozeUntil) D.settings.snoozeUntil = keep.snoozeUntil;
  save(); render(); toast('Đã khôi phục ' + D.tx.length + ' khoản');
}
function restoreFromFile(file) {
  const r = new FileReader();
  r.onload = () => {
    try {
      restorePayload(JSON.parse(r.result));
    } catch (e) { alert('File không đúng định dạng sao lưu của Sổ Chi Tiêu.'); }
  };
  r.readAsText(file);
}

/* ================= Xuất Excel ================= */
function loadScript(src) {
  return new Promise((res, rej) => { if (window.ExcelJS) return res(); const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
}
function openExport() {
  const years = [...new Set(D.tx.map((t) => t.date.slice(0, 4)).concat([curYM().slice(0, 4)]))].sort().reverse();
  openSheet(`${sheetHead('Xuất báo cáo Excel', '<button class="strong" id="doExport">Xuất</button>')}
    <div class="field"><label><span>Năm</span><select id="exYear">${years.map((y) => `<option ${y === ui.year ? 'selected' : ''}>${y}</option>`).join('')}</select></label></div>
    <div class="card help">File gồm 6 trang: <b>Tổng quan</b> (thu chi 12 tháng, mục chi lớn nhất), <b>Chi tiết giao dịch</b> (có bộ lọc), <b>Theo danh mục</b> (mục × tháng), <b>Tài sản</b> (lịch sử số dư), <b>Đối chiếu tháng</b> (tài sản so với thu chi theo kỳ chốt) và <b>Sổ nợ</b>.</div>`, (sh) => {
    $('#doExport', sh).addEventListener('click', async (e) => {
      e.target.disabled = true; e.target.textContent = 'Đang tạo...';
      try { await exportXlsx($('#exYear', sh).value); closeSheet(); }
      catch (err) { console.error(err); alert('Không tạo được file Excel: ' + err.message); e.target.disabled = false; e.target.textContent = 'Xuất'; }
    });
  });
}
async function exportXlsx(Y) {
  await loadScript('vendor/exceljs.min.js');
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Sổ Chi Tiêu'; wb.created = new Date();
  const NAVY = 'FF1757AC', LIGHT = 'FFE6EFFB', ZEBRA = 'FFF7F9FC', BORDER = 'FFD9DEE7', GREEN = 'FF0A7A28', RED = 'FFC62828';
  const MONEY = '#,##0;[Red]-#,##0;"-"';
  const thin = { style: 'thin', color: { argb: BORDER } };
  const box = { top: thin, left: thin, bottom: thin, right: thin };
  const font = { name: 'Arial', size: 10 };
  const title = (ws, text, sub, cols) => {
    ws.mergeCells(1, 1, 1, cols); ws.mergeCells(2, 1, 2, cols);
    Object.assign(ws.getCell(1, 1), { value: text, font: { name: 'Arial', size: 16, bold: true, color: { argb: NAVY } } });
    Object.assign(ws.getCell(2, 1), { value: sub, font: { name: 'Arial', size: 10, italic: true, color: { argb: 'FF666666' } } });
    ws.getRow(1).height = 26;
  };
  const header = (row) => {
    row.eachCell((c) => { c.font = { ...font, bold: true, color: { argb: 'FFFFFFFF' } }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: NAVY } }; c.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true }; c.border = box; });
    row.height = 30;
  };
  const body = (row, i, moneyCols = []) => {
    row.eachCell({ includeEmpty: true }, (c, col) => {
      c.font = { ...font, ...(c.font && c.font.bold ? { bold: true } : {}), ...(c.font && c.font.color ? { color: c.font.color } : {}) };
      c.border = box;
      if (i % 2) c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: ZEBRA } };
      if (moneyCols.includes(col)) c.numFmt = MONEY;
    });
  };
  const totalRow = (row, moneyCols = []) => row.eachCell({ includeEmpty: true }, (c, col) => {
    c.font = { ...font, bold: true }; c.border = { ...box, top: { style: 'medium', color: { argb: NAVY } } };
    c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT } }; if (moneyCols.includes(col)) c.numFmt = MONEY;
  });
  const sub = `Xuất ngày ${new Date().toLocaleDateString('vi-VN')} · Đơn vị: đồng`;
  const setup = (ws, landscape = true) => { ws.pageSetup = { paperSize: 9, orientation: landscape ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } }; ws.headerFooter.oddFooter = '&LSổ Chi Tiêu&RTrang &P/&N'; };

  const yearTx = txOfYear(Y).sort((a, b) => a.date.localeCompare(b.date));
  const months = Array.from({ length: 12 }, (_, i) => `${Y}-${pad(i + 1)}`);

  // ---- 1. Tổng quan
  const ws1 = wb.addWorksheet('Tổng quan', { views: [{ showGridLines: false }] });
  title(ws1, `BÁO CÁO TÀI CHÍNH CÁ NHÂN NĂM ${Y}`, sub, 7);
  ws1.columns = [{ width: 12 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 18 }, { width: 18 }, { width: 14 }];
  const h1 = ws1.getRow(4); h1.values = ['Tháng', 'Tổng thu', 'Tổng chi', 'Còn lại', 'Trong đó thu tách riêng', 'Còn lại không tính thu tách riêng', 'Tỉ lệ chi/thu']; header(h1);
  months.forEach((m, i) => {
    const t = totals(txOfMonth(m)); const r = 5 + i;
    const row = ws1.getRow(r);
    row.values = [`Tháng ${i + 1}`, t.thu, t.chi, { formula: `B${r}-C${r}`, result: t.net }, t.sep, { formula: `D${r}-E${r}`, result: t.net - t.sep }, { formula: `IF(B${r}=0,"",C${r}/B${r})`, result: t.thu ? t.chi / t.thu : '' }];
    body(row, i, [2, 3, 4, 5, 6]); row.getCell(7).numFmt = '0%'; row.getCell(1).alignment = { horizontal: 'left' };
  });
  const tr1 = ws1.getRow(17);
  tr1.values = ['Cả năm', { formula: 'SUM(B5:B16)' }, { formula: 'SUM(C5:C16)' }, { formula: 'SUM(D5:D16)' }, { formula: 'SUM(E5:E16)' }, { formula: 'SUM(F5:F16)' }, { formula: 'IF(B17=0,"",C17/B17)' }];
  totalRow(tr1, [2, 3, 4, 5, 6]); tr1.getCell(7).numFmt = '0%';
  ws1.addConditionalFormatting({ ref: 'C5:C16', rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: 'FFF47230' }, gradient: false }] });
  ws1.addConditionalFormatting({ ref: 'B5:B16', rules: [{ type: 'dataBar', cfvo: [{ type: 'num', value: 0 }, { type: 'max' }], color: { argb: 'FF257DE0' }, gradient: false }] });
  // Mục chi lớn nhất
  ws1.getCell('A19').value = 'MƯỜI MỤC CHI LỚN NHẤT NĂM'; ws1.getCell('A19').font = { name: 'Arial', size: 12, bold: true, color: { argb: NAVY } };
  const h1b = ws1.getRow(20); h1b.values = ['Hạng', 'Mục', 'Nhóm', 'Số tiền', '% tổng chi']; header(h1b);
  const yChi = totals(yearTx).chi || 1;
  sumByCat(yearTx, 'chi').slice(0, 10).forEach((x, i) => {
    const row = ws1.getRow(21 + i);
    row.values = [i + 1, x.c ? x.c.name : 'Mục đã xoá', x.c && grp(x.c.g) ? grp(x.c.g).name : '', x.v, x.v / yChi];
    body(row, i, [4]); row.getCell(5).numFmt = '0.0%'; row.getCell(1).alignment = { horizontal: 'center' };
  });
  // Chi theo nhóm
  ws1.getCell('A33').value = 'CHI THEO NHÓM'; ws1.getCell('A33').font = { name: 'Arial', size: 12, bold: true, color: { argb: NAVY } };
  const h1c = ws1.getRow(34); h1c.values = ['', 'Nhóm', '', 'Số tiền', '% tổng chi']; header(h1c);
  sumByGroup(yearTx, 'chi').forEach((x, i) => {
    const row = ws1.getRow(35 + i); row.values = ['', x.g ? x.g.name : 'Khác', '', x.v, x.v / yChi];
    body(row, i, [4]); row.getCell(5).numFmt = '0.0%';
  });
  ws1.views = [{ showGridLines: false, state: 'frozen', ySplit: 4 }];
  setup(ws1, false);

  // ---- 2. Chi tiết giao dịch
  const ws2 = wb.addWorksheet('Chi tiết giao dịch');
  title(ws2, `CHI TIẾT THU CHI NĂM ${Y}`, sub + ' · Dùng nút lọc ở dòng tiêu đề; dòng Tổng theo lọc tự tính lại.', 10);
  ws2.columns = [{ width: 6 }, { width: 12 }, { width: 8 }, { width: 8 }, { width: 14 }, { width: 22 }, { width: 11 }, { width: 15 }, { width: 15 }, { width: 8 }, { width: 36 }];
  const tf = ws2.getRow(3);
  tf.values = ['', '', '', '', '', '', 'Tổng theo lọc', { formula: `SUBTOTAL(109,H6:H${5 + yearTx.length || 6})` }, { formula: `SUBTOTAL(109,I6:I${5 + yearTx.length || 6})` }];
  [7, 8, 9].forEach((c) => { const cell = tf.getCell(c); cell.font = { ...font, bold: true }; cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT } }; cell.border = box; if (c > 7) cell.numFmt = MONEY; });
  const h2 = ws2.getRow(5); h2.values = ['STT', 'Ngày', 'Tháng', 'Loại', 'Nhóm', 'Mục', 'Con', 'Thu', 'Chi', 'Thẻ TD', 'Ghi chú']; header(h2);
  yearTx.forEach((t, i) => {
    const c = cat(t.catId); const g = c && grp(c.g);
    const row = ws2.getRow(6 + i);
    const [yy, mm, dd] = t.date.split('-').map(Number);
    row.values = [i + 1, new Date(Date.UTC(yy, mm - 1, dd)), mm, t.type === 'thu' ? 'Thu' : 'Chi', g ? g.name : '', c ? c.name : 'Mục đã xoá', t.kid ? kidName(t.kid) : '', t.type === 'thu' ? t.amount : null, t.type === 'chi' ? t.amount : null, t.card ? 'Có' : '', t.note || ''];
    body(row, i, [8, 9]);
    row.getCell(2).numFmt = 'dd/mm/yyyy';
    [1, 2, 3, 4, 10].forEach((k) => (row.getCell(k).alignment = { horizontal: 'center' }));
    row.getCell(4).font = { ...font, bold: true, color: { argb: t.type === 'thu' ? GREEN : RED } };
  });
  ws2.autoFilter = { from: { row: 5, column: 1 }, to: { row: 5 + yearTx.length, column: 11 } };
  ws2.views = [{ state: 'frozen', ySplit: 5 }];
  setup(ws2);
  ws2.pageSetup.printTitlesRow = '5:5';

  // ---- 3. Theo danh mục
  const ws3 = wb.addWorksheet('Theo danh mục', { views: [{ showGridLines: false }] });
  title(ws3, `THU CHI THEO DANH MỤC NĂM ${Y}`, sub, 16);
  ws3.columns = [{ width: 26 }, ...months.map(() => ({ width: 12 })), { width: 15 }, { width: 10 }];
  const h3 = ws3.getRow(4); h3.values = ['Danh mục', ...months.map((m, i) => `T${i + 1}`), 'Cả năm', '% tổng']; header(h3);
  let r = 5;
  const colL = (n) => String.fromCharCode(64 + n);
  const groupTotals = { thu: [], chi: [] };
  ['thu', 'chi'].forEach((type) => {
    const sec = ws3.getRow(r); ws3.mergeCells(r, 1, r, 15);
    sec.getCell(1).value = type === 'thu' ? 'THU NHẬP' : 'CHI TIÊU';
    sec.getCell(1).font = { name: 'Arial', size: 11, bold: true, color: { argb: 'FFFFFFFF' } };
    sec.getCell(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: type === 'thu' ? 'FF257DE0' : 'FFF47230' } };
    r++;
    const typeTotal = totals(yearTx)[type] || 1;
    D.groups.filter((g) => g.type === type).forEach((g) => {
      const cats = D.categories.filter((c) => c.g === g.id);
      const vals = cats.map((c) => months.map((m) => txOfMonth(m).filter((t) => t.catId === c.id && t.type === type).reduce((a, t) => a + t.amount, 0)));
      if (!vals.flat().some((v) => v)) return;
      const gr = ws3.getRow(r); const gRowIdx = r; r++;
      let i = 0;
      cats.forEach((c, ci) => {
        if (!vals[ci].some((v) => v)) return;
        const row = ws3.getRow(r);
        const yearSum = vals[ci].reduce((a, b) => a + b, 0);
        row.values = ['   ' + c.name, ...vals[ci].map((v) => v || null), { formula: `SUM(B${r}:M${r})`, result: yearSum }, yearSum / typeTotal];
        body(row, i++, Array.from({ length: 13 }, (_, k) => k + 2)); row.getCell(15).numFmt = '0.0%';
        r++;
      });
      const first = gRowIdx + 1, last = r - 1;
      gr.values = [g.name, ...Array.from({ length: 13 }, (_, k) => ({ formula: `SUM(${colL(k + 2)}${first}:${colL(k + 2)}${last})` })), { formula: `N${gRowIdx}/${Math.round(typeTotal)}` }];
      gr.eachCell({ includeEmpty: true }, (c, col) => { c.font = { ...font, bold: true }; c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: LIGHT } }; c.border = box; if (col >= 2 && col <= 14) c.numFmt = MONEY; });
      gr.getCell(15).numFmt = '0.0%';
      groupTotals[type].push(gRowIdx);
    });
    const tr = ws3.getRow(r);
    tr.values = [type === 'thu' ? 'TỔNG THU' : 'TỔNG CHI', ...Array.from({ length: 13 }, (_, k) => ({ formula: groupTotals[type].length ? groupTotals[type].map((gi) => `${colL(k + 2)}${gi}`).join('+') : '0' }))];
    totalRow(tr, Array.from({ length: 13 }, (_, k) => k + 2));
    groupTotals[type + 'Row'] = r;
    r += 2;
  });
  const nr = ws3.getRow(r);
  nr.values = ['CÒN LẠI (THU − CHI)', ...Array.from({ length: 13 }, (_, k) => ({ formula: `${colL(k + 2)}${groupTotals.thuRow}-${colL(k + 2)}${groupTotals.chiRow}` }))];
  totalRow(nr, Array.from({ length: 13 }, (_, k) => k + 2));
  ws3.views = [{ showGridLines: false, state: 'frozen', xSplit: 1, ySplit: 4 }];
  setup(ws3);

  // ---- 4. Tài sản
  const ws4 = wb.addWorksheet('Tài sản', { views: [{ showGridLines: false }] });
  const snaps = sortedSnaps();
  const accIds = [...D.accounts.map((a) => a.id)];
  snaps.forEach((s) => Object.keys(s.balances).forEach((k) => { if (!accIds.includes(k)) accIds.push(k); }));
  const usedAcc = accIds.filter((id) => snaps.some((s) => s.balances[id] !== undefined));
  const nc = usedAcc.length;
  title(ws4, 'LỊCH SỬ SỐ DƯ VÀ TỔNG TÀI SẢN', sub + ' · Thẻ tín dụng ghi số âm (dư nợ)', nc + 4);
  ws4.columns = [{ width: 13 }, ...usedAcc.map(() => ({ width: 15 })), { width: 17 }, { width: 15 }, { width: 34 }];
  const h4 = ws4.getRow(4);
  h4.values = ['Ngày', ...usedAcc.map((id) => (D.accounts.find((a) => a.id === id) || { name: 'TK đã xoá' }).name), 'Tổng tài sản', 'Tăng / giảm', 'Ghi chú']; header(h4);
  snaps.forEach((s, i) => {
    const rr = 5 + i, row = ws4.getRow(rr);
    const [yy, mm, dd] = s.date.split('-').map(Number);
    const totCol = colL(nc + 2);
    row.values = [new Date(Date.UTC(yy, mm - 1, dd)), ...usedAcc.map((id) => s.balances[id] ?? null), { formula: `SUM(B${rr}:${colL(nc + 1)}${rr})`, result: snapTotal(s) }, i ? { formula: `${totCol}${rr}-${totCol}${rr - 1}` } : null, s.note || ''];
    body(row, i, Array.from({ length: nc + 2 }, (_, k) => k + 2)); row.getCell(1).numFmt = 'dd/mm/yyyy'; row.getCell(1).alignment = { horizontal: 'center' };
    row.getCell(nc + 2).font = { ...font, bold: true };
  });
  ws4.views = [{ showGridLines: false, state: 'frozen', xSplit: 1, ySplit: 4 }];
  setup(ws4);

  // ---- 4b. Đối chiếu tài sản với thu chi theo tháng
  const wsR = wb.addWorksheet('Đối chiếu tháng', { views: [{ showGridLines: false }] });
  title(wsR, 'ĐỐI CHIẾU TÀI SẢN VỚI THU CHI THEO KỲ', sub + ' · Mỗi kỳ tính giữa hai lần chốt số dư (mỗi tháng lấy lần cập nhật cuối cùng)', 11);
  wsR.columns = [{ width: 12 }, { width: 23 }, { width: 16 }, { width: 16 }, { width: 16 }, { width: 15 }, { width: 15 }, { width: 15 }, { width: 16 }, { width: 16 }, { width: 13 }];
  const hR = wsR.getRow(4);
  hR.values = ['Tháng chốt', 'Kỳ (ngày chốt số dư)', 'Tài sản đầu kỳ', 'Tài sản cuối kỳ', 'Tài sản tăng/giảm', 'Tổng thu', 'Tổng chi', 'Vay, cho vay, trả nợ', 'Lẽ ra thay đổi', 'Chênh lệch', 'Kết quả'];
  header(hR);
  monthlyRecon().forEach((x, i) => {
    const r = 5 + i, row = wsR.getRow(r);
    row.values = [ymLabel(x.ym).replace('Tháng ', ''), `${dmy(x.from)} → ${dmy(x.to)}`, x.start, x.end, { formula: `D${r}-C${r}`, result: x.assetDelta }, x.thu, x.chi, x.debt,
      { formula: `F${r}-G${r}+H${r}`, result: x.expected }, { formula: `E${r}-I${r}`, result: x.diff }, { formula: `IF(ABS(J${r})<${RECON_OK},"Khớp","Lệch")`, result: reconStatus(x).ok ? 'Khớp' : 'Lệch' }];
    body(row, i, [3, 4, 5, 6, 7, 8, 9, 10]);
    row.getCell(1).alignment = { horizontal: 'center' }; row.getCell(11).alignment = { horizontal: 'center' };
    row.getCell(11).font = { ...font, bold: true, color: { argb: reconStatus(x).ok ? GREEN : RED } };
    row.getCell(10).font = { ...font, bold: true };
  });
  wsR.views = [{ showGridLines: false, state: 'frozen', ySplit: 4 }];
  setup(wsR);

  // ---- 5. Sổ nợ
  const ws5 = wb.addWorksheet('Sổ nợ', { views: [{ showGridLines: false }] });
  title(ws5, 'SỔ VAY VÀ CHO VAY', sub, 9);
  ws5.columns = [{ width: 14 }, { width: 24 }, { width: 15 }, { width: 15 }, { width: 15 }, { width: 13 }, { width: 13 }, { width: 38 }, { width: 28 }];
  const debts = [...D.debts].sort((a, b) => (a.paid - b.paid) || b.date.localeCompare(a.date));
  const dt = debtTotals();
  [['Người khác đang nợ tôi', dt.lend, GREEN], ['Tôi đang nợ người khác', dt.borrow, RED]].forEach(([l, v, col], i) => {
    const row = ws5.getRow(4 + i); row.getCell(1).value = l; ws5.mergeCells(4 + i, 1, 4 + i, 2);
    row.getCell(3).value = v; row.getCell(3).numFmt = MONEY;
    row.getCell(1).font = { ...font, bold: true }; row.getCell(3).font = { ...font, bold: true, color: { argb: col } };
  });
  const h5 = ws5.getRow(7); h5.values = ['Loại', 'Người', 'Số tiền gốc', 'Đã trả', 'Còn lại', 'Ngày vay', 'Trạng thái', 'Các lần trả', 'Ghi chú']; header(h5);
  debts.forEach((d, i) => {
    const r = 8 + i, row = ws5.getRow(r); const [yy, mm, dd] = d.date.split('-').map(Number);
    const hist = [...(d.payments || [])].sort((a, b) => a.date.localeCompare(b.date)).map((p) => `${dmy(p.date).slice(0, 5)}: ${num(p.amount)}`).join('; ');
    row.values = [d.dir === 'lend' ? 'Tôi cho vay' : 'Tôi đi vay', d.person, d.amount, paidSum(d), d.paid ? 0 : { formula: `MAX(0,C${r}-D${r})`, result: remain(d) }, new Date(Date.UTC(yy, mm - 1, dd)), d.paid ? 'Đã trả' : paidSum(d) ? 'Đang trả' : 'Chưa trả', hist, d.note || ''];
    body(row, i, [3, 4, 5]); row.getCell(6).numFmt = 'dd/mm/yyyy';
    row.getCell(7).font = { ...font, bold: !d.paid, color: { argb: d.paid ? 'FF888888' : RED } };
    row.getCell(8).alignment = { wrapText: true, vertical: 'top' };
  });
  setup(ws5, false);

  const buf = await wb.xlsx.writeBuffer();
  const blob = new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
  await deliverFile(blob, `BaoCao_TaiChinh_${Y}.xlsx`);
}

/* ================= Gắn sự kiện ================= */
function bindCommon() {
  const q = $('#q');
  if (q) {
    q.addEventListener('input', () => { ui.q = q.value; const pos = q.selectionStart; render(); const nq = $('#q'); nq.focus(); nq.setSelectionRange(pos, pos); });
  }
  const hs = $('#hideSep');
  if (hs) hs.addEventListener('change', () => { D.settings.hideSep = hs.checked; save(); render(); });
  const rf = $('#restoreFile');
  if (rf) rf.addEventListener('change', () => { if (rf.files[0]) restoreFromFile(rf.files[0]); rf.value = ''; });
}

const ACTIONS = {
  add: () => openTx(),
  'edit-tx': (el) => openTx(el.dataset.id),
  month: (el) => { ui[el.dataset.k] = addMonths(ui[el.dataset.k], +el.dataset.d); render(); },
  year: (el) => { ui.year = String(+ui.year + +el.dataset.d); ui.repMonth = ui.year + ui.repMonth.slice(4); render(); },
  filter: (el) => { ui[el.dataset.k] = el.dataset.v; if (el.dataset.k === 'bookType') ui.bookGroup = ''; render(); },
  'rep-scope': (el) => { ui.repScope = el.dataset.v; render(); },
  'open-group': (el) => { if (el.dataset.id === '_other') return; ui.openGroup = ui.openGroup === el.dataset.id ? null : el.dataset.id; render(); },
  'cat-tx': (el) => openCatTx(el.dataset.id),
  'toggle-table': (el) => { const t = document.getElementById(el.dataset.id); t.classList.toggle('hidden'); el.textContent = t.classList.contains('hidden') ? 'Xem bảng số liệu' : 'Ẩn bảng số liệu'; },
  'toggle-paid': () => { ui.showPaid = !ui.showPaid; render(); },
  'new-snap': () => openSnap(),
  recon: (el) => openRecon(el.dataset.ym),
  'edit-snap': (el) => openSnap(el.dataset.id),
  'new-debt': () => openDebt(),
  'edit-debt': (el) => openDebt(el.dataset.id),
  'cat-list': (el) => openCatList(el.dataset.type),
  'acc-list': () => openAccList(),
  kids: () => openKids(),
  backup: () => backup(),
  'auto-file': () => backupAutoFile(),
  snooze: () => { D.settings.snoozeUntil = Date.now() + 864e5; save(); render(); toast('Sẽ nhắc lại vào ngày mai'); },
  'restore-auto': () => { try { restorePayload(JSON.parse(localStorage.getItem(AUTO_KEY))); } catch (e) { alert('Không đọc được bản sao lưu tự động.'); } },
  restore: () => $('#restoreFile').click(),
  'export-xlsx': () => openExport(),
  'clear-sample': () => {
    if (!confirm('Xoá toàn bộ dữ liệu mẫu? Các khoản anh tự ghi vẫn được giữ.')) return;
    D.tx = D.tx.filter((t) => !t.sample); D.snapshots = D.snapshots.filter((s) => !s.sample); D.debts = D.debts.filter((d) => !d.sample);
    save(); render(); toast('Đã xoá dữ liệu mẫu');
  },
  wipe: () => {
    if (!confirm('Xoá TOÀN BỘ dữ liệu trên máy này? Không thể hoàn tác nếu anh chưa sao lưu.')) return;
    if (!confirm('Anh chắc chắn chứ? Bấm OK để xoá hết.')) return;
    D = defaultData(); save(); render(); toast('Đã xoá toàn bộ dữ liệu');
  },
};

document.addEventListener('click', (e) => {
  const tip = e.target.closest('[data-tip]');
  $$('.tooltip').forEach((t) => t.remove());
  if (tip) {
    const chart = tip.closest('.chart'); const cr = chart.getBoundingClientRect(); const r = tip.getBoundingClientRect();
    const t = document.createElement('div'); t.className = 'tooltip';
    t.innerHTML = esc(tip.dataset.tip).replace(/\n/g, '<br>');
    chart.appendChild(t);
    let x = r.left + r.width / 2 - cr.left;
    const w = t.offsetWidth; x = Math.max(w / 2, Math.min(cr.width - w / 2, x));
    t.style.left = x + 'px'; t.style.top = Math.max(0, r.top - cr.top + 4) + 'px';
    if (tip.closest('[data-act]') === null) return;
  }
  const tab = e.target.closest('[data-tab]');
  if (tab && !e.target.closest('.overlay')) { setTab(tab.dataset.tab); return; }
  const act = e.target.closest('[data-act]');
  if (act && ACTIONS[act.dataset.act]) ACTIONS[act.dataset.act](act);
});

/* ================= Khởi động ================= */
load();
autoBackupInternal();
render();
let hiddenAt = 0;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) hiddenAt = Date.now();
  else if (hiddenAt && Date.now() - hiddenAt > 36e5) { autoBackupInternal(); render(); }
});
if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
