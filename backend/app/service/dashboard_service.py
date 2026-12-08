from datetime import date, datetime, timedelta
from typing import Optional
from fastapi import HTTPException, status
from sqlalchemy import Float, case, cast, desc, func
from sqlalchemy.orm import Session

from ..models import Assignment, Attendance, Block, CompanyZone, Floor, GASchedule, LeaveRequest, Space, Task, User, Zone

def _get_allowed_zones(db: Session, current_user, zone_id: Optional[int] = None):
    if current_user.Role == "Facility Admin":
        rows = (
            db.query(Zone.ZoneID)
            .filter(Zone.CampusCode == current_user.CampusCode, Zone.IsActive == 1)
            .all()
        )
        allowed_zone_ids = [r.ZoneID for r in rows]
    elif current_user.Role == "Contractor":
        if not current_user.CompanyID:
            return []
        rows = (
            db.query(CompanyZone.ZoneID)
            .join(Zone, Zone.ZoneID == CompanyZone.ZoneID)
            .filter(
                CompanyZone.CompanyID == current_user.CompanyID,
                CompanyZone.IsActive == 1,
                Zone.IsActive == 1,
            )
            .all()
        )
        allowed_zone_ids = [r.ZoneID for r in rows]
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unauthorized role.",
        )

    if zone_id is not None:
        if zone_id not in allowed_zone_ids:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this zone.",
            )
        return [zone_id]

    return allowed_zone_ids


def _pct_change(current, previous):
    if previous == 0:
        return 100.0 if current > 0 else 0.0
    return round(((current - previous) / previous) * 100.0, 2)


def _get_day_metrics(db: Session, allowed_zone_ids, target_date: date):
    row = (
        db.query(
            func.count(Assignment.AssignID).label("total"),
            func.coalesce(
                func.sum(case((Assignment.Status == "Completed", 1), else_=0)), 0
            ).label("completed"),
            func.coalesce(
                func.sum(case((Assignment.Status.in_(["In Progress", "InProgress"]), 1), else_=0)), 0
            ).label("inProgress"),
            func.coalesce(
                func.sum(case((Assignment.Status == "Cancelled", 1), else_=0)), 0
            ).label("cancelled"),
            func.avg(cast(Assignment.CleanRating, Float)).label("avgRating"),
        )
        .join(GASchedule, GASchedule.ScheduleID == Assignment.ScheduleID)
        .filter(
            GASchedule.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate == target_date,
        )
        .first()
    )

    total = int(row.total or 0)
    completed = int(row.completed or 0)
    in_progress = int(row.inProgress or 0)
    cancelled = int(row.cancelled or 0)
    completion_rate = round((completed / total) * 100.0, 2) if total > 0 else 0.0
    avg_rating = round(float(row.avgRating), 2) if row.avgRating is not None else 0.0

    time_rows = (
        db.query(Assignment.StartTime, Assignment.EndTime)
        .join(GASchedule, GASchedule.ScheduleID == Assignment.ScheduleID)
        .filter(
            GASchedule.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate == target_date,
            Assignment.Status == "Completed",
            Assignment.StartTime.isnot(None),
            Assignment.EndTime.isnot(None),
        )
        .all()
    )

    anchor = date(2000, 1, 1)
    durations = []
    for start_t, end_t in time_rows:
        diff_secs = (
            datetime.combine(anchor, end_t) - datetime.combine(anchor, start_t)
        ).total_seconds()
        if diff_secs >= 0:
            durations.append(diff_secs / 60.0)
    avg_duration_mins = round(sum(durations) / len(durations), 2) if durations else 0.0

    return {
        "totalTasks": total,
        "completedTasks": completed,
        "inProgressTasks": in_progress,
        "cancelledTasks": cancelled,
        "completionRate": completion_rate,
        "avgRating": avg_rating,
        "avgDurationMins": avg_duration_mins,
    }


