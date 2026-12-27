from datetime import date, timedelta
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from .. import models, oauth2
from ..config import database

# The signed-in cleaner's own data. The user always comes from the token.
router = APIRouter(prefix="/me", tags=["My data"])
CLEANER = Depends(oauth2.require_role("Cleaner"))


class LeaveCreate(BaseModel):
    LeaveType: Literal["Annual", "Medical", "Emergency"]
    StartDate: date
    EndDate: date
    Reason: str = Field(min_length=5, max_length=255)


@router.get("/leave")
def get_my_leave(db: Session = Depends(database.get_db), user: models.User = CLEANER):
    L, U = models.LeaveRequest, models.User
    rows = (db.query(L, U.Fullname).outerjoin(U, U.UserID == L.ApprovedBy)
            .filter(L.UserID == user.UserID).order_by(L.CreatedAt.desc()).all())
    return [{"LeaveID": l.LeaveID, "LeaveType": l.LeaveType, "StartDate": l.StartDate, "EndDate": l.EndDate,
             "Reason": l.Reason, "Status": l.Status, "CreatedAt": l.CreatedAt, "ReviewedBy": name}
            for l, name in rows]


@router.post("/leave", status_code=201)
def create_my_leave(data: LeaveCreate, db: Session = Depends(database.get_db), user: models.User = CLEANER):
    L = models.LeaveRequest
    if data.EndDate < data.StartDate:
        raise HTTPException(400, "End date must be on or after the start date")
    if (data.EndDate - data.StartDate).days >= 60:
        raise HTTPException(400, "A request cannot exceed 60 days")
    if data.LeaveType == "Annual" and data.StartDate < date.today():
        raise HTTPException(400, "Annual leave cannot start in the past")
    overlap = db.query(L).filter(L.UserID == user.UserID, L.Status.in_(["Pending", "Approved"]),
                                 L.StartDate <= data.EndDate, L.EndDate >= data.StartDate).first()
    if overlap:
        raise HTTPException(409, "You already have a request covering these dates")
    leave = L(**data.model_dump(), Status="Pending", UserID=user.UserID)
    db.add(leave)
    db.commit()
    return {"LeaveID": leave.LeaveID}


@router.delete("/leave/{leave_id}", status_code=204)
def cancel_my_leave(leave_id: int, db: Session = Depends(database.get_db), user: models.User = CLEANER):
    leave = db.get(models.LeaveRequest, leave_id)
    if not leave or leave.UserID != user.UserID:
        raise HTTPException(404, "Leave request not found")
    if leave.Status != "Pending":
        raise HTTPException(409, "Only pending requests can be cancelled")
    db.delete(leave)
    db.commit()


def average(values):
    return round(sum(values) / len(values), 2) if values else None


def percent(part, whole):
    return round(part * 100 / whole, 1) if whole else 0


@router.get("/report")
def get_my_report(days: int = Query(7, ge=1, le=90), db: Session = Depends(database.get_db), user: models.User = CLEANER):
    A, G, T = models.Assignment, models.GASchedule, models.Attendance
    today = date.today()
    start = today - timedelta(days=days - 1)
    rows = (db.query(A, G.ScheduleDate).join(G, G.ScheduleID == A.ScheduleID)
            .filter(A.CleanerID == user.UserID, G.ScheduleDate >= start - timedelta(days=days), G.ScheduleDate <= today).all())
    attended = {d for (d,) in db.query(T.AttendanceDate).filter(
        T.UserID == user.UserID, T.ClockInTime != None, T.AttendanceDate >= start, T.AttendanceDate <= today)}

    def status(a):
        return (a.Status or "").strip().lower()

    current = [(a, d) for a, d in rows if d >= start]
    previous = [a for a, d in rows if d < start]
    by_day = {}
    for a, d in current:
        by_day.setdefault(d, []).append(a)

    daily = []
    for d, items in sorted(by_day.items()):
        done = sum(status(a) == "completed" for a in items)
        ratings = [a.CleanRating for a in items if a.CleanRating is not None]
        daily.append({"date": d, "completed": done, "total": len(items), "rate": percent(done, len(items)),
                      "avgRating": average(ratings), "ratedCount": len(ratings), "attended": d in attended})

    completed = [a for a, _ in current if status(a) == "completed"]
    ratings = [a.CleanRating for a, _ in current if a.CleanRating is not None]
    minutes = []
    for a in completed:
        if a.StartTime and a.EndTime:
            spent = (a.EndTime.hour - a.StartTime.hour) * 60 + a.EndTime.minute - a.StartTime.minute
            if spent >= 0:
                minutes.append(spent)
    rate = percent(len(completed), len(current))
    before = percent(sum(status(a) == "completed" for a in previous), len(previous))
    return {
        "completionRate": rate,
        "completionDelta": round(rate - before, 1) if previous and current else None,
        "totalTasks": len(current),
        "completedTasks": len(completed),
        "skippedTasks": sum(status(a) == "skipped" for a, _ in current),
        "avgCleanliness": average(ratings),
        "attendanceRate": percent(len(attended & set(by_day)), len(by_day)),
        "daysAttended": len(attended & set(by_day)),
        "scheduledDays": len(by_day),
        "avgActualMins": average(minutes),
        "avgEstimatedMins": average([a.EstimatedDuration for a, _ in current if a.EstimatedDuration is not None]),
        "ratings": {"bersih": ratings.count(2), "kurangBersih": ratings.count(1), "kotor": ratings.count(0)},
        "daily": daily,
    }
