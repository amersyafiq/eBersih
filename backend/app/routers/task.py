from fastapi import APIRouter, Depends, HTTPException, Response, status
from pydantic import BaseModel
from sqlalchemy.orm import Session
from typing import List, Optional

from .. import oauth2, schemas, models
from ..config import database
from ..service import task_service

router = APIRouter(prefix="/task", tags=["Task Management"])

ADMIN_ONLY = Depends(oauth2.require_role("Facility Admin"))
AUTHENTICATED = Depends(oauth2.get_current_user)


@router.get("/schedule/{date_str}", response_model=schemas.CleanerScheduleDetailResponse)
def get_cleaner_schedule_tasks(
    date_str: str,
    db: Session = Depends(database.get_db),
    current_user: models.User = AUTHENTICATED,
):
    return task_service.get_cleaner_schedule_tasks(db, date_str, current_user.UserID, current_user)


@router.get("/assignment/{assign_id}", response_model=schemas.CleanerTaskItem)
def get_cleaner_assignment(
    assign_id: int,
    db: Session = Depends(database.get_db),
    current_user: models.User = AUTHENTICATED,
):
    return task_service.get_cleaner_assignment(db, assign_id, current_user.UserID)


@router.patch("/assignment/{assign_id}", response_model=schemas.CleanerTaskItem)
def update_cleaner_assignment(
    assign_id: int,
    data: schemas.AssignmentUpdate,
    db: Session = Depends(database.get_db),
    current_user: models.User = AUTHENTICATED,
):
    return task_service.update_cleaner_assignment(db, assign_id, current_user.UserID, data)


@router.post("/assignment/{assign_id}/rating", response_model=schemas.CleanerTaskItem)
def rate_cleaner_assignment(
    assign_id: int,
    data: schemas.AssignmentRating,
    db: Session = Depends(database.get_db),
    current_user: models.User = AUTHENTICATED,
):
    return task_service.rate_assignment(db, assign_id, current_user, data.CleanRating)


@router.post("/clock-in")
def cleaner_clock_in(
    data: Optional[schemas.AttendanceClockIn] = None,
    db: Session = Depends(database.get_db),
    current_user: models.User = AUTHENTICATED,
):
    date_val = data.AttendanceDate if data else None
    return task_service.cleaner_clock_in(db, current_user.UserID, date_val)


@router.get("/", response_model=List[schemas.TaskOut], dependencies=[AUTHENTICATED])
def get_tasks(db: Session = Depends(database.get_db)):
    return task_service.get_tasks(db)


@router.post("/", response_model=schemas.TaskOut, status_code=status.HTTP_201_CREATED, dependencies=[ADMIN_ONLY])
def create_task(data: schemas.TaskCreate, db: Session = Depends(database.get_db)):
    return task_service.create_task(db, data)


@router.get("/groups", response_model=List[schemas.TaskGroupOut], dependencies=[ADMIN_ONLY])
def get_task_groups(db: Session = Depends(database.get_db)):
    return task_service.get_task_groups(db)


@router.post("/groups", response_model=schemas.TaskGroupOut, status_code=status.HTTP_201_CREATED, dependencies=[ADMIN_ONLY])
def create_task_group(data: schemas.TaskGroupCreate, db: Session = Depends(database.get_db)):
    return task_service.create_task_group(db, data)


@router.get("/groups/{task_group_id}", response_model=schemas.TaskGroupOut, dependencies=[AUTHENTICATED])
def get_task_group(task_group_id: int, db: Session = Depends(database.get_db)):
    return task_service.get_task_group(db, task_group_id)


@router.get("/groups/{task_group_id}/tasks", response_model=List[schemas.TaskGroupTaskOut], dependencies=[AUTHENTICATED])
def get_task_group_tasks(task_group_id: int, db: Session = Depends(database.get_db)):
    return task_service.get_task_group_tasks(db, task_group_id)


@router.post("/groups/tasks", response_model=schemas.TaskGroupTaskOut, status_code=status.HTTP_201_CREATED, dependencies=[ADMIN_ONLY])
def add_task_to_group(data: schemas.TaskGroupTaskCreate, db: Session = Depends(database.get_db)):
    return task_service.add_task_to_group(db, data)


@router.delete("/groups/{task_group_id}/tasks/{task_id}", status_code=status.HTTP_204_NO_CONTENT, dependencies=[ADMIN_ONLY])
def remove_task_from_group(task_group_id: int, task_id: int, db: Session = Depends(database.get_db)):
    task_service.remove_task_from_group(db, task_group_id, task_id)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.put("/groups/tasks", response_model=schemas.TaskGroupTaskOut, dependencies=[ADMIN_ONLY])
def update_group_task(data: schemas.TaskGroupTaskCreate, db: Session = Depends(database.get_db)):
    link = db.get(models.TaskGroupTask, (data.TaskGroupID, data.TaskID))
    if not link:
        raise HTTPException(status_code=404, detail="Task is not in this group")
    link.FrequencyType, link.FrequencyValue, link.Slot = data.FrequencyType, data.FrequencyValue, data.Slot
    db.commit()
    return link


def campus_spaces(db: Session, campus_code: str):
    return (db.query(models.Space, models.Floor.FloorName, models.Block.BlockName)
            .join(models.Floor, models.Floor.FloorID == models.Space.FloorID)
            .join(models.Block, models.Block.BlockID == models.Floor.BlockID)
            .join(models.Zone, models.Zone.ZoneID == models.Block.ZoneID)
            .filter(
                models.Zone.CampusCode == campus_code, 
                models.Space.IsActive == True, 
                models.Space.SpaceType != "Authorised Personal Area",
            ))


@router.get("/spaces")
def get_spaces(db: Session = Depends(database.get_db), current_user: models.User = ADMIN_ONLY):
    return [{
        "SpaceID": s.SpaceID,
        "SpaceCode": s.SpaceCode,
        "SpaceName": s.SpaceName,
        "SpaceType": s.SpaceType,
        "SpaceDescription": s.SpaceDescription,
        "SpaceArea": s.SpaceArea,
        "SpaceEPU": s.SpaceEPU,
        "FloorName": floor.capitalize(),
        "BlockName": block,
        "TaskGroupID": s.TaskGroupID,
    } for s, floor, block in campus_spaces(db, current_user.CampusCode)]


class SpaceAssign(BaseModel):
    SpaceIDs: List[int]
    Assign: bool


@router.put("/groups/{task_group_id}/spaces")
def set_group_spaces(task_group_id: int, data: SpaceAssign, db: Session = Depends(database.get_db), current_user: models.User = ADMIN_ONLY):
    task_service.get_task_group(db, task_group_id)
    wanted = set(data.SpaceIDs)
    # filtered in Python: SQL Server caps a query at 2100 parameters
    for space, _, _ in campus_spaces(db, current_user.CampusCode):
        if space.SpaceID not in wanted:
            continue
        if data.Assign:
            space.TaskGroupID = task_group_id
        elif space.TaskGroupID == task_group_id:
            space.TaskGroupID = None
    db.commit()
    return {"ok": True}


@router.get("/{task_id}", response_model=schemas.TaskOut, dependencies=[AUTHENTICATED])
def get_task(task_id: int, db: Session = Depends(database.get_db)):
    return task_service.get_task(db, task_id)