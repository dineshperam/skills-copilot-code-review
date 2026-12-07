"""
Authentication endpoints for the High School Management System API
"""

from datetime import datetime, timedelta, timezone
import hashlib
import secrets

from fastapi import APIRouter, HTTPException, Request, Response
from pydantic import BaseModel
from typing import Dict, Any

from ..database import sessions_collection, teachers_collection, verify_password

router = APIRouter(
    prefix="/auth",
    tags=["auth"]
)


class LoginCredentials(BaseModel):
    username: str
    password: str


def require_session(request: Request) -> Dict[str, Any]:
    token = request.cookies.get("session")
    if not token:
        raise HTTPException(status_code=401, detail="Authentication required")
    token_hash = hashlib.sha256(token.encode()).hexdigest()
    session = sessions_collection.find_one({
        "_id": token_hash,
        "expires_at": {"$gt": datetime.now(timezone.utc)}
    })
    teacher = teachers_collection.find_one({"_id": session["username"]}) if session else None
    if not teacher:
        raise HTTPException(status_code=401, detail="Session expired or invalid")
    return teacher


def user_info(teacher: Dict[str, Any]) -> Dict[str, Any]:
    return {
        "username": teacher["username"],
        "display_name": teacher["display_name"],
        "role": teacher["role"]
    }


@router.post("/login")
def login(credentials: LoginCredentials, request: Request, response: Response) -> Dict[str, Any]:
    """Login a teacher account"""
    # Find the teacher in the database
    teacher = teachers_collection.find_one({"_id": credentials.username})

    # Verify password using Argon2 verifier from database.py
    if not teacher or not verify_password(teacher.get("password", ""), credentials.password):
        raise HTTPException(
            status_code=401, detail="Invalid username or password")

    token = secrets.token_urlsafe(32)
    sessions_collection.insert_one({
        "_id": hashlib.sha256(token.encode()).hexdigest(),
        "username": teacher["username"],
        "expires_at": datetime.now(timezone.utc) + timedelta(hours=12)
    })
    response.set_cookie(
        "session", token, httponly=True, samesite="strict",
        secure=request.url.scheme == "https", max_age=12 * 60 * 60, path="/"
    )
    return user_info(teacher)


@router.get("/check-session")
def check_session(request: Request) -> Dict[str, Any]:
    return user_info(require_session(request))


@router.post("/logout")
def logout(request: Request, response: Response) -> Dict[str, str]:
    token = request.cookies.get("session")
    if token:
        sessions_collection.delete_one({"_id": hashlib.sha256(token.encode()).hexdigest()})
    response.delete_cookie("session", path="/")
    return {"message": "Logged out"}
