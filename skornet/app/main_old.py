
import httpx
from fastapi import FastAPI, HTTPException,Query
from pydantic import BaseModel, Field
from typing import Optional
import math

app = FastAPI(title="Skornet Location API")

current_location = None


class LocationRequest(BaseModel):
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy: Optional[float] = None


@app.get("/")
def home():
    return {"status": "ok", "message": "FastAPI is running"}


GEOAPIFY_API_KEY = "3efb7d9d13824db4827fb4649028cee5"

@app.post("/api/location/update")
def update_location(location: LocationRequest):
    global current_location
    current_location = location.model_dump()

    return {
        "status": "success",
        "message": "Location updated successfully",
        **current_location,
    }

def distance_meters(lat1, lon1, lat2, lon2):
    """Calculate straight-line distance between two coordinates."""
    radius = 6_371_000

    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)

    a = (
        math.sin(dp / 2) ** 2
        + math.cos(p1) * math.cos(p2)
        * math.sin(dl / 2) ** 2
    )

    return 2 * radius * math.asin(math.sqrt(a))



async def get_geoapify_address(latitude: float, longitude: float):
    if not GEOAPIFY_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="Geoapify API key is not configured",
        )

    url = "https://api.geoapify.com/v1/geocode/reverse"
    params = {
        "lat": latitude,
        "lon": longitude,
        "apiKey": GEOAPIFY_API_KEY,
        "lang": "en",
        "limit": 5,
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            data = response.json()

    except httpx.TimeoutException:
        raise HTTPException(504, "Geoapify request timed out")
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            502,
            f"Geoapify API returned HTTP {exc.response.status_code}",
        )
    except (httpx.RequestError, ValueError):
        raise HTTPException(
            502, "Unable to retrieve address from Geoapify"
        )

    features = data.get("features", [])

    if not features:
        raise HTTPException(
            404, "No address found for these coordinates"
        )

    candidates = []

    for feature in features:
        p = feature.get("properties", {})
        coordinates = feature.get("geometry", {}).get("coordinates")

        if not coordinates or len(coordinates) < 2:
            continue

        candidate_lon, candidate_lat = coordinates[:2]
        distance = distance_meters(
            latitude, longitude, candidate_lat, candidate_lon
        )

        candidates.append({
            "address": p.get("formatted"),
            "name": p.get("name"),
            "street": p.get("street"),
            "place_type": p.get("result_type"),
            "latitude": candidate_lat,
            "longitude": candidate_lon,
            "distance_meters": round(distance, 1),
            "place_id": p.get("place_id"),
        })

    if not candidates:
        p = features[0].get("properties", {})
        return {
            "latitude": latitude,
            "longitude": longitude,
            "address": p.get("formatted"),
            "name": p.get("name"),
            "street": p.get("street"),
            "city": p.get("city"),
            "state": p.get("state"),
            "postcode": p.get("postcode"),
            "country": p.get("country"),
            "place_type": p.get("result_type"),
            "candidates": [],
        }

    # Closest mapped result by straight-line distance.
    candidates.sort(key=lambda item: item["distance_meters"])
    selected = candidates[0]

    return {
        "latitude": latitude,
        "longitude": longitude,
        "address": selected["address"],
        "name": selected["name"],
        "street": selected["street"],
        "place_type": selected["place_type"],
        "place_id": selected["place_id"],
        "nearest_distance_meters": selected["distance_meters"],
        "candidates": candidates,
    }

DEFAULT_LATITUDE = 10.3658763
DEFAULT_LONGITUDE = 77.9757666


@app.get("/api/location/current")
async def get_current_location():
    accuracy = None

    # Use live Flutter GPS coordinates if available
    if current_location is not None:
        lat = float(current_location["latitude"])
        lon = float(current_location["longitude"])
        accuracy = current_location.get("accuracy")
    else:
        # Fall back to default coordinates
        lat = DEFAULT_LATITUDE
        lon = DEFAULT_LONGITUDE

    # Get address from Geoapify
    result = await get_geoapify_address(lat, lon)

    return {
        "status": "success",
        "latitude": lat,
        "longitude": lon,
        **result,
        "accuracy": accuracy,
    }

LOCATIONIQ_API_KEY = "pk.034853a403e3bdbc8007ec5d89996b15"



