from datetime import datetime, timezone

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.routers.dynamic_tracking import router as dynamic_tracking_router

app = FastAPI(title="Live Delivery Tracking")

# CORS configuration
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Fixed start location
START_LOCATION = {
    "latitude": 10.3658763,
    "longitude": 77.9757666
}

# Fixed destination
END_LOCATION = {
    "latitude": 10.365498,
    "longitude": 77.971884
}

latest_location = None
connections = set()


class LocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


@app.get("/")
async def health():
    return {
        "success": True,
        "message": "Live Delivery Tracking API is running"
    }


@app.get("/api/tracking")
async def get_tracking():
    return {
        "success": True,
        "start_location": START_LOCATION,
        "end_location": END_LOCATION,
        "rider_location": latest_location
    }


@app.post("/api/tracking/location")
async def update_location(location: LocationUpdate):
    global latest_location

    data = {
        "latitude": location.latitude,
        "longitude": location.longitude,
        "timestamp": datetime.now(timezone.utc).isoformat()
    }

    latest_location = data

    disconnected = set()

    for websocket in list(connections):
        try:
            await websocket.send_json(data)
        except Exception:
            disconnected.add(websocket)

    connections.difference_update(disconnected)

    return {
        "success": True,
        "message": "Rider location updated successfully",
        "location": data
    }


@app.websocket("/ws/tracking")
async def live_tracking(websocket: WebSocket):
    await websocket.accept()
    connections.add(websocket)

    try:
        if latest_location is not None:
            await websocket.send_json(latest_location)

        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        pass

    finally:
        connections.discard(websocket)


# Dynamic tracking router
app.include_router(dynamic_tracking_router)

from mangum import Mangum

handler = Mangum(app)