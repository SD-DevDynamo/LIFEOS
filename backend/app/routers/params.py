from datetime import date
from typing import Annotated

from fastapi import Depends, Query

from app.services.common import ListParams


def list_params(
    date_from: Annotated[date | None, Query(alias="from")] = None,
    date_to: Annotated[date | None, Query(alias="to")] = None,
    limit: Annotated[int, Query(ge=1, le=500)] = 100,
    offset: Annotated[int, Query(ge=0)] = 0,
) -> ListParams:
    return ListParams(date_from=date_from, date_to=date_to, limit=limit, offset=offset)


Listing = Annotated[ListParams, Depends(list_params)]
