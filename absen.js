let atur, pemindai, sudah=false, tglCek;
let peta, titikMasjid, lingkar, titikSaya, posSaya, pantau;
const WIB={timeZone:"Asia/Jakarta"};
// Notif di atas layar; kalau salah, warnanya merah dan HP bergetar
const pesan=(t,salah)=>{
$("status").classList.toggle("salah",!!salah);$("status").textContent=t;
if(salah&&navigator.vibrate)navigator.vibrate([200,100,200]);
};
const jamWib=t=>new Date(t).toLocaleTimeString("id-ID",{...WIB,hour:"2-digit",minute:"2-digit"});

function detak(){
const n=new Date();
$("jam").textContent=n.toLocaleTimeString("id-ID",WIB);
$("tanggal").textContent=n.toLocaleDateString("id-ID",{...WIB,dateStyle:"full"});
if(tglCek&&tglCek!==hariIni())cekSudah();
if(!atur)return;
const j=n.toLocaleTimeString("en-GB",WIB).slice(0,5), buka=atur.jam_buka.slice(0,5), tutup=atur.jam_tutup.slice(0,5);
const terbuka=atur.mode==="buka"||(atur.mode==="otomatis"&&j>=buka&&j<=tutup);
$("keadaan").textContent=(terbuka?"🟢 Absen dibuka":"🔴 Absen ditutup")+(atur.mode==="otomatis"?` (jam ${buka}–${tutup} WIB)`:"");
}
const posisi=()=>new Promise(r=>navigator.geolocation?navigator.geolocation.getCurrentPosition(p=>r(p.coords),()=>r(null),{enableHighAccuracy:true,timeout:10000,maximumAge:0}):r(null));

async function muatAtur(){
const data=await cek(db.from("absen_atur").select("*").single());
if(data){atur=data;detak();gambarPeta();}
}
async function absen(status,kode){
pesan("Memproses...");
const lokasi=status==="hadir"&&atur&&atur.lat!==null?await posisi():null;
const {error}=await db.rpc("absen",{p_status:status,p_alasan:$("alasan").value||null,
p_lat:lokasi?lokasi.latitude:null,p_lng:lokasi?lokasi.longitude:null,p_kode:kode||null});
if(error){
await cekSudah();
pesan(sudah?"":error.message,!sudah);
return;
}
kunci(true);pesan("");
await muatRiwayat();
}
// Setelah absen, kartu hanya berisi ucapan terima kasih
function kunci(ya){
sudah=ya;
$("sudah").hidden=!ya;$("formAbsen").hidden=ya;$("keadaan").hidden=ya;
$("kartuAbsen").hidden=false;
if(ya)stopKamera();
aturPeta();
}
async function cekSudah(){
tglCek=hariIni();
const data=await cek(db.from("absensi").select("tanggal,profiles(id)").eq("tanggal",tglCek));
const ada=Array.isArray(data)&&data.some(r=>r.profiles?r.profiles.id===saya.id:!admin);
kunci(ada);
}

