from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session

from .. import models, oauth2
from ..config import database

router = APIRouter(prefix="/leave", tags=["Leave"])
CONTRACTOR = Depends(oauth2.require_role("Contractor"))

class Decision(BaseModel):
    Status: Literal["Approved", "Rejected"]

def company_leaves(db: Session, user: models.User):
    if user.CompanyID is None:
        raise HTTPException(status_code=403, detail="No company assigned")
    L, U = models.LeaveRequest, models.User
    return db.query(L, U.Fullname).join(U, U.UserID == L.UserID).filter(U.CompanyID == user.CompanyID)

@router.get("/")
def get_leaves(year: int = Query(ge=2000, le=2100), month: int = Query(ge=1, le=12),
               db: Session = Depends(database.get_db), current_user: models.User = CONTRACTOR):
    L = models.LeaveRequest
    first = date(year, month, 1)
    last = (first + timedelta(days=32)).replace(day=1) - timedelta(days=1)
    rows = company_leaves(db, current_user).filter(L.StartDate <= last, L.EndDate >= first).order_by(L.StartDate).all()
    return [{"LeaveID": l.LeaveID, "UserID": l.UserID, "Fullname": name, "StartDate": l.StartDate,
             "EndDate": l.EndDate, "LeaveType": l.LeaveType, "Reason": l.Reason, "Status": l.Status}
            for l, name in rows]

@router.patch("/{leave_id}")
def decide_leave(leave_id: int, body: Decision, db: Session = Depends(database.get_db), current_user: models.User = CONTRACTOR):
    row = company_leaves(db, current_user).filter(models.LeaveRequest.LeaveID == leave_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Leave request not found")
    leave = row[0]
    if leave.Status != "Pending":
        raise HTTPException(status_code=409, detail="Request already decided")
    leave.Status, leave.ApprovedBy = body.Status, current_user.UserID
    db.commit()
    return {"ok": True}
