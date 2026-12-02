import re
import unicodedata
from datetime import datetime
from typing import Annotated, Literal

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

# Control and invisible formatting characters (incl. bidi overrides used to disguise text).
_UNSAFE_CHARS = re.compile(r"[\x00-\x1f\x7f-\x9f\u200b-\u200f\u202a-\u202e\u2066-\u2069\ufeff]")
# Gate ids: letters/digits (any script), then letters, digits, space, '.', '_' or '-'.
_READER_ID = re.compile(r"^[^\W_][\w .-]*$")


def clean_text(value: str) -> str:
    value = value.strip()
    if _UNSAFE_CHARS.search(value):
        raise ValueError("must not contain control or invisible characters")
    if not value:
        raise ValueError("must not be blank")
    return value


def check_reader_id(value: str) -> str:
    value = value.strip()
    if not _READER_ID.fullmatch(value):
        raise ValueError("reader_id must start with a letter or digit and use only letters, digits, space, . _ -")
    return value


CleanText = Annotated[str, AfterValidator(clean_text)]
ReaderId = Annotated[str, AfterValidator(check_reader_id)]
DbId = Annotated[int, Field(gt=0, le=2**31 - 1)]
Password = Annotated[str, Field(min_length=8, max_length=128)]


class UserCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    name: CleanText = Field(min_length=1, max_length=120)
    role: Role
    # Staff (guard/admin) may get a console login; students only carry cards.
    login: str | None = Field(default=None, min_length=3, max_length=64, pattern=r"^[a-zA-Z0-9._-]+$")
    password: Password | None = None

    @model_validator(mode="after")
    def _login_rules(self) -> "UserCreate":
        if (self.login is None) != (self.password is None):
            raise ValueError("login and password must be given together")
        if self.login is not None and self.role is Role.student:
            raise ValueError("students cannot have a console login")
        if self.login is not None:
            self.login = self.login.lower()
            if self.password is not None and self.password.lower() == self.login:
                raise ValueError("password must differ from the login")
        return self


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    name: str
    role: Role
    login: str | None


def normalize_login(value: str) -> str:
    # NFKC folds look-alikes such as fullwidth `ａｄｍｉｎ` into `admin`, so one account
    # can't be attacked under several spellings that dodge the per-account limit.
    return unicodedata.normalize("NFKC", value).strip().lower()


class LoginRequest(BaseModel):
    login: Annotated[str, Field(min_length=1, max_length=64), AfterValidator(normalize_login)]
    password: str = Field(min_length=1, max_length=128)
    # `cookie` (default, the web console): HttpOnly cookie + CSRF token, no token in the body.
    # `bearer` (scripts, curl): the token comes back in the body for an Authorization header.
    session: Literal["cookie", "bearer"] = "cookie"


class PasswordChange(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: Password


class LoginResponse(BaseModel):
    token: str | None = None
    csrf_token: str | None = None
    expires_at: datetime
    user: UserOut


class SessionInfo(BaseModel):
    user: UserOut
    csrf_token: str | None
    expires_at: datetime


class CardCreate(BaseModel):
    model_config = ConfigDict(extra="forbid")

    uid: Uid
    user_id: DbId


class CardStatusUpdate(BaseModel):
    model_config = ConfigDict(extra="forbid")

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
    reader_id: ReaderId = Field(min_length=1, max_length=64)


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
