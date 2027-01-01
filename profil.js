const note=(t,salah)=>{$("status").classList.toggle("salah",!!salah);$("status").textContent=t;
if(salah&&navigator.vibrate)navigator.vibrate([200,100,200]);};

function tampilKartu(){
$("kNama").textContent=saya.nama;
$("kJabatan").textContent=saya.jabatan||"Anggota";
$("kDivisi").textContent=saya.divisi?"Divisi "+saya.divisi:"";
$("kHp").textContent=saya.no_hp;
}
async function tampilFoto(){
if(!saya.foto)return;
const {data}=await db.storage.from("foto").createSignedUrl(saya.foto,3600);
if(data){$("foto").src=data.signedUrl;$("foto").hidden=false;$("tanpaFoto").hidden=true;}
}
// Foto dipotong persegi dan diperkecil supaya ringan
function kecilkan(file){
return new Promise((ok,gagal)=>{
const img=new Image(), url=URL.createObjectURL(file);
img.onload=()=>{
const c=document.createElement("canvas"), s=Math.min(img.width,img.height);
c.width=c.height=400;
c.getContext("2d").drawImage(img,(img.width-s)/2,(img.height-s)/2,s,s,0,0,400,400);
URL.revokeObjectURL(url);c.toBlob(b=>b?ok(b):gagal(),"image/jpeg",.85);
};
img.onerror=gagal;img.src=url;
});
}
const simpan=foto=>db.rpc("ubah_profil",{p_nama:saya.nama,p_username:saya.username,p_email:saya.email||"",p_lahir:saya.tanggal_lahir,p_foto:foto||null});

// Kirim OTP ke WhatsApp pemilik akun, lalu tunggu sampai diverifikasi atau dibatalkan
let batalLama;
async function verifikasiHp(form){
if(batalLama)batalLama();
const {error}=await db.auth.signInWithOtp({phone:saya.no_hp,options:{shouldCreateUser:false}});
if(error){note(pesanError(error),true);return false;}
form.after($("panelOtp"));
$("panelOtp").hidden=false;$("otp").value="";
$("otpInfo").textContent="Kode dikirim ke WhatsApp "+saya.no_hp;
$("panelOtp").scrollIntoView({block:"center"});
return new Promise(selesai=>{
const tutup=hasil=>{$("panelOtp").hidden=true;batalLama=null;selesai(hasil);};
batalLama=()=>tutup(false);
$("otpBatal").onclick=batalLama;
$("otpOk").onclick=async()=>{
const {error}=await db.auth.verifyOtp({phone:saya.no_hp,token:$("otp").value.trim(),type:"sms"});
if(error)return note(pesanError(error),true);
tutup(true);
};
});
}
async function ringkasan(){
const data=await cek(db.from("absensi").select("status").eq("user_id",saya.id).gte("tanggal",hariIni().slice(0,8)+"01"));
if(!data)return;
$("bulan").textContent=new Date().toLocaleDateString("id-ID",{month:"long",year:"numeric",timeZone:"Asia/Jakarta"});
for(const s of ["hadir","izin","sakit"])$(s).textContent=data.filter(r=>r.status===s).length;
}
function mulaiProfil(){
tampilKartu();tampilFoto();ringkasan();
$("eNama").value=saya.nama;$("eUser").value=saya.username;
$("eEmail").value=saya.email||"";$("eLahir").value=saya.tanggal_lahir;

$("fileFoto").onchange=async e=>{
const file=e.target.files[0];
if(!file)return;
note("Mengunggah foto...");
try{
const jalur=saya.id+"/foto.jpg";
const {error}=await db.storage.from("foto").upload(jalur,await kecilkan(file),{upsert:true,contentType:"image/jpeg"});
if(error)throw error;
const hasil=await simpan(jalur);
if(hasil.error)throw hasil.error;
saya.foto=jalur;await tampilFoto();note("Foto disimpan.");
}catch{note("Gagal mengunggah foto. Coba gambar lain.",true);}
e.target.value="";
};
saatKirim("formData",async()=>{
const baru={nama:$("eNama").value.trim(),username:$("eUser").value.trim(),email:$("eEmail").value.trim(),tanggal_lahir:$("eLahir").value};
if((baru.username!==saya.username||baru.email!==(saya.email||""))&&!await verifikasiHp($("formData")))return;
const {error}=await db.rpc("ubah_profil",{p_nama:baru.nama,p_username:baru.username,p_email:baru.email,p_lahir:baru.tanggal_lahir,p_foto:null});
if(error)return note(error.message,true);
Object.assign(saya,baru);tampilKartu();note("Data disimpan.");
});
saatKirim("formSandi",async()=>{
if($("baru").value!==$("ulang").value)return note("Konfirmasi password tidak sama.",true);
const cekLama=await db.auth.signInWithPassword({phone:saya.no_hp,password:$("lama").value});
if(cekLama.error)return note("Password lama salah.",true);
if(!await verifikasiHp($("formSandi")))return;
const {error}=await db.auth.updateUser({password:$("baru").value});
if(error)return note("Gagal: "+error.message,true);
$("formSandi").reset();note("Password diganti.");
});
}
