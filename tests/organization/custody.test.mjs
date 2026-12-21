import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import ts from "typescript";

// Încărcăm numai configurația și regulile pure, fără Next.js sau MongoDB.
const modules = {};
function load(path) {
  const file = new URL("../../" + path + ".ts", import.meta.url);
  const { outputText } = ts.transpileModule(readFileSync(file, "utf8"), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  runInNewContext(outputText, {
    exports,
    require(name) {
      assert.ok(Object.hasOwn(modules, name), name);
      return modules[name];
    },
  });
  return exports;
}

const types = modules["../types/equipmentAssignment.type"] = load("src/features/equipment/types/equipmentAssignment.type");
const rules = modules["./custodyRules"] = load("src/features/equipment/utils/custodyRules");
const { received, technicalFields } = load("src/features/equipment/utils/receive");
const item = {id:"CIT1",...rules.inStock("G1")};
const personal = {id:"CIT2",...rules.assign("G1","E1","P1","D1","L1")};

test("Recepția ignoră custodia și istoricul trimise de client",()=>{
  const entry = received({...personal,stockHistory:[{}]},"G2","U1","A1");
  assert.equal(entry.custodianId,null);
  assert.equal(entry.projectId,null);
  assert.equal(entry.stockroomId,"G2");
  assert.equal(entry.stockHistory.length,1);
  assert.equal(entry.stockHistory[0].actor,"U1");
});
test("Gestionarul are personal doar bunul primit prin predare",()=>{
  const items = [item,personal,rules.inStock("G1"),rules.inStock("G1")];
  assert.equal(items.filter(x=>x.custodianId==="E1").length,1);
  assert.equal(items.filter(x=>x.stockroomId==="G1").length,3);
  assert.equal(personal.stockroomId,null);
});
test("Predare exclusiv din stoc disponibil, retur din proiectul și custodia corecte",()=>{
  assert.ok(rules.canMove(item,false,"G1","E1","P1"));
  assert.ok(!rules.canMove(item,false,"G2","E1","P1"));
  assert.ok(!rules.canMove(rules.inStock("G1",true),false,"G1","E1","P1"));
  assert.ok(rules.canMove(personal,true,"G1","E1","P1"));
  assert.ok(!rules.canMove(personal,true,"G1","E2","P1"));
  assert.ok(!rules.canMove(personal,true,"G1","E1","P2"));
  assert.ok(!rules.canMove(personal,true,"G2","E1","P1"));
});
test("Schimbarea justificată a statusului nu poate ocoli documentele",()=>{
  assert.ok(!rules.validChange(item,"Defect","  "));
  assert.ok(rules.validChange(item,"Defect","Ecran spart"));
  assert.ok(!rules.validChange(item,"Atribuit","test"));
  assert.ok(!rules.validChange(personal,"Disponibil","test"));
  assert.ok(!rules.validChange({...item,stockStatus:"Casat"},"Disponibil","test"));
  assert.equal(types.stockLabel({custodianId:"E0000"}),"Neclasificat");
});
test("Nu acceptăm liste goale, duplicate sau prefixe necunoscute",()=>{
  for(const list of [[],["CIT1","CIT1"],["X1"]]) assert.ok(!rules.distinctIds(list));
  assert.ok(rules.distinctIds(["CIT1","CTB1","CTM1"]));
});
test("Editarea obișnuită nu poate rescrie alocarea sau istoricul",()=>{
  assert.deepEqual(Object.keys(technicalFields({...personal,model:"Laptop",stockHistory:[],pvRef:[]})),["model"]);
});

// Înlocuim exclusiv accesul la persistență. Serviciile și permisiunile sunt reale.
function fixture() {
  const events = [];
  const room = {id:"G1",kind:"stockrooms",accountId:"U1",managerId:"E9"};
  const model = {default:{exists:()=>({session:()=>true})}};
  modules["node:crypto"] = {randomUUID:()=>"G2"};
  modules["@/features/permissions/policy"] = load("src/features/permissions/policy");
  modules["@/features/employees/server/models/employee.model"] = model;
  modules["@/features/projects/server/models/project.model"] = model;
  modules["@/features/users/server/models/user.model"] = model;
  modules["../.../types/equipmentAssignment.type"] = types;
  modules["../../types/equipmentAssignment.type"] = types;
  modules["../../utils/custodyRules"] = rules;
  modules["@/features/departments/server/services/departmentService"] = {getDepartment:()=>({name:"IT"})};
  modules["@/features/locations/server/services/locationService"] = {getLocation:()=>({name:"Sediu"})};
  modules["../repositories/stockroomRepo"] = {
    get:()=>room, managerTaken:()=>false, lockRoom:()=>room,
    changeManager:(_,managerId,accountId,event)=>{
      Object.assign(room,{managerId,accountId});
      events.push(event);
      return {matchedCount:1};
    },
  };
  modules["../repositories/equipmentCustodyRepo"] = {
    assets:ids=>[item,personal,{id:"CTB3",custodianId:"E0000"},{id:"CTB4",custodianId:"E7"}].filter(x=>ids.includes(x.id)),
    record:(id,values,event)=>{events.push({id,values,event});return {matchedCount:1};},
  };
  const directory = modules["@/features/stockrooms/server/services/stockroomService"] = load("src/features/stockrooms/server/services/stockroomService");
  const custody = modules["./equipmentCustodyService"] = load("src/features/equipment/server/services/equipmentCustodyService");
  const service = {...custody,...load("src/features/equipment/server/services/equipmentStatusService")};
  return {events,room,...directory,...service};
}
const actor = {id:"U1",role:"user",rights:["equipment.view","equipment.edit"]};
const doc = {id:"R1",date:"2026-01-02",eqList:["CIT2"],stockroomId:"G1",projectId:"P1",handoverPersonId:"E1"};

test("Returul defect păstrează semnatarul pe document și motivul în notițe și istoric",async()=>{
  const f = fixture();
  const result = await f.move(actor,{...doc,defects:["CIT2"],reason:"Ecran spart"},true,{});
  assert.equal(result.recipientPersonId,"E9");
  assert.equal(f.events[0].values.custodianId,null);
  assert.equal(f.events[0].values.projectId,null);
  assert.equal(f.events[0].values.stockStatus,"Defect");
  assert.match(f.events[0].values.notes,/Ecran spart/);
  assert.equal(f.events[0].event.reason,"Ecran spart");
});
test("Refuză gestiuni străine, drepturi insuficiente, liste incomplete și defecte fără explicație",async()=>{
  const f = fixture();
  await assert.rejects(f.move({...actor,id:"U2"},doc,true,{}));
  await assert.rejects(f.move({...actor,rights:[]},doc,true,{}));
  await assert.rejects(f.move(actor,{...doc,eqList:["CIT2","CIT3"]},true,{}));
  await assert.rejects(f.move(actor,{...doc,defects:["CIT2"]},true,{}));
  assert.equal(f.events.length,0);
});
test("Schimbarea gestionarului revocă accesul vechi și nu mută articole",async()=>{
  const f = fixture();
  await f.saveStockroom({id:"A",role:"admin"},{kind:"stockrooms",id:"G1",managerId:"E8",accountId:"U2",previous:"E9",previousAccount:"U1",reason:"Înlocuire"},"G1");
  assert.equal(f.events.length,1);
  assert.equal(f.events[0].previous,"E9");
  assert.equal(f.allowed(actor,f.room),false);
  assert.equal(f.allowed({...actor,id:"U2"},f.room),true);
  assert.equal(f.allowed({role:"admin",id:"A"},f.room),true);
});
test("Statusul se salvează împreună cu explicația, fără schimbarea custodiei",async()=>{
  const f = fixture();
  await f.changeStatus(actor,"CIT2",{status:"Defect",reason:"Nu pornește"},{});
  assert.equal(f.events[0].values.stockStatus,"Defect");
  assert.equal(f.events[0].event.reason,"Nu pornește");
  assert.match(f.events[0].values.notes,/Nu pornește/);
  assert.ok(!("custodianId" in f.events[0].values));
});

test("Un articol vechi poate fi preluat defect doar de administrator",async()=>{
  const f = fixture();
  const body = {stockroomId:"G1",status:"Defect",reason:"Ecran spart"};
  await assert.rejects(f.changeStatus({...actor,rights:["tablets.edit","tablets.view"]},"CTB3",body,{}));
  await f.changeStatus({role:"admin",id:"A"},"CTB3",body,{});
  assert.equal(f.events[0].values.stockroomId,"G1");
  assert.equal(f.events[0].values.stockStatus,"Defect");
  assert.equal(f.events[0].values.custodianId,null);
});
test("Articolele vechi atribuite își păstrează custodia",async()=>{
  const f = fixture();
  const admin = {role:"admin",id:"A"};
  const body = {stockroomId:"G1",status:"Defect",reason:"Nu pornește"};
  await assert.rejects(f.changeStatus(admin,"CTB4",{...body,status:"Disponibil"},{}));
  await f.changeStatus(admin,"CTB4",body,{});
  assert.equal(f.events[0].values.originRoomId,"G1");
  assert.ok(!("custodianId" in f.events[0].values));
});
