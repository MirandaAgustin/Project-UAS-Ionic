import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { PostProvider } from '../providers/post-providers';

@Component({
  selector: 'app-dashboard',
  templateUrl: 'dashboard.page.html',
  styleUrls: ['dashboard.page.scss'],
  standalone: false,
})
export class DashboardPage {
  namaGuru: string = '';
  namaKelas: string = '';
  idKelas: number = 0;
  greeting: string = '';

  totalSiswa: number = 0;
  hadir: number = 0;
  izin: number = 0;
  sakit: number = 0;
  alpha: number = 0;
  belumAbsen: number = 0;
  sudahAbsen: boolean = false;
  siswaStatus: any[] = [];

  constructor(
    private postPvdr: PostProvider,
    private router: Router
  ) {}

  ionViewWillEnter() {
    if (!localStorage.getItem('id_user')) {
      this.router.navigate(['/login']);
      return;
    }

    this.namaGuru = localStorage.getItem('nama_lengkap') || '';
    this.namaKelas = localStorage.getItem('nama_kelas') || '';
    this.idKelas = parseInt(localStorage.getItem('id_kelas') || '0');
    this.greeting = this.getGreeting();
    this.loadDashboard();
  }

  getGreeting(): string {
    const hour = new Date().getHours();
    if (hour < 11) return 'Selamat Pagi';
    if (hour < 15) return 'Selamat Siang';
    if (hour < 18) return 'Selamat Sore';
    return 'Selamat Malam';
  }

  loadDashboard() {
    const today = new Date();
    const todayStr = new Date(today.getTime() - (today.getTimezoneOffset() * 60000)).toISOString().substring(0, 10);

    let body = {
      aksi: 'dashboard',
      id_kelas: this.idKelas,
      tanggal: todayStr
    };

    this.postPvdr.postData(body, 'action.php').subscribe(
      (data: any) => {
        if (data.success) {
          this.totalSiswa = data.total_siswa;
          this.hadir = data.hadir;
          this.izin = data.izin;
          this.sakit = data.sakit;
          this.alpha = data.alpha;
          this.belumAbsen = data.belum_absen;
          this.sudahAbsen = data.sudah_absen;
          this.siswaStatus = data.siswa_status;
        }
      },
      (error) => {
        console.log(error);
      }
    );
  }

  getStatusIcon(status: string): string {
    switch (status) {
      case 'Hadir': return 'checkmark-circle';
      case 'Izin': return 'document-text';
      case 'Sakit': return 'medkit';
      case 'Alpha': return 'close-circle';
      default: return 'ellipse-outline';
    }
  }

  getStatusColor(status: string): string {
    switch (status) {
      case 'Hadir': return '#22c55e';
      case 'Izin': return '#3b82f6';
      case 'Sakit': return '#f59e0b';
      case 'Alpha': return '#ef4444';
      default: return '#64748b';
    }
  }

  getTodayFormatted(): string {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
                    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
    const d = new Date();
    return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }
}
