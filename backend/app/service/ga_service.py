from collections import Counter, defaultdict
from datetime import datetime, date, timedelta
import calendar
import math
import statistics

from fastapi import HTTPException, status
from sqlalchemy import and_, func
from sqlalchemy.orm import Session

from .. import models


class Space:
	def __init__(self, space_id, space_code, space_name, space_type, floor_id, block_id, space_description, space_area, space_epu, taskgroup_id):
		self._space_id = space_id
		self._space_code = space_code
		self._space_name = space_name
		self._space_type = space_type
		self._floor_id = floor_id
		self._block_id = block_id
		self._space_description = space_description
		self._space_area = space_area
		self._space_epu = space_epu
		self._taskgroup_id = taskgroup_id

	def get_space_id(self): return self._space_id
	def get_space_code(self): return self._space_code
	def get_space_name(self): return self._space_name
	def get_space_type(self): return self._space_type
	def get_floor_id(self): return self._floor_id
	def get_block_id(self): return self._block_id
	def get_space_description(self): return self._space_description
	def get_space_area(self): return self._space_area
	def get_space_epu(self): return self._space_epu
	def get_taskgroup_id(self): return self._taskgroup_id

	def __str__(self): return str(self._space_code)
	def __repr__(self): return self.__str__()


class Task:
	def __init__(self, task_id, task_name, task_type, required_category, duration_basis, duration_value):
		self._task_id = task_id
		self._task_name = task_name
		self._task_type = task_type
		self._required_category = required_category
		self._duration_basis = duration_basis
		self._duration_value = duration_value

	def get_task_id(self): return self._task_id
	def get_task_name(self): return self._task_name
	def get_task_type(self): return self._task_type
	def get_required_category(self): return self._required_category
	def get_duration_basis(self): return self._duration_basis
	def get_duration_value(self): return self._duration_value

	def __str__(self): return str(self._task_name)
	def __repr__(self): return self.__str__()


# A task specific to a space
class SpaceTask:
	def __init__(self, space, task, slot, estimated_duration):
		self._space = space
		self._task = task
		self._slot = slot
		self._estimated_duration = estimated_duration

	def get_space(self): return self._space
	def get_task(self): return self._task
	def get_slot(self): return self._slot
	def get_estimated_duration(self): return self._estimated_duration

	def __str__(self): return str(self._task) + " @ " + str(self._space) + " (" + str(self._estimated_duration) + "m) "
	def __repr__(self): return self.__str__()


# Group of tasks specific to a space
class SpaceJob:
	def __init__(self, space, category, shift, spacetasks):
		self._space = space
		self._category = category  # Pekerja Am, Mesin Operator
		self._shift = shift	 # SHIFT_1, SHIFT_2a, SHIFT_3
		self._spacetasks = spacetasks
		self._total_duration = sum(st.get_estimated_duration() for st in spacetasks)

	def get_space(self): return self._space
	def get_category(self): return self._category
	def get_shift(self): return self._shift
	def get_spacetasks(self): return self._spacetasks
	def get_task_count(self): return len(self._spacetasks)
	def get_total_duration(self): return self._total_duration

	def __str__(self): return self._space.get_space_code() + " - " + self._category + " (" + str(self._total_duration) + "m)"
	def __repr__(self): return self.__str__()


class Cleaner:
	def __init__(self, user_id, fullname, category, shift):
		self._user_id = user_id
		self._fullname = fullname
		self._category = category
		self._shift = shift

	def get_user_id(self): return self._user_id
	def get_fullname(self): return self._fullname
	def get_category(self): return self._category
	def get_shift(self): return self._shift

	def __str__(self): return str(self._fullname)
	def __repr__(self): return self.__str__()


class Assignment:
    def __init__(self, spacejob):
        self._cleaner = None
        self._spacejob = spacejob

    def get_spacejob(self): return self._spacejob
    def get_cleaner(self): return self._cleaner
    def set_cleaner(self, cleaner): self._cleaner = cleaner
        
    def __str__(self): return f"{self._spacejob} -> {self._cleaner}"
    def __repr__(self): return self.__str__()


