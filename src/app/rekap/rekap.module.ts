import { IonicModule } from '@ionic/angular';
import { NgModule } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RekapPage } from './rekap.page';
import { RekapPageRoutingModule } from './rekap-routing.module';

@NgModule({
  imports: [IonicModule, CommonModule, FormsModule, RekapPageRoutingModule],
  declarations: [RekapPage]
})
export class RekapPageModule {}
