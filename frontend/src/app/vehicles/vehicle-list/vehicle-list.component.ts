import { Component, OnInit } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { VehicleStatus, VehicleType } from '../../shared/constants/enums';
import { Vehicle } from '../../shared/models/vehicle.model';
import { ApiService } from '../../shared/services/api.service';

@Component({ standalone: false,
  template: `<section class="page"><h1>车辆管理</h1><div class="toolbar"><mat-form-field><mat-label>类型</mat-label><mat-select [(ngModel)]="type" (selectionChange)="load()"><mat-option value="">全部</mat-option><mat-option *ngFor="let t of vehicleTypes" [value]="t">{{ t }}</mat-option></mat-select></mat-form-field><mat-form-field><mat-label>状态</mat-label><mat-select [(ngModel)]="status" (selectionChange)="load()"><mat-option value="">全部</mat-option><mat-option *ngFor="let s of statuses" [value]="s">{{ s | statusTranslate }}</mat-option></mat-select></mat-form-field><button mat-flat-button color="primary" *appHasRole="['OPERATOR','ADMIN']">注册车辆</button></div><div class="table-wrap"><table><thead><tr><th>车牌</th><th>类型</th><th>车型</th><th>司机</th><th>保险到期</th><th>状态</th><th>操作</th></tr></thead><tbody><tr *ngFor="let v of vehicles" [class.insurance-warning]="getInsuranceStatus(v) === 'warning'" [class.insurance-expired]="getInsuranceStatus(v) === 'expired'"><td><a [routerLink]="['/vehicles', v.id]">{{ v.plate_number }}</a></td><td>{{ v.type }}</td><td>{{ v.brand }} {{ v.model }}</td><td>{{ v.driver_detail?.username || '-' }}</td><td><span class="insurance-date" [class.warning]="getInsuranceStatus(v) === 'warning'" [class.expired]="getInsuranceStatus(v) === 'expired'">{{ v.insurance_expiry }}<mat-icon *ngIf="getInsuranceStatus(v) === 'expired'" class="expired-icon">error</mat-icon><mat-icon *ngIf="getInsuranceStatus(v) === 'warning'" class="warning-icon">warning</mat-icon></span></td><td><app-status-tag [value]="v.status"></app-status-tag></td><td><button mat-button *appHasRole="['OPERATOR','ADMIN']" (click)="onApprove(v)" [disabled]="v.status !== 'PENDING'">审核</button></td></tr></tbody></table></div></section>`,
  styles: [`.insurance-date{display:inline-flex;align-items:center;gap:4px}.insurance-date.warning{color:#a66a00}.insurance-date.expired{color:#b33b2e;font-weight:700}.expired-icon{font-size:16px;width:16px;height:16px}.warning-icon{font-size:16px;width:16px;height:16px}tr.insurance-warning td{background-color:#fff8e6}tr.insurance-expired td{background-color:#fdecea}button[disabled]{opacity:.5;cursor:not-allowed}`]
})
export class VehicleListComponent implements OnInit {
  vehicles: Vehicle[] = [];
  type = '';
  status = '';
  vehicleTypes = Object.values(VehicleType);
  statuses = Object.values(VehicleStatus);
  private warningDays = 30;

  constructor(private api: ApiService, private snackBar: MatSnackBar) {}

  ngOnInit(): void { this.load(); }

  load(): void { this.api.listVehicles({ type: this.type, status: this.status }).subscribe(v => this.vehicles = v); }

  getInsuranceStatus(vehicle: Vehicle): string {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(vehicle.insurance_expiry);
    expiry.setHours(0, 0, 0, 0);
    const warningDate = new Date(today);
    warningDate.setDate(warningDate.getDate() + this.warningDays);

    if (expiry.getTime() < today.getTime()) {
      return 'expired';
    }
    if (expiry.getTime() <= warningDate.getTime()) {
      return 'warning';
    }
    return 'valid';
  }

  onApprove(vehicle: Vehicle): void {
    const insuranceStatus = this.getInsuranceStatus(vehicle);
    if (insuranceStatus === 'expired') {
      this.snackBar.open('保险已过期，请先续保！', '关闭', { duration: 5000, panelClass: 'error-snackbar' });
      return;
    }
    if (insuranceStatus === 'warning') {
      const daysLeft = Math.ceil((new Date(vehicle.insurance_expiry).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24));
      this.snackBar.open(`保险即将在 ${daysLeft} 天后过期，请先续保！`, '关闭', { duration: 5000, panelClass: 'warning-snackbar' });
      return;
    }

    this.api.approveVehicle(vehicle.id).subscribe({
      next: () => {
        this.snackBar.open('审核通过', '关闭', { duration: 3000 });
        this.load();
      },
      error: () => {
        this.load();
      }
    });
  }
}