def get_dashboard_overview(
    db: Session,
    current_user,
    target_date: Optional[date] = None,
    zone_id: Optional[int] = None,
    trend_days: int = 18,
):
    if target_date is None:
        target_date = date.today()

    allowed_zone_ids = _get_allowed_zones(db, current_user, zone_id)

    if not allowed_zone_ids:
        start_date = target_date - timedelta(days=trend_days - 1)
        return {
            "role": current_user.Role,
            "targetDate": target_date,
            "scopedZoneCount": 0,
            "kpis": {
                "taskCompletionRate": {"value": 0.0, "previousValue": 0.0, "changePercent": 0.0},
                "activeCleaners": {"onDuty": 0, "totalActive": 0, "onLeave": 0, "attendanceRate": 0.0},
                "avgCleanlinessScore": {"value": 0.0, "previousValue": 0.0, "changePercent": 0.0},
                "avgTaskDurationMins": {"value": 0.0, "previousValue": 0.0, "changePercent": 0.0},
            },
            "status": {
                "completionSummary": {
                    "totalTasks": 0,
                    "completedTasks": 0,
                    "inProgressTasks": 0,
                    "cancelledTasks": 0,
                    "completionRate": 0.0,
                },
                "topBlocks": [],
                "topCleaners": [],
            },
            "dailyTrend": [
                {
                    "date": start_date + timedelta(days=i),
                    "completedTasks": 0,
                    "totalTasks": 0,
                    "completionRate": 0.0,
                }
                for i in range(trend_days)
            ],
            "ratingDistribution": [
                {"label": "Bersih", "ratingValue": 2, "count": 0, "percentage": 0.0},
                {"label": "Kurang Bersih", "ratingValue": 1, "count": 0, "percentage": 0.0},
                {"label": "Kotor", "ratingValue": 0, "count": 0, "percentage": 0.0},
            ],
            "attentionNeeded": [],
        }

    yesterday = target_date - timedelta(days=1)
    today_metrics = _get_day_metrics(db, allowed_zone_ids, target_date)
    yesterday_metrics = _get_day_metrics(db, allowed_zone_ids, yesterday)

    # Active cleaners KPI (scoped to company for Contractor)
    cleaner_filters = [
        User.Role == "Cleaner",
        User.IsActive == 1,
        User.ZoneID.in_(allowed_zone_ids),
    ]
    if current_user.Role == "Contractor":
        cleaner_filters.append(User.CompanyID == current_user.CompanyID)

    cleaner_ids = [r.UserID for r in db.query(User.UserID).filter(*cleaner_filters).all()]
    total_active = len(cleaner_ids)

    if total_active > 0:
        on_leave = (
            db.query(func.count(func.distinct(LeaveRequest.UserID)))
            .filter(
                LeaveRequest.UserID.in_(cleaner_ids),
                LeaveRequest.Status == "Approved",
                LeaveRequest.StartDate <= target_date,
                LeaveRequest.EndDate >= target_date,
            )
            .scalar()
            or 0
        )
        on_duty = (
            db.query(func.count(func.distinct(Attendance.UserID)))
            .filter(
                Attendance.UserID.in_(cleaner_ids),
                Attendance.AttendanceDate == target_date,
                Attendance.ClockInTime.isnot(None),
            )
            .scalar()
            or 0
        )
        expected = max(total_active - on_leave, 0)
        attendance_rate = round((on_duty / expected) * 100.0, 2) if expected > 0 else 0.0
    else:
        on_leave = 0
        on_duty = 0
        attendance_rate = 0.0

    # Top 5 blocks cleaned
    block_completed = func.coalesce(
        func.sum(case((Assignment.Status == "Completed", 1), else_=0)), 0
    )
    block_total = func.count(Assignment.AssignID)
    block_rate = (cast(block_completed, Float) * 100.0) / func.nullif(block_total, 0)

    top_block_rows = (
        db.query(
            Block.BlockID,
            Block.BlockCode,
            Block.BlockName,
            Zone.ZoneCode,
            block_total.label("totalTasks"),
            block_completed.label("completedTasks"),
            func.avg(cast(Assignment.CleanRating, Float)).label("avgRating"),
        )
        .join(GASchedule, GASchedule.ScheduleID == Assignment.ScheduleID)
        .join(Space, Space.SpaceID == Assignment.SpaceID)
        .join(Floor, Floor.FloorID == Space.FloorID)
        .join(Block, Block.BlockID == Floor.BlockID)
        .join(Zone, Zone.ZoneID == Block.ZoneID)
        .filter(
            Block.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate == target_date,
        )
        .group_by(Block.BlockID, Block.BlockCode, Block.BlockName, Zone.ZoneCode)
        .order_by(desc(block_rate), desc(block_completed))
        .limit(5)
        .all()
    )

    top_blocks = []
    for r in top_block_rows:
        total = int(r.totalTasks or 0)
        completed = int(r.completedTasks or 0)
        top_blocks.append({
            "blockID": r.BlockID,
            "blockCode": r.BlockCode,
            "blockName": r.BlockName,
            "zoneCode": r.ZoneCode,
            "totalTasks": total,
            "completedTasks": completed,
            "completionRate": round((completed / total) * 100.0, 2) if total > 0 else 0.0,
            "avgRating": round(float(r.avgRating), 2) if r.avgRating is not None else None,
        })

    # Top 5 cleaners
    cleaner_completed = func.coalesce(
        func.sum(case((Assignment.Status == "Completed", 1), else_=0)), 0
    )
    cleaner_total = func.count(Assignment.AssignID)
    cleaner_rate = (cast(cleaner_completed, Float) * 100.0) / func.nullif(cleaner_total, 0)
    cleaner_avg_rating = func.avg(cast(Assignment.CleanRating, Float))

    top_cleaner_rows = (
        db.query(
            User.UserID,
            User.Fullname,
            User.Category,
            User.Shift,
            Zone.ZoneCode,
            cleaner_total.label("totalTasks"),
            cleaner_completed.label("completedTasks"),
            cleaner_avg_rating.label("avgRating"),
        )
        .join(GASchedule, GASchedule.ScheduleID == Assignment.ScheduleID)
        .join(User, User.UserID == Assignment.CleanerID)
        .outerjoin(Zone, Zone.ZoneID == User.ZoneID)
        .filter(
            GASchedule.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate == target_date,
        )
        .group_by(User.UserID, User.Fullname, User.Category, User.Shift, Zone.ZoneCode)
        .order_by(desc(cleaner_rate), desc(cleaner_avg_rating), desc(cleaner_completed))
        .limit(5)
        .all()
    )

    top_cleaners = []
    for r in top_cleaner_rows:
        total = int(r.totalTasks or 0)
        completed = int(r.completedTasks or 0)
        top_cleaners.append({
            "cleanerID": r.UserID,
            "fullname": r.Fullname,
            "category": r.Category,
            "shift": r.Shift,
            "zoneCode": r.ZoneCode,
            "totalTasks": total,
            "completedTasks": completed,
            "completionRate": round((completed / total) * 100.0, 2) if total > 0 else 0.0,
            "avgRating": round(float(r.avgRating), 2) if r.avgRating is not None else None,
        })

    # Daily completion trend (zero-filled)
    start_date = target_date - timedelta(days=trend_days - 1)
    trend_rows = (
        db.query(
            GASchedule.ScheduleDate.label("schedDate"),
            func.count(Assignment.AssignID).label("total"),
            func.coalesce(
                func.sum(case((Assignment.Status == "Completed", 1), else_=0)), 0
            ).label("completed"),
        )
        .join(GASchedule, GASchedule.ScheduleID == Assignment.ScheduleID)
        .filter(
            GASchedule.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate >= start_date,
            GASchedule.ScheduleDate <= target_date,
        )
        .group_by(GASchedule.ScheduleDate)
        .all()
    )

    trend_map = {r.schedDate: (int(r.completed or 0), int(r.total or 0)) for r in trend_rows}
    daily_trend = []
    for i in range(trend_days):
        d = start_date + timedelta(days=i)
        completed, total = trend_map.get(d, (0, 0))
        daily_trend.append({
            "date": d,
            "completedTasks": completed,
            "totalTasks": total,
            "completionRate": round((completed / total) * 100.0, 2) if total > 0 else 0.0,
        })

    # Cleanliness rating distribution
    rating_rows = (
        db.query(
            Assignment.CleanRating,
            func.count(Assignment.AssignID).label("cnt"),
        )
        .join(GASchedule, GASchedule.ScheduleID == Assignment.ScheduleID)
        .filter(
            GASchedule.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate == target_date,
            Assignment.CleanRating.isnot(None),
        )
        .group_by(Assignment.CleanRating)
        .all()
    )

    rating_counts = {r.CleanRating: int(r.cnt) for r in rating_rows}
    total_rated = sum(rating_counts.values())
    rating_distribution = [
        {
            "label": label,
            "ratingValue": val,
            "count": rating_counts.get(val, 0),
            "percentage": round((rating_counts.get(val, 0) / total_rated) * 100.0, 2)
            if total_rated > 0
            else 0.0,
        }
        for label, val in [("Bersih", 2), ("Kurang Bersih", 1), ("Kotor", 0)]
    ]

    # Attention needed (Top 10 Kotor or incomplete)
    priority_expr = case((Assignment.CleanRating == 0, 0), else_=1)
    attention_rows = (
        db.query(
            Assignment.AssignID,
            Assignment.Status,
            Assignment.CleanRating,
            Space.SpaceCode,
            Space.SpaceName,
            Block.BlockCode,
            Floor.FloorName,
            Task.TaskName,
            User.Fullname.label("cleanerName"),
        )
        .join(GASchedule, GASchedule.ScheduleID == Assignment.ScheduleID)
        .join(Space, Space.SpaceID == Assignment.SpaceID)
        .join(Floor, Floor.FloorID == Space.FloorID)
        .join(Block, Block.BlockID == Floor.BlockID)
        .join(User, User.UserID == Assignment.CleanerID)
        .outerjoin(Task, Task.TaskID == Assignment.TaskID)
        .filter(
            GASchedule.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate == target_date,
            (Assignment.CleanRating == 0) | (Assignment.Status != "Completed"),
        )
        .order_by(priority_expr, Assignment.AssignID)
        .limit(10)
        .all()
    )

    attention_needed = [
        {
            "assignID": r.AssignID,
            "spaceCode": r.SpaceCode,
            "spaceName": r.SpaceName,
            "blockCode": r.BlockCode,
            "floorName": r.FloorName,
            "taskName": r.TaskName,
            "cleanerName": r.cleanerName,
            "status": r.Status,
            "cleanRating": r.CleanRating,
            "reason": "Rated Kotor (0)" if r.CleanRating == 0 else "Incomplete Task",
        }
        for r in attention_rows
    ]

    return {
        "role": current_user.Role,
        "targetDate": target_date,
        "scopedZoneCount": len(allowed_zone_ids),
        "kpis": {
            "taskCompletionRate": {
                "value": today_metrics["completionRate"],
                "previousValue": yesterday_metrics["completionRate"],
                "changePercent": _pct_change(
                    today_metrics["completionRate"], yesterday_metrics["completionRate"]
                ),
            },
            "activeCleaners": {
                "onDuty": on_duty,
                "totalActive": total_active,
                "onLeave": on_leave,
                "attendanceRate": attendance_rate,
            },
            "avgCleanlinessScore": {
                "value": today_metrics["avgRating"],
                "previousValue": yesterday_metrics["avgRating"],
                "changePercent": _pct_change(
                    today_metrics["avgRating"], yesterday_metrics["avgRating"]
                ),
            },
            "avgTaskDurationMins": {
                "value": today_metrics["avgDurationMins"],
                "previousValue": yesterday_metrics["avgDurationMins"],
                "changePercent": _pct_change(
                    today_metrics["avgDurationMins"], yesterday_metrics["avgDurationMins"]
                ),
            },
        },
        "status": {
            "completionSummary": {
                "totalTasks": today_metrics["totalTasks"],
                "completedTasks": today_metrics["completedTasks"],
                "inProgressTasks": today_metrics["inProgressTasks"],
                "cancelledTasks": today_metrics["cancelledTasks"],
                "completionRate": today_metrics["completionRate"],
            },
            "topBlocks": top_blocks,
            "topCleaners": top_cleaners,
        },
        "dailyTrend": daily_trend,
        "ratingDistribution": rating_distribution,
        "attentionNeeded": attention_needed,
    }