from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from ..service import report_service

from .. import oauth2
from ..config import database

router = APIRouter(
    prefix="/report",
    tags=['Report']
)

ADMIN_ONLY = Depends(oauth2.require_role("Facility Admin"))
ADMIN_CONTRACTOR = Depends(oauth2.require_role("Facility Admin", "Contractor"))
AUTHENTICATED = Depends(oauth2.get_current_user)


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


# Future reports (2, 3, 4) can be added directly below using the same pattern:
# @router.get("/completion", dependencies=[ADMIN_CONTRACTOR])
# @router.get("/cleanliness", dependencies=[ADMIN_CONTRACTOR])
# @router.get("/attendance", dependencies=[ADMIN_CONTRACTOR])
