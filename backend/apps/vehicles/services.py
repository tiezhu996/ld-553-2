from datetime import timedelta

from django.utils import timezone

from apps.common.constants.enums import VehicleStatus
from apps.common.exceptions import BusinessException
from apps.vehicles.models import Vehicle

INSURANCE_WARNING_DAYS = 30


class VehicleService:
    @staticmethod
    def check_insurance_validity(vehicle: Vehicle) -> dict:
        today = timezone.now().date()
        warning_date = today + timedelta(days=INSURANCE_WARNING_DAYS)
        expiry = vehicle.insurance_expiry

        if expiry < today:
            return {
                "valid": False,
                "status": "expired",
                "message": f"保险已过期（到期日期：{expiry}），请先续保后再审核",
            }
        if expiry <= warning_date:
            days_left = (expiry - today).days
            return {
                "valid": False,
                "status": "warning",
                "message": f"保险即将在 {days_left} 天后过期（到期日期：{expiry}），请先续保后再审核",
            }
        return {"valid": True, "status": "valid", "message": ""}

    @staticmethod
    def approve(vehicle: Vehicle) -> Vehicle:
        if vehicle.status != VehicleStatus.PENDING:
            raise BusinessException("只有待审核车辆可以审核")

        insurance_check = VehicleService.check_insurance_validity(vehicle)
        if not insurance_check["valid"]:
            raise BusinessException(insurance_check["message"])

        vehicle.status = VehicleStatus.OPERATING
        vehicle.save(update_fields=["status", "updated_at"])
        return vehicle

    @staticmethod
    def assign_driver(vehicle: Vehicle, driver_id: int) -> Vehicle:
        vehicle.driver_id = driver_id
        vehicle.save(update_fields=["driver", "updated_at"])
        return vehicle

    @staticmethod
    def mark_maintenance(vehicle: Vehicle) -> Vehicle:
        if vehicle.status != VehicleStatus.OPERATING:
            raise BusinessException("只有运营中车辆可以进入维修")
        vehicle.status = VehicleStatus.MAINTENANCE
        vehicle.save(update_fields=["status", "updated_at"])
        return vehicle

    @staticmethod
    def disable(vehicle: Vehicle) -> Vehicle:
        vehicle.status = VehicleStatus.DISABLED
        vehicle.save(update_fields=["status", "updated_at"])
        return vehicle
