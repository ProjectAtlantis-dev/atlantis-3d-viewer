import {FINNISH_TRACKED_CATALOG} from '../vehicles/finnish-tracked-catalog.js';
import {SNOWCAT_CATALOG} from '../vehicles/snowcat-catalog.js';
export const SUPPORT_CATALOG=Object.freeze({
 ...FINNISH_TRACKED_CATALOG,
 ...SNOWCAT_CATALOG,
 'support-landing-craft-large':{label:'Large Arctic-camouflage landing craft — concept',description:'Original 40 m hull concept with angular ice-grey camouflage, two-level aft superstructure, exterior bridge stairs and a 6.5 m bow ramp opening. Animated ramp and lift cables. No certified ice class, payload rating or beach-unloading physics.'},
 'support-landing-craft-small':{label:'Compact utility landing boat — concept',description:'Original 11 m aluminium-coloured utility concept with a compact aft pilothouse and 2.7 m ramp opening for small machinery. Animated ramp, lifting cables and twin-shaft stern gear. No certified ice class or simulated beach unloading.'},
 'support-landing-craft':{label:'Bow-ramp utility landing craft — concept',reference:'https://www.damen.com/vessels/workboats/landing-utility-vessels',description:'Original utility landing craft with open machinery deck, hinged bow ramp, paired lifting cables and twin-shaft propulsion. Visual concept only: no certified ice class, payload rating or beach-unloading simulation.'},
 'support-ice-coaster':{label:'Arctic coastal container vessel — concept',reference:'https://www.ral.gl/en/vessels/',description:'Original ice-strengthened coastal-freighter concept, 36 × 9 m, four 20-foot cargo slots arranged two across. Aft bridge, deck crane and separate cargo objects. No certified ice class or ice-navigation physics yet.'},
 'sensor-panel-surveillance':{label:'Panel surveillance sensor — fictional',description:'Four fixed panel faces and electronics pedestal. Original game-art sensor, not a reconstruction of a named military radar.'},
 'support-command':{label:'Command and communications vehicle',description:'Independent field-command vehicle with equipment shelter, antenna mounts and external cooling.'},
 'support-maintenance':{label:'Mobile maintenance workshop',description:'Workshop vehicle with tool storage, service bench, parts lockers and work lights.'},
 'support-resupply':{label:'Logistics cargo vehicle',description:'Covered equipment crates, retaining rails and tie-downs on an independent logistics vehicle.'},
 'support-recovery':{label:'Recovery vehicle — stowed',description:'Recovery vehicle with a stowed boom, winch and rear towing frame. Crane deployment is not animated.'},
});
export const SUPPORT_IDS=Object.freeze(Object.keys(SUPPORT_CATALOG));
