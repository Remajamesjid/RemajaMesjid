let acara=[], ikutan=[], bulan, pilih=null, edit=null;
const el=(tag,teks,kelas)=>{const e=document.createElement(tag);if(teks)e.textContent=teks;if(kelas)e.className=kelas;return e;};
const info=(t,salah)=>{$("status").classList.toggle("salah",!!salah);$("status").textContent=t;};
const geser=(t,hari)=>new Date(Date.parse(t)+hari*864e5).toISOString().slice(0,10);
const padaTanggal=(r,t)=>r.tanggal===t||(r.mingguan&&t>=r.tanggal&&(Date.parse(t)-Date.parse(r.tanggal))%(7*864e5)===0);
const panjang=t=>new Date(t).toLocaleDateString("id-ID",{weekday:"long",day:"numeric",month:"long",year:"numeric",timeZone:"UTC"});
const tautan=async(bucket,jalur)=>jalur?(await db.storage.from(bucket).createSignedUrl(jalur,3600)).data?.signedUrl:null;

async function muat(){
const a=await cek(db.from("posts").select("*").eq("jenis","kegiatan"));
const b=await cek(db.rpc("peserta"));
if(!a||!b)return;
acara=a;ikutan=Array.isArray(b)?b:[];
kalender();daftar();hitung();
}
function kalender(){
const [th,bl]=bulan.split("-").map(Number), awal=new Date(Date.UTC(th,bl-1,1));
$("namaBulan").textContent=awal.toLocaleDateString("id-ID",{month:"long",year:"numeric",timeZone:"UTC"});
const k=$("kalender");k.textContent="";
["Sen","Sel","Rab","Kam","Jum","Sab","Min"].forEach(h=>k.append(el("b",h)));
for(let i=0;i<(awal.getUTCDay()+6)%7;i++)k.append(el("span"));
const jumlah=new Date(Date.UTC(th,bl,0)).getUTCDate();
for(let i=1;i<=jumlah;i++){
const t=`${bulan}-${String(i).padStart(2,"0")}`, b=el("button",String(i));
b.type="button";
if(acara.some(r=>padaTanggal(r,t)))b.classList.add("ada");
if(t===hariIni())b.classList.add("hariini");
if(t===pilih)b.classList.add("dipilih");
b.onclick=()=>{pilih=pilih===t?null:t;kalender();daftar();};
k.append(b);
}
}
function hitung(){
const n=Date.now();
const dekat=acara.map(r=>{const t=jadwal(r);return t&&{r,t,w:Date.parse(`${t}T${r.jam||"23:59"}+07:00`)};})
.map(x=>x&&x.w<n&&x.r.mingguan?{...x,w:x.w+7*864e5}:x).filter(x=>x&&x.w>n).sort((a,b)=>a.w-b.w)[0];
if(!dekat){$("mundur").textContent="Belum ada kegiatan mendatang.";return;}
const s=Math.floor((dekat.w-n)/1000);
$("mundur").textContent=`${dekat.r.judul}\n${Math.floor(s/86400)} hari ${Math.floor(s/3600)%24} jam ${Math.floor(s/60)%60} menit ${s%60} detik lagi`;
}
function daftar(){
const isi=$("isi");isi.textContent="";
let list;
if(pilih)list=acara.filter(r=>padaTanggal(r,pilih)).map(r=>({r,t:pilih}));
else list=acara.map(r=>({r,t:jadwal(r)})).sort((a,b)=>{
const la=a.t<hariIni(), lb=b.t<hariIni();
return la-lb||(la?-1:1)*(a.t+(a.r.jam||"")).localeCompare(b.t+(b.r.jam||""));
});
if(!list.length)isi.append(el("section",pilih?"Tidak ada kegiatan di tanggal ini.":"Belum ada kegiatan.","kartu"));
list.forEach(x=>isi.append(kartu(x.r,x.t)));
}
function kartu(r,t){
const d=el("section","","kartu acara"), lewat=t<hariIni();
if(r.foto){const g=el("img");g.alt="Poster "+r.judul;d.append(g);tautan("poster",r.foto).then(u=>u&&(g.src=u));}
d.append(el("h2",r.judul+(lewat?" (sudah lewat)":"")));
d.append(el("div",[`🗓 ${panjang(t)}${r.jam?", "+r.jam.slice(0,5)+" WIB":""}${r.mingguan?" (rutin mingguan)":""}`,
r.tempat&&"📍 "+r.tempat,r.pj&&"👤 Penanggung jawab: "+r.pj,r.isi].filter(Boolean).join("\n"),"rinci"));
const hadir=ikutan.filter(i=>i.post_id===r.id&&i.tanggal===t), sayaIkut=hadir.some(i=>i.user_id===saya.id);
const det=el("details"), daftarNama=el("div");
det.append(el("summary",`${hadir.length} orang ikut`),daftarNama);
hadir.forEach(i=>{
const b=el("div","","orang"), g=el("img");g.alt="";g.src="logo.jpg";
tautan("foto",i.foto).then(u=>u&&(g.src=u));
b.append(g,el("span",i.nama));daftarNama.append(b);
});
d.append(det);
if(!lewat)tombol(d,sayaIkut?"Batal ikut":"Ikut",async e=>{
e.target.disabled=true;
const q=sayaIkut?db.from("ikut").delete().eq("post_id",r.id).eq("tanggal",t).eq("user_id",saya.id)
:db.from("ikut").insert({post_id:r.id,tanggal:t});
if(await cek(q))await muat();else e.target.disabled=false;
});
if(admin){
tombol(d,"Edit",()=>isiForm(r));
tombol(d,"Hapus",async e=>{
if(e.target.textContent==="Hapus"){e.target.textContent="Ketuk lagi untuk hapus";return;}
if(await cek(db.from("posts").delete().eq("id",r.id))){if(r.foto)await db.storage.from("poster").remove([r.foto]);await muat();}
});
}
return d;
}
const kolom={kJudul:"judul",kIsi:"isi",kTanggal:"tanggal",kJam:"jam",kTempat:"tempat",kPj:"pj"};
function isiForm(r){
edit=r;
for(const [id,k] of Object.entries(kolom))$(id).value=r?r[k]||"":"";
$("kMingguan").checked=!!(r&&r.mingguan);$("kFoto").value="";
$("judulForm").textContent=r?"Edit kegiatan":"Tambah kegiatan";
$("batalEdit").hidden=!r;
if(r)$("formKeg").scrollIntoView({block:"start"});
}
function kecilkanPoster(file){
return new Promise((ok,gagal)=>{
const img=new Image(), url=URL.createObjectURL(file);
img.onload=()=>{
const s=Math.min(1,1000/Math.max(img.width,img.height)), c=document.createElement("canvas");
c.width=img.width*s;c.height=img.height*s;
c.getContext("2d").drawImage(img,0,0,c.width,c.height);
URL.revokeObjectURL(url);c.toBlob(b=>b?ok(b):gagal(),"image/jpeg",.8);
};
img.onerror=gagal;img.src=url;
});
}
function mulaiKegiatan(){
bulan=hariIni().slice(0,7);
const pindahBulan=n=>{bulan=geser(bulan+"-15",n*30).slice(0,7);pilih=null;kalender();daftar();};
$("mundurBulan").onclick=()=>pindahBulan(-1);$("majuBulan").onclick=()=>pindahBulan(1);
$("formKeg").hidden=!admin;
$("batalEdit").onclick=()=>isiForm(null);
saatKirim("formKeg",async()=>{
const data={jenis:"kegiatan",mingguan:$("kMingguan").checked};
for(const [id,k] of Object.entries(kolom))data[k]=$(id).value.trim()||null;
const file=$("kFoto").files[0], lama=edit&&edit.foto;
if(file){
try{
data.foto=Date.now()+".jpg";
const {error}=await db.storage.from("poster").upload(data.foto,await kecilkanPoster(file),{contentType:"image/jpeg"});
if(error)throw error;
}catch{return info("Poster gagal diunggah. Coba gambar lain.",true);}
}
if(await cek(edit?db.from("posts").update(data).eq("id",edit.id):db.from("posts").insert(data))){
if(file&&lama)await db.storage.from("poster").remove([lama]);
isiForm(null);await muat();info("Kegiatan disimpan.");
}
});
muat();setInterval(hitung,1000);
}
