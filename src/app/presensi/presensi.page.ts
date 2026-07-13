import { Component } from '@angular/core';
import { PostProvider } from '../providers/post-providers';
import { AlertController, LoadingController } from '@ionic/angular';

@Component({
  selector: 'app-presensi',
  templateUrl: 'presensi.page.html',
  styleUrls: ['presensi.page.scss'],
  standalone: false,
})
export class PresensiPage {
  siswa: any[] = [];
  idKelas: number = 0;
  idUser: number = 0;
  namaKelas: string = '';
  selectedDate: string = this.getLocalDateISO(new Date());
  todayStr: string = this.getLocalDateISO(new Date());
  minDate: string = (() => { const d = new Date(); d.setDate(d.getDate() - 7); return this.getLocalDateISO(d); })();
  alreadySaved: boolean = false;
  isUnlocked: boolean = false;

  private getLocalDateISO(d: Date): string {
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().substring(0, 10);
  }

  constructor(
    private postPvdr: PostProvider,
    private alertCtrl: AlertController,
    private loadingCtrl: LoadingController
  ) { }

  ionViewWillEnter() {
    this.idKelas = parseInt(localStorage.getItem('id_kelas') || '0');
    this.idUser = parseInt(localStorage.getItem('id_user') || '0');
    this.namaKelas = localStorage.getItem('nama_kelas') || '';

    const today = new Date();
    this.todayStr = this.formatDateISO(today);
    this.selectedDate = this.todayStr;

    // Min date = 7 hari lalu
    const min = new Date();
    min.setDate(min.getDate() - 7);
    this.minDate = this.formatDateISO(min);

    this.loadSiswa();
  }

  formatDateISO(d: Date): string {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  }

  loadSiswa() {
    let body = {
      aksi: 'load_siswa',
      id_kelas: this.idKelas,
      tanggal: this.selectedDate
    };

    this.postPvdr.postData(body, 'action.php').subscribe((data: any) => {
      this.siswa = data.siswa || [];
      this.alreadySaved = data.already_saved || false;
      this.isUnlocked = false;
    });
  }

  onDateChange(event: any) {
    this.selectedDate = event.detail.value.substring(0, 10);
    this.loadSiswa();
  }

  changeDate(offset: number) {
    const d = new Date(this.selectedDate);
    d.setDate(d.getDate() + offset);
    const newDate = this.formatDateISO(d);

    // Cek batas
    if (newDate > this.todayStr || newDate < this.minDate) return;

    this.selectedDate = newDate;
    this.loadSiswa();
  }

  tandaiSemua(status: string) {
    this.siswa.forEach((s) => (s.status = status));
  }

  getDateFormatted(): string {
    const days = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
    const d = new Date(this.selectedDate);
    return `${days[d.getDay()]}, ${d.getDate()} ${months[d.getMonth()]} ${d.getFullYear()}`;
  }

