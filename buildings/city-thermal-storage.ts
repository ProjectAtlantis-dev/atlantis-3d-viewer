import {equipmentArtKit} from '../defense/equipment-art-kit.ts';

/** Appearance study, not a rated pressure vessel or a thermal sizing model. */
export function createThermalStorage(){
 const k=equipmentArtKit('city-thermal-storage','#b9c6c4');
 k.panel('dark',27,.4,23,3,.2,0);
 k.cylinder('dark',7.8,.5,0,.65,0,'y',80);
 k.cylinder('paint',7.5,12,0,6.9,0,'y',96);
 k.cylinder('steel',7.6,.22,0,13.01,0,'y',96);
 // Weather-jacket joints, not exposed hot storage material.
 for(let i=0;i<64;i++){const a=i*Math.PI/32,x=Math.sin(a)*7.51,z=Math.cos(a)*7.51;k.beam('steel',[x,.95,z],[x,12.85,z],.025);}
 for(const y of [1,4,7,10,12.8])k.ring('steel',7.51,.035,0,y,0,'y');
 // Ground-serviceable process housings; no fictitious roof-access ladder.
 k.panel('paint',6,4.4,8,12,2.6,0);k.panel('steel',6.3,.18,8.3,12,4.89,0);
 for(const x of [10.5,13.5]){k.hatch(x,2.1,4.03,2.3,3.2);k.grille(x,4,4.08,2,.55);k.markings(x,2.6,4.1,2);}
 // Separate insulated air supply/return between silo and heater/blower enclosure.
 for(const z of [-2,2]){
  k.cylinder('edge',.38,3.4,8.3,2.4,z,'x');
  for(const x of [7.1,8.9])k.ring('steel',.39,.045,x,2.4,z,'x');
  k.panel('steel',.16,1.7,.8,8.7,1.25,z);
 }
 // Water-side heat-exchanger cabinet and pump set, isolated from the hot-air circuit.
 k.panel('dark',5,.22,3,12,.61,6.2);
 k.panel('paint',2.6,2.8,1.8,11,2.1,6.2);
 k.hatch(11,2.1,7.13,2.3,2.5);
 for(const z of [5.6,6.8]){
  k.cylinder('steel',.24,1.1,13.5,1.05,z,'x');
  k.cylinder('dark',.32,.65,14.15,1.05,z,'x');
  k.cylinder('edge',.13,2.2,12.5,1.05,z,'x');
 }
 for(const [x,key] of [[10.5,'red'],[11.5,'lens']] as const){
  k.cylinder('edge',.16,3.8,x,1.7,8.6,'z');
  k.ring(key,.18,.035,x,1.7,8.5,'z');
  k.panel('steel',.55,1.1,.16,x,.95,9.6);
 }
 const root=k.finish();root.userData={visualOnly:true,engineered:false,module:{type:'thermal-storage',ports:[{id:'heat-supply',kind:'district-heating',position:[10.5,1.7,10.5]},{id:'heat-return',kind:'district-heating',position:[11.5,1.7,10.5]}]},thermalStorage:{medium:'solid granular medium; selection pending',capacityKWh:null,outputKW:null,electricityRecovery:false,simulationImplemented:false,circuits:['closed hot-air storage circuit','isolated district-heating water circuit'],domesticWater:'Requires separate downstream potable-water heat exchanger'}};
 return root;
}
