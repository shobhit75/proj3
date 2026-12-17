import pytest
from fastapi.testclient import TestClient
from app.main import app
client=TestClient(app)

@pytest.fixture(autouse=True)
def configure_planning_key(monkeypatch):
    monkeypatch.setenv("PLANNING_SERVICE_KEY", "planning-test-secret")

HEADERS = {"X-Planning-Key": "planning-test-secret"}

def test_mrp_bom_explosion_and_net_shortage():
 r=client.post("/v1/mrp/plan",headers=HEADERS,json={"demand":[{"product_sku":"FG-1","quantity":"10"}],
 "bom":[{"product_sku":"FG-1","component_sku":"RM-1","quantity_per_unit":"2.5"}],
 "inventory":{"RM-1":"12"},"inbound":{"RM-1":"3"},"reorder_points":{"RM-1":"10"}})
 assert r.status_code==200
 row=r.json()["requirements"][0]
 assert row["gross_requirement"]=="25.0" and row["net_shortage"]=="10.0"
 assert row["suggested_purchase_quantity"]=="10.0"

def test_reports_missing_bom_product():
 r=client.post("/v1/mrp/plan",headers=HEADERS,json={"demand":[{"product_sku":"FG-X","quantity":"2"}],
 "bom":[{"product_sku":"FG-1","component_sku":"RM-1","quantity_per_unit":"1"}]})
 assert r.status_code==200 and r.json()["unknown_products_without_bom"]==["FG-X"]

def test_analytics_zero_denominators():
 r=client.post("/v1/analytics/summary",headers=HEADERS,json={})
 assert r.status_code==200 and r.json()["supplier_ontime_percent"]=="0.00"
 assert r.json()["production_yield_percent"]=="0.00" and r.json()["order_fill_rate_percent"]=="0.00"


def test_planning_rejects_missing_service_key():
    r = client.post("/v1/mrp/plan", json={"demand":[{"product_sku":"FG","quantity":"1"}],"bom":[{"product_sku":"FG","component_sku":"RM","quantity_per_unit":"1"}]})
    assert r.status_code == 401