def distance_meters(
    lat1: float,
    lon1: float,
    lat2: float,
    lon2: float,
) -> int:
    """Calculate the distance between two GPS coordinates in metres."""
    earth_radius = 6_371_000

    p1 = math.radians(lat1)
    p2 = math.radians(lat2)
    dp = math.radians(lat2 - lat1)
    dl = math.radians(lon2 - lon1)

    a = (
        math.sin(dp / 2) ** 2
        + math.cos(p1)
        * math.cos(p2)
        * math.sin(dl / 2) ** 2
    )

    # Protect against floating-point rounding errors.
    a = max(0.0, min(1.0, a))

    return round(
        2 * earth_radius * math.asin(math.sqrt(a))
    )


def validate_coordinates(latitude: float, longitude: float) -> None:
    """Validate latitude and longitude ranges."""
    if not (
        math.isfinite(latitude)
        and math.isfinite(longitude)
        and -90 <= latitude <= 90
        and -180 <= longitude <= 180
    ):
        raise HTTPException(
            status_code=400,
            detail="Invalid latitude or longitude",
        )


async def get_locationiq_nearby(
    latitude: float,
    longitude: float,
    radius: int = 1000,
):
    """Return nearby fuel stations with distance in metres."""

    validate_coordinates(latitude, longitude)

    if not LOCATIONIQ_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="LocationIQ API key is not configured",
        )

    if radius < 1 or radius > 5000:
        raise HTTPException(
            status_code=400,
            detail="Radius must be between 1 and 5000 metres",
        )

    url = "https://us1.locationiq.com/v1/nearby"

    params = {
        "key": LOCATIONIQ_API_KEY,
        "lat": latitude,
        "lon": longitude,
        "tag": "fuel",
        "radius": radius,
        "format": "json",
    }

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(url, params=params)
            response.raise_for_status()
            data = response.json()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="LocationIQ request timed out",
        )

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"LocationIQ returned HTTP {exc.response.status_code}",
        )

    except (httpx.RequestError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve nearby places from LocationIQ",
        )

    if not isinstance(data, list):
        raise HTTPException(
            status_code=502,
            detail="Unexpected response format from LocationIQ",
        )

    nearby_places = []

    for place in data:
        if not isinstance(place, dict):
            continue

        try:
            place_lat = float(place["lat"])
            place_lon = float(place["lon"])
        except (KeyError, TypeError, ValueError):
            continue

        if not (
            math.isfinite(place_lat)
            and math.isfinite(place_lon)
            and -90 <= place_lat <= 90
            and -180 <= place_lon <= 180
        ):
            continue

        distance = distance_meters(
            latitude,
            longitude,
            place_lat,
            place_lon,
        )

        if distance > radius:
            continue

        # Preserve LocationIQ's original fields.
        # Add the calculated distance.
        nearby_places.append({
            **place,
            "distance": distance,
        })

    nearby_places.sort(key=lambda item: item["distance"])

    return {
        "latitude": latitude,
        "longitude": longitude,
        "radius_meters": radius,
        "nearby_places": nearby_places,
    }


@app.get("/api/location/nearby")
async def get_nearby_locations():
    """Get nearby fuel stations around the latest Flutter location."""

    latitude = DEFAULT_LATITUDE
    longitude = DEFAULT_LONGITUDE
    accuracy = None

    if current_location is not None:
        try:
            latitude = float(current_location["latitude"])
            longitude = float(current_location["longitude"])
            accuracy = current_location.get("accuracy")
        except (KeyError, TypeError, ValueError):
            raise HTTPException(
                status_code=400,
                detail="Flutter location data is invalid",
            )

    validate_coordinates(latitude, longitude)

    result = await get_locationiq_nearby(
        latitude=latitude,
        longitude=longitude,
        radius=1000,
    )

    return {
        "status": "success",
        **result,
        "accuracy": accuracy,
    }



GOOGLE_MAPS_API_KEY = "AIzaSyA_VVRxNn5VvEydSdQLmH6Z3Sh-5XjlOko"


current_location = None


def calculate_distance_meters(lat1, lon1, lat2, lon2):
    earth_radius = 6_371_000

    lat1_rad = math.radians(lat1)
    lat2_rad = math.radians(lat2)

    delta_lat = math.radians(lat2 - lat1)
    delta_lon = math.radians(lon2 - lon1)

    a = (
        math.sin(delta_lat / 2) ** 2
        + math.cos(lat1_rad)
        * math.cos(lat2_rad)
        * math.sin(delta_lon / 2) ** 2
    )

    a = max(0.0, min(1.0, a))

    return round(
        earth_radius * 2 * math.atan2(
            math.sqrt(a),
            math.sqrt(1 - a),
        )
    )


