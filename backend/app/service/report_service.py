from collections import defaultdict
from datetime import date, datetime
import math
from fastapi import HTTPException, status
from sqlalchemy import func
from ..models import (
    Assignment,
    Attendance,
    Block,
    Company,
    CompanyZone,
    FitnessHistory,
    Floor,
    GASchedule,
    LeaveRequest,
    Space,
    Task,
    User,
    Zone,
)


def _get_allowed_zones(db, current_user, zone_id=None):
    if current_user.Role == "Facility Admin":
        query = db.query(Zone).filter(Zone.IsActive == 1)
        if current_user.CampusCode:
            query = query.filter(Zone.CampusCode == current_user.CampusCode)
        allowed_zones = query.order_by(Zone.ZoneCode).all()
    elif current_user.Role == "Contractor":
        if not current_user.CompanyID:
            return []
        allowed_zones = (
            db.query(Zone)
            .join(CompanyZone, CompanyZone.ZoneID == Zone.ZoneID)
            .filter(
                CompanyZone.CompanyID == current_user.CompanyID,
                CompanyZone.IsActive == 1,
                Zone.IsActive == 1,
            )
            .order_by(Zone.ZoneCode)
            .all()
        )
    else:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Unauthorized role.",
        )

    if zone_id is not None:
        matched = [z for z in allowed_zones if z.ZoneID == zone_id]
        if not matched:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have access to this zone.",
            )
        return matched

    return allowed_zones


def get_report_filters(db, current_user):
    allowed_zones = _get_allowed_zones(db, current_user)
    allowed_zone_ids = [z.ZoneID for z in allowed_zones]

    if not allowed_zone_ids:
        return {
            "dates": [],
            "zones": [],
        }

    date_rows = (
        db.query(GASchedule.ScheduleDate)
        .filter(GASchedule.ZoneID.in_(allowed_zone_ids))
        .distinct()
        .order_by(GASchedule.ScheduleDate.desc())
        .all()
    )

    dates = [
        r.ScheduleDate.isoformat() if hasattr(r.ScheduleDate, "isoformat") else str(r.ScheduleDate)
        for r in date_rows
    ]

    zones = [
        {
            "zoneID": z.ZoneID,
            "zoneCode": z.ZoneCode,
            "zoneName": z.ZoneName,
        }
        for z in allowed_zones
    ]

    return {
        "dates": dates,
        "zones": zones,
    }


def _get_shift_mins(shift, target_date):
    if target_date.weekday() == 5:  # Saturday
        return 300 if shift == "1" else 0
    return 300 if shift == "2a" else 480


