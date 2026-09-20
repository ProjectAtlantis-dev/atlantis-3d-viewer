import { INFRASTRUCTURE_IDS } from './buildings/infrastructure.ts';
const response=await fetch('/building-inventory.json');
if(!response.ok)throw new Error(`Inventory unavailable: ${response.status}`);
const inventory=await response.json(),grid=document.querySelector('#models');
const reviewResponse=await fetch('/building-visual-review.json',{cache:'no-store'});
if(!reviewResponse.ok)throw new Error(`Visual assessment unavailable: ${reviewResponse.status}`);
const review=await reviewResponse.json(),acceptedIds=new Set(review.acceptedModelIds);
const accepted=inventory.models.filter(row=>acceptedIds.has(row.modelId)).length;
const completion=document.createElement('p');completion.className='status';
completion.textContent=`User assessment: ${accepted} accepted · ${inventory.models.length-accepted} rejected. Cards show authored models; dataset massing is a separate comparison view. No new visual acceptance is inferred from exports.`;
document.querySelector('header').append(completion);
function card(id,url,image,status){
  const article=document.createElement('article'),link=document.createElement('a'),img=document.createElement('img'),title=document.createElement('h2'),label=document.createElement('div');
  link.href=url;img.src=image;img.alt=`Rendered ${id}`;img.loading='lazy';title.textContent=id;label.textContent=status;label.className='status';
  link.append(img,title);article.append(link,label);grid.append(article);
}
for(const row of inventory.models)card(row.modelId,`/building-preview.html?model=${row.modelId}&basis=authored`,`/building-reviews/studio-pass/${row.modelId}.png`,`User assessment: ${acceptedIds.has(row.modelId)?'accepted':'rejected'} · Production tag: ${row.status}`);
for(const id of INFRASTRUCTURE_IDS)card(id,`/infrastructure-preview.html?model=${id}`,`/building-reviews/infrastructure/${id}.png`,'in-progress');
