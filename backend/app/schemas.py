import re
from datetime import datetime
from typing import Annotated

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, model_validator

from app.models import CardStatus, Decision, Reason, Role

_UID_SEPARATORS = re.compile(r"[\s:\-]")
_UID_HEX = re.compile(r"^[0-9A-F]{8,20}$")


def normalize_uid(value: str) -> str:
    """Accepts `04A2B3C4`, `04:a2:b3:c4` (Web NFC serialNumber format) and similar.

    Separators are stripped, the result must be 8-20 hex characters and is upper-cased.
    """
    cleaned = _UID_SEPARATORS.sub("", value).upper()
    if not _UID_HEX.fullmatch(cleaned):
        raise ValueError("uid must be 8-20 hex characters (separators ':' '-' allowed)")
    return cleaned


Uid = Annotated[str, AfterValidator(normalize_uid)]


class UserCreate(BaseModel):
    name: str = Field(min_length=1, max_length=120)
    role: Role
    # Staff (guard/admin) may get a console login; students only carry cards.
    login: str | None = Field(default=None, min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    password: str | None = Field(default=None, min_length=8, max_length=128)

    @model_validator(mode="after")
    def _login_rules(self) -> "UserCreate":
        if (self.login is None) != (self.password is None):
            raise ValueError("login and password must be given together")
        if self.login is not None and self.role is Role.student:
            raise ValueError("students cannot have a console login")
        if self.login is not None:
            self.login = self.login.lower()
        return self


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    role: Role
    login: str | None


class LoginRequest(BaseModel):
    login: str = Field(min_length=1, max_length=64)
    password: str = Field(min_length=1, max_length=128)


class LoginResponse(BaseModel):
    token: str
    expires_at: datetime
    user: UserOut


class CardCreate(BaseModel):
    uid: Uid
    user_id: int


class CardStatusUpdate(BaseModel):
    status: CardStatus


class CardOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    uid: str
    user_id: int
    user_name: str
    status: CardStatus
    created_at: datetime


class ScanRequest(BaseModel):
    uid: Uid
    reader_id: str = Field(min_length=1, max_length=64)


class ScanResult(BaseModel):
    decision: Decision
    reason: Reason
    event_id: int
    card_id: int | None
    user_name: str | None


class EventOut(BaseModel):
    id: int
    card_id: int | None
    user_name: str | None
    uid: str
    reader_id: str
    decision: Decision
    reason: Reason
    created_at: datetime


class EventPage(BaseModel):
    items: list[EventOut]
    total: int
    limit: int
    offset: int
