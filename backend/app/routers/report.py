from datetime import date

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from .. import models, oauth2
from ..config import database
from ..service import report_service

router = APIRouter(
    prefix="/report",
    tags=["Report"],
)

ADMIN_ONLY = Depends(oauth2.require_role("Facility Admin"))
ADMIN_CONTRACTOR = Depends(oauth2.require_role("Facility Admin", "Contractor"))
CONTRACTOR_ONLY = Depends(oauth2.require_role("Contractor"))


@router.get("/filters", dependencies=[ADMIN_CONTRACTOR])
def get_report_filters(db: Session = Depends(database.get_db), current_user = ADMIN_CONTRACTOR):
    return report_service.get_report_filters(db, current_user)


@router.get("/workload", dependencies=[ADMIN_CONTRACTOR])
def get_workload_report(
    schedule_date: str,
    zone_id: int = None,
    db: Session = Depends(database.get_db),
    current_user = ADMIN_CONTRACTOR
):
    return report_service.get_workload_report(db, current_user, schedule_date, zone_id)

@router.get("/ga-performance", dependencies=[ADMIN_CONTRACTOR])
def get_ga_performance_report(
    schedule_date: str,
    zone_id: int = None,
    db: Session = Depends(database.get_db),
    current_user = ADMIN_CONTRACTOR
):
    return report_service.get_ga_performance_report(db, current_user, schedule_date, zone_id)


@router.get("/contractor-performance")
def contractor_performance(
    start: date,
    end: date,
    db: Session = Depends(database.get_db),
    user: models.User = ADMIN_ONLY,
):
    return report_service.get_contractor_performance_report(db, user, start, end)


@router.get("/cleaner-performance")
def cleaner_performance(
    start: date,
    end: date,
    db: Session = Depends(database.get_db),
    user: models.User = CONTRACTOR_ONLY,
):
    return report_service.get_cleaner_performance_report(db, user, start, end)


@router.get("/facility-rating")
def facility_rating(
    start: date,
    end: date,
    db: Session = Depends(database.get_db),
    user: models.User = ADMIN_CONTRACTOR,
):
    return report_service.get_facility_rating_report(db, user, start, end)


@router.get("/attendance")
def attendance_list(
    start: date,
    end: date,
    db: Session = Depends(database.get_db),
    user: models.User = CONTRACTOR_ONLY,
):
    return report_service.get_attendance_report(db, user, start, end)
