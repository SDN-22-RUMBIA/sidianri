const KATA = ["pelita", "mentari", "bintang", "rumbia", "kelas", "pustaka", "cendekia", "lontara"];
/** Sandi awal yang mudah dibacakan, misalnya "pelita4827". Guru menggantinya setelah masuk. */
export function sandiAwal(): string {
  const a = new Uint32Array(2);
  crypto.getRandomValues(a);
  return KATA[a[0] % KATA.length] + String(1000 + (a[1] % 9000));
}
