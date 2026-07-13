import { Component } from '@angular/core';
import { PostProvider } from '../providers/post-providers';

@Component({
  selector: 'app-rekap',
  templateUrl: 'rekap.page.html',
  styleUrls: ['rekap.page.scss'],
  standalone: false,
})
export class RekapPage {
  idKelas: number = 0;
  namaKelas: string = '';
  currentMonth: Date = new Date();
  bulanStr: string = '';

  siswa: any[] = [];
  ringkasan: any = {};
  hariKerja: number = 0;

  constructor(private postPvdr: PostProvider) {}

  ionViewWillEnter() {
    this.idKelas = parseInt(localStorage.getItem('id_kelas') || '0');
    this.namaKelas = localStorage.getItem('nama_kelas') || '';
    this.setMonth(new Date());
  }

  setMonth(d: Date) {
    this.currentMonth = d;
    this.bulanStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    this.loadRekap();
  }

  prevMonth() {
    const d = new Date(this.currentMonth);
    d.setMonth(d.getMonth() - 1);
    this.setMonth(d);
  }

  nextMonth() {
    const d = new Date(this.currentMonth);
    d.setMonth(d.getMonth() + 1);
    if (d > new Date()) return;
    this.setMonth(d);
  }

  isCurrentMonth(): boolean {
    const now = new Date();
    return this.currentMonth.getMonth() === now.getMonth() &&
           this.currentMonth.getFullYear() === now.getFullYear();
  }

  getMonthName(): string {
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    return `${months[this.currentMonth.getMonth()]} ${this.currentMonth.getFullYear()}`;
  }

  loadRekap() {
    let body = {
      aksi: 'rekap',
      id_kelas: this.idKelas,
      bulan: this.bulanStr
    };

    this.postPvdr.postData(body, 'action.php').subscribe((data: any) => {
      if (data.success) {
        this.siswa = data.siswa;
        this.ringkasan = data.ringkasan;
        this.hariKerja = data.hari_kerja;
      }
    });
  }

  getProgressColorName(persen: number): string {
    if (persen >= 90) return 'success';
    if (persen >= 75) return 'warning';
    return 'danger';
  }

  getAvatarColor(name: string): string {
    const colors = ['#10b981', '#14b8a6', '#3b82f6', '#8b5cf6', '#f59e0b', '#ef4444'];
    let hash = 0;
    for (let i = 0; i < name.length; i++) {
      hash = name.charCodeAt(i) + ((hash << 5) - hash);
    }
    return colors[Math.abs(hash) % colors.length];
  }

  getInitial(name: string): string {
    return name ? name.charAt(0).toUpperCase() : '?';
  }
}
