let saya, admin=false, aktif="informasi";
const tgl=t=>new Date(t).toLocaleDateString("id-ID",{dateStyle:"long"});

function tombol(induk,label,aksi){
const b=document.createElement("button");
b.type="button";b.className="aksi";b.textContent=label;b.onclick=aksi;
induk.append(b);
}
function baris(teks,label,aksi){
const d=document.createElement("div");
d.className="baris";
d.textContent=teks;
if(label)tombol(d,label,aksi);
$("isi").append(d);
return d;
}
const hariIni=()=>new Date().toLocaleDateString("en-CA",{timeZone:"Asia/Jakarta"});
// Kegiatan rutin digeser ke jadwal terdekat
function jadwal(r){
if(!r.tanggal||!r.mingguan||r.tanggal>=hariIni())return r.tanggal;
const minggu=7*864e5, awal=Date.parse(r.tanggal);
return new Date(awal+Math.ceil((Date.parse(hariIni())-awal)/minggu)*minggu).toISOString().slice(0,10);
}
function hapus(r,menu){
return async e=>{
const b=e.target;
if(b.textContent==="Hapus"){b.textContent="Ketuk lagi untuk hapus";return;}
if(await cek(db.from("posts").delete().eq("id",r.id)))buka(menu);
};
}
function tampilAgenda(data){
const ada=data.map(r=>({...r,kapan:jadwal(r)}));
const depan=ada.filter(r=>r.kapan&&r.kapan>=hariIni()).sort((x,y)=>(x.kapan+(x.jam||"")).localeCompare(y.kapan+(y.jam||"")));
const lewat=ada.filter(r=>!depan.includes(r));
let judulBulan="";
[...depan,...lewat].forEach(r=>{
const nama=depan.includes(r)?new Date(r.kapan).toLocaleDateString("id-ID",{month:"long",year:"numeric"}):"Sudah lewat";
if(nama!==judulBulan){judulBulan=nama;baris(nama).className="bulan";}
const hari=r.kapan?new Date(r.kapan).toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long"}):"Tanpa tanggal";
baris(`${r.judul}\n${hari}${r.jam?", pukul "+r.jam.slice(0,5):""}${r.mingguan?" (rutin mingguan)":""}\n${r.isi}`,admin?"Hapus":null,hapus(r,"kegiatan"));
});
}
function tampilStruktur(data){
data.forEach(r=>{
const d=baris(`${r.nama}\n${r.jabatan||"Anggota"}${r.divisi?" • Divisi "+r.divisi:""}${r.no_hp?"\n"+r.no_hp:""}`);
if(!admin)return;
tombol(d,"Atur jabatan",e=>{
e.target.hidden=true;
const [j,v]=[["Jabatan, misal Ketua",r.jabatan],["Divisi, misal Dakwah",r.divisi]].map(([p,n])=>{
const i=document.createElement("input");i.placeholder=p;i.value=n||"";d.append(i);return i;
});
tombol(d,"Simpan",async()=>{
if(await cek(db.rpc("atur_pengurus",{target:r.id,jabatan_baru:j.value,divisi_baru:v.value})))buka("struktur");
});
});
});
}
async function cek(permintaan){
const {data,error}=await permintaan;
if(error){$("status").classList.add("salah");navigator.vibrate&&navigator.vibrate([200,100,200]);$("status").textContent=error.code==="23505"?"Kamu sudah absen hari ini.":"Gagal: "+error.message;return null;}
return data||true;
}
async function buka(menu){
aktif=menu;
$("status").textContent="";
$("isi").textContent="";
$("formPost")&&($("formPost").hidden=!(admin&&(menu==="informasi"||menu==="kegiatan")),
$("pTanggal").hidden=$("opsiAgenda").hidden=menu!=="kegiatan",$("pTanggal").required=menu==="kegiatan");
if(menu==="profil"){
baris(`Nama: ${saya.nama}\nUsername: ${saya.username}\nNo. HP: ${saya.no_hp}\nEmail: ${saya.email||"-"}\nTanggal lahir: ${tgl(saya.tanggal_lahir)}\nJabatan: ${saya.role}`);
return;
}
let q;
if(menu==="anggota")q=db.from("profiles").select("id,nama,no_hp,role").order("nama");
else if(menu==="struktur")q=db.rpc("direktori");
else q=db.from("posts").select("*").eq("jenis",menu).order("pin",{ascending:false}).order("dibuat",{ascending:false});
const data=await cek(q);
if(!data||aktif!==menu)return;
$("isi").textContent="";
if(!data.length)baris("Belum ada data.");
if(menu==="kegiatan")return tampilAgenda(data);
if(menu==="struktur")return tampilStruktur(data);
data.forEach(r=>{
if(menu==="anggota"){
const jadi=r.role==="admin"?"anggota":"admin";
baris(`${r.nama} (${r.role})\n${r.no_hp}`,r.id===saya.id?null:"Jadikan "+jadi,async()=>{
if(await cek(db.from("profiles").update({role:jadi}).eq("id",r.id)))buka(menu);
});
}else{
const d=baris(`${r.pin?"📌 Disematkan\n":""}${r.judul}\n${r.isi}`,admin?"Hapus":null,hapus(r,menu));
if(admin)tombol(d,r.pin?"Lepas pin":"Sematkan",async()=>{
if(await cek(db.from("posts").update({pin:!r.pin}).eq("id",r.id)))buka(menu);
});
}
});
}
if($("formPost"))saatKirim("formPost",async()=>{
const ok=await cek(db.from("posts").insert({jenis:aktif,judul:$("pJudul").value,isi:$("pIsi").value,
tanggal:aktif==="kegiatan"&&$("pTanggal").value||null,
jam:aktif==="kegiatan"&&$("pJam").value||null,
mingguan:aktif==="kegiatan"&&$("pMingguan").checked}));
if(ok){$("formPost").reset();buka(aktif);}
});
// Simpan kode QR dari link, supaya tidak hilang kalau harus login dulu
const kodeUrl=new URLSearchParams(location.search).get("kode");
if(kodeUrl){sessionStorage.setItem("kode",kodeUrl);history.replaceState(null,"",location.pathname);}
(async()=>{
const {data:{user}}=await db.auth.getUser();
if(!user){location.replace("index.html");return;}
const {data}=await db.from("profiles").select("*").eq("id",user.id).single();
if(!data){$("status").textContent="Profil tidak ditemukan.";return;}
// "admin" di halaman berarti boleh mengelola: admin, ketua, sekretaris
saya=data;admin=["admin","ketua","sekretaris"].includes(data.role);
const lihatAnggota=admin||data.role==="bendahara";
const menu=document.body.dataset.menu;
if(menu==="dashboard"&&sessionStorage.getItem("kode"))return location.replace("absensi.html");
if(menu==="dashboard"){
$("memberName").textContent=`${data.nama} (${data.role})`;
document.querySelector('[href="anggota.html"]').hidden=!lihatAnggota;
jalankanInfo();
}else if(menu==="absensi")mulaiAbsen();
else if(menu==="profil")mulaiProfil();
else if(menu==="kegiatan")mulaiKegiatan();
else if(menu==="struktur")mulaiStruktur();
else if(menu==="anggota"){if(!lihatAnggota)return location.replace("dashboard.html");mulaiAnggota();}
else{buka(menu);}
})();

// Semua informasi berjalan dari kiri ke kanan di dasbor; diketuk membuka halaman Informasi
async function jalankanInfo(){
const data=await cek(db.from("posts").select("judul,isi,pin").eq("jenis","informasi").order("pin",{ascending:false}).order("dibuat",{ascending:false}));
if(!data||!data.length)return;
const kotak=document.createElement("a"), teks=document.createElement("span");
kotak.href="informasi.html";kotak.className="berjalan";
teks.textContent=data.map(r=>`${r.pin?"📌":"📢"} ${r.judul}: ${r.isi.replace(/\s+/g," ")}`).join("     •     ");
kotak.append(teks);
document.querySelector(".menu-grid").before(kotak);
const dari=-teks.offsetWidth, ke=kotak.clientWidth;
teks.animate([{transform:`translateX(${dari}px)`},{transform:`translateX(${ke}px)`}],
{duration:(ke-dari)/60*1000,iterations:Infinity});
}