# ---------------------------------------------------------
# Helper: Find nearby places using Google Places API (New)
# ---------------------------------------------------------
async def get_nearby_places(
    client: httpx.AsyncClient,
    latitude: float,
    longitude: float,
    radius_meters: int = 3000,
    max_results: int = 20,
):
    url = "https://places.googleapis.com/v1/places:searchNearby"

    payload = {
        "maxResultCount": max(1, min(max_results, 20)),
        "rankPreference": "DISTANCE",
        "locationRestriction": {
            "circle": {
                "center": {
                    "latitude": latitude,
                    "longitude": longitude,
                },
                "radius": max(1, min(radius_meters, 50000)),
            }
        },
    }

    headers = {
        "Content-Type": "application/json",
        "X-Goog-Api-Key": GOOGLE_MAPS_API_KEY,
        "X-Goog-FieldMask": (
            "places.id,"
            "places.displayName,"
            "places.formattedAddress,"
            "places.location,"
            "places.primaryType,"
            "places.types"
        ),
    }

    try:
        response = await client.post(
            url,
            json=payload,
            headers=headers,
        )
        response.raise_for_status()
        data = response.json()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Nearby places request timed out",
        )

    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=(
                "Google Places API returned HTTP "
                f"{exc.response.status_code}"
            ),
        )

    except (httpx.RequestError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve nearby places",
        )

    nearby_places = []

    for place in data.get("places", []):
        location = place.get("location", {})

        place_lat = location.get("latitude")
        place_lon = location.get("longitude")

        if place_lat is None or place_lon is None:
            continue

        distance = calculate_distance_meters(
            latitude,
            longitude,
            place_lat,
            place_lon,
        )

        nearby_places.append({
            "place_id": place.get("id"),
            "name": place.get("displayName", {}).get("text"),
            "address": place.get("formattedAddress"),
            "category": place.get("primaryType"),
            "types": place.get("types", []),
            "latitude": place_lat,
            "longitude": place_lon,
            "distance_meters": distance,
            "distance_km": round(distance / 1000, 2),
        })

    # Sort by actual calculated distance.
    nearby_places.sort(
        key=lambda place: place["distance_meters"]
    )

    return nearby_places


