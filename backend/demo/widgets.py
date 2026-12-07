from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

app = FastAPI(title="Widgets demo", version="1.0.0", docs_url=None, redoc_url=None)


class Widget(BaseModel):
    id: int
    name: str
    in_stock: bool


@app.get("/v1/widgets/{widget_id}", responses={404: {"description": "Widget not found"}})
def get_widget(widget_id: int) -> Widget:
    if widget_id != 42:
        raise HTTPException(status_code=404, detail="Widget not found")
    return Widget(id=42, name="Desk lamp", in_stock=True)
