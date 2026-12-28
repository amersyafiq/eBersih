from datetime import datetime
from enum import Enum
import math
import random as rnd
from collections import Counter, defaultdict
from typing import Optional

import matplotlib.pyplot as plt
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from .. import oauth2, models
from ..config import database
from ..service import ga_service
from ..service.ga_service import Assignment

import os
from concurrent.futures import ProcessPoolExecutor, as_completed

router = APIRouter(
    prefix="/ga",
    tags=['Genetic Algorithm Schedule']
)

# --- GA Parameters ---
POPULATION_SIZE = 50
NUMB_OF_ELITE_SCHEDULES = 1
TOURNAMENT_SELECTION_SIZE = 7
CROSSOVER_RATE = 0.8
MUTATION_RATE = 0.08
MAX_GENERATIONS = 500
CONVERGENCE_THRESHOLD = 20

# --- Adaptive Restart Parameters ---
RESTART_PATIENCE = 15             # Stale generations before triggering restart
MAX_FAILED_RESTARTS = 10          # Stop after this many consecutive failed restarts
RESTART_PERTURB_RATIO = 0.4       # 40% perturbed from global_best, 60% fresh random
RESTART_MUTATION_BASE = 0.15      # Perturbation rate on 1st restart
RESTART_MUTATION_STEP = 0.05      # Escalation per consecutive failed restart
RESTART_MUTATION_MAX = 0.50       # Maximum perturbation rate
STAGNATION_EPSILON = 1e-6         # Minimum fitness drop to count as improvement

# --- Penalty Weights (Minimization: closer to 0 is better) ---
W_HARD = 10000.0                  # Per hard violation / excess hour
W_IDLE = 20.0                     # Per idle cleaner in an active (shift, category)
W_BALANCE = 1.0                   # Per minute of std-dev inside each (shift, category)
W_BLOCK_TRAVEL = 0.12             # Per extra block a cleaner must visit
W_FLOOR_TRAVEL = 0.04             # Per extra floor a cleaner must visit

class CrossoverType(str, Enum):
    UNIFORM = "uniform"
    TWO_POINT = "two_point"

class MutationType(str, Enum):
    RANDOM = "random"
    NEIGHBOR = "neighbor"


class RunContext:
    def __init__(self, dbMgr, seed: Optional[int] = None):
        self.dbMgr = dbMgr
        self.seed = seed
        self.rng = rnd.Random(seed)


class Violation:
    class ViolationType(Enum):
        UNASSIGNED_TASK = 1
        CATEGORY_MISMATCH = 2
        SHIFT_MISMATCH = 3
        SHIFT_OVERLOAD = 4

    def __init__(self, violation_type, details):
        self._violation_type = violation_type
        self._details = details

    def get_violation_type(self): return self._violation_type
    def get_details(self): return self._details
    def __str__(self): return str(self._violation_type) + " " + str(self._details)


