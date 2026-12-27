from fastapi import APIRouter, Depends, Query, status, HTTPException, Response
from fastapi.security.oauth2 import OAuth2PasswordRequestForm
from sqlalchemy.orm import Session, joinedload
from .. import schemas, models, utils, oauth2
from ..config import database
from ..service import cleaner_service, user_service
from typing import Literal, Optional, List
from pydantic import BaseModel
from sqlalchemy import and_, or_

class AssignBody(BaseModel):
    ZoneID: int
    Shift: Literal["1", "2a", "3"]

router = APIRouter(
    prefix="/cleaner",
    tags=['User']
)

CONTRACTOR_ONLY = Depends(oauth2.require_role("Contractor"))
ADMIN_CONTRACTOR = Depends(oauth2.require_role("Facility Admin", "Contractor"))
CLEANER_ONLY = Depends(oauth2.require_role("Cleaner"))
AUTHENTICATED = Depends(oauth2.get_current_user)

@router.post("/", status_code=status.HTTP_201_CREATED, response_model=schemas.UserOut, dependencies=[ADMIN_CONTRACTOR])
def create_cleaner(user: schemas.CreateUser, db: Session = Depends(database.get_db)):
    user.Password = utils.hash(user.Password)
    user.Role = 'Cleaner'
    return user_service.create_user(db, user)

@router.get("/", response_model=List[schemas.UserOut], dependencies=[ADMIN_CONTRACTOR])
def get_cleaners(company_id: int | None = None, zone_id: int | None = None, db: Session = Depends(database.get_db), current_user: models.User = ADMIN_CONTRACTOR):
    if current_user.Role == "Contractor":
        if current_user.CompanyID is None:
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="No company assigned")
        company_id = current_user.CompanyID
    return cleaner_service.get_cleaners(db, company_id, zone_id)

@router.get("/pekerja-am", response_model=List[schemas.UserOut], dependencies=[ADMIN_CONTRACTOR])
def get_cleaners_pekerja_am(company_id: int | None = None, zone_id: int | None = None, db: Session = Depends(database.get_db)):
    return cleaner_service.get_cleaners_pekerja_am(db, company_id, zone_id)

@router.get("/operator-mesin", response_model=List[schemas.UserOut], dependencies=[ADMIN_CONTRACTOR])
def get_cleaners_operator_mesin(company_id: int | None = None, zone_id: int | None = None, db: Session = Depends(database.get_db)):
    return cleaner_service.get_cleaners_operator_mesin(db, company_id, zone_id)

@router.get("/penyelia", response_model=List[schemas.UserOut], dependencies=[ADMIN_CONTRACTOR])
def get_cleaners_penyelia(company_id: int | None = None, zone_id: int | None = None, db: Session = Depends(database.get_db)):
    return cleaner_service.get_cleaners_penyelia(db, company_id, zone_id)

@router.get("/task-completed", response_model=schemas.CleanerStats, dependencies=[CLEANER_ONLY])
def get_task_completed(db: Session = Depends(database.get_db), current_user: dict = CLEANER_ONLY):
    return cleaner_service.get_task_completed(db, current_user.UserID)

@router.get("/schedules", response_model=List[schemas.CleanerSchedules], dependencies=[CLEANER_ONLY])
def get_cleaner_schedules(db: Session = Depends(database.get_db), limit: int = Query(default=10, ge=1, le=100), current_user: dict = CLEANER_ONLY):
    return cleaner_service.get_cleaner_schedules(db, limit, current_user.UserID)

def company_of(db: Session, user: models.User, company_id: int | None) -> int:
    """Contractors always act on their own company; admins pick one on their campus."""
    if user.Role == "Contractor":
        company_id = user.CompanyID
    elif not db.query(models.CompanyZone).join(models.Zone, models.Zone.ZoneID == models.CompanyZone.ZoneID).filter(
            models.CompanyZone.CompanyID == company_id, models.Zone.CampusCode == user.CampusCode).first():
        company_id = None
    if company_id is None:
        raise HTTPException(status_code=403, detail="No access to this company")
    return company_id

def company_zone_query(db: Session, user: models.User, company_id: int):
    return (db.query(models.Zone).join(models.CompanyZone, models.CompanyZone.ZoneID == models.Zone.ZoneID)
            .filter(models.CompanyZone.CompanyID == company_id, models.CompanyZone.IsActive == True,
                    models.Zone.CampusCode == user.CampusCode))

# these two must stay above /{cleaner_id}
@router.get("/zones")
def get_company_zones(company_id: int | None = None, db: Session = Depends(database.get_db), current_user: models.User = ADMIN_CONTRACTOR):
    cid = company_of(db, current_user, company_id)
    return [{"ZoneID": z.ZoneID, "ZoneCode": z.ZoneCode, "ZoneName": z.ZoneName} for z in company_zone_query(db, current_user, cid)]

@router.get("/unassigned", response_model=List[schemas.UserOut])
def get_unassigned(company_id: int | None = None, db: Session = Depends(database.get_db), current_user: models.User = ADMIN_CONTRACTOR):
    U = models.User
    cid = company_of(db, current_user, company_id)
    return db.query(U).filter(
        U.Role == "Cleaner", U.IsActive == True,
        or_(U.CampusCode == None, U.CampusCode == current_user.CampusCode),
        or_(U.CompanyID == None, and_(U.CompanyID == cid, U.ZoneID == None)),
    ).order_by(U.Fullname).all()

@router.put("/{cleaner_id}/assign")
def assign_cleaner(cleaner_id: int, body: AssignBody, company_id: int | None = None, db: Session = Depends(database.get_db), current_user: models.User = ADMIN_CONTRACTOR):
    cid = company_of(db, current_user, company_id)
    cleaner = cleaner_service.get_cleaner(db, cleaner_id)
    if cleaner.CompanyID not in (None, cid) or cleaner.CampusCode not in (None, current_user.CampusCode):
        raise HTTPException(status_code=409, detail="Cleaner is not available")
    if not company_zone_query(db, current_user, cid).filter(models.Zone.ZoneID == body.ZoneID).first():
        raise HTTPException(status_code=403, detail="Zone is not assigned to this company")
    cleaner.CompanyID, cleaner.ZoneID, cleaner.CampusCode, cleaner.Shift = cid, body.ZoneID, current_user.CampusCode, body.Shift
    db.commit()
    return {"ok": True}

@router.put("/{cleaner_id}/unassign")
def unassign_cleaner(cleaner_id: int, company_id: int | None = None, db: Session = Depends(database.get_db), current_user: models.User = ADMIN_CONTRACTOR):
    cid = company_of(db, current_user, company_id)
    cleaner = cleaner_service.get_cleaner(db, cleaner_id)
    if cleaner.CompanyID != cid:
        raise HTTPException(status_code=404, detail="Cleaner not found")
    cleaner.CompanyID = cleaner.ZoneID = cleaner.Shift = None
    db.commit()
    return {"ok": True}

@router.get("/{cleaner_id}", response_model=schemas.UserOut, dependencies=[ADMIN_CONTRACTOR])
def get_cleaner(cleaner_id: int, db: Session = Depends(database.get_db)):
    return cleaner_service.get_cleaner(db, cleaner_id)
