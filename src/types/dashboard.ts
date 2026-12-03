export type AppSection =
  | 'dashboard'
  | 'monitoring'
  | 'produksi'
  | 'penjualan'
  | 'persiapan'
  | 'payroll'
  | 'aruskas'
  | 'kasbon'
  | 'kelola';

export interface OpakDolarRingkasan {
  total_opak_kg: number;
  total_bal: number;
  sisa_kg: number;
  total_singkong_kg: number;
  total_jagung_kg: number;
  total_rusak_kg: number;
  total_upah_rp: number;
  batch_proses: number;
  batch_selesai: number;
  stok_tersedia_kg: number;
  total_penjualan_rp: number;
  total_penjualan_lunas_rp: number;
  total_piutang_rp: number;
  total_pengeluaran_rp: number;
  kas_bersih_rp: number;
}

export interface OpakDolarStokBahan {
  cabang: string;
  singkong_kupas_kg: number;
  singkong_rebus_siap_kg: number;
  jagung_rebus_siap_kg: number;
}

export interface OpakDolarCabang {
  cabang: string;
  upah_per_kg: number;
  stok_awal_kg: number;
  upah_kupas_per_kg: number;
  upah_rebus_per_kg: number;
}

export interface OpakDolarUser {
  user_id: string;
  username: string;
  nama_lengkap: string;
  role: string;
  cabang: string;
  status: string;
}

export interface OpakDolarBatch {
  batch_id: string;
  cabang: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  status: string;
  total_singkong_kg: number;
  total_jagung_kg: number;
  singkong_rusak_kg: number;
  hasil_opak_kg: number;
  hasil_bal: number;
  sisa_kg: number;
  upah_per_kg: number;
  total_upah_batch: number;
  total_hadir_orang_hari: number;
  upah_per_orang_hari: number;
  keterangan: string;
  diselesaikan_oleh: string;
}

export interface OpakDolarPenjualan {
  id_penjualan: string;
  cabang: string;
  tanggal: string;
  pembeli: string;
  jumlah_bal: number;
  jumlah_kg_eceran: number;
  total_kg: number;
  harga_per_kg: number;
  total_rp: number;
  status_bayar: string;
  keterangan: string;
  diinput_oleh: string;
}

export interface OpakDolarPengeluaran {
  id_pengeluaran: string;
  cabang: string;
  tanggal: string;
  kategori: string;
  jumlah_rp: number;
  keterangan: string;
  diinput_oleh: string;
}

export interface OpakDolarKasbon {
  id_kasbon: string;
  cabang: string;
  tanggal: string;
  username: string;
  nama_lengkap: string;
  jumlah_rp: number;
  keterangan: string;
  status: string;
  diproses_oleh: string;
  tanggal_proses: string;
}

export interface OpakDolarPersiapan {
  id_persiapan: string;
  tanggal: string;
  cabang: string;
  tipe_aktivitas: string;
  jenis_bahan: string;
  berat_sebelum_kupas_kg: number;
  berat_setelah_kupas_kg: number;
  berat_setelah_rebus_kg: number;
  susut_kg: number;
  pekerja_username: string;
  pekerja_nama: string;
  is_tanpa_upah: string;
  upah_per_kg: number;
  total_upah_rp: number;
  penyetor_sumber: string;
  status: string;
  diinput_oleh: string;
  keterangan: string;
  terambil_cetak_kg?: number;
  jumlah_ambil_cetak?: number;
}

export interface OpakDolarRekapUpah {
  username: string;
  nama: string;
  total_hari: number;
  total_upah: number;
}

export interface OpakDolarPayrollItem {
  username: string;
  nama_lengkap: string;
  role: string;
  cabang: string;
  upah_cetak_rp: number;
  upah_kupas_rp: number;
  upah_rebus_rp: number;
  total_upah_rp: number;
  total_bon_dibayar_rp: number;
  sisa_gaji_rp: number;
}

export interface OpakDolarDashboardData {
  cabangAktif: string;
  ringkasan: OpakDolarRingkasan;
  stok_bahan: OpakDolarStokBahan;
  cabang_list: OpakDolarCabang[];
  users_list: OpakDolarUser[];
  penjualan_list: OpakDolarPenjualan[];
  pengeluaran_list: OpakDolarPengeluaran[];
  kasbon_list: OpakDolarKasbon[];
  riwayat_batch: OpakDolarBatch[];
  persiapan_list: OpakDolarPersiapan[];
  rekap_upah_karyawan: OpakDolarRekapUpah[];
  payroll_list: OpakDolarPayrollItem[];
}