class Schedule:
    def __init__(self, run_context: RunContext):
        self._run_context = run_context
        self._dbMgr = run_context.dbMgr
        self._rng = run_context.rng
        self._assignments = []
        self._violations = []
        self._fitness = float("inf")
        self._isFitnessChanged = True
        self._fitness_breakdown = {}

    def get_assignments(self):
        self._isFitnessChanged = True
        return self._assignments

    def get_violations(self):
        self.get_fitness() # Make sure violations are up to date
        return self._violations

    def get_fitness_breakdown(self):
        self.get_fitness()
        return self._fitness_breakdown

    def get_fitness(self):
        if self._isFitnessChanged:
            self._fitness = self.calculate_fitness()
            self._isFitnessChanged = False
        return self._fitness

    # Used to prevent altering schedule of mutated/crossover schedule
    def clone(self):
        c = Schedule(self._run_context)
        for a in self._assignments:
            new_assignment = Assignment(a.get_spacejob())
            new_assignment.set_cleaner(a.get_cleaner())
            c._assignments.append(new_assignment)
        c._fitness = self._fitness
        c._isFitnessChanged = self._isFitnessChanged
        c._fitness_breakdown = dict(self._fitness_breakdown)
        return c

    def _build_blank_assignments(self):
        spacejobs = self._dbMgr.get_spacejobs()
        self._assignments = [Assignment(job) for job in spacejobs]
        self._isFitnessChanged = True
        return self

    def _eligible_cleaners(self, job):
        cleaners = self._dbMgr.get_cleaners_by_category(job.get_category())
        return [c for c in cleaners if c.get_shift() == job.get_shift()]

    def _shift_limit(self, shift):
        if self._dbMgr.get_schedule_date().weekday() == 5:
            return self._dbMgr.SATURDAY_SHIFT_MINS
        if shift == "2a":
            return self._dbMgr.WEEKNIGHT_SHIFT_MINS
        return self._dbMgr.WEEKDAY_SHIFT_MINS

    def initialize(self):
        self._build_blank_assignments()
        for a in self._assignments:
            pool = self._eligible_cleaners(a.get_spacejob())
            if pool: a.set_cleaner(self._rng.choice(pool))
        return self

    def calculate_fitness(self):
        self._violations = []
        cleaners = self._dbMgr.get_cleaners()

        workload = {c.get_user_id(): 0.0 for c in cleaners}
        blocks_touched = {c.get_user_id(): set() for c in cleaners}
        floors_touched = {c.get_user_id(): set() for c in cleaners}

        # HC_1, HC_2, HC_3
        for a in self._assignments:
            cleaner = a.get_cleaner()
            job = a.get_spacejob()
            duration = job.get_total_duration() or 0

            # HC_1 (Unassigned)
            if cleaner is None:
                self._violations.append(Violation(Violation.ViolationType.UNASSIGNED_TASK, job))
                continue
            # HC_2 (Category)
            if (cleaner.get_category() or "").strip() != (job.get_category() or "").strip():
                self._violations.append(Violation(Violation.ViolationType.CATEGORY_MISMATCH, job))
                continue
            # HC_3 (Shift)
            if (cleaner.get_shift() or "").strip() != (job.get_shift() or "").strip():
                self._violations.append(Violation(Violation.ViolationType.SHIFT_MISMATCH, job))
                continue

            cleaner_id = cleaner.get_user_id()
            workload[cleaner_id] += duration
            space = job.get_space()
            blocks_touched[cleaner_id].add(space.get_block_id())
            floors_touched[cleaner_id].add(space.get_floor_id())

        # HC_4
        for c in cleaners:
            cleaner_id = c.get_user_id()
            shift = c.get_shift()
            shift_limit = self._shift_limit(shift)
            total = workload[cleaner_id]

            # HC_4 (Shift overload)
            if total > shift_limit:
                self._violations.append(Violation(Violation.ViolationType.SHIFT_OVERLOAD, (c, total - shift_limit)))

        # Hard Penalty
        hard_penalty = 0.0
        for v in self._violations:
            t = v.get_violation_type()
            if t in (
                Violation.ViolationType.UNASSIGNED_TASK,
                Violation.ViolationType.CATEGORY_MISMATCH,
                Violation.ViolationType.SHIFT_MISMATCH,
            ):
                hard_penalty += 1.0
            elif t == Violation.ViolationType.SHIFT_OVERLOAD:
                _, excess = v.get_details()
                hard_penalty += 1.0 + (excess / 60.0) # 1 + excess time in hour

        # SC_1 (Workload Equity)
        groups = defaultdict(list)
        for c in cleaners:
            shift = c.get_shift()
            groups[(shift, c.get_category())].append(workload[c.get_user_id()])

        balance = 0.0
        idle = 0.0
        for durs in groups.values():
            if len(durs) > 1 and sum(durs) > 0:
                mean = sum(durs) / len(durs)
                balance += math.sqrt(sum((d - mean) ** 2 for d in durs) / (len(durs) - 1))
                idle += sum(1 for d in durs if d == 0)

        # SC_2 (Inter-floor travel)
        block_travel = sum(max(0, len(b) - 1) for b in blocks_touched.values())
        floor_travel = sum(max(0, len(f) - 1) for f in floors_touched.values())

        total_hard = W_HARD * hard_penalty
        total_balance = W_BALANCE * balance
        total_travel = (W_BLOCK_TRAVEL * block_travel) + (W_FLOOR_TRAVEL * floor_travel)
        total_idle = W_IDLE * idle

        self._fitness_breakdown = {
            "hard_penalty": round(total_hard, 4),
            "balance_penalty": round(total_balance, 4),
            "travel_penalty": round(total_travel, 4),
            "idle_penalty": round(total_idle, 4),
            "violations": len(self._violations),
        }

        return total_hard + total_balance + total_travel + total_idle


