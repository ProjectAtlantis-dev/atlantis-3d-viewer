import { architectureKit } from './architecture-kit.ts';

/** Architecture study from KHR's completed-school aerial; dimensions inferred. */
export function createInussukSchoolModel(){
  const kit=architectureKit('Inussuk_School_Reference_Study',{
    School_Concrete:['#a5a49c',.85,0],School_Timber:['#a38b67',.77,0],School_Timber_Light:['#bba681',.75,0],
    School_Timber_Dark:['#8d795b',.8,0],School_Roof:['#292e2c',.49,.08],School_Seam:['#4c5351',.45,.3],
    School_Glass:['#1d343c',.2,.42],School_Glass_Light:['#354f54',.24,.35],School_Frame:['#272f30',.44,.12],
    School_Sill:['#828a87',.45,.45],School_Accent:['#843c36',.65,0],School_Deck:['#88765a',.85,0],
  });
  const {box,quad,beam}=kit;
  // Connected volumes arranged around sheltered courts; not a surveyed site plan.
  const wings=[[-43,8,25,24,2],[-14,10,27,25,3],[19,5,35,27,2],
    [-37,-22,25,22,2],[-7,-22,25,23,3],[24,-26,25,24,2],[47,-5,18,22,2]];
  for(const [x,z,w,d,levels] of wings){
    const h=levels*3.3+.4, front=z+d/2,back=z-d/2;
    box('School_Concrete',w,.6,d,x,.3,z);
    // Floor slabs and narrow piers leave genuine window recesses instead of a solid core.
    for(let level=0;level<=levels;level++)box('School_Concrete',w,.14,d,x,.55+level*3.3,z);
    for(const sx of [-1,1])for(const sz of [-1,1])box('School_Frame',.22,h-.6,.22,x+sx*(w/2-.1),(h+.6)/2,z+sz*(d/2-.1));
    for(let level=0;level<levels;level++){
      const floor=.6+level*3.3;
      for(const side of [-1,1]){
        box('School_Frame',w,.97,.16,x,floor+.48,z+side*d/2);
        box('School_Frame',w,.31,.16,x,floor+3.145,z+side*d/2);
        box('School_Frame',.16,.97,d,x+side*w/2,floor+.48,z);
        box('School_Frame',.16,.31,d,x+side*w/2,floor+3.145,z);
      }
      // Real timber board relief around all four elevations.
      for(let board=0;board<8;board++){
        const y=floor+.08+board*.12,mat=['School_Timber','School_Timber_Light','School_Timber_Dark'][board%3];
        for(const faceZ of [front,back])box(mat,w,.105,.045,x,y,faceZ+(faceZ===front?.045:-.045));
        for(const faceX of [x-w/2,x+w/2])box(mat,.045,.105,d,faceX,y,z);
      }
      for(const sign of [-1,1]){
        const faceZ=z+sign*(d/2+.07),cols=Math.floor(w/2.6),spacing=(w-1)/cols;
        for(let i=0;i<cols;i++){
          const px=x-(w-1)/2+(i+.5)*spacing;
          box((i+level)%7===0?'School_Accent':i%4===0?'School_Glass_Light':'School_Glass',spacing-.14,1.95,.075,px,floor+2,faceZ-sign*.12);
          box('School_Frame',spacing-.12,1.95,.035,px,floor+2,faceZ-sign*.72);
          box('School_Concrete',spacing-.12,.045,.7,px,floor+1,faceZ-sign*.33);
          box('School_Frame',.065,2.05,.16,px-spacing/2,floor+2,faceZ);
          box('School_Frame',.045,1.95,.14,px,floor+2,faceZ);
        }
        box('School_Sill',w,.08,.22,x,floor+1,faceZ);
      }
      for(const sign of [-1,1])for(let i=0;i<Math.floor(d/2.6);i++){
        const pz=z-d/2+1.4+i*2.6;
        box('School_Glass',.07,1.95,2.35,x+sign*(w/2+.06),floor+2,pz);
        box('School_Frame',.16,2.05,.07,x+sign*(w/2+.06),floor+2,pz-1.22);
      }
    }
    // Truncated hip roof with an upper lantern, matching the reference silhouette.
    const y=h+.1, rise=2.8, tw=w*.45,td=d*.32;
    const low=[[-w/2-.4,-d/2-.4],[w/2+.4,-d/2-.4],[w/2+.4,d/2+.4],[-w/2-.4,d/2+.4]];
    const high=[[-tw/2,-td/2],[tw/2,-td/2],[tw/2,td/2],[-tw/2,td/2]];
    for(let side=0;side<4;side++){
      const j=(side+1)%4;
      const a=[x+low[side][0],y,z+low[side][1]],b=[x+low[j][0],y,z+low[j][1]],c=[x+high[j][0],y+rise,z+high[j][1]],e=[x+high[side][0],y+rise,z+high[side][1]];
      const point=(u:number,v:number,lift=0)=>a.map((value,axis)=>value+(b[axis]-value)*u+((e[axis]+(c[axis]-e[axis])*u)-(value+(b[axis]-value)*u))*v+(axis===1?lift:0));
      const panel=(u0:number,u1:number,v0:number,v1:number)=>quad('School_Roof',[point(u1,v0),point(u0,v0),point(u0,v1),point(u1,v1)]);
      if(side===2){
        // Leave an actual opening through the pitched roof, rather than laying
        // a blue rectangle over opaque roofing and standing seams.
        panel(0,1,0,.48);panel(0,1,.92,1);panel(0,.22,.48,.92);panel(.78,1,.48,.92);
        const panes=Math.max(4,Math.floor(tw/1.3));
        for(let i=0;i<panes;i++){
          const u0=.22+.56*i/panes,u1=.22+.56*(i+1)/panes;
          quad('School_Glass_Light',[point(u1,.49,.035),point(u0,.49,.035),point(u0,.91,.035),point(u1,.91,.035)]);
          beam('School_Frame',point(u0,.48,.075),point(u0,.92,.075),.085);
        }
        for(const v of [.48,.92])beam('School_Sill',point(.22,v,.075),point(.78,v,.075),.13);
        beam('School_Frame',point(.78,.48,.075),point(.78,.92,.075),.085);
      }else panel(0,1,0,1);
      beam('School_Seam',a,b,.10);beam('School_Seam',a,e,.10);
      const count=Math.ceil(Math.hypot(b[0]-a[0],b[2]-a[2])/.65);
      for(let i=1;i<count;i++){
        const t=i/count;
        if(side===2&&t>.22&&t<.78){
          beam('School_Seam',point(t,0,.025),point(t,.47,.025),.035);
          beam('School_Seam',point(t,.93,.025),point(t,1,.025),.035);
        }else beam('School_Seam',point(t,0,.025),point(t,1,.025),.035);
      }
    }
    box('School_Roof',tw,.16,td,x,y+rise+.08,z);
    for(const sx of [-1,1])beam('School_Sill',[x+sx*(w/2+.13),.6,front],[x+sx*(w/2+.13),h,front],.10);
    // Entrance door, overhead shelter and approach steps.
    box('School_Frame',2.5,2.55,.2,x,.6+1.27,front+.15);
    box('School_Glass',2.15,2.25,.1,x,.6+1.27,front+.28);
    box('School_Frame',.075,2.4,.15,x,1.9,front+.34);
    box('School_Roof',3.6,.16,1.9,x,3.35,front+.9);
    for(let i=0;i<3;i++)box('School_Concrete',3.5,.2*(3-i),.5,x,.1*(3-i),front+.5+i*.5);
    for(const px of [x-1.4,x+1.4]){
      beam('School_Sill',[px,1.48,front+.3],[px,1,front+1.6],.045);
      box('School_Sill',.04,.85,.04,px,.6+.425,front+.3);
      box('School_Sill',.04,.85,.04,px,.2+.425,front+1.6);
    }
    // Broad timber sun hoods, facade fins and rain chains catch light at campus scale.
    for(let level=0;level<levels;level++){
      const y=.6+level*3.3;
      for(const s of [-1,1]){
        box('School_Timber',w+.2,.16,.58,x,y+3.03,z+s*(d/2+.23));
        for(let u=-w/2+1.2;u<w/2;u+=5.2)box('School_Timber_Dark',.16,2.18,.38,x+u,y+2,z+s*(d/2+.16));
      }
    }
    for(const s of [-1,1]){
      box('School_Sill',.14,.14,d+.6,x+s*(w/2+.2),h-.07,z);
      box('School_Sill',.11,h-.5,.11,x+s*(w/2+.2),(h+.5)/2,back+.2);
    }
    // Individual benches and timber-edged planting beds articulate each entrance.
    for(const dx of [-6,6]){
      for(let u=-.25;u<.3;u+=.12)box('School_Deck',3,.075,.1,x+dx,.57,front+2+u);
      for(const leg of [-1.1,1.1])box('School_Frame',.08,.5,.5,x+dx+leg,.25,front+2);
      for(const s of [-1,1])box('School_Timber_Dark',3.2,.4,.1,x+dx,.2,front+3+s*.4);
      for(const s of [-1,1])box('School_Timber_Dark',.1,.4,.8,x+dx+s*1.55,.2,front+3);
      box('School_Frame',3,.06,.7,x+dx,.35,front+3);
    }
  }
  // Low connectors are separate glazed volumes between the school houses.
  for(const [x,z,w,d] of [[-29,7,5,10],[2,2,7,10],[-22,-20,7,9],[8,-23,7,9],[38,-5,6,9]]){
    box('School_Frame',w,3.7,d,x,1.85,z);box('School_Roof',w+.2,.15,d+.2,x,3.82,z);
    for(const sign of [-1,1])box('School_Glass',w-.25,2.6,.08,x,1.85,z+sign*(d/2+.06));
  }
  // North/south links complete the campus circulation between the two rows.
  // They are narrow glazed galleries, not extra classroom blocks.
  for(const [x,z,d] of [[-40,-7.5,8],[-9,-6.5,8.5],[24,-11.25,6]]){
    box('School_Concrete',3.2,.45,d,x,.225,z);box('School_Roof',3.5,.15,d+.2,x,3.55,z);
    for(const s of [-1,1]){
      box('School_Glass',.045,2.7,d-.15,x+s*1.6,1.95,z);
      for(let u=-d/2;u<=d/2;u+=1.2)box('School_Frame',.09,3,.07,x+s*1.65,1.95,z+u);
      box('School_Timber',.12,.28,d,x+s*1.66,.6,z);
    }
  }
  const root=kit.finish();root.userData={catalogModelId:'greenland-school',feature:'school',distinctBlueprint:true,
    reference:'refs/school/inussuk_khr_aerial.jpg',sourceUrl:'https://khr.dk/en/projects/nuuk-school/',
    dimensions:'inferred',siteLayout:'photo-based-approximation',status:'in-progress'};return root;
}
