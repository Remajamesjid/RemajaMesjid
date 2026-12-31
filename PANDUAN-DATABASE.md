# Panduan database + OTP WhatsApp (Supabase + Fonnte)

Kode di bawah belum diuji dengan akun asli.

## 1. Supabase (database dan login)
1. Daftar di supabase.com, buat project, pilih region Singapore.
2. Buka SQL Editor, jalankan:

```sql
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null,
  nama text not null,
  no_hp text unique not null,
  tanggal_lahir date not null,
  dibuat timestamptz default now()
);
alter table public.profiles enable row level security;
create policy "baca profil sendiri" on public.profiles
  for select using (auth.uid() = id);

create function public.buat_profil() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, username, nama, no_hp, tanggal_lahir)
  values (new.id,
    new.raw_user_meta_data->>'username',
    new.raw_user_meta_data->>'nama',
    new.raw_user_meta_data->>'no_hp',
    (new.raw_user_meta_data->>'tanggal_lahir')::date);
  return new;
end $$;
create trigger setelah_daftar after insert on auth.users
  for each row execute function public.buat_profil();
```

## 2. Fonnte (pengirim WhatsApp)
1. Daftar di fonnte.com, tambahkan device, scan QR dengan WhatsApp pengirim.
2. Salin token device. Jangan pernah taruh token di file HTML.
3. Sebaiknya pakai nomor khusus organisasi, bukan nomor pribadi.

## 3. Sambungkan keduanya
1. Di Supabase, buat Edge Function bernama `kirim-otp`, matikan "Verify JWT":

```ts
import { Webhook } from "https://esm.sh/standardwebhooks@1.0.0";

Deno.serve(async (req) => {
  const body = await req.text();
  const secret = Deno.env.get("SEND_SMS_HOOK_SECRET")!.replace("v1,whsec_", "");
  let data: any;
  try {
    data = new Webhook(secret).verify(body, Object.fromEntries(req.headers));
  } catch {
    return new Response("Tidak diizinkan", { status: 401 });
  }

  const res = await fetch("https://api.fonnte.com/send", {
    method: "POST",
    headers: { Authorization: Deno.env.get("FONNTE_TOKEN")! },
    body: new URLSearchParams({
      target: data.user.phone,
      message: `Kode OTP Remaja Masjid Pahlawan: ${data.sms.otp}. Jangan bagikan ke siapa pun.`,
    }),
  });
  const hasil = await res.json();
  return new Response("{}", {
    status: hasil.status ? 200 : 500,
    headers: { "Content-Type": "application/json" },
  });
});
```

2. Authentication > Providers: aktifkan Phone.
3. Authentication > Hooks: aktifkan Send SMS, arahkan ke `kirim-otp`, salin secret-nya.
4. Edge Functions > Secrets: isi `SEND_SMS_HOOK_SECRET` dan `FONNTE_TOKEN`.

## Catatan untuk tahap penyambungan
- Nomor HP harus diubah ke format +628... sebelum dikirim ke Supabase.
- Supabase login memakai email atau no HP, bukan username. Login username butuh fungsi tambahan.
