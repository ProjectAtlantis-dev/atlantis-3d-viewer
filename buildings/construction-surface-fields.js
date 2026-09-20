import * as THREE from 'three';

/** Independent, deterministic micro-surface fields; not PBR recovered from an albedo photo. */
export function constructionSurfaceFields(kind,size=128){
  const roughness=new Uint8Array(size*size*4),normal=new Uint8Array(size*size*4);
  const seed=kind==='concrete'?371:719;
  const grain=(x,y)=>{
    x=(x+size)%size;y=(y+size)%size;
    let n=Math.imul(x+seed,374761393)^Math.imul(y+seed,668265263);
    n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;
  };
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const i=(y*size+x)*4;
    const macro=Math.sin(x*2*Math.PI/size)*Math.cos(y*4*Math.PI/size);
    const r=kind==='concrete'?.88+.08*grain(x,y)+.02*macro:.67+.10*grain(x,y)+.03*macro;
    roughness.set([r*255,r*255,r*255,255],i);
    const scale=kind==='concrete'?.2:.055;
    const nx=(grain(x-1,y)-grain(x+1,y))*scale,ny=(grain(x,y-1)-grain(x,y+1))*scale;
    const len=Math.hypot(nx,ny,1);
    normal.set([(nx/len*.5+.5)*255,(ny/len*.5+.5)*255,(1/len*.5+.5)*255,255],i);
  }
  const make=data=>{
    let t;
    // GLTFExporter merges metallic/roughness with drawImage, which needs a canvas
    // rather than a DataTexture's raw {data,width,height} image descriptor.
    if(typeof document!=='undefined'){
      const canvas=document.createElement('canvas');canvas.width=canvas.height=size;
      canvas.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(data),size,size),0,0);
      t=new THREE.CanvasTexture(canvas);
    }else t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);
    t.wrapS=t.wrapT=THREE.RepeatWrapping;
    t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;
  };
  return {roughness:make(roughness),normal:make(normal)};
}
