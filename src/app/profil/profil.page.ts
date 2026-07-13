import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { PostProvider } from '../providers/post-providers';
import { AlertController } from '@ionic/angular';

@Component({
  selector: 'app-profil',
  templateUrl: 'profil.page.html',
  styleUrls: ['profil.page.scss'],
  standalone: false,
})
export class ProfilPage {
  idUser: number = 0;
  guru: any = {};
  siswa: any[] = [];
  jumlahSiswa: number = 0;

  constructor(
    private postPvdr: PostProvider,
    private router: Router,
    private alertCtrl: AlertController
  ) {}

  ionViewWillEnter() {
    this.idUser = parseInt(localStorage.getItem('id_user') || '0');
    if (this.idUser > 0) {
      this.loadProfil();
    } else {
      this.logout();
    }
  }

  loadProfil() {
    let body = {
      aksi: 'profil',
      id_user: this.idUser
    };

    this.postPvdr.postData(body, 'action.php').subscribe((data: any) => {
      if (data.success) {
        this.guru = data.guru;
        this.siswa = data.siswa;
        this.jumlahSiswa = data.jumlah_siswa;
      }
    });
  }

  async logout() {
    const alert = await this.alertCtrl.create({
      header: 'Konfirmasi',
      message: 'Apakah Anda yakin ingin keluar?',
      buttons: [
        { text: 'Batal', role: 'cancel' },
        {
          text: 'Keluar',
          role: 'destructive',
          handler: () => {
            localStorage.clear();
            this.router.navigate(['/login']);
          }
        }
      ]
    });
    await alert.present();
  }

  getAvatarColor(name: string): string {
    if (!name) return '#64748b';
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
