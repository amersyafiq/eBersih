from datetime import datetime
from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import models, oauth2, schemas
from ..config import database
from ..service import live_service

router = APIRouter(
    prefix="/live",
    tags=["Live Map"],
)

ADMIN_CONTRACTOR = Depends(oauth2.require_role("Facility Admin", "Contractor"))


@router.get("/{schedule_date}", response_model=List[schemas.BuildingStatus], dependencies=[ADMIN_CONTRACTOR])
def get_buildings_status(
    schedule_date: datetime,
    db: Session = Depends(database.get_db),
    current_user: models.User = ADMIN_CONTRACTOR,
):
    company_id = None
    if current_user.Role == "Contractor":
        if current_user.CompanyID is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No company assigned",
            )
        company_id = current_user.CompanyID

    return live_service.get_buildings_status(
        db, current_user.CampusCode, schedule_date.date(), company_id
    )


@router.get("/details/{building_code}", response_model=schemas.BuildingDetailsResponse, dependencies=[ADMIN_CONTRACTOR])
def get_building_details(
    building_code: str,
    schedule_date: datetime,
    db: Session = Depends(database.get_db),
    current_user: models.User = ADMIN_CONTRACTOR,
):
    company_id = None
    if current_user.Role == "Contractor":
        if current_user.CompanyID is None:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="No company assigned",
            )
        company_id = current_user.CompanyID

    return live_service.get_building_details(
        db, building_code, current_user.CampusCode, schedule_date.date(), company_id
    )