class Population:
    def __init__(self, size, run_context: RunContext):
        self._run_context = run_context
        self._schedules = [Schedule(run_context).initialize() for _ in range(size)]

    def get_schedules(self): return self._schedules


class GeneticAlgorithm:
    def __init__(
            self, 
            run_context: RunContext,
            population_size=POPULATION_SIZE, 
            crossover_type: CrossoverType = CrossoverType.TWO_POINT, 
            mutation_type: MutationType = MutationType.NEIGHBOR
    ):
        self._run_context = run_context
        self._rng = run_context.rng
        self._population_size = population_size
        self._crossover_type = crossover_type
        self._mutation_type = mutation_type

    def evolve(self, pop, mutation_rate=MUTATION_RATE):
        return self._mutate_population(self._crossover_population(pop), mutation_rate)

    def _crossover_population(self, pop):
        schedules = sorted(pop.get_schedules(), key=lambda s: s.get_fitness())
        new_pop = Population(0, self._run_context)

        for i in range(NUMB_OF_ELITE_SCHEDULES):
            new_pop.get_schedules().append(schedules[i].clone())

        while len(new_pop.get_schedules()) < self._population_size:
            p1 = self._select_tournament_selection(schedules)
            p2 = self._select_tournament_selection(schedules)
            if self._rng.random() < CROSSOVER_RATE:
                child = self._crossover_schedule(p1, p2)
            else:
                child = p1.clone()
            new_pop.get_schedules().append(child)

        return new_pop 

    def _mutate_population(self, pop, mutation_rate=MUTATION_RATE):
        for i in range(NUMB_OF_ELITE_SCHEDULES, len(pop.get_schedules())):
            self._mutate_schedule(pop.get_schedules()[i], mutation_rate)
        return pop

    def _crossover_schedule(self, s1, s2):
        child = Schedule(self._run_context)._build_blank_assignments()
        a1, a2 = s1._assignments, s2._assignments
        n = len(a1)
        if self._crossover_type == CrossoverType.TWO_POINT and n >= 2:
            # Two-Point crossover
            p1, p2 = sorted(self._rng.sample(range(n), 2))
            for i, assignment in enumerate(child._assignments):
                source = a1[i] if p1 <= i < p2 else a2[i]
                assignment.set_cleaner(source.get_cleaner())
        else:
            # Uniform crossover
            for i, assignment in enumerate(child._assignments):
                source = a1[i] if self._rng.random() > 0.5 else a2[i]
                assignment.set_cleaner(source.get_cleaner())
        return child

    def _mutate_schedule(self, schedule, mutation_rate=MUTATION_RATE):
        assignments = schedule.get_assignments()
        n = len(assignments)

        for i, a in enumerate(assignments):
            if self._rng.random() >= mutation_rate:
                continue
            pool = schedule._eligible_cleaners(a.get_spacejob())
            if not pool:
                continue
            if self._mutation_type == MutationType.NEIGHBOR and n > 1 and self._rng.random() < 0.5:
                neighbor_idx = i - 1 if i > 0 else i + 1
                neighbor = assignments[neighbor_idx].get_cleaner()
                if neighbor in pool:
                    a.set_cleaner(neighbor)
                    continue
            # Standard random mutation (also fallback if neighbor isn't eligible)
            a.set_cleaner(self._rng.choice(pool))
        return schedule

    def _select_tournament_selection(self, schedules):
        contenders = self._rng.sample(schedules, min(len(schedules), TOURNAMENT_SELECTION_SIZE))
        return min(contenders, key=lambda s: s.get_fitness())

    def restart(self, global_best, restart_mutation_rate):
        new_pop = Population(0, self._run_context)

        # Preserve the single global best unchanged (Elitism Count = 1)
        new_pop.get_schedules().append(global_best.clone())

        # Fill 40% (RESTART_PERTURB_RATIO) with mutated copies of global_best
        perturb_count = int((self._population_size - 1) * RESTART_PERTURB_RATIO)
        for _ in range(perturb_count):
            candidate = global_best.clone()
            self._mutate_schedule(candidate, mutation_rate=restart_mutation_rate)
            new_pop.get_schedules().append(candidate)

        # Fill the remaining 60% with fresh random schedules for diversity
        while len(new_pop.get_schedules()) < self._population_size:
            new_pop.get_schedules().append(Schedule(self._run_context).initialize())

        return new_pop

