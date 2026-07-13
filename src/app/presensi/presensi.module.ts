import { IonicModule } from '@ionic/angular';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { PresensiPage } from './presensi.page';
import { PresensiPageRoutingModule } from './presensi-routing.module';

@NgModule({
  imports: [
    IonicModule,
    CommonModule,
    FormsModule,
    PresensiPageRoutingModule
  ],
  declarations: [PresensiPage]
})
export class PresensiPageModule {}
