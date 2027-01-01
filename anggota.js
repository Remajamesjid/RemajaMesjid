const ROLE=["anggota","bendahara","sekretaris","ketua","admin"];
let orang=[], foto={};
const buat=(tag,teks,kelas)=>{const e=document.createElement(tag);if(teks)e.textContent=teks;if(kelas)e.className=kelas;return e;};
const umur=t=>{const a=hariIni(), n=a.slice(0,4)-t.slice(0,4);return a.slice(5)<t.slice(5)?n-1:n;};
const besar=t=>t[0].toUpperCase()+t.slice(1);

function gambar(){
const cari=$("cari").value.trim().toLowerCase(), r=$("fRole").value, v=$("fDivisi").value;
const list=orang.filter(o=>(o.nama+" "+o.no_hp).toLowerCase().includes(cari)&&(!r||o.role===r)&&(!v||o.divisi===v));
$("daftar").textContent="";
if(!list.length)$("daftar").append(buat("section","Tidak ditemukan.","kartu"));
list.forEach(o=>$("daftar").append(kartu(o)));
}
function kartu(o){
const d=buat("details","","kartu"), s=buat("summary","","orang"), g=buat("img");
g.alt="";g.src=foto[o.foto]||"logo.jpg";
s.append(g,buat("b",o.nama),buat("span",besar(o.role),"lencana"));
d.append(s);
const rinci=[`No. HP: ${o.no_hp}`];
if(o.username)rinci.push(`Username: ${o.username}`,`Email: ${o.email||"-"}`,`Tanggal lahir: ${tgl(o.tanggal_lahir)} (${umur(o.tanggal_lahir)} tahun)`,
`Jabatan: ${o.jabatan||"-"}`,`Divisi: ${o.divisi||"-"}`,`Bulan ini: hadir ${o.hadir}, izin ${o.izin}, sakit ${o.sakit}`);
d.append(buat("div",rinci.join("\n"),"rinci"));
const a=buat("a","WhatsApp","aksi tautan");
a.href="https://wa.me/"+o.no_hp.replace(/\D/g,"");a.target="_blank";a.rel="noopener";d.append(a);
if(saya.role!=="admin"||o.id===saya.id)return d;
const pilih=buat("select");
pilih.setAttribute("aria-label","Role "+o.nama);
ROLE.forEach(x=>pilih.append(new Option("Role: "+besar(x),x,false,x===o.role)));
pilih.onchange=async()=>{
if(await cek(db.from("profiles").update({role:pilih.value}).eq("id",o.id))){await muat();$("status").textContent="Role "+o.nama+" disimpan.";}
};
d.append(pilih);
let yakin=0;
tombol(d,"Hapus akun",async e=>{
const b=e.target;
if(yakin<2){yakin++;b.textContent=yakin===1?"Yakin? Ketuk lagi":"Hapus permanen "+o.nama+"? Ketuk sekali lagi";return;}
b.disabled=true;
if(o.foto)await db.storage.from("foto").remove([o.foto]);
if(await cek(db.rpc("hapus_anggota",{target:o.id}))){await muat();$("status").textContent="Akun dihapus.";}
});
return d;
}
function unduh(){
const baris=[["Nama","Role","No. HP","Username","Email","Tanggal lahir","Jabatan","Divisi","Hadir","Izin","Sakit"],
...orang.map(o=>[o.nama,o.role,o.no_hp,o.username,o.email||"",o.tanggal_lahir,o.jabatan||"",o.divisi||"",o.hadir,o.izin,o.sakit])];
const buku=XLSX.utils.book_new();
XLSX.utils.book_append_sheet(buku,XLSX.utils.aoa_to_sheet(baris),"Anggota");
XLSX.writeFile(buku,`data-anggota-${hariIni()}.xlsx`);
}
async function muat(){
const data=await cek(db.rpc("data_anggota"));
if(!data)return;
orang=Array.isArray(data)?data:[];
const jalur=orang.map(o=>o.foto).filter(Boolean);
if(jalur.length){
const {data:url}=await db.storage.from("foto").createSignedUrls(jalur,3600);
(url||[]).forEach(u=>{if(u.signedUrl)foto[u.path]=u.signedUrl;});
}
$("total").textContent=orang.length;
$("jAdmin").textContent=orang.filter(o=>o.role==="admin").length;
$("jPengurus").textContent=orang.filter(o=>["ketua","sekretaris","bendahara"].includes(o.role)).length;
const lama=$("fDivisi").value;
$("fDivisi").textContent="";
$("fDivisi").append(new Option("Semua divisi",""),...[...new Set(orang.map(o=>o.divisi).filter(Boolean))].map(v=>new Option(v,v)));
$("fDivisi").value=lama;
gambar();
}
function mulaiAnggota(){
const penuh=saya.role!=="bendahara";
$("unduh").hidden=$("fDivisi").hidden=!penuh;
$("cari").oninput=$("fRole").onchange=$("fDivisi").onchange=gambar;
$("unduh").onclick=()=>window.XLSX?unduh():$("status").textContent="Gagal memuat pembuat Excel. Periksa internet.";
muat();
}