def find_fittest_schedule(
    run_context: RunContext,
    use_restart=True,
    crossover_type: CrossoverType = CrossoverType.TWO_POINT,
    mutation_type: MutationType = MutationType.NEIGHBOR,
    max_generations=MAX_GENERATIONS,
    population_size=POPULATION_SIZE
):
    population = Population(population_size, run_context)
    ga = GeneticAlgorithm(
        run_context,
        population_size=population_size, 
        crossover_type=crossover_type, 
        mutation_type=mutation_type
    )

    best = min(population.get_schedules(), key=lambda s: s.get_fitness())
    best_fitness = best.get_fitness()
    best_generation = 0

    since_improvement = 0
    failed_restarts = 0
    total_restarts = 0

    gen0_fitnesses = [s.get_fitness() for s in population.get_schedules()]
    fitness_history = [{
        "generation": 0,
        "best_fitness": round(best_fitness, 6),
        "avg_fitness": round(sum(gen0_fitnesses) / len(gen0_fitnesses), 6),
        "is_restart": False,
    }]    

    for generation in range(1, max_generations + 1):
        # Stop if fitness score = 0
        if best_fitness <= STAGNATION_EPSILON: break

        # Standard GA early-stop when use_restart=False
        if not use_restart and since_improvement >= CONVERGENCE_THRESHOLD: break

        population = ga.evolve(population, mutation_rate=MUTATION_RATE)
        
        current = min(population.get_schedules(), key=lambda s: s.get_fitness())
        current_fitness = current.get_fitness()

        if current_fitness < best_fitness - STAGNATION_EPSILON:
            best = current.clone()
            best_fitness = best.get_fitness()
            best_generation = generation
            since_improvement = 0
            failed_restarts = 0
        else:
            since_improvement += 1

        is_restart = False
        if use_restart and since_improvement >= RESTART_PATIENCE:
            if failed_restarts >= MAX_FAILED_RESTARTS:
                gen_fitnesses = [s.get_fitness() for s in population.get_schedules()]
                fitness_history.append({
                    "generation": generation,
                    "best_fitness": round(best_fitness, 6),
                    "avg_fitness": round(sum(gen_fitnesses) / len(gen_fitnesses), 6),
                    "is_restart": False,
                })
                break

            restart_mutation_rate = min(
                RESTART_MUTATION_MAX,
                RESTART_MUTATION_BASE + (RESTART_MUTATION_STEP * failed_restarts)
            )
            population = ga.restart(best, restart_mutation_rate)
            total_restarts += 1
            failed_restarts += 1
            since_improvement = 0
            is_restart = True

        gen_fitnesses = [s.get_fitness() for s in population.get_schedules()]
        fitness_history.append({
            "generation": generation,
            "best_fitness": round(best_fitness, 6),
            "avg_fitness": round(sum(gen_fitnesses) / len(gen_fitnesses), 6),
            "is_restart": is_restart,
        })

    return best, best_generation, total_restarts, fitness_history