def get_workload_report(db, current_user, schedule_date, zone_id=None):
    try:
        parsed_date = datetime.strptime(schedule_date, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid schedule_date format. Expected YYYY-MM-DD.",
        )

    allowed_zones = _get_allowed_zones(db, current_user, zone_id)
    allowed_zone_ids = [z.ZoneID for z in allowed_zones]
    zone_map = {z.ZoneID: z for z in allowed_zones}

    if not allowed_zone_ids:
        return {
            "ScheduleDate": schedule_date,
            "ZoneFilter": zone_id,
            "Zones": [],
            "Summary": {
                "TotalCleaners": 0,
                "TotalTasks": 0,
                "TotalAssignedDuration": 0,
                "AvgWorkload": 0,
                "StdDevWorkload": 0,
            },
            "Capacity": {
                "Overall": {
                    "TotalCleaners": 0,
                    "TotalCapacity": 0,
                    "TotalTaskDuration": 0,
                    "UtilizationRatio": 0,
                },
                "Breakdown": {},
            },
            "Cleaners": [],
        }

    # Pick the latest GASchedule per ZoneID for the selected date
    latest_sched_subq = (
        db.query(
            GASchedule.ZoneID,
            func.max(GASchedule.ScheduleID).label("LatestScheduleID"),
        )
        .filter(
            GASchedule.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate == parsed_date,
        )
        .group_by(GASchedule.ZoneID)
        .subquery()
    )

    latest_schedules = (
        db.query(GASchedule)
        .join(
            latest_sched_subq,
            GASchedule.ScheduleID == latest_sched_subq.c.LatestScheduleID,
        )
        .all()
    )

    schedule_ids = [s.ScheduleID for s in latest_schedules]
    schedule_zone_map = {s.ScheduleID: s.ZoneID for s in latest_schedules}

    if not schedule_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No GA schedule found for {schedule_date}.",
        )

    rows = (
        db.query(
            Assignment.AssignID,
            Assignment.ScheduleID,
            Assignment.EstimatedDuration,
            Assignment.CleanerID,
            User.Fullname,
            User.Category,
            User.Shift,
            User.ZoneID.label("UserZoneID"),
            Space.SpaceCode,
            Space.FloorID,
            Floor.FloorCode,
            Task.TaskName,
        )
        .join(User, User.UserID == Assignment.CleanerID)
        .join(Space, Space.SpaceID == Assignment.SpaceID)
        .join(Floor, Floor.FloorID == Space.FloorID)
        .outerjoin(Task, Task.TaskID == Assignment.TaskID)
        .filter(Assignment.ScheduleID.in_(schedule_ids))
        .all()
    )

    cleaners_map = {}
    cleaner_floors = defaultdict(set)
    cleaner_jobs = defaultdict(list)

    for r in rows:
        cid = r.CleanerID
        z_id = schedule_zone_map.get(r.ScheduleID) or r.UserZoneID
        zone_obj = zone_map.get(z_id)

        if cid not in cleaners_map:
            shift_val = r.Shift or "1"
            cleaners_map[cid] = {
                "CleanerID": cid,
                "FullName": r.Fullname,
                "Category": r.Category or "Pekerja Am",
                "Shift": shift_val,
                "ZoneID": z_id,
                "ZoneCode": zone_obj.ZoneCode if zone_obj else "-",
                "ZoneName": zone_obj.ZoneName if zone_obj else "-",
                "ShiftMins": _get_shift_mins(shift_val, parsed_date),
                "TotalAssignedDuration": 0,
            }

        dur = int(r.EstimatedDuration or 0)
        cleaners_map[cid]["TotalAssignedDuration"] += dur
        cleaner_floors[cid].add(r.FloorID)

        task_label = r.TaskName or "Work Order"
        cleaner_jobs[cid].append(f"{r.SpaceCode} - {task_label} ({dur}m)")

    cleaners_list = []
    pool_groups = defaultdict(list)

    for cid, c in cleaners_map.items():
        c["AssignedFloors"] = sorted(list(cleaner_floors[cid]))
        c["AssignedJobs"] = cleaner_jobs[cid]
        cleaners_list.append(c)

        pool_key = f"Shift {c['Shift']} - {c['Category']}"
        pool_groups[pool_key].append(c)

    # Sort cleaners by ZoneCode, Shift, Category, FullName
    cleaners_list.sort(key=lambda x: (x["ZoneCode"], x["Shift"], x["Category"], x["FullName"]))

    # Build Capacity Breakdown per (Shift - Category) pool
    breakdown = {}
    overall_capacity = 0
    overall_duration = 0

    for pool_key, members in sorted(pool_groups.items()):
        shift_mins = members[0]["ShiftMins"]
        pool_cap = len(members) * shift_mins
        pool_dur = sum(m["TotalAssignedDuration"] for m in members)
        util = round(pool_dur / pool_cap, 2) if pool_cap > 0 else 0

        breakdown[pool_key] = {
            "Cleaners": len(members),
            "ShiftMins": shift_mins,
            "TotalCapacity": pool_cap,
            "TotalTaskDuration": pool_dur,
            "UtilizationRatio": util,
            "Feasible": util <= 1.0,
        }

        overall_capacity += pool_cap
        overall_duration += pool_dur

    total_cleaners = len(cleaners_list)
    overall_util = round(overall_duration / overall_capacity, 2) if overall_capacity > 0 else 0

    durations = [c["TotalAssignedDuration"] for c in cleaners_list]
    avg_workload = round(sum(durations) / total_cleaners, 1) if total_cleaners > 0 else 0
    if total_cleaners > 1:
        variance = sum((d - avg_workload) ** 2 for d in durations) / (total_cleaners - 1)
        std_dev = round(math.sqrt(variance), 2)
    else:
        std_dev = 0

    return {
        "ScheduleDate": schedule_date,
        "ZoneFilter": zone_id,
        "Zones": [
            {
                "zoneID": z.ZoneID,
                "zoneCode": z.ZoneCode,
                "zoneName": z.ZoneName,
            }
            for z in allowed_zones
        ],
        "Summary": {
            "TotalCleaners": total_cleaners,
            "TotalTasks": len(rows),
            "TotalAssignedDuration": overall_duration,
            "AvgWorkload": avg_workload,
            "StdDevWorkload": std_dev,
        },
        "Capacity": {
            "Overall": {
                "TotalCleaners": total_cleaners,
                "TotalCapacity": overall_capacity,
                "TotalTaskDuration": overall_duration,
                "UtilizationRatio": overall_util,
            },
            "Breakdown": breakdown,
        },
        "Cleaners": cleaners_list,
    }