  async simpanSemua() {
    const loading = await this.loadingCtrl.create({
      message: 'Menyimpan presensi...',
      spinner: 'crescent'
    });
    await loading.present();

    const data = this.siswa.map((s) => ({
      nisn: s.nisn,
      status: s.status
    }));

    let body = {
      aksi: 'batch_presensi',
      tanggal: this.selectedDate,
      id_user: this.idUser,
      data: data
    };

    this.postPvdr.postData(body, 'action.php').subscribe(
      async (res: any) => {
        await loading.dismiss();
        if (res.success) {
          this.alreadySaved = true;
          this.isUnlocked = false;
          const alert = await this.alertCtrl.create({
            header: 'Berhasil',
            message: `Presensi ${res.count} siswa pada ${this.getDateFormatted()} berhasil disimpan.`,
            buttons: ['OK']
          });
          await alert.present();
        }
      },
      async (error) => {
        await loading.dismiss();
        const alert = await this.alertCtrl.create({
          header: 'Gagal',
          message: 'Tidak dapat menyimpan presensi. Coba lagi.',
          buttons: ['OK']
        });
        await alert.present();
      }
    );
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

  getSegmentColor(status: string): string {
    switch (status) {
      case 'Hadir': return 'success';
      case 'Izin': return 'tertiary';
      case 'Sakit': return 'warning';
      case 'Alpha': return 'danger';
      default: return 'primary';
    }
  }

  async tambahMuridBaru() {
    const alert = await this.alertCtrl.create({
      header: 'Tambah Murid Baru',
      message: 'Masukkan data murid yang akan ditambahkan ke ' + this.namaKelas + '.',
      inputs: [
        {
          name: 'nisn',
          type: 'text',
          placeholder: 'NISN (Nomor Induk Siswa)'
        },
        {
          name: 'nama',
          type: 'text',
          placeholder: 'Nama Lengkap'
        },
        {
          name: 'alamat',
          type: 'text',
          placeholder: 'Alamat'
        }
      ],
      buttons: [
        {
          text: 'Batal',
          role: 'cancel'
        },
        {
          text: 'Lanjut',
          handler: (data: any) => {
            if (!data.nisn || !data.nama) {
              this.alertCtrl.create({
                header: 'Data Tidak Lengkap',
                message: 'NISN dan Nama wajib diisi.',
                buttons: ['OK']
              }).then(a => a.present());
              return false;
            }
            // Step 2: Pilih jenis kelamin
            this.pilihJenisKelamin(data.nisn, data.nama, data.alamat);
            return true;
          }
        }
      ]
    });

    await alert.present();
  }

  async pilihJenisKelamin(nisn: string, nama: string, alamat: string) {
    const alert = await this.alertCtrl.create({
      header: 'Jenis Kelamin',
      message: `Pilih jenis kelamin untuk ${nama}:`,
      inputs: [
        {
          type: 'radio',
          label: 'Laki-laki',
          value: 'Laki-laki',
          checked: true
        },
        {
          type: 'radio',
          label: 'Perempuan',
          value: 'Perempuan'
        }
      ],
      buttons: [
        {
          text: 'Kembali',
          role: 'cancel',
          handler: () => {
            this.tambahMuridBaru(); // Go back to step 1
          }
        },
        {
          text: 'Tambah',
          handler: async (jenis_kelamin: string) => {
            const loading = await this.loadingCtrl.create({
              message: 'Menambahkan murid...',
              spinner: 'crescent'
            });
            await loading.present();

            let body = {
              aksi: 'tambah_siswa',
              nisn: nisn,
              nama: nama.toUpperCase(),
              jenis_kelamin: jenis_kelamin || 'Laki-laki',
              alamat: alamat,
              id_kelas: this.idKelas
            };

            this.postPvdr.postData(body, 'action.php').subscribe(
              async (res: any) => {
                await loading.dismiss();
                if (res.success) {
                  const successAlert = await this.alertCtrl.create({
                    header: 'Berhasil',
                    message: `Murid "${nama.toUpperCase()}" berhasil ditambahkan ke ${this.namaKelas}.`,
                    buttons: ['OK']
                  });
                  await successAlert.present();
                  this.loadSiswa(); // Refresh daftar siswa
                } else {
                  const errAlert = await this.alertCtrl.create({
                    header: 'Gagal',
                    message: res.message || 'Tidak dapat menambahkan murid. Periksa NISN apakah sudah terdaftar.',
                    buttons: ['OK']
                  });
                  await errAlert.present();
                }
              },
              async (error) => {
                await loading.dismiss();
                const errAlert = await this.alertCtrl.create({
                  header: 'Error',
                  message: 'Gagal terhubung ke server. Coba lagi.',
                  buttons: ['OK']
                });
                await errAlert.present();
              }
            );
            return true;
          }
        }
      ]
    });

    await alert.present();
  }


  async bukaKunci() {
    const alert = await this.alertCtrl.create({
      header: 'Edit Presensi',
      message: 'Masukkan password Anda untuk mengizinkan perubahan data.',
      inputs: [
        {
          name: 'password',
          type: 'password',
          placeholder: 'Password'
        }
      ],
      buttons: [
        {
          text: 'Batal',
          role: 'cancel'
        },
        {
          text: 'Buka',
          handler: async (data) => {
            if (!data.password) return false;

            const loading = await this.loadingCtrl.create({
              message: 'Memverifikasi...',
              spinner: 'crescent'
            });
            await loading.present();

            let body = {
              aksi: 'verify_password',
              id_user: this.idUser,
              username: localStorage.getItem('username'),
              password: data.password
            };

            this.postPvdr.postData(body, 'action.php').subscribe(async (res: any) => {
              await loading.dismiss();
              if (res.success) {
                this.isUnlocked = true;
              } else {
                const errAlert = await this.alertCtrl.create({
                  header: 'Akses Ditolak',
                  message: 'Password salah. (Debug: idUser=' + this.idUser + ')',
                  buttons: ['OK']
                });
                await errAlert.present();
              }
            });
            return true;
          }
        }
      ]
    });

    await alert.present();
  }
}