# ---------------------------------------------------------
# API: Current address + nearby places
# ---------------------------------------------------------
@app.get("/api/location/address")
async def reverse_geocoding():

    # 1. Get live GPS coordinates or configured defaults.
    accuracy = None

    try:
        if current_location is not None:
            latitude = float(current_location["latitude"])
            longitude = float(current_location["longitude"])
            accuracy = current_location.get("accuracy")
        else:
            latitude = float(DEFAULT_LATITUDE)
            longitude = float(DEFAULT_LONGITUDE)

    except (KeyError, TypeError, ValueError):
        raise HTTPException(
            status_code=400,
            detail="Invalid or missing GPS location data",
        )

    # 2. Validate coordinates.
    if not (
        -90 <= latitude <= 90
        and -180 <= longitude <= 180
    ):
        raise HTTPException(
            status_code=400,
            detail="Latitude or longitude is out of range",
        )

    # 3. Validate API key.
    if (
        not GOOGLE_MAPS_API_KEY
        or GOOGLE_MAPS_API_KEY == "YOUR_GOOGLE_MAPS_API_KEY"
    ):
        raise HTTPException(
            status_code=500,
            detail="Google Maps API key is not configured",
        )

    geocode_url = (
        "https://maps.googleapis.com/maps/api/geocode/json"
    )

    geocode_params = {
        "latlng": f"{latitude},{longitude}",
        "key": GOOGLE_MAPS_API_KEY,
        "language": "en",
        "region": "in",
    }

    # 4. Call Geocoding API.
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:

            response = await client.get(
                geocode_url,
                params=geocode_params,
            )
            response.raise_for_status()
            data = response.json()

            google_status = data.get("status", "UNKNOWN")

            if google_status not in ("OK", "ZERO_RESULTS"):
                messages = {
                    "REQUEST_DENIED": (
                        "Check Google API key, billing, "
                        "and API restrictions."
                    ),
                    "OVER_QUERY_LIMIT": (
                        "Google Geocoding API quota exceeded."
                    ),
                    "INVALID_REQUEST": (
                        "Invalid reverse-geocoding request."
                    ),
                }

                raise HTTPException(
                    status_code=502,
                    detail=(
                        messages.get(
                            google_status,
                            "Google Geocoding API failed.",
                        )
                        + f" Google status: {google_status}"
                    ),
                )

            results = data.get("results", [])
            result = None

            # 5. Prefer detailed street/building results.
            preferred_types = [
                "street_address",
                "premise",
                "subpremise",
                "establishment",
                "route",
            ]

            for preferred_type in preferred_types:
                result = next(
                    (
                        item for item in results
                        if preferred_type in item.get("types", [])
                    ),
                    None,
                )

                if result is not None:
                    break

            if result is None and results:
                result = results[0]

            # 6. Extract structured address fields.
            components = (
                result.get("address_components", [])
                if result else []
            )

            def component(*types):
                for item in components:
                    if any(
                        item_type in item.get("types", [])
                        for item_type in types
                    ):
                        return item.get("long_name")
                return None

            house_number = component("street_number")
            road = component("route")

            neighbourhood = component(
                "neighborhood",
                "sublocality_level_2",
            )

            sublocality = component(
                "sublocality_level_1",
                "sublocality",
            )

            city = component("locality", "postal_town")

            if not city:
                city = component("administrative_area_level_3")

            district = component("administrative_area_level_2")
            state = component("administrative_area_level_1")
            postcode = component("postal_code")
            country = component("country")

            # 7. Construct a readable address.
            address_parts = []

            if house_number and road:
                address_parts.append(
                    f"{house_number}, {road}"
                )
            elif road:
                address_parts.append(road)
            elif house_number:
                address_parts.append(house_number)

            for part in [
                neighbourhood,
                sublocality,
                city,
                district,
                state,
                postcode,
                country,
            ]:
                if part and part not in address_parts:
                    address_parts.append(part)

            google_formatted_address = (
                result.get("formatted_address")
                if result else None
            )

            # Retain Google's complete address if components
            # do not include a house number or road.
            if not house_number and not road:
                current_address = google_formatted_address
            else:
                current_address = (
                    ", ".join(address_parts)
                    or google_formatted_address
                )

            # 8. Fetch nearby places using the same coordinates.
            nearby_places = await get_nearby_places(
                client=client,
                latitude=latitude,
                longitude=longitude,
                radius_meters=3000,
                max_results=20,
            )

    except HTTPException:
        raise

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="Google Maps request timed out",
        )

    except httpx.HTTPStatusError:
        raise HTTPException(
            status_code=502,
            detail="Google Maps returned an HTTP error",
        )

    except (httpx.RequestError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve location information",
        )

    # 9. Return the final response.
    return {
        "status": "success",
        "latitude": latitude,
        "longitude": longitude,
        "accuracy": accuracy,
        "current_address": current_address,
        "google_formatted_address": google_formatted_address,
        "place_id": result.get("place_id") if result else None,
        "location_type": (
            result.get("geometry", {}).get("location_type")
            if result else None
        ),
        "address_details": {
            "house_number": house_number,
            "road": road,
            "neighbourhood": neighbourhood,
            "sublocality": sublocality,
            "city": city,
            "district": district,
            "state": state,
            "postcode": postcode,
            "country": country,
        },
        "nearby_places": nearby_places,
        "nearby_places_count": len(nearby_places),
        "search_radius_meters": 3000,
    }


POSITIONSTACK_API_KEY = "ea37ddb020ac4284f1a46b3286cdc907"


current_location = None


