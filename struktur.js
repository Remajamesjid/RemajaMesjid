const JABATAN=["Pembina","Ketua","Wakil Ketua","Sekretaris","Bendahara","Koordinator Divisi","Anggota Divisi"];
const DIVISI=["Dakwah & Ibadah","Pendidikan","Humas","Sosial","Seni & Olahraga","Perlengkapan"];
let orang=[], foto={};
const buat=(tag,teks,kelas)=>{const e=document.createElement(tag);if(teks)e.textContent=teks;if(kelas)e.className=kelas;return e;};
const opsi=(id,daftar,kosong)=>{$(id).textContent="";$(id).append(new Option(kosong,""),...daftar.map(v=>new Option(v,v)));};
const semuaDivisi=()=>[...new Set([...DIVISI,...orang.filter(o=>o.divisi).map(o=>o.divisi)])];

function kartu(o){
const d=buat("div","","pengurus"), g=buat("img"), wadah=buat("div");
g.alt="";g.src=foto[o.foto]||"logo.jpg";
wadah.append(buat("b",o.nama),buat("span",o.jabatan||"Anggota"));
if(o.divisi)wadah.append(buat("small",o.divisi));
d.append(g,wadah);
const aksi=buat("div","","aksi-kartu");
if(o.no_hp&&o.id!==saya.id){
const a=buat("a","WhatsApp","aksi wa");
a.href="https://wa.me/"+o.no_hp.replace(/\D/g,"");a.target="_blank";a.rel="noopener";aksi.append(a);
}
if(admin)tombol(aksi,"Atur",()=>{
$("sOrang").value=o.id;isiPilihan();$("formAtur").scrollIntoView({block:"center"});
});
if(aksi.children.length)d.append(aksi);
return d;
}
// Satu kotak bagan; kalau belum ada orangnya tetap tampil "Belum diisi"
function kotak(judul,daftar){
const d=buat("div","","kotak"+(daftar.length?"":" kosong"));
d.append(buat("h3",judul));
if(!daftar.length)d.append(buat("span","Belum diisi"));
daftar.forEach(o=>{
const k=kartu(o);
if(o.jabatan==="Koordinator Divisi")k.classList.add("koordinator");
d.append(k);
});
return d;
}
function cabang(isi,anak){
const li=buat("li");li.append(isi);
if(anak&&anak.length){const ul=buat("ul");ul.append(...anak);li.append(ul);}
return li;
}
function pohon(){
const j=n=>orang.filter(o=>o.jabatan===n);
const inti=["Pembina","Ketua","Wakil Ketua","Sekretaris","Bendahara"];
const sisa=orang.filter(o=>o.jabatan&&!inti.includes(o.jabatan));
const bawah=[cabang(kotak("Sekretaris",j("Sekretaris"))),cabang(kotak("Bendahara",j("Bendahara")))];
semuaDivisi().forEach(v=>bawah.push(cabang(kotak("Divisi "+v,sisa.filter(o=>o.divisi===v)
.sort((a,b)=>(b.jabatan==="Koordinator Divisi")-(a.jabatan==="Koordinator Divisi"))))));
const lain=sisa.filter(o=>!o.divisi);
if(lain.length)bawah.push(cabang(kotak("Pengurus lainnya",lain)));
let akar=cabang(kotak("Ketua",j("Ketua")),[cabang(kotak("Wakil Ketua",j("Wakil Ketua")),bawah)]);
if(j("Pembina").length)akar=cabang(kotak("Pembina",j("Pembina")),[akar]);
const gulung=buat("div","","pohon"), ul=buat("ul");
ul.append(akar);gulung.append(ul);
$("bagan").append(buat("div","Geser ke samping untuk melihat semua divisi ↔","kecil"),gulung);
gulung.scrollLeft=(gulung.scrollWidth-gulung.clientWidth)/2;
}
function gambar(){
const cari=$("cari").value.trim().toLowerCase(), saring=$("saring").value;
const list=orang.filter(o=>o.nama.toLowerCase().includes(cari)&&(!saring||o.divisi===saring));
$("bagan").textContent="";
const deret=daftar=>{const e=buat("div","","barisan");e.append(...daftar.map(kartu));return e;};
if(cari||saring){
$("bagan").append(list.length?deret(list):buat("section","Tidak ditemukan.","kartu"));
return;
}
pohon();
const anggota=orang.filter(o=>!o.jabatan);
if(anggota.length){
const d=buat("details","","kartu");
d.append(buat("summary",`Anggota (${anggota.length})`),deret(anggota));$("bagan").append(d);
}
}
// Isi pilihan mengikuti data orang yang dipilih, termasuk tulisan lama di luar daftar
function isiPilihan(){
const o=orang.find(x=>x.id===$("sOrang").value)||{};
opsi("sJabatan",[...new Set([...JABATAN,...(o.jabatan?[o.jabatan]:[])])],"Anggota biasa");
opsi("sDivisi",[...semuaDivisi(),"Lainnya"],"Tanpa divisi");
$("sJabatan").value=o.jabatan||"";$("sDivisi").value=o.divisi||"";
$("sLain").hidden=true;$("sLain").value="";
}
async function muat(){
const data=await cek(db.rpc("direktori"));
const org=await cek(db.from("organisasi").select("periode").single());
if(!data||!org)return;
orang=Array.isArray(data)?data:[];
$("periode").textContent=org.periode?"Periode "+org.periode:"";
$("sPeriode").value=org.periode||"";
const jalur=orang.map(o=>o.foto).filter(Boolean);
if(jalur.length){
const {data:url}=await db.storage.from("foto").createSignedUrls(jalur,3600);
(url||[]).forEach(u=>{if(u.signedUrl)foto[u.path]=u.signedUrl;});
}
const pilih=$("saring").value;
opsi("saring",semuaDivisi(),"Semua divisi");$("saring").value=pilih;
opsi("sOrang",[],"Pilih anggota");
$("sOrang").append(...orang.map(o=>new Option(o.nama,o.id)));
isiPilihan();gambar();
}
function mulaiStruktur(){
$("cari").oninput=$("saring").onchange=gambar;
$("formAtur").hidden=$("formPeriode").hidden=!admin;
$("sOrang").onchange=isiPilihan;
$("sDivisi").onchange=()=>$("sLain").hidden=$("sDivisi").value!=="Lainnya";
saatKirim("formAtur",async()=>{
const divisi=$("sDivisi").value==="Lainnya"?$("sLain").value:$("sDivisi").value;
if(await cek(db.rpc("atur_pengurus",{target:$("sOrang").value,jabatan_baru:$("sJabatan").value,divisi_baru:divisi}))){
await muat();$("status").textContent="Jabatan disimpan.";
}
});
saatKirim("formPeriode",async()=>{
if(await cek(db.from("organisasi").update({periode:$("sPeriode").value.trim()}).eq("id",1))){
await muat();$("status").textContent="Periode disimpan.";
}
});
muat();
}