class DBMgr:
	WEEKDAY_SHIFT_MINS = 480
	WEEKNIGHT_SHIFT_MINS = 300
	SATURDAY_SHIFT_MINS = 300

	WORKING_DAYS_PER_WEEK = 6
	WORKING_DAYS_PER_MONTH = 26

	DURATION_HISTORY_WINDOW_DAYS = 30

	MIN_DURATION_BY_TASK_TYPE = {
		"General": 1,
		"Washroom": 1,
		"Specialized": 3,
	}

	def __init__(self, db: Session, zone_id: int, schedule_date: date):
		self._db = db
		self._zone_id = zone_id
		self._schedule_date = schedule_date
		self._cleaners = self.select_cleaners()
		self._duration_history = self.select_duration_history()
		self._spacejobs = self.select_spacejobs()
		self._number_of_spacejobs = len(self._spacejobs)
		self._number_of_tasks = sum(job.get_task_count() for job in self._spacejobs)
		self._number_of_cleaners = len(self._cleaners)
	
	# Fetch cleaners for the zone (excl. those on approve leave)
	def select_cleaners(self):
		if not self._zone_id: return []
		on_leave_subquery = self._db.query(models.LeaveRequest.UserID).filter(
			models.LeaveRequest.Status == "Approved",
			models.LeaveRequest.StartDate <= self._schedule_date,
			models.LeaveRequest.EndDate >= self._schedule_date
		).subquery()

		cleaners = self._db.query(models.User).filter(
			models.User.ZoneID == self._zone_id,
			models.User.Role == "Cleaner",
			models.User.IsActive == True,
			models.User.Shift != None,
			models.User.Category != None,
			~models.User.UserID.in_(on_leave_subquery)
		)
		if self._schedule_date.weekday() == 5:
			cleaners = cleaners.filter(models.User.Shift == "1")
		cleaners = cleaners.all()

		return [
			Cleaner(
				c.UserID, 
				c.Fullname, 
				(c.Category or "").strip(),
				(c.Shift or "").strip().lower(),
			) 
			for c in cleaners
		]

	# Fetch the duration history for each spacetask
	def select_duration_history(self):
		window_start = self._schedule_date - timedelta(days=self.DURATION_HISTORY_WINDOW_DAYS)

		rows = (
			self._db.query(
				models.Assignment.SpaceID,
				models.Assignment.TaskID,
				models.Assignment.StartTime,
				models.Assignment.EndTime,
				models.Assignment.EstimatedDuration,
				models.GASchedule.ScheduleDate,
			)
			.join(models.GASchedule, models.Assignment.ScheduleID == models.GASchedule.ScheduleID)
			.filter(
				models.GASchedule.ZoneID == self._zone_id,
				models.Assignment.Status == "Completed",
				models.Assignment.StartTime.isnot(None),
				models.Assignment.EndTime.isnot(None),
				models.GASchedule.ScheduleDate >= window_start,
				models.GASchedule.ScheduleDate <= self._schedule_date,
			)
			.all()
		)

		history = {}
		for space_id, task_id, start_time, end_time, estimated_duration, schedule_date in rows:
			if estimated_duration == 0 and start_time and end_time:
				estimated_duration = self._time_diff_minutes(start_time, end_time)
			history.setdefault((space_id, task_id), []).append((schedule_date, estimated_duration))

		for key in history:
			history[key].sort(key=lambda pair: pair[0], reverse=True)
		return history

	# Fetch all spacetasks in a zone (select columns directly to avoid ORM PK deduplication)
	def select_spacetasks(self):
		return (
			self._db.query(
				models.Space,
				models.Task,
				models.TaskGroupTask.Slot,
				models.TaskGroupTask.FrequencyType,
				models.TaskGroupTask.FrequencyValue,
				models.Block.BlockID,
			)
			.join(models.Floor, models.Floor.FloorID == models.Space.FloorID)
			.join(models.Block, models.Floor.BlockID == models.Block.BlockID)
			.join(models.TaskGroupTask, models.Space.TaskGroupID == models.TaskGroupTask.TaskGroupID)
			.join(models.Task, models.TaskGroupTask.TaskID == models.Task.TaskID)
			.filter(
				models.Block.ZoneID == self._zone_id,
				models.Space.IsActive == True,
				models.Task.IsActive == True,
				models.TaskGroupTask.IsActive == True,
				models.Space.TaskGroupID != None,
				func.lower(func.trim(models.TaskGroupTask.FrequencyType)).in_(("daily", "weekly", "monthly")),
			)
			.all()
		)

	# Fetch group of tasks in a space of a zone
	def select_spacejobs(self):
		spacetasks = self.select_spacetasks()
		is_saturday = self._schedule_date.weekday() == 5

		space_cache = {}
		grouped = defaultdict(list)  # (space_id, category, shift) -> [...SpaceTask]

		for space, task, slot, freq_type, freq_value, block_id in spacetasks:
			if is_saturday:
				if space.SpaceDescription and space.SpaceDescription.lower().startswith("pejabat"): continue
				if (slot or "").strip().lower() == "evening": continue
			if not self._is_task_due(space.SpaceID, space.SpaceDescription, freq_type, freq_value): continue

			if space.SpaceID not in space_cache:
				space_cache[space.SpaceID] = Space(
					space.SpaceID,
					space.SpaceCode,
					space.SpaceName,
					space.SpaceType,
					space.FloorID,
					block_id,
					space.SpaceDescription,
					space.SpaceArea,
					space.SpaceEPU,
					space.TaskGroupID,
				)
			space_obj = space_cache[space.SpaceID]

			category = (task.RequiredCategory or "").strip()
			shift = self._get_shift(space.TaskGroupID, slot)
			history = self._duration_history.get((space.SpaceID, task.TaskID), [])
			duration = self._estimate_duration(space_obj, task, history)
			task_obj = Task(
				task.TaskID,
				task.TaskName,
				task.TaskType,
				category,
				task.DurationBasis,
				task.DurationValue,
			)
			grouped[(space.SpaceID, category, shift)].append(
				SpaceTask(space_obj, task_obj, slot, duration)
			)

		groups = []
		for (space_id, category, shift) in sorted(
            grouped,
            key=lambda k: (
                k[2],                                # 1. shift ("1", "2a")
                k[1],                                # 2. category ("Pekerja Am", "Operator Mesin")
                space_cache[k[0]].get_block_id(),    # 3. block
                space_cache[k[0]].get_floor_id(),    # 4. floor
                k[0],                                # 5. space_id
            ),
        ):
			groups.append(SpaceJob(space_cache[space_id], category, shift, grouped[(space_id, category, shift)]))

		return groups



	def get_cleaners_by_category(self, category): return [c for c in self._cleaners if c.get_category() == category]
	def get_cleaners_by_shift(self, shift): return [c for c in self._cleaners if c.get_shift() == shift]
 	
	def get_schedule_date(self): return self._schedule_date
	def get_cleaners(self): return self._cleaners
	def get_spacejobs(self): return self._spacejobs
	def get_number_of_spacejobs(self): return self._number_of_spacejobs
	def get_number_of_tasks(self): return self._number_of_tasks
	def get_number_of_cleaners(self): return self._number_of_cleaners
	

	# To calculate difference in time
	def _time_diff_minutes(self, start_time, end_time):
		delta = datetime.combine(date.min, end_time) - datetime.combine(date.min, start_time)
		return delta.total_seconds() / 60

	# To calculate each spacetask estimated duration
	def _estimate_duration(self, space, task, duration_history):
		recent = sorted(duration_history, key=lambda x: x[0], reverse=True)[:5]
		durations = [minutes for _, minutes in recent]
		if len(durations) >= 3:
			estimate = statistics.median(durations)
		elif task.DurationBasis == "Area" and space.get_space_area():
			estimate = task.DurationValue * space.get_space_area() + 1
		else:
			estimate = task.DurationValue
		floor = self.MIN_DURATION_BY_TASK_TYPE.get(task.TaskType, 3)
		return round(max(estimate, floor))

	# To count the working day of the month
	def _working_day_of_month(self, is_office):
		max_weekday = 5 if is_office else 6  # Mon-Fri for Pejabat, Mon-Sat otherwise
		d = self._schedule_date.replace(day=1)
		working_days = 0
		while d < self._schedule_date:
			if d.weekday() < max_weekday:
				working_days += 1
			d += timedelta(days=1)
		return working_days

	# To check if the task is due on today's date
	def _is_task_due(self, space_id, space_description, freq_type, freq_value):
		freq_type = (freq_type or "").strip().lower()
		freq = max(1, freq_value or 1)

		if freq_type == "daily": return True

		weekday = self._schedule_date.weekday()  # 0=Mon .. 5=Sat
		is_office = bool(space_description and space_description.lower().startswith("pejabat"))

		if freq_type == "weekly":
			period = 5 if is_office else self.WORKING_DAYS_PER_WEEK  # 5 for Pejabat (Excl. Sat), 6 otherwise
			if weekday >= period: return False
			day_index = weekday
		elif freq_type == "monthly":
			period = 22 if is_office else self.WORKING_DAYS_PER_MONTH  # Working days - 4 Saturdays
			day_index = self._working_day_of_month(is_office) % period
		else:
			return False

		# Evenly space `freq` occurrences across `period`, staggered by space_id
		offset = space_id % period
		due_days = {int((offset + i * (period / freq)) % period) for i in range(freq)}
		return day_index in due_days

	# To get the shift of a spacetask
	def _get_shift(self, task_group_id, slot):
		if self._schedule_date.weekday() == 5:
			return "1"   # Saturday uses Shift 1 crew (capped at 300 mins in GA)
		if task_group_id in (1, 3) and (slot or "").strip().lower() == "evening":
			return "2a"  # Mon-Fri 16:30 - 21:30 (Lecture Rooms & Washrooms)
		return "1"       # Mon-Fri 07:30 - 16:30