from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .routers import auth, dashboard, ga, user, facility, cleaner, contractor, task, live, report, leave

origins = ['*']

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"], #allow specific http methods (like post request, only get)
    allow_headers=["*"],
)

from .routers import me
app.include_router(me.router)
app.include_router(auth.router)
app.include_router(user.router)
app.include_router(cleaner.router)
app.include_router(facility.router)
app.include_router(contractor.router)
app.include_router(task.router)
app.include_router(dashboard.router)
app.include_router(ga.router)
app.include_router(live.router)
app.include_router(report.router)
app.include_router(leave.router)

@app.get("/")
async def root():
    return {"message": "eBersih API"}