@app.get("/api/location/address/position")
async def reverse_geocoding(
    lat: float | None = Query(default=None),
    lon: float | None = Query(default=None),
):
    if not POSITIONSTACK_API_KEY:
        raise HTTPException(
            status_code=500,
            detail="Positionstack API key is not configured",
        )

    # Priority: request coordinates, live GPS, fallback coordinates.
    if lat is not None and lon is not None:
        latitude, longitude = lat, lon
        source = "request"
    elif current_location is not None:
        latitude = float(current_location["latitude"])
        longitude = float(current_location["longitude"])
        source = "live_gps"
    else:
        latitude = DEFAULT_LATITUDE
        longitude = DEFAULT_LONGITUDE
        source = "default"

    if not (-90 <= latitude <= 90 and -180 <= longitude <= 180):
        raise HTTPException(
            status_code=400,
            detail="Invalid latitude or longitude",
        )

    # The Positionstack free plan may require HTTP.
    # Keep this API call on the backend, never in Flutter.
    url = "http://api.positionstack.com/v1/reverse"

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(
                url,
                params={
                    "access_key": POSITIONSTACK_API_KEY,
                    "query": f"{latitude},{longitude}",
                },
            )
            response.raise_for_status()
            result = response.json()

    except httpx.HTTPError:
        raise HTTPException(
            status_code=502,
            detail="Unable to contact Positionstack",
        )

    if result.get("error"):
        raise HTTPException(
            status_code=502,
            detail=result["error"].get(
                "message", "Positionstack request failed"
            ),
        )

    results = result.get("data", [])

    if not results:
        raise HTTPException(
            status_code=404,
            detail="No address found for these coordinates",
        )

    place = results[0]

    return {
        "status": "success",
        "source": source,
        "latitude": latitude,
        "longitude": longitude,
        "address": place.get("label"),
        "country": place.get("country"),
        "region": place.get("region"),
        "county": place.get("county"),
        "locality": place.get("locality"),
        "postal_code": place.get("postal_code"),
        "provider": "Positionstack",
    }

BIGDATACLOUD_URL = (
    "https://api.bigdatacloud.net/data/"
    "reverse-geocode-client"
)

# Optional key for a different BigDataCloud API product.

BIGDATACLOUD_API_KEY="bdc_b47691052e034ebfa36a2a6078aa1359"

@app.get("/api/location/address/bigdatacloud")
async def reverse_geocoding_bigdatacloud(
    lat: float | None = Query(default=None),
    lon: float | None = Query(default=None),
):
    # Both request coordinates must be supplied together.
    if (lat is None) != (lon is None):
        raise HTTPException(
            status_code=400,
            detail="Provide both lat and lon",
        )

    # Priority: request coordinates > live GPS > defaults.
    if lat is not None and lon is not None:
        latitude, longitude = lat, lon
        source = "request"

    elif current_location is not None:
        latitude = current_location["latitude"]
        longitude = current_location["longitude"]
        source = "live_gps"

    else:
        latitude = DEFAULT_LATITUDE
        longitude = DEFAULT_LONGITUDE
        source = "default"

    if not -90 <= latitude <= 90:
        raise HTTPException(status_code=400, detail="Invalid latitude")

    if not -180 <= longitude <= 180:
        raise HTTPException(status_code=400, detail="Invalid longitude")

    params = {
        "latitude": latitude,
        "longitude": longitude,
        "localityLanguage": "en",
    }

    # The keyless endpoint does not use this optional key.
    # Configure authentication only for a product whose
    # documentation explicitly supports your API key.
    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(
                BIGDATACLOUD_URL,
                params=params,
            )
            response.raise_for_status()
            data = response.json()

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="BigDataCloud request timed out",
        )
    except httpx.HTTPStatusError as exc:
        raise HTTPException(
            status_code=502,
            detail=f"BigDataCloud returned HTTP {exc.response.status_code}",
        )
    except (httpx.RequestError, ValueError):
        raise HTTPException(
            status_code=502,
            detail="Unable to retrieve address from BigDataCloud",
        )

    locality_info = data.get("localityInfo") or {}
    administrative = locality_info.get("administrative") or []

    address_parts = [
        data.get("locality"),
        data.get("city"),
        data.get("principalSubdivision"),
        data.get("postcode"),
        data.get("countryName"),
    ]

    # Remove empty and duplicate components.
    address_parts = list(dict.fromkeys(
        item.strip()
        for item in address_parts
        if isinstance(item, str) and item.strip()
    ))

    return {
        "status": "success",
        "source": source,
        "latitude": latitude,
        "longitude": longitude,
        "accuracy": (
            current_location.get("accuracy")
            if source == "live_gps"
            else None
        ),
        "address": ", ".join(address_parts) or None,
        "country": data.get("countryName"),
        "region": data.get("principalSubdivision"),
        "city": data.get("city"),
        "locality": data.get("locality"),
        "postcode": data.get("postcode"),
        "administrative_areas": administrative,
        "provider": "BigDataCloud",
    }


@app.get("/api/location/current/bigdatacloud")
async def get_current_location():
    """Return the current GPS position, or configured defaults."""
    if current_location is not None:
        return {
            "status": "success",
            "source": "live_gps",
            **current_location,
        }

    return {
        "status": "success",
        "source": "default",
        "latitude": DEFAULT_LATITUDE,
        "longitude": DEFAULT_LONGITUDE,
        "accuracy": None,
    }