def _compute_schedule_penalties(db, schedule, parsed_date):
    rows = (
        db.query(
            Assignment.CleanerID,
            Assignment.EstimatedDuration,
            User.Category,
            User.Shift,
            Task.RequiredCategory,
            Space.FloorID,
            Floor.BlockID,
        )
        .join(User, User.UserID == Assignment.CleanerID)
        .join(Space, Space.SpaceID == Assignment.SpaceID)
        .join(Floor, Floor.FloorID == Space.FloorID)
        .outerjoin(Task, Task.TaskID == Assignment.TaskID)
        .filter(Assignment.ScheduleID == schedule.ScheduleID)
        .all()
    )

    if not rows:
        return {
            "balance": 0.0,
            "travel": 0.0,
            "idle": 0.0,
            "hard": 0.0,
        }

    cleaner_duration = defaultdict(int)
    cleaner_blocks = defaultdict(set)
    cleaner_floors = defaultdict(set)
    cleaner_meta = {}
    hard_violations = 0.0

    for r in rows:
        cid = r.CleanerID
        dur = int(r.EstimatedDuration or 0)
        shift_val = r.Shift or "1"
        cat_val = r.Category or "Pekerja Am"

        cleaner_meta[cid] = (shift_val, cat_val)
        cleaner_duration[cid] += dur
        cleaner_floors[cid].add(r.FloorID)
        cleaner_blocks[cid].add(r.BlockID)

        if r.RequiredCategory and r.RequiredCategory != cat_val:
            hard_violations += 1.0

    # Group cleaner workloads by (shift, category) pool
    pool_durations = defaultdict(list)
    for cid, (shift_val, cat_val) in cleaner_meta.items():
        dur = cleaner_duration[cid]
        shift_limit = _get_shift_mins(shift_val, parsed_date)
        if shift_limit > 0 and dur > shift_limit:
            hard_violations += 1.0 + ((dur - shift_limit) / 60.0)
        pool_durations[(shift_val, cat_val)].append(dur)

    # Balance penalty: sum of sample std dev across active (shift, category) pools
    balance_penalty = 0.0
    idle_count = 0
    for pool_key, durations in pool_durations.items():
        for d in durations:
            if d == 0:
                idle_count += 1
        n = len(durations)
        if n > 1:
            mean_d = sum(durations) / n
            var_d = sum((d - mean_d) ** 2 for d in durations) / (n - 1)
            balance_penalty += math.sqrt(var_d)

    # Hierarchical spatial travel penalty (block 0.12, floor 0.04)
    travel_penalty = 0.0
    for cid in cleaner_meta.keys():
        extra_blocks = max(len(cleaner_blocks[cid]) - 1, 0)
        extra_floors = max(len(cleaner_floors[cid]) - 1, 0)
        travel_penalty += (extra_blocks * 0.12) + (extra_floors * 0.04)

    return {
        "balance": round(balance_penalty, 4),
        "travel": round(travel_penalty, 4),
        "idle": round(idle_count * 20.0, 4),
        "hard": round(hard_violations * 10000.0, 4),
    }