class DisplayMgr:
    @staticmethod
    def _shift_limit(dbMgr, shift: str) -> int:
        if dbMgr.get_schedule_date().weekday() == 5:
            return dbMgr.SATURDAY_SHIFT_MINS
        if shift == "2a":
            return dbMgr.WEEKNIGHT_SHIFT_MINS
        return dbMgr.WEEKDAY_SHIFT_MINS

    @staticmethod
    def capacity_report(dbMgr, print_summary: bool = True) -> dict:
        cleaners = dbMgr.get_cleaners()
        jobs = dbMgr.get_spacejobs()

        # Group counts and durations by (shift, category)
        cleaner_counts = defaultdict(int)
        for c in cleaners:
            cleaner_counts[(c.get_shift(), c.get_category())] += 1

        task_durations = defaultdict(int)
        for job in jobs:
            task_durations[(job.get_shift(), job.get_category())] += job.get_total_duration()

        all_keys = sorted(set(cleaner_counts.keys()) | set(task_durations.keys()))

        breakdown = {}
        total_cleaners = 0
        total_capacity = 0
        total_duration = 0

        for shift, category in all_keys:
            count = cleaner_counts[(shift, category)]
            limit = DisplayMgr._shift_limit(dbMgr, shift)
            capacity = count * limit
            duration = task_durations[(shift, category)]
            ratio = round(duration / capacity, 2) if capacity > 0 else None

            label = f"Shift {shift} - {category}"
            breakdown[label] = {
                "Cleaners": count,
                "ShiftMins": limit,
                "TotalCapacity": capacity,
                "TotalTaskDuration": duration,
                "UtilizationRatio": ratio,
                "Feasible": (duration <= capacity) if capacity > 0 else (duration == 0),
            }

            total_cleaners += count
            total_capacity += capacity
            total_duration += duration

        report = {
            "Overall": {
                "TotalCleaners": total_cleaners,
                "TotalCapacity": total_capacity,
                "TotalTaskDuration": total_duration,
                "UtilizationRatio": round(total_duration / total_capacity, 2) if total_capacity > 0 else None,
            },
            "Breakdown": breakdown,
        }
        return report


def run_zone_ga(
    zone_id: int,
    schedule_date: datetime,
    use_restart: bool,
    crossover_type: CrossoverType,
    mutation_type: MutationType,
    seed: Optional[int],
    save_to_db: bool,
    include_history: bool,
):
    triggered_at = datetime.now()
    db = database.SessionLocal()

    try:
        dbMgr = ga_service.DBMgr(db, zone_id, schedule_date)
        run_context = RunContext(dbMgr, seed)
        capacity = DisplayMgr.capacity_report(dbMgr)

        if dbMgr.get_number_of_cleaners() == 0:
            return {
                "ZoneID": zone_id,
                "Success": False,
                "Error": "No available cleaners in this zone for the selected date.",
            }
        if dbMgr.get_number_of_spacejobs() == 0:
            return {
                "ZoneID": zone_id,
                "Success": False,
                "Error": "No available space jobs found in this zone for the selected date.",
            }

        best_schedule, best_gen, restart_count, fitness_history = find_fittest_schedule(
            run_context,
            use_restart=use_restart,
            max_generations=MAX_GENERATIONS,
            population_size=POPULATION_SIZE,
            crossover_type=crossover_type,
            mutation_type=mutation_type,
        )
        completed_at = datetime.now()

        schedule_id = None
        if save_to_db:
            ga_schedule = models.GASchedule(
                ScheduleDate=schedule_date,
                TriggeredAt=triggered_at,
                CompletedAt=completed_at,
                FitnessValue=round(best_schedule.get_fitness(), 6),
                Generations=len(fitness_history) - 1,
                TotalTasks=dbMgr.get_number_of_tasks(),
                TotalCleaners=dbMgr.get_number_of_cleaners(),
                ZoneID=zone_id,
            )
            db.add(ga_schedule)
            db.flush()
            schedule_id = ga_schedule.ScheduleID

            db.bulk_save_objects([
                models.FitnessHistory(
                    Generation=h["generation"],
                    BestFitness=h["best_fitness"],
                    AvgFitness=h["avg_fitness"],
                    IsRestart=h["is_restart"],
                    ScheduleID=schedule_id,
                )
                for h in fitness_history
            ])

            assignment_rows = []
            for a in best_schedule.get_assignments():
                c = a.get_cleaner()
                if c is None:
                    continue
                job = a.get_spacejob()
                for st in job.get_spacetasks():
                    assignment_rows.append(
                        models.Assignment(
                            Status="Pending",
                            EstimatedDuration=st.get_estimated_duration(),
                            SpaceID=job.get_space().get_space_id(),
                            TaskID=st.get_task().get_task_id(),
                            ScheduleID=schedule_id,
                            CleanerID=c.get_user_id(),
                        )
                    )
            db.bulk_save_objects(assignment_rows)
            db.commit()

        cleaners = {}
        unassigned = []
        for a in best_schedule.get_assignments():
            c = a.get_cleaner()
            job = a.get_spacejob()
            if c is None:
                unassigned.append(str(job))
                continue
            entry = cleaners.setdefault(c.get_user_id(), {
                "CleanerID": c.get_user_id(),
                "FullName": c.get_fullname(),
                "Category": c.get_category(),
                "Shift": c.get_shift(),
                "TotalAssignedDuration": 0,
                "AssignedFloors": set(),
                "AssignedJobs": [],
            })
            entry["TotalAssignedDuration"] += job.get_total_duration()
            entry["AssignedFloors"].add(job.get_space().get_floor_id())
            entry["AssignedJobs"].append(str(job))

        for entry in cleaners.values():
            entry["AssignedFloors"] = sorted(entry["AssignedFloors"])

        return {
            "ZoneID": zone_id,
            "Success": True,
            "ScheduleID": schedule_id,
            "Time": completed_at.isoformat(),
            "ExecutionSeconds": round((completed_at - triggered_at).total_seconds(), 3),
            "Settings": {
                "UseRestart": use_restart,
                "CrossoverType": crossover_type.value if hasattr(crossover_type, "value") else crossover_type,
                "MutationType": mutation_type.value if hasattr(mutation_type, "value") else mutation_type,
                "PopulationSize": POPULATION_SIZE,
                "MaxGenerations": MAX_GENERATIONS,
                "Seed": seed,
            },
            "BestGeneration": best_gen,
            "TotalGenerations": len(fitness_history) - 1,
            "RestartCount": restart_count,
            "Fitness": round(best_schedule.get_fitness(), 6),
            "Capacity": capacity,
            "FitnessBreakdown": best_schedule.get_fitness_breakdown(),
            "Violations": len(best_schedule.get_violations()),
            "UnassignedJobs": unassigned,
            "FitnessHistory": fitness_history if include_history else [],
            "Cleaners": list(cleaners.values()),
        }
    except Exception as e:
        db.rollback()
        return {
            "ZoneID": zone_id,
            "Success": False,
            "Error": str(e),
        }
    finally:
        db.close()
        

