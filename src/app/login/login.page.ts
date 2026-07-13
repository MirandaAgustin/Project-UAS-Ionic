import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { PostProvider } from '../providers/post-providers';
import { AlertController, LoadingController } from '@ionic/angular';

@Component({
  selector: 'app-login',
  templateUrl: 'login.page.html',
  styleUrls: ['login.page.scss'],
  standalone: false,
})
export class LoginPage {
  username: string = '';
  password: string = '';
  showPassword: boolean = false;

  constructor(
    private postPvdr: PostProvider,
    private router: Router,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController
  ) {}

  ionViewWillEnter() {
    if (localStorage.getItem('id_user') !== null) {
      this.router.navigate(['/tabs/dashboard']);
    }
  }

  async login() {
    if (!this.username || !this.password) {
      const alert = await this.alertCtrl.create({
        header: 'Peringatan',
        message: 'Username dan password harus diisi!',
        buttons: ['OK']
      });
      await alert.present();
      return;
    }

    const loading = await this.loadingCtrl.create({
      message: 'Memproses login...',
      spinner: 'crescent'
    });
    await loading.present();

    let body = {
      aksi: 'login',
      username: this.username,
      password: this.password
    };

    this.postPvdr.postData(body, 'action.php').subscribe(
      async (data: any) => {
        await loading.dismiss();

        if (data.success) {
          // Simpan semua info guru ke localStorage
          localStorage.setItem('id_user', data.id_user.toString());
          localStorage.setItem('username', data.username);
          localStorage.setItem('nama_lengkap', data.nama_lengkap);
          localStorage.setItem('id_kelas', data.id_kelas.toString());
          localStorage.setItem('nama_kelas', data.nama_kelas);
          this.router.navigate(['/tabs/dashboard']);
        } else {
          const alert = await this.alertCtrl.create({
            header: 'Login Gagal',
            message: 'Username atau password salah!',
            buttons: ['Coba Lagi']
          });
          await alert.present();
        }
      },
      async (error) => {
        await loading.dismiss();
        const alert = await this.alertCtrl.create({
          header: 'Error',
          message: 'Tidak dapat terhubung ke server. Pastikan XAMPP dan database sudah berjalan.',
          buttons: ['OK']
        });
        await alert.present();
      }
    );
  }

  togglePassword() {
    this.showPassword = !this.showPassword;
  }
}
