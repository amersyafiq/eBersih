# eBERSIH: UiTM Cleaning Management System with Adaptive Restart Genetic Algorithm for Equitable Workforce Scheduling

## 1. Academic Foundation & Project Overview

eBERSIH is a multi-platform Final Year Project (FYP) built for UiTM Shah Alam (primary case study) to automate and optimize daily campus cleaning schedules in alignment with official UiTM C6 tender specifications.

### 1.1 Problem Statement

* **Manual NP-Hard Scheduling:** UiTM outsources campus cleaning to private contractors who manually assign tasks across facility spaces. Determining optimal daily allocations within working-hour limits is an NP-hard problem that scales poorly as spaces and constraints increase.

* **Inequitable Workload Distribution:** Static, fixed-territory assignments ignore differences in room area, task frequency, staff category, and actual task duration, leaving some cleaners overloaded and others underutilized.

* **Operational & Health Impacts:** Disproportionate workloads increase physical/ergonomic injuries and mental stress, degrading cleaning quality and driving rework or extra costs.

* **Standard GA Limitations:** Conventional Genetic Algorithms frequently suffer from premature convergence and population stagnation in heavily constrained scheduling problems, trapping solutions in suboptimal workload variance.

### 1.2 Research Objectives

1. Formulate an Adaptive Restart Genetic Algorithm (ARGA) optimization model for equitable workload distribution in cleaning task assignments at UiTM facilities.

2. Develop eBERSIH, a multi-platform Cleaning Management System integrating the formulated ARGA engine.

3. Evaluate the effectiveness of eBERSIH in terms of workload variance minimization, optimization performance, and system functionality.

### 1.3 Scope of Study

* **Optimization Scope:** Daily zone-level task scheduling via ARGA to minimize workload variance across available cleaners by category (Pekerja Am, Operator Mesin) while satisfying hard constraints and minimizing inter-block/inter-floor travel across three task types: General, Washroom, and Specialized.

* **Platform & User Roles:**

  * **Mobile App (React Native / Expo):**

    * *Pekerja Am & Operator Mesin:* View daily assigned tasks, log start/completion timestamps, and verify completion.

    * *Penyelia (Supervisor):* Submit cleanliness ratings (0–2) on completed tasks for quality assurance.

  * **Web Dashboard (Next.js):**

    * *Cleaning Contractors:* Manage company workforce, view ARGA-generated schedules, monitor live cleaning progress, and handle staff attendance and leave requests.

    * *Facility Administrators:* Monitor campus-wide progress, generate operational reports, and manage contractors and facilities.

* **External Integrations & Data Sources:**

  * Facility spatial data scraped from the UiTM Facility Management System (FMS).

  * Ad-hoc cleanliness complaints (Work Orders) integrated from eAduan and assigned to available cleaners in the affected space.

* **Out of Scope:** Limited to UiTM cleaning operations; excludes payment assessment, contractor performance evaluation, and contract procurement.

### 1.4 Significance of Study

* **Facility Administrators:** Centralized campus-wide visibility over cleaning progress and contractor operations.

* **Cleaning Contractors:** Automated daily scheduling that removes repetitive manual planning each semester while ensuring fair task allocation.

* **Cleaners:** Equitable daily workloads that reduce physical strain, ergonomic risk, and mental stress while improving job satisfaction.

* **UiTM Community (Staff & Students):** More responsive, consistent, and transparent campus cleanliness.

### 1.5 System Architecture & Technology Stack

| Layer | Technology | Primary Responsibilities | 
 | ----- | ----- | ----- | 
| Backend API & Optimization Engine | Python, FastAPI, SQLAlchemy | RESTful APIs, JWT/API-key auth, `DBMgr` data prep, ARGA engine, and analytics aggregation | 
| Database | Microsoft SQL Server (SSMS) | 18-table relational store for spatial hierarchy, tasks, workforce, eAduan work orders, and GA logs | 
| Web Dashboard | Next.js | Role-scoped Operations Overview, schedule monitoring, attendance/leave, and reporting | 
| Mobile Application | React Native (Expo) | Cleaner task execution, timestamp logging, and supervisor cleanliness inspections |