@router.post("/run", status_code=status.HTTP_201_CREATED)
def generate_schedule(
    zone_id: int,
    schedule_date: datetime,
    use_restart: bool = True,
    crossover_type: CrossoverType = CrossoverType.TWO_POINT,
    mutation_type: MutationType = MutationType.NEIGHBOR,
    seed: Optional[int] = None,
    save_to_db: bool = False,
    include_history: bool = False,
    api_key: str = Depends(oauth2.require_system_key)
):
    result = run_zone_ga(
        zone_id=zone_id,
        schedule_date=schedule_date,
        use_restart=use_restart,
        crossover_type=crossover_type,
        mutation_type=mutation_type,
        seed=seed,
        save_to_db=save_to_db,
        include_history=include_history,
    )

    if not result["Success"]:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            detail=result["Error"],
        )

    return result
    

@router.post("/run-all", status_code=status.HTTP_201_CREATED)
def generate_all_schedules(
    zone_id: int,
    schedule_date: datetime,
    use_restart: bool = True,
    crossover_type: CrossoverType = CrossoverType.TWO_POINT,
    mutation_type: MutationType = MutationType.NEIGHBOR,
    seed: Optional[int] = None,
    save_to_db: bool = False,
    include_history: bool = False,
    db: Session = Depends(database.get_db),
    api_key: str = Depends(oauth2.require_system_key)
):    
    zone_ids = [
        z.ZoneID
        for z in db.query(models.Zone.ZoneID).order_by(models.Zone.ZoneID).all()
    ]
    if not zone_ids:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="No zones found.",
        )

    max_workers = min(len(zone_ids), os.cpu_count() or 1, 4)
    results = []
    with ProcessPoolExecutor(max_workers=max_workers) as executor:
        futures = [
            executor.submit(
                run_zone_ga,
                zone_id,
                schedule_date,
                use_restart,
                crossover_type,
                mutation_type,
                seed,
                save_to_db,
                include_history,
            )
            for zone_id in zone_ids
        ]
        for future in as_completed(futures):
            results.append(future.result())

    # Preserve consistent ZoneID order
    results.sort(key=lambda r: r["ZoneID"])
    return {
        "Success": all(r["Success"] for r in results),
        "MaxWorker": max_workers,
        "Results": results,
    }