def get_ga_performance_report(db, current_user, schedule_date, zone_id=None):
    try:
        parsed_date = datetime.strptime(schedule_date, "%Y-%m-%d").date()
    except ValueError:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid schedule_date format. Expected YYYY-MM-DD.",
        )

    allowed_zones = _get_allowed_zones(db, current_user, zone_id)
    allowed_zone_ids = [z.ZoneID for z in allowed_zones]
    zone_map = {z.ZoneID: z for z in allowed_zones}

    if not allowed_zone_ids:
        return {
            "ScheduleDate": schedule_date,
            "ZoneFilter": zone_id,
            "Zones": [],
            "ZonePerformances": [],
        }

    # Latest GASchedule per ZoneID for the selected date
    latest_sched_subq = (
        db.query(
            GASchedule.ZoneID,
            func.max(GASchedule.ScheduleID).label("LatestScheduleID"),
        )
        .filter(
            GASchedule.ZoneID.in_(allowed_zone_ids),
            GASchedule.ScheduleDate == parsed_date,
        )
        .group_by(GASchedule.ZoneID)
        .subquery()
    )

    latest_schedules = (
        db.query(GASchedule)
        .join(
            latest_sched_subq,
            GASchedule.ScheduleID == latest_sched_subq.c.LatestScheduleID,
        )
        .all()
    )

    if not latest_schedules:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No GA schedule found for {schedule_date}.",
        )

    schedule_ids = [s.ScheduleID for s in latest_schedules]

    # Fetch FitnessHistory for all matched schedules in one query
    history_rows = (
        db.query(FitnessHistory)
        .filter(FitnessHistory.ScheduleID.in_(schedule_ids))
        .order_by(FitnessHistory.ScheduleID, FitnessHistory.Generation)
        .all()
    )

    history_by_schedule = defaultdict(list)
    for h in history_rows:
        history_by_schedule[h.ScheduleID].append({
            "generation": int(h.Generation),
            "bestFitness": round(float(h.BestFitness), 6),
            "avgFitness": round(float(h.AvgFitness), 6),
            "isRestart": bool(h.IsRestart),
        })

    zone_performances = []
    for sched in latest_schedules:
        z = zone_map.get(sched.ZoneID)
        history = history_by_schedule.get(sched.ScheduleID, [])

        # Determine best generation & restart count from FitnessHistory
        if history:
            min_fit = min(item["bestFitness"] for item in history)
            best_gen = next(
                (item["generation"] for item in history if abs(item["bestFitness"] - min_fit) < 1e-6),
                0,
            )
            restart_count = sum(1 for item in history if item["isRestart"])
            total_gens = sched.Generations if sched.Generations is not None else history[-1]["generation"]
        else:
            best_gen = 0
            restart_count = 0
            total_gens = sched.Generations or 0

        # Execution time in seconds
        if sched.TriggeredAt and sched.CompletedAt:
            exec_seconds = round((sched.CompletedAt - sched.TriggeredAt).total_seconds(), 2)
        else:
            exec_seconds = 0.0

        penalties = _compute_schedule_penalties(db, sched, parsed_date)

        zone_performances.append({
            "ScheduleID": sched.ScheduleID,
            "ZoneID": sched.ZoneID,
            "ZoneCode": z.ZoneCode if z else "-",
            "ZoneName": z.ZoneName if z else "-",
            "TotalCleaners": int(sched.TotalCleaners or 0),
            "TotalTasks": int(sched.TotalTasks or 0),
            "BestFitness": round(float(sched.FitnessValue or 0), 6),
            "BestGeneration": int(best_gen),
            "TotalGenerations": int(total_gens),
            "RestartCount": int(restart_count),
            "ExecutionSeconds": exec_seconds,
            "Penalties": penalties,
            "FitnessHistory": history,
        })

    zone_performances.sort(key=lambda x: x["ZoneCode"])

    return {
        "ScheduleDate": schedule_date,
        "ZoneFilter": zone_id,
        "Zones": [
            {
                "zoneID": z.ZoneID,
                "zoneCode": z.ZoneCode,
                "zoneName": z.ZoneName,
            }
            for z in allowed_zones
        ],
        "ZonePerformances": zone_performances,
    }


def _report_period(start, end):
    if end < start or (end - start).days > 92:
        raise HTTPException(400, "Choose a date range of up to 3 months")
    return start, min(end, date.today())


def _report_assignments(db, current_user, dates):
    zones = [zone.ZoneID for zone in _get_allowed_zones(db, current_user)]
    return (
        db.query(Assignment, GASchedule.ScheduleDate)
        .join(GASchedule, GASchedule.ScheduleID == Assignment.ScheduleID)
        .filter(GASchedule.ZoneID.in_(zones), GASchedule.ScheduleDate.between(*dates))
    )


def _report_clock_ins(db, dates):
    return {
        (attendance.UserID, attendance.AttendanceDate): attendance
        for attendance in db.query(Attendance).filter(Attendance.AttendanceDate.between(*dates))
    }


def _report_percentage(part, whole):
    return round(part * 100 / whole, 1) if whole else None


def _report_stats(rows, attendance):
    done = sum((assignment.Status or "").lower() == "completed" for assignment, _ in rows)
    ratings = [
        assignment.CleanRating
        for assignment, _ in rows
        if assignment.CleanRating is not None
    ]
    days = {(assignment.CleanerID, schedule_date) for assignment, schedule_date in rows}
    present = sum(
        1
        for key in days
        if key in attendance and attendance[key].ClockInTime
    )
    stats = {
        "tasks": len(rows),
        "completion": _report_percentage(done, len(rows)),
        "rating": round(sum(ratings) / len(ratings), 2) if ratings else None,
        "attendance": _report_percentage(present, len(days)),
    }
    parts = [
        (stats["completion"], 0.5),
        (None if stats["rating"] is None else stats["rating"] * 50, 0.3),
        (stats["attendance"], 0.2),
    ]
    weight = sum(weight for value, weight in parts if value is not None)
    stats["score"] = (
        round(sum(value * weight for value, weight in parts if value is not None) / weight, 1)
        if weight
        else None
    )
    return stats


