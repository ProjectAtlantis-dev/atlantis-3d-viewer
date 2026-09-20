import {COMMUNICATIONS_CATALOG} from '../communications/catalog.js';
import {SUPPORT_IDS} from './support-catalog.js';
import {FINNISH_TRACKED_IDS} from '../vehicles/finnish-tracked-catalog.js';
import {SNOWCAT_IDS} from '../vehicles/snowcat-catalog.js';
import {FUTURE_CITY_IDS} from '../buildings/future-city-catalog.js';
/** Evidence-aware ART PREVIEW policy, not a weapon controller or hardware limits. */
const fixed={mode:'fixed',autoDemo:false,manualYaw:false,manualPitch:false,
  note:'Static asset. No mechanical scan or aiming animation.'};
const launcher={mode:'deployed-hold',autoDemo:false,manualYaw:false,manualPitch:false,
  note:'Hold the depicted deployed pose. Pack erection is deployment, not continuous target tracking. Exact deployment joints, speeds and traversal limits remain unverified.'};
const director={mode:'director-hold',autoDemo:false,manualYaw:true,manualPitch:true,
  note:'Directed pointing, not continuous search rotation. Manual controls inspect the model only; their ranges are NOT verified hardware limits. Target-following and obstruction validation remain unwired.'};
const radar={mode:'generic-mechanical-scan',autoDemo:true,manualYaw:false,manualPitch:false,
  note:'Generic mechanically scanned reflector analogy. Demo speed is artistic, not measured. This is NOT a Green Pine or MMR/AESA motion profile.'};
