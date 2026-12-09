from datetime import date
from typing import Optional

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from .. import oauth2, schemas
from ..config import database
from ..service import dashboard_service

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])

ADMIN_CONTRACTOR = Depends(oauth2.require_role("Facility Admin", "Contractor"))

@router.get("/overview", dependencies=[ADMIN_CONTRACTOR])
def get_dashboard_overview(
    target_date: Optional[date] = None,
    zone_id: Optional[int] = None,
    trend_days: int = Query(default=18, ge=7, le=30),
    db: Session = Depends(database.get_db),
    current_user: dict = ADMIN_CONTRACTOR,
):
    return dashboard_service.get_dashboard_overview(db, current_user, target_date, zone_id, trend_days)