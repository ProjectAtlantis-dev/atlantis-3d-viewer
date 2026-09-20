import * as THREE from 'three';
import {serviceParts} from './civic-commerce.ts';
type Kit=ReturnType<typeof serviceParts>;

/** Reusable exterior construction parts. Dimensions in metres; visual equipment only. */
export function facilityDetailKit(k:Kit){
  const ring=(material:string,x:number,y:number,z:number,r:number,t=.035)=>{
    const g=new THREE.TorusGeometry(r,t,6,48);g.rotateX(Math.PI/2);g.translate(x,y,z);k.geometry(material,g);
  };
  const drain=(x:number,z:number,top:number)=>{
    k.box('metal',.105,top-.22,.105,x,(top+.22)/2,z);
    for(let y=.6;y<top;y+=1.4)k.box('sill',.16,.045,.15,x,y,z);
    k.beam('metal',[x,.25,z],[x,.12,z+.25],.105);
  };
  const seamRoof=(x:number,z:number,w:number,d:number,eave:number,ridge:number)=>{
    for(let u=-d/2+.3;u<d/2;u+=.62)for(const s of [-1,1])
      k.beam('metal',[x,eave+(ridge-eave)+.03,z+u],[x+s*w/2,eave+.03,z+u],.028);
    for(const s of [-1,1]){
      k.box('metal',.18,.12,d,x+s*w/2,eave-.06,z);
      drain(x+s*w/2,z+d/2-.3,eave);
      for(const inset of [.4,.8]){
        const px=x+s*(w/2-inset),y=eave+inset/(w/2)*(ridge-eave)+.14;
        k.box('sill',.035,.045,d-.5,px,y,z);
        for(let u=-d/2+.6;u<d/2;u+=1.8)k.box('metal',.09,.15,.06,px,y-.065,z+u);
      }
    }
  };
  const bench=(x:number,z:number,w=2.4)=>{
    for(let u=-.22;u<.25;u+=.12)k.box('wood',w,.075,.105,x,.54,z+u);
    for(const dx of [-w*.36,w*.36]){k.box('metal',.08,.48,.42,x+dx,.24,z);k.box('metal',.06,.8,.06,x+dx,.58,z-.26);}
    for(const y of [.78,.94])k.box('wood',w,.13,.07,x,y,z-.26);
  };
  const planter=(x:number,z:number,w=2.6,d=.9)=>{
    k.box('reveal',w-.12,.12,d-.12,x,.48,z);
    for(const s of [-1,1]){k.box('concrete',w,.52,.10,x,.26,z+s*d/2);k.box('concrete',.10,.52,d,x+s*w/2,.26,z);}
    // Low, individually varied foliage clusters rather than a solid green cube.
    for(let i=0;i<Math.ceil(w/.35);i++){
      const g=new THREE.IcosahedronGeometry(.21+(i%3)*.025,1);g.scale(1,.7,1);g.translate(x-w/2+.25+i*.33,.61,z);k.geometry('goods',g);
    }
  };
  return {ring,drain,seamRoof,bench,planter};
}