export const EQUIPMENT_MOTION_REVIEW=Object.freeze({
  ...Object.fromEntries(FUTURE_CITY_IDS.map(id=>[id,Object.freeze({...fixed,evidence:'speculative city architecture; climate/maintenance systems are visual only'})])),
  ...Object.fromEntries(['future-city-circulation','future-city-services','future-city-dome','future-city-district'].map(id=>[id,Object.freeze({...fixed,mode:'city-circulation',evidence:'authored fan rigs with rotor-clearance tests',note:'Use Circulation fans to run or stop the independent rotors. Rotation speed is illustrative; airflow, temperature control and persistent MCP state are not simulated.'})])),
  ...Object.fromEntries(['future-airlock-pedestrian','future-airlock-vehicle','future-decon-pedestrian','future-decon-vehicle'].map(id=>[id,Object.freeze({mode:'airlock-preview',autoDemo:true,manualYaw:false,manualPitch:false,evidence:'authored interlocked visual sequence',note:'Demonstrate articulation cycles doors one end at a time. Manual requests check preview state. Decon spray is illustrative, not evidence of chemical safety. Persistent MCP control remains unimplemented.'})])),
  ...Object.fromEntries(SUPPORT_IDS.map(id=>[id,Object.freeze({...fixed,evidence:'original static game-art asset; deployment mechanisms not verified'})])),
  ...Object.fromEntries(SNOWCAT_IDS.map(id=>[id,Object.freeze({mode:'tracked-carrier',autoDemo:true,manualYaw:false,manualPitch:false,evidence:'Prinoth/PistenBully appearance references; original chassis and role bodies',note:'Animated grouser tracks. Plow lift/angle or recovery cable payout have independent controls. Inspection poses only, not vehicle or recovery physics.'})])),
  ...Object.fromEntries(FINNISH_TRACKED_IDS.map(id=>[id,Object.freeze({mode:'tracked-carrier',autoDemo:true,manualYaw:false,manualPitch:false,evidence:'manufacturer photographs and brochures; preview travel limits are artistic',note:'Moving tracks and wheels; GTT articulation or TRACKX differential belt speed. Plow lift/angle and recovery cable payout have separate controls. Recovery cable is an unloaded inspection pose, not recovery physics. Not yet drivable.'})])),
  ...Object.fromEntries(['support-landing-craft-large','support-landing-craft-small'].map(id=>[id,Object.freeze({mode:'marine-propulsion',autoDemo:true,manualYaw:false,manualPitch:false,evidence:'original utility craft visual rig',note:'Bow ramp slider controls deployment and attached lifting cables. Throttle/steering animate stern gear. Art preview only; cargo handling and beaching physics are not connected.'})])),
  'support-landing-craft':Object.freeze({mode:'marine-propulsion',autoDemo:true,manualYaw:false,manualPitch:false,evidence:'original utility craft visual rig',note:'Bow ramp slider controls deployment; lifting cables follow. Throttle and steering animate stern gear. Beach contact, loading and sailing physics are not connected.'}),
  'support-ice-coaster':Object.freeze({mode:'marine-propulsion',autoDemo:true,manualYaw:false,manualPitch:false,evidence:'original twin-shaft game-art rig',note:'Throttle spins separate propellers; steering turns rudders. Preview speed and ±35° steering are artistic inspection settings, not measured specifications. Sailing physics is not connected.'}),
  ...Object.fromEntries(Object.entries(COMMUNICATIONS_CATALOG).map(([id,p])=>[id,Object.freeze(p.motion==='fixed'?{...fixed,evidence:'fixed exterior art; electronic beam steering is not mechanical rotation'}:{mode:'commanded-pointing',autoDemo:false,manualYaw:true,manualPitch:true,evidence:'generic tracking mount analogy; no verified hardware travel limits',note:'Manual art inspection only. Commanded pointing, not perpetual scanning. No satellite tracking or network simulation is connected.'})])),
  'defense-upper-tier':Object.freeze({...launcher,evidence:'deployed-pose reference; other mechanics unknown'}),
  'defense-middle-tier':Object.freeze({...launcher,evidence:'deployed-pose reference; other mechanics unknown'}),
  'defense-point-defense':Object.freeze({...launcher,evidence:'deployed-pose reference; other mechanics unknown'}),
  'defense-laser':Object.freeze({...director,evidence:'manufacturer describes tracking beam directors; limits unknown'}),
  'defense-microwave':Object.freeze({...director,evidence:'AFRL 2023 photograph: slender posts and sagging chain-style barriers behind the antenna in the depicted pose',note:'Barrier appearance and initial antenna orientation corrected against AFRL’s 2023 photo. Manual poses are art inspection only; the photo does not establish unrestricted rotation or RF clearance at other angles.'}),
  'defense-radar':Object.freeze({...radar,evidence:'mechanical-radar analogy, not exact defense equipment'}),
  'sensor-radar':Object.freeze({...radar,evidence:'mechanical-radar analogy'}),
  'sensor-camera-thermal':Object.freeze({mode:'camera-hold',autoDemo:false,manualYaw:true,manualPitch:true,
    evidence:'commercial positioning-camera analogy',note:'Independent pan and tilt joints with a fixed yoke. Manual art inspection only; real hardware travel limits and target tracking are not established.'}),
  'sensor-weather':Object.freeze({mode:'wind-driven',autoDemo:true,manualYaw:false,manualPitch:false,
    evidence:'cup-anemometer analogy',note:'Cups rotate with wind, not target detection. Demo rotation is illustrative; wind coupling and calibration are missing.'}),
  'radio-lattice-tower':Object.freeze({...fixed,evidence:'fixed antenna mounting in authored model'}),
  'radio-guyed-mast':Object.freeze({...fixed,evidence:'fixed antenna mounting in authored model'}),
  'radio-rooftop-mast':Object.freeze({...fixed,evidence:'fixed antenna mounting in authored model'}),
  'concrete-drone-pad':Object.freeze({...fixed,evidence:'static surface'}),
  'concrete-helicopter-pad':Object.freeze({...fixed,evidence:'static surface'}),
});
export function motionReview(id){
  const profile=EQUIPMENT_MOTION_REVIEW[id];
  if(!profile)throw new Error(`Missing motion audit for ${id}`);
  return profile;
}
export function advancePreviewMotion(model,dt,enabled){
  const profile=motionReview(model.userData.modelId);
  if(!enabled||!profile.autoDemo||!Number.isFinite(dt)||dt<=0)return;
  const pivot=model.getObjectByName(model.userData.articulation);
  if(pivot)pivot.rotation.y=(pivot.rotation.y+Math.min(dt,.1)*.5)%(Math.PI*2);
}
