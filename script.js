// TEMPEL URL Web App Google Apps Script di sini (berakhiran /exec)
const API_URL = 'https://script.google.com/macros/s/AKfycbzOVyC_sumf8XeOKosvfEiDXGkllOBFlZ4cGFzSGZHLx4w05CUK1PTnBty0fQ5qpJzr/exec';

const ANAK = [
  { nama: 'Nevandra', ibu: 'Ibu Dessy', unit: 'Unit Keuangan' },
  { nama: 'Arrazka', ibu: 'Ibu Annis', unit: 'Unit Sosgama' },
  { nama: 'Aghla', ibu: 'Ibu Aida', unit: 'Unit Guru TK' },
  { nama: 'Bayi', ibu: 'Ibu R', unit: 'Unit Guru SD' }
];
const STATUS = ['Hadir', 'Izin', 'Sakit', 'Tidak Hadir'];
const $ = s => document.querySelector(s);
const rupiah = n => 'Rp' + Number(n).toLocaleString('id-ID');
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
let data = [], loaded = false;

function hitung(jam) {
  const [h, m] = jam.split(':').map(Number), t = h * 60 + m;
  const biaya = t <= 16 * 60 + 14 ? 0 : t <= 16 * 60 + 44 ? 12500 : t <= 17 * 60 + 14 ? 25000 : 37500;
  return { kategori: biaya ? 'Lembur' : 'Tidak lembur', biaya };
}
const tulisJam = j => j ? j.replace(':', '.') : '-';
const tgl = t => t.split('-').reverse().join('/');
const kotak = i => $(`.anak[data-i="${i}"]`);
const pilihan = i => kotak(i).querySelector('input[type=radio]:checked')?.value;

function preview() {
  ANAK.forEach((a, i) => {
    const k = kotak(i), st = pilihan(i), jam = k.querySelector('[type=time]').value;
    k.querySelector('.jamBox').hidden = st !== 'Hadir';
    k.querySelector('output').textContent = !st ? 'Belum diisi'
      : st !== 'Hadir' ? 'Lemburan: Rp0'
      : !jam ? 'Isi jam pulang'
      : `Pulang ${tulisJam(jam)} · ${rupiah(hitung(jam).biaya)}`;
    const lama = data.find(d => d.nama === a.nama && d.tanggal === $('#tanggal').value);
    k.querySelector('.tersimpan').textContent = lama
      ? `✓ Sudah disimpan: ${lama.status}${lama.jam ? ' ' + tulisJam(lama.jam) : ''}` : '';
  });
}
function kosongkan(i) {
  kotak(i).querySelectorAll('input, textarea').forEach(el => el.type === 'radio' ? el.checked = false : el.value = '');
}

function toast(pesan) {
  const t = $('#toast');
  t.textContent = pesan;
  t.classList.add('show');
  clearTimeout(t.timer);
  t.timer = setTimeout(() => t.classList.remove('show'), 4000);
}
function info(pesan) { $('#info').textContent = pesan; $('#info').hidden = !pesan; }

async function api(body) {
  if (!API_URL) throw new Error('URL Web App belum diisi di script.js');
  const ctrl = new AbortController(), timer = setTimeout(() => ctrl.abort(), 25000);
  try {
    // Sengaja tanpa header Content-Type agar tidak diblokir CORS oleh Apps Script
    const res = await fetch(API_URL, body ? { method: 'POST', body: JSON.stringify(body), signal: ctrl.signal } : { signal: ctrl.signal });
    const json = await res.json();
    if (!json.ok) throw new Error(json.error || 'Server menolak');
    return json;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('Waktu habis, cek internet');
    throw e;
  } finally { clearTimeout(timer); }
}

async function muat() {
  info('Memuat data...');
  $('#muat').disabled = true;
  try {
    data = (await api()).data;
    loaded = true;
    info('');
    render();
  } catch (e) {
    info('Gagal memuat data: ' + e.message + '. Tekan "Muat ulang data".');
  }
  $('#muat').disabled = false;
}

const kartu = (judul, baris, extra = '') => `<article class="card"><h3>${esc(judul)}</h3><dl>${baris.map(([a, b]) => `<dt>${a}</dt><dd>${esc(b)}</dd>`).join('')}</dl>${extra}</article>`;

function render() {
  const urut = [...data].sort((a, b) => b.tanggal.localeCompare(a.tanggal) || b.waktu.localeCompare(a.waktu));
  $('#daftar').innerHTML = urut.map(d => kartu(d.nama, [
    ['Ibu', d.ibu], ['Unit', d.unit], ['Tanggal', tgl(d.tanggal)], ['Status', d.status],
    ['Jam pulang', tulisJam(d.jam)], ['Biaya', rupiah(d.biaya)], ['Alasan', d.alasan || '-']
  ], `<button type="button" class="ghost" data-id="${esc(d.waktu)}">Hapus</button>`)).join('') || '<p>Belum ada data.</p>';
  rekap();
  preview();
}

