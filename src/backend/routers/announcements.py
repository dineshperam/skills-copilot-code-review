"""Public announcements and authenticated management endpoints."""

from datetime import date, datetime, timezone
from typing import Optional

from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from ..database import announcements_collection
from .auth import require_session

router = APIRouter(prefix="/announcements", tags=["announcements"])


class AnnouncementInput(BaseModel):
    message: str = Field(..., min_length=1, max_length=500)
    start_date: Optional[date] = None
    expiration_date: date


def document_from_input(announcement: AnnouncementInput):
    message = announcement.message.strip()
    if not message:
        raise HTTPException(status_code=422, detail="Message cannot be blank")
    if announcement.start_date and announcement.start_date > announcement.expiration_date:
        raise HTTPException(status_code=422, detail="Start date must be on or before the expiration date")
    return {
        "message": message,
        "start_date": announcement.start_date.isoformat() if announcement.start_date else None,
        "expiration_date": announcement.expiration_date.isoformat()
    }


def serialize(document):
    return {"id": str(document["_id"]), "message": document["message"],
            "start_date": document.get("start_date"), "expiration_date": document["expiration_date"]}


def document_id(value: str):
    if value == "example-announcement":
        return value
    if not ObjectId.is_valid(value):
        raise HTTPException(status_code=404, detail="Announcement not found")
    return ObjectId(value)


@router.get("")
def active_announcements():
    today = datetime.now(timezone.utc).date().isoformat()
    query = {
        "expiration_date": {"$gte": today},
        "$or": [{"start_date": None}, {"start_date": {"$lte": today}}]
    }
    return [serialize(item) for item in announcements_collection.find(query).sort("expiration_date", 1)]


@router.get("/all", dependencies=[Depends(require_session)])
def all_announcements():
    return [serialize(item) for item in announcements_collection.find().sort("expiration_date", -1)]


@router.post("", status_code=201, dependencies=[Depends(require_session)])
def create_announcement(announcement: AnnouncementInput):
    document = document_from_input(announcement)
    document["_id"] = announcements_collection.insert_one(document).inserted_id
    return serialize(document)


@router.put("/{announcement_id}", dependencies=[Depends(require_session)])
def update_announcement(announcement_id: str, announcement: AnnouncementInput):
    identifier = document_id(announcement_id)
    document = document_from_input(announcement)
    result = announcements_collection.update_one({"_id": identifier}, {"$set": document})
    if not result.matched_count:
        raise HTTPException(status_code=404, detail="Announcement not found")
    return serialize({"_id": identifier, **document})


@router.delete("/{announcement_id}", dependencies=[Depends(require_session)])
def delete_announcement(announcement_id: str):
    result = announcements_collection.delete_one({"_id": document_id(announcement_id)})
    if not result.deleted_count:
        raise HTTPException(status_code=404, detail="Announcement not found")
    return {"message": "Announcement deleted"}