def _report_verdict(score, low):
    if score is None:
        return "No data"
    return "Good" if score >= 80 else "Monitor" if score >= 60 else low


def _group_report_rows(rows, key):
    groups = {}
    for row in rows:
        group_key = key(row[0])
        if group_key is not None:
            groups.setdefault(group_key, []).append(row)
    return groups.values()


def get_contractor_performance_report(db, current_user, start, end):
    dates = _report_period(start, end)
    attendance = _report_clock_ins(db, dates)
    names = {company.CompanyID: company.CompanyName for company in db.query(Company)}
    out = []
    rows = _report_assignments(db, current_user, dates).all()
    for grouped_rows in _group_report_rows(
        rows,
        lambda assignment: assignment.cleaner.CompanyID if assignment.cleaner else None,
    ):
        stats = _report_stats(grouped_rows, attendance)
        company_id = grouped_rows[0][0].cleaner.CompanyID
        out.append({
            "name": names.get(company_id),
            **stats,
            "action": _report_verdict(stats["score"], "Review contract"),
        })
    return sorted(out, key=lambda report: report["score"] or 0)


def get_cleaner_performance_report(db, current_user, start, end):
    dates = _report_period(start, end)
    attendance = _report_clock_ins(db, dates)
    rows = (
        _report_assignments(db, current_user, dates)
        .filter(Assignment.cleaner.has(CompanyID=current_user.CompanyID))
        .all()
    )
    out = []
    for grouped_rows in _group_report_rows(rows, lambda assignment: assignment.CleanerID):
        stats = _report_stats(grouped_rows, attendance)
        out.append({
            "name": grouped_rows[0][0].cleaner.Fullname,
            **stats,
            "action": _report_verdict(stats["score"], "Needs coaching"),
        })
    return sorted(out, key=lambda report: report["score"] or 0)


def get_facility_rating_report(db, current_user, start, end):
    places = {
        space.SpaceID: (space.SpaceCode, space.SpaceName, block_name)
        for space, block_name in db.query(Space, Block.BlockName)
        .join(Floor, Floor.FloorID == Space.FloorID)
        .join(Block, Block.BlockID == Floor.BlockID)
    }
    rows = (
        _report_assignments(db, current_user, _report_period(start, end))
        .filter(Assignment.CleanRating.isnot(None))
        .all()
    )
    out = []
    for grouped_rows in _group_report_rows(
        rows,
        lambda assignment: assignment.SpaceID if assignment.SpaceID in places else None,
    ):
        ratings = [assignment.CleanRating for assignment, _ in grouped_rows]
        code, name, block_name = places[grouped_rows[0][0].SpaceID]
        average = round(sum(ratings) / len(ratings), 2)
        out.append({
            "name": f"{code} · {name}",
            "block": block_name,
            "rated": len(ratings),
            "rating": average,
            "dirty": ratings.count(0),
            "score": round(average * 50, 1),
            "action": _report_verdict(average * 50, "Inspect now"),
        })
    return sorted(out, key=lambda report: report["rating"])


def get_attendance_report(db, current_user, start, end):
    dates = _report_period(start, end)
    attendance = _report_clock_ins(db, dates)
    leave = (
        db.query(LeaveRequest)
        .filter(
            LeaveRequest.Status == "Approved",
            LeaveRequest.StartDate <= dates[1],
            LeaveRequest.EndDate >= dates[0],
        )
        .all()
    )
    rows = _report_assignments(db, current_user, dates).filter(
        Assignment.cleaner.has(CompanyID=current_user.CompanyID)
    )
    days = {
        (assignment.CleanerID, schedule_date): assignment.cleaner
        for assignment, schedule_date in rows
    }
    out = []
    for (cleaner_id, schedule_date), cleaner in days.items():
        record = attendance.get((cleaner_id, schedule_date))
        if record and record.ClockInTime:
            action = "Present"
        elif any(
            request.UserID == cleaner_id
            and request.StartDate <= schedule_date <= request.EndDate
            for request in leave
        ):
            action = "On leave"
        else:
            action = "Not clocked in" if schedule_date == date.today() else "Absent"
        format_time = lambda value: value.strftime("%H:%M") if value else None
        out.append({
            "date": str(schedule_date),
            "name": cleaner.Fullname,
            "shift": cleaner.Shift,
            "clockIn": format_time(record.ClockInTime) if record else None,
            "clockOut": format_time(getattr(record, "ClockOutTime", None)),
            "action": action,
        })
    return sorted(out, key=lambda report: (report["date"], report["name"]), reverse=True)