function rekap() {
  if (!loaded) return;
  const bulan = data.filter(d => d.tanggal.startsWith($('#bulan').value)).sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  let total = 0;
  $('#rekap').innerHTML = ANAK.map(a => {
    const hadir = bulan.filter(d => d.nama === a.nama && d.status === 'Hadir');
    const lembur = hadir.filter(d => d.jam && hitung(d.jam).biaya > 0);
    const biaya = lembur.reduce((x, d) => x + hitung(d.jam).biaya, 0);
    total += biaya;
    const rincian = lembur.map(d => `<li><b>${tgl(d.tanggal)} · pulang ${esc(tulisJam(d.jam))} · ${rupiah(hitung(d.jam).biaya)}</b><br>Alasan: ${esc(d.alasan || '-')}</li>`).join('');
    return kartu(`${a.nama} (${a.ibu})`, [['Jumlah hadir', hadir.length + ' hari'], ['Total lemburan', rupiah(biaya)]],
      rincian ? `<ul>${rincian}</ul>` : '<p>Tidak ada lemburan.</p>');
  }).join('') + `<p class="total">Total semua anak: ${rupiah(total)}</p>`;
}

$('#kotak').innerHTML = ANAK.map((a, i) => `<div class="card anak" data-i="${i}">
  <h3>${a.nama}</h3><p>${a.ibu} · ${a.unit}</p><p class="tersimpan"></p>
  <fieldset><legend>Status</legend>${STATUS.map(st => `<label><input type="radio" name="s${i}" value="${st}"><span>${st}</span></label>`).join('')}</fieldset>
  <label class="jamBox">Jam Pulang<input type="time"></label>
  <label>Alasan Lembur<textarea rows="2" placeholder="Contoh: Rapat, kegiatan unit"></textarea></label>
  <output></output>
  <button type="button" class="ghost batal" data-i="${i}">Kosongkan</button>
</div>`).join('');
$('#kotak').onclick = e => {
  const b = e.target.closest('.batal');
  if (b) { kosongkan(b.dataset.i); preview(); }
};
const now = new Date();
const today = new Date(now - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
$('#tanggal').value = today;
$('#bulan').value = today.slice(0, 7);
$('#form').addEventListener('input', preview);
$('#bulan').addEventListener('input', rekap);
preview();

$('#form').onsubmit = async e => {
  e.preventDefault();
  if (!loaded) return toast('Data belum termuat. Tekan "Muat ulang data" dulu.');
  const tanggal = $('#tanggal').value;
  const isi = ANAK.map((a, i) => ({ a, i, st: pilihan(i), jam: kotak(i).querySelector('[type=time]').value, alasan: kotak(i).querySelector('textarea').value.trim() })).filter(x => x.st);
  if (!isi.length) return toast('Pilih status minimal satu anak');
  const tanpaJam = isi.find(x => x.st === 'Hadir' && !x.jam);
  if (tanpaJam) return toast(`Isi jam pulang ${tanpaJam.a.nama}`);
  const ganti = isi.filter(x => data.some(d => d.nama === x.a.nama && d.tanggal === tanggal)).map(x => x.a.nama);
  if (ganti.length && !confirm(`${ganti.join(', ')} sudah diabsen di tanggal ini. Ganti data lama?`)) return;
  const btn = $('#simpan');
  btn.disabled = $('#tanggal').disabled = true;
  let berhasil = 0;
  try {
    for (const { a, i, st, jam, alasan } of isi) {
      btn.textContent = `Menyimpan ${a.nama}...`;
      const j = st === 'Hadir' ? jam : '';
      const row = { tanggal, ...a, status: st, jam: j, ...(j ? hitung(j) : { kategori: '-', biaya: 0 }), alasan, waktu: new Date().toISOString() };
      await api({ action: 'save', row });
      data = data.filter(d => !(d.nama === a.nama && d.tanggal === tanggal)).concat(row);
      kosongkan(i);
      berhasil++;
    }
    toast('Absen tersimpan');
  } catch (err) {
    toast(`GAGAL: ${berhasil} dari ${isi.length} tersimpan. ${err.message}. Coba simpan lagi.`);
  }
  render();
  btn.disabled = $('#tanggal').disabled = false;
  btn.textContent = 'Simpan Absen';
};

$('#daftar').onclick = async e => {
  const btn = e.target.closest('button[data-id]');
  if (!btn || !confirm('Hapus data absen ini?')) return;
  btn.disabled = true;
  btn.textContent = 'Menghapus...';
  try {
    await api({ action: 'delete', waktu: btn.dataset.id });
    data = data.filter(d => d.waktu !== btn.dataset.id);
    render();
    toast('Data dihapus');
  } catch (err) {
    btn.disabled = false;
    btn.textContent = 'Hapus';
    toast('Gagal menghapus: ' + err.message);
  }
};

const menu = $('#menu'), menuBtn = $('#menuBtn');
menuBtn.onclick = () => menuBtn.setAttribute('aria-expanded', !(menu.hidden = !menu.hidden));
document.addEventListener('click', e => {
  if (!menuBtn.contains(e.target)) { menu.hidden = true; menuBtn.setAttribute('aria-expanded', false); }
});
addEventListener('scroll', () => $('#top').hidden = scrollY < 300, { passive: true });
$('#top').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });
$('#muat').onclick = muat;
muat();
