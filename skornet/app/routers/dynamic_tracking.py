
from datetime import datetime, timezone
from math import radians, sin, cos, sqrt, atan2
import asyncio

from fastapi import APIRouter, WebSocket, WebSocketDisconnect, HTTPException
from pydantic import BaseModel, Field

router = APIRouter()

# Demo implementation: one active trip shared by all riders.
trip = {
    "is_active": False,
    "start_location": None,
    "end_location": None,
    "rider_location": None,
    "route": [],
    "distance_km": 0.0,
    "started_at": None,
    "ended_at": None,
}

connections = set()
trip_lock = asyncio.Lock()

# Ignore GPS movement below 3 metres.
MIN_DISTANCE_KM = 0.003


def timestamp():
    return datetime.now(timezone.utc).isoformat()


def distance_between(p1, p2):
    """Calculate distance between two GPS coordinates using Haversine."""

    earth_radius = 6371.0

    lat1 = radians(p1["latitude"])
    lon1 = radians(p1["longitude"])
    lat2 = radians(p2["latitude"])
    lon2 = radians(p2["longitude"])

    dlat = lat2 - lat1
    dlon = lon2 - lon1

    a = (
        sin(dlat / 2) ** 2
        + cos(lat1) * cos(lat2) * sin(dlon / 2) ** 2
    )

    # Clamp floating-point rounding errors.
    a = max(0.0, min(1.0, a))

    return earth_radius * 2 * atan2(
        sqrt(a),
        sqrt(1 - a)
    )


class LocationUpdate(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)


def trip_data():
    """Return a snapshot without exposing the mutable route list."""

    return {
        **trip,
        "route": [point.copy() for point in trip["route"]],
    }


async def broadcast(event):
    """Send updates to connected React clients."""

    disconnected = set()

    for websocket in list(connections):
        try:
            await websocket.send_json(event)
        except Exception:
            disconnected.add(websocket)

    connections.difference_update(disconnected)


def create_point(location):
    return {
        "latitude": location.latitude,
        "longitude": location.longitude,
        "timestamp": timestamp(),
    }


def add_route_point(point):
    """
    Calculate movement from the last accepted route point.

    This prevents small GPS movements from being lost permanently.
    """

    previous = trip["route"][-1] if trip["route"] else None

    if previous is None:
        trip["route"].append(point)
        trip["rider_location"] = point
        return

    distance = distance_between(previous, point)

    if distance >= MIN_DISTANCE_KM:
        trip["distance_km"] += distance
        trip["route"].append(point)

    # Always retain the latest GPS position for the live marker.
    trip["rider_location"] = point


@router.post("/api/dynamic-tracking/start")
async def start_riding(location: LocationUpdate):

    async with trip_lock:

        if trip["is_active"]:
            raise HTTPException(
                status_code=400,
                detail="A ride is already active.",
            )

        point = create_point(location)

        trip.update({
            "is_active": True,
            "start_location": point,
            "end_location": None,
            "rider_location": point,
            "route": [point],
            "distance_km": 0.0,
            "started_at": point["timestamp"],
            "ended_at": None,
        })

        response = trip_data()

    await broadcast({
        "type": "trip_started",
        "trip": response,
    })

    return {
        "success": True,
        "message": "Ride started successfully.",
        "trip": response,
    }


@router.post("/api/dynamic-tracking/location")
async def update_location(location: LocationUpdate):

    async with trip_lock:

        if not trip["is_active"]:
            raise HTTPException(
                status_code=400,
                detail="No active ride. Start riding first.",
            )

        point = create_point(location)

        add_route_point(point)

        response = trip_data()

    await broadcast({
        "type": "location_update",
        "trip": response,
    })

    return {
        "success": True,
        "distance_km": round(response["distance_km"], 3),
        "rider_location": response["rider_location"],
    }


@router.post("/api/dynamic-tracking/stop")
async def stop_riding(location: LocationUpdate):

    async with trip_lock:

        if not trip["is_active"]:
            raise HTTPException(
                status_code=400,
                detail="No active ride to stop.",
            )

        final_point = create_point(location)

        # Include final movement from the last accepted route point.
        add_route_point(final_point)

        trip["rider_location"] = final_point
        trip["end_location"] = final_point
        trip["is_active"] = False
        trip["ended_at"] = final_point["timestamp"]

        response = trip_data()

    await broadcast({
        "type": "trip_stopped",
        "trip": response,
    })

    return {
        "success": True,
        "message": "Ride stopped successfully.",
        "trip": response,
    }


@router.get("/api/dynamic-tracking")
async def get_dynamic_tracking():

    async with trip_lock:
        response = trip_data()

    return {
        "success": True,
        "trip": response,
    }


@router.websocket("/ws/dynamic-tracking")
async def dynamic_tracking_socket(websocket: WebSocket):

    await websocket.accept()
    connections.add(websocket)

    try:
        async with trip_lock:
            response = trip_data()

        await websocket.send_json({
            "type": "snapshot",
            "trip": response,
        })

        while True:
            await websocket.receive_text()

    except WebSocketDisconnect:
        pass

    except Exception:
        pass

    finally:
        connections.discard(websocket)
