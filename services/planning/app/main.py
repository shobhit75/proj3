from decimal import Decimal
from typing import Any
import hmac
import os
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel,Field

app=FastAPI(title="SupplySphere Planning & Analytics",version="0.1.0",
 description="Deterministic MRP and submitted-data analytics. This service never owns or mutates transactional stock.")

class Demand(BaseModel):
 product_sku:str=Field(min_length=1,max_length=64)
 quantity:Decimal=Field(gt=0)
class Component(BaseModel):
 product_sku:str=Field(min_length=1,max_length=64)
 component_sku:str=Field(min_length=1,max_length=64)
 quantity_per_unit:Decimal=Field(gt=0)
class MRPRequest(BaseModel):
 demand:list[Demand]=Field(min_length=1,max_length=1000)
 bom:list[Component]=Field(min_length=1,max_length=5000)
 inventory:dict[str,Decimal]=Field(default_factory=dict)
 inbound:dict[str,Decimal]=Field(default_factory=dict)
 reorder_points:dict[str,Decimal]=Field(default_factory=dict)
 lead_time_days:dict[str,int]=Field(default_factory=dict)
class Delivery(BaseModel):
 supplier_code:str
 received:int=Field(ge=0)
 on_time:int=Field(ge=0)
class Production(BaseModel):
 work_order_no:str
 planned_quantity:Decimal=Field(ge=0)
 good_quantity:Decimal=Field(ge=0)
 downtime_hours:Decimal=Field(default=Decimal("0"),ge=0)
class AnalyticsRequest(BaseModel):
 supplier_deliveries:list[Delivery]=Field(default_factory=list)
 production:list[Production]=Field(default_factory=list)
 orders_quantity:Decimal=Field(default=Decimal("0"),ge=0)
 dispatched_quantity:Decimal=Field(default=Decimal("0"),ge=0)

def require_planning_key(supplied: str | None) -> None:
 expected = os.environ.get("PLANNING_SERVICE_KEY", "")
 if not expected:
  raise HTTPException(status_code=503, detail="Planning service authentication is not configured")
 if not supplied or not hmac.compare_digest(supplied, expected):
  raise HTTPException(status_code=401, detail="Invalid planning service key")


@app.get("/healthz")
def healthz(): return {"status":"ok","service":"supplysphere-planning"}

@app.post("/v1/mrp/plan")
def mrp_plan(body:MRPRequest, x_planning_key: str | None = Header(default=None, alias="X-Planning-Key"))->dict[str,Any]:
 require_planning_key(x_planning_key)
 by_product:dict[str,list[Component]]={}
 for line in body.bom: by_product.setdefault(line.product_sku,[]).append(line)
 gross:dict[str,Decimal]={};missing=[]
 for demand in body.demand:
  components=by_product.get(demand.product_sku,[])
  if not components: missing.append(demand.product_sku)
  for line in components: gross[line.component_sku]=gross.get(line.component_sku,Decimal("0"))+demand.quantity*line.quantity_per_unit
 requirements=[]
 for sku,need in sorted(gross.items()):
  stock=body.inventory.get(sku,Decimal("0"));inbound=body.inbound.get(sku,Decimal("0"));available=stock+inbound
  shortage=max(Decimal("0"),need-available);reorder=max(Decimal("0"),body.reorder_points.get(sku,Decimal("0"))-available)
  requirements.append({"component_sku":sku,"gross_requirement":str(need),"on_hand":str(stock),"inbound":str(inbound),
   "net_shortage":str(shortage),"reorder_gap":str(reorder),"suggested_purchase_quantity":str(max(shortage,reorder)),
   "lead_time_days":body.lead_time_days.get(sku,0)})
 return {"method":"deterministic_bom_explosion","assumptions":[
  "Demand is treated as additive over the submitted horizon.","BOM quantity is per finished unit; no scrap factor is applied.",
  "Available supply is on-hand plus confirmed inbound quantity.","Suggested purchase covers the net shortage or reorder-point gap, whichever is greater.",
  "This baseline does not optimize capacity or supplier calendars."],
  "unknown_products_without_bom":sorted(set(missing)),"requirements":requirements}

@app.post("/v1/analytics/summary")
def analytics_summary(body:AnalyticsRequest, x_planning_key: str | None = Header(default=None, alias="X-Planning-Key"))->dict[str,Any]:
 require_planning_key(x_planning_key)
 received=sum(x.received for x in body.supplier_deliveries);on_time=sum(x.on_time for x in body.supplier_deliveries)
 planned=sum((x.planned_quantity for x in body.production),Decimal("0"));good=sum((x.good_quantity for x in body.production),Decimal("0"))
 downtime=sum((x.downtime_hours for x in body.production),Decimal("0"))
 supplier=Decimal(on_time)/Decimal(received)*100 if received else Decimal("0")
 yield_pct=good/planned*100 if planned else Decimal("0")
 fill=body.dispatched_quantity/body.orders_quantity*100 if body.orders_quantity else Decimal("0")
 return {"supplier_ontime_percent":str(supplier.quantize(Decimal("0.01"))),
  "production_yield_percent":str(yield_pct.quantize(Decimal("0.01"))),
  "order_fill_rate_percent":str(fill.quantize(Decimal("0.01"))),"downtime_hours":str(downtime),
  "sample_counts":{"supplier_deliveries":received,"work_orders":len(body.production)},
  "note":"Calculated from request inputs only; not independently reconciled to the operational database."}