// Peta satelit titik absen
function jarakMeter(a,b){return Math.round(L.latLng(a).distanceTo(b));}
function aturPeta(){
const tampil=admin||!sudah;
$("kartuLokasi").hidden=!tampil;
if(!tampil){
if(pantau!==undefined){navigator.geolocation.clearWatch(pantau);pantau=undefined;}
return;
}
if(!window.L){$("jarak").textContent="Peta gagal dimuat. Periksa internet.";return;}
if(!peta){
peta=L.map("peta").setView([4.14,96.13],12);
L.tileLayer("https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
{maxZoom:19,attribution:"Citra &copy; Esri, Maxar, Earthstar Geographics"}).addTo(peta);
if(admin)peta.on("click",e=>{
$("lat").value=e.latlng.lat.toFixed(6);$("lng").value=e.latlng.lng.toFixed(6);
tandai([e.latlng.lat,e.latlng.lng],+$("radius").value||50);
pesan("Titik dipilih. Tekan Simpan.");
});
setTimeout(()=>peta.invalidateSize(),2200);
gambarPeta();
}
peta.invalidateSize();
if(pantau===undefined&&navigator.geolocation)pantau=navigator.geolocation.watchPosition(p=>{
posSaya=[p.coords.latitude,p.coords.longitude];
if(titikSaya)titikSaya.setLatLng(posSaya);
else titikSaya=L.circleMarker(posSaya,{radius:8,color:"#fff",weight:3,fillColor:"#1a73e8",fillOpacity:1}).addTo(peta).bindTooltip("Posisi Anda");
tulisJarak();
},()=>{},{enableHighAccuracy:true});
}
function tandai(titik,radius){
if(titikMasjid){titikMasjid.setLatLng(titik);lingkar.setLatLng(titik).setRadius(radius);return;}
lingkar=L.circle(titik,{radius,color:"#d6a52e",weight:3,fillOpacity:.2,interactive:false}).addTo(peta);
titikMasjid=L.circleMarker(titik,{radius:9,color:"#fff",weight:3,fillColor:"#d93025",fillOpacity:1}).addTo(peta)
.bindTooltip("Absen di sini",{permanent:true,direction:"top",offset:[0,-8]});
}
let titikTersimpan;
function gambarPeta(){
if(!peta||!atur)return;
if(atur.lat===null||atur.lng===null){
$("jarak").textContent=admin?"Titik absen belum diatur. Ketuk peta pada posisi masjid, lalu tekan Simpan.":"Titik absen belum diatur pengurus.";
$("arah").hidden=true;return;
}
const titik=[atur.lat,atur.lng], kunciTitik=titik+","+atur.radius;
// hanya digeser kalau pengaturan berubah, supaya zoom pengguna tidak lompat
if(kunciTitik!==titikTersimpan){titikTersimpan=kunciTitik;tandai(titik,atur.radius);peta.setView(titik,18);}
$("arah").href=`https://www.google.com/maps/dir/?api=1&destination=${atur.lat},${atur.lng}`;
$("arah").hidden=false;
tulisJarak();
}
function tulisJarak(){
if(!atur||atur.lat===null||atur.lng===null)return;
if(!posSaya){$("jarak").textContent=`Absen dalam radius ${atur.radius} m dari titik merah.`;return;}
const d=jarakMeter(posSaya,[atur.lat,atur.lng]);
$("jarak").textContent=d<=atur.radius?`✅ Anda di area absen (${d} m dari titik).`:`📍 Anda ${d} m dari titik. Batasnya ${atur.radius} m.`;
}
// QR berisi link halaman ini, jadi bisa dipindai kamera HP biasa
function isiQr(kode){
if(location.protocol!=="https:")return kode;
const u=new URL("absensi.html",location.href);u.searchParams.set("kode",kode);
return u.href;
}
function bacaKode(teks){
try{return new URL(teks).searchParams.get("kode")||teks;}catch{return teks;}
}
function tabel(induk,rows){
induk.textContent="";
if(!rows.length){induk.textContent="Belum ada data.";return;}
const t=document.createElement("table");
[["Hari","Tanggal","Waktu","Nama","Status","Alasan"],...rows].forEach((r,i)=>{
const tr=t.insertRow();
r.forEach(v=>{const c=document.createElement(i?"td":"th");c.textContent=v;tr.append(c);});
});
induk.append(t);
}
const keBaris=r=>[new Date(r.tanggal).toLocaleDateString("id-ID",{weekday:"long"}),r.tanggal,jamWib(r.waktu),r.profiles?r.profiles.nama:saya.nama,r.status,r.alasan||"-"];
const ambil=()=>db.from("absensi").select("tanggal,waktu,status,alasan,profiles(nama)").order("waktu",{ascending:false});

