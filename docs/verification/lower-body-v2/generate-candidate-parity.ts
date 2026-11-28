// Run from the repository root:
// deno run --config supabase/functions/deno.json --allow-env --allow-read --allow-write=docs/verification/lower-body-v2/candidate-parity.json docs/verification/lower-body-v2/generate-candidate-parity.ts
// Add --check to verify without writing (then --allow-write is unnecessary).
import { catalogPlanOptions, type PlanOption } from "../../../supabase/functions/_shared/catalog-plan.ts";
import { aiRequest } from "../../../supabase/functions/_shared/schema.ts";
import { exerciseCatalog, exerciseCatalogHash } from "../../../supabase/functions/_shared/generated/exercise-catalog-v2.ts";
import { Failure } from "../../../supabase/functions/_shared/http.ts";

function minimumBaseSeconds(options: PlanOption[]): number {
 let minimum=Infinity;
 for(const w of options.filter(x=>x.role==="warmup"&&x.trainingSlot!=="preparation"))
  for(const k of options.filter(x=>x.role==="main"&&x.trainingSlot==="kneeDominant"))
   for(const h of options.filter(x=>x.role==="main"&&x.trainingSlot==="hipDominant"))
    for(const c of options.filter(x=>x.role==="cooldown")) {
     if(new Set([w,k,h,c].map(x=>x.exerciseID)).size!==4 || k.workSets!+h.workSets!>8)continue;
     minimum=Math.min(minimum,w.estimatedSeconds+k.estimatedSeconds+h.estimatedSeconds+c.estimatedSeconds+90);
    }
 if(!Number.isFinite(minimum))throw new Error("successful candidates lack a valid base combination");
 return minimum;
}
export function candidateParityFixture() {
 const timestamp=1791590400000;
 const metadata={id:"10000000-0000-4000-8000-000000000001",createdAt:timestamp,updatedAt:timestamp,source:"manual",schemaVersion:1};
 const scenarios=[
  {id:"bodyweight-no-objects",equipment:"自重",availableEquipmentIDs:[] as string[]},
  {id:"chair-and-fixed-support",equipment:"自重",availableEquipmentIDs:["stable-chair","fixed-support"]},
  {id:"dumbbells",equipment:"哑铃",availableEquipmentIDs:["dumbbells"]},
  {id:"leg-press-and-leg-curl",equipment:"健身房",availableEquipmentIDs:["leg-press-machine","leg-curl-machine"]},
 ];
 const variants=["all-ready","floor-access-unsure","hip-hinge-missing"] as const;
 const old=Deno.env.get("STEADY_LOWER_BODY_ENABLED");
 try {
  Deno.env.set("STEADY_LOWER_BODY_ENABLED","true");
  const cases=scenarios.flatMap(scenario=>variants.map(variant=>{
   const movementConditions=exerciseCatalog.conditions
    .filter(x=>variant!=="hip-hinge-missing"||x.id!=="hip-hinge")
    .map(x=>({conditionID:x.id,version:x.version,status:variant==="floor-access-unsure"&&x.id==="floor-access"?"unsure":"ready"}));
   const preferences={metadata,goal:"下肢基础训练",experience:"初学者",equipment:scenario.equipment,availableMinutes:30,availableEquipmentIDs:scenario.availableEquipmentIDs,movementConditions,limitations:"",healthRead:false,cloudSync:false,aiProcessing:true,onboardingComplete:true};
   const request=aiRequest.parse({requestID:"10000000-0000-4000-8000-000000000002",schemaVersion:1,planCatalogVersion:2,programKind:"lowerBodyBasics",consent:{deviceID:"10000000-0000-4000-8000-000000000003",revision:1,healthRead:false,cloudSync:false,aiProcessing:true,policyVersion:"2026-09-23"},preferences,today:timestamp,timeZoneID:"Asia/Shanghai"});
   const input={id:`${scenario.id}--${variant}`,scenario:scenario.id,variant,experience:preferences.experience,equipment:preferences.equipment,availableMinutes:preferences.availableMinutes,availableEquipmentIDs:[...preferences.availableEquipmentIDs],movementConditions};
   try {
    const candidates=catalogPlanOptions(request);
    const options=candidates.map(({exerciseID,role,estimatedSeconds})=>({exerciseID,role,estimatedSeconds}))
     .sort((a,b)=>a.exerciseID<b.exerciseID?-1:a.exerciseID>b.exerciseID?1:a.role<b.role?-1:a.role>b.role?1:0);
    const seconds=minimumBaseSeconds(candidates);
    return {...input,options,errorCode:null,minimumBaseSeconds:seconds,minimumBaseMinutes:Math.max(10,Math.ceil(seconds/60))};
   } catch(error) {
    if(!(error instanceof Failure) || error.message!=="plan_conditions_insufficient")throw error;
    // The real API throws before returning candidates: do not invent an empty list.
    return {...input,options:null,errorCode:error.message,minimumBaseSeconds:null,minimumBaseMinutes:null};
   }
  }));
  return {schemaVersion:1,catalogVersion:2,rulesVersion:2,programKind:"lowerBodyBasics",catalogSHA256:exerciseCatalogHash,transitionSeconds:30,workingSetLimit:8,optionOrder:"exerciseID ascending, then role ascending (Unicode code point)",cases};
 } finally {
  if(old===undefined)Deno.env.delete("STEADY_LOWER_BODY_ENABLED");else Deno.env.set("STEADY_LOWER_BODY_ENABLED",old);
 }
}
if(import.meta.main) {
 const url=new URL("./candidate-parity.json",import.meta.url),serialized=JSON.stringify(candidateParityFixture(),null,2)+"\n";
 if(Deno.args.includes("--check")) {
  if(await Deno.readTextFile(url)!==serialized)throw new Error("candidate-parity.json differs from actual backend candidates");
  console.log("candidate parity fixture matches actual backend output");
 } else {
  await Deno.writeTextFile(url,serialized);
  console.log("wrote 12 candidate parity cases");
 }
}