async function muatRiwayat(){
const data=await cek(ambil().limit(50));
if(data)tabel($("riwayat"),data.map(keBaris));
}
async function muatRekap(){
const data=await cek(db.from("rekap").select("*").order("mulai",{ascending:false}).limit(12));
if(!data)return;
$("daftarRekap").textContent="";
data.forEach(r=>{
const d=document.createElement("details"), s=document.createElement("summary"), g=document.createElement("div");
s.textContent=`Minggu ${r.mulai} s.d. ${r.selesai}`;g.className="gulung";
tabel(g,r.data);d.append(s,g);$("daftarRekap").append(d);
});
}
function gambarQr(teks){
const c=$("qr"), x=c.getContext("2d"), q=qrcode(0,"H");
q.addData(teks);q.make();
const n=q.getModuleCount(), u=Math.floor(600/(n+8)), awal=Math.floor((600-u*n)/2);
x.fillStyle="#fff";x.fillRect(0,0,600,600);x.fillStyle="#092b20";
for(let i=0;i<n;i++)for(let k=0;k<n;k++)if(q.isDark(i,k))x.fillRect(awal+k*u,awal+i*u,u,u);
const logo=new Image();
const s=Math.round(u*n*.18), p=(600-s)/2;
logo.onload=()=>{x.fillStyle="#fff";x.fillRect(p-6,p-6,s+12,s+12);x.drawImage(logo,p,p,s,s);};
logo.src="logo.jpg";
c.hidden=false;
}
async function stopKamera(){
if(!pemindai)return;
const p=pemindai;pemindai=null;
try{await p.stop();p.clear();}catch{}
}
// Bunyi "bip" setelah QR terbaca. Audio disiapkan saat tombol Scan diketuk (syarat iPhone).
let suara;
function siapkanSuara(){
const A=window.AudioContext||window.webkitAudioContext;
if(!A)return;
if(navigator.audioSession)navigator.audioSession.type="playback";
suara=suara||new A();suara.resume();
}
function bip(){
if(!suara)return;
const o=suara.createOscillator(), g=suara.createGain(), t=suara.currentTime;
o.frequency.value=1760;
g.gain.setValueAtTime(.3,t);g.gain.exponentialRampToValueAtTime(.001,t+.18);
o.connect(g).connect(suara.destination);o.start(t);o.stop(t+.18);
}
async function mulaiAbsen(){
detak();setInterval(detak,1000);
await muatAtur();setInterval(muatAtur,30000);
await cekSudah();
$("judulRiwayat").textContent=admin?"Kehadiran terbaru":"Riwayat saya";
muatRiwayat();
$("hadir").onclick=()=>absen("hadir");
$("kirim").onclick=()=>absen($("jenis").value);
$("bScan").onclick=async()=>{
if(pemindai)return stopKamera();
siapkanSuara();
pemindai=new Html5Qrcode("kamera");
try{await pemindai.start({facingMode:"environment"},{fps:10,qrbox:220},async teks=>{if(!pemindai)return;bip();await stopKamera();absen("hadir",bacaKode(teks));});}
catch{pemindai=null;pesan("Kamera tidak bisa dibuka. Izinkan akses kamera dan buka lewat link https.",true);}
};
const kodeLink=sessionStorage.getItem("kode");
if(kodeLink){sessionStorage.removeItem("kode");if(!sudah)absen("hadir",kodeLink);}
if(!admin)return;
$("panelAdmin").hidden=$("panelRekap").hidden=false;
if(atur)for(const [id,k] of [["mode","mode"],["jamBuka","jam_buka"],["jamTutup","jam_tutup"],["lat","lat"],["lng","lng"],["radius","radius"]])$(id).value=atur[k]??"";
$("lokasiku").onclick=async()=>{
const p=await posisi();
if(!p)return pesan("Lokasi tidak bisa dibaca. Aktifkan GPS dan izin lokasi.",true);
$("lat").value=p.latitude;$("lng").value=p.longitude;
pesan(`Lokasi terisi (akurasi ${Math.round(p.accuracy)} m). Tekan Simpan.`);
};
$("simpanAtur").onclick=async()=>{
const ok=await cek(db.from("absen_atur").update({mode:$("mode").value,jam_buka:$("jamBuka").value,jam_tutup:$("jamTutup").value,
lat:$("lat").value===""?null:+$("lat").value,lng:$("lng").value===""?null:+$("lng").value,radius:+$("radius").value}).eq("id",1));
if(ok){await muatAtur();pesan("Pengaturan disimpan.");}
};
$("bQr").onclick=async()=>{const teks=await cek(db.rpc("qr_hari_ini"));if(teks)gambarQr(isiQr(teks));};
$("minggu").value=hariIni();
$("simpanRekap").onclick=async()=>{
const t=new Date($("minggu").value);
if(isNaN(t))return pesan("Pilih tanggalnya dulu.",true);
const iso=x=>new Date(x).toISOString().slice(0,10);
const senin=t.getTime()-((t.getUTCDay()+6)%7)*864e5, mulai=iso(senin), selesai=iso(senin+6*864e5);
const data=await cek(ambil().gte("tanggal",mulai).lte("tanggal",selesai).limit(1000));
if(!data)return;
if(!data.length)return pesan("Belum ada absen di minggu itu.",true);
if(await cek(db.from("rekap").upsert({mulai,selesai,data:data.reverse().map(keBaris)},{onConflict:"mulai"}))){await muatRekap();pesan("Rekap disimpan.");}
};
muatRekap();
}
