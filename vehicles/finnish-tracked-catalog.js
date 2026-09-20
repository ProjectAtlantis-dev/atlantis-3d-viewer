// Shared by model creation, preview motion and surface recipes: one inventory.
const roles=['military','civilian','logistics','plow','recovery'];
export const FINNISH_TRACKED_CONFIG=Object.fromEntries(['sisu-gtt','patria-trackx'].flatMap(family=>roles.map(role=>[
 `support-${family}${role==='military'?'':`-${role}`}`,
 Object.freeze({family,role,color:{military:'#58634e',civilian:'#bccbd0',logistics:'#557787',plow:'#c3a13d',recovery:'#c57536'}[role]})
])));
export const FINNISH_TRACKED_IDS=Object.freeze(Object.keys(FINNISH_TRACKED_CONFIG));
const descriptions={
 military:'Enclosed mission body, exterior stowage and roof access covers. Unarmed military transport interpretation.',
 civilian:'Windowed passenger/research body, access steps and roof equipment.',
 logistics:'Open cargo deck with separate strapped crates, deck tie-downs and cab protection screen.',
 plow:'Workshop body and forward-opening curved blade with animated lift, angle and connected hydraulic rods.',
 recovery:'Open service deck with rear recovery winch, roller fairlead, animated inspection cable payout, towing shackle, stowed tow bar and traction boards.'
};
export const FINNISH_TRACKED_CATALOG=Object.fromEntries(Object.entries(FINNISH_TRACKED_CONFIG).map(([id,c])=>[id,{
 label:`${c.family==='sisu-gtt'?'SISU GTT':'Patria TRACKX'}-inspired — ${c.role}`,
 reference:c.family==='sisu-gtt'?'https://www.sisuauto.com/en/products/gtt':'https://www.patriagroup.com/products-and-services/protected-mobility/patria-trackx',
 description:`${descriptions[c.role]} Photo-informed chassis with original role equipment, not a verified factory configuration. Visual/animation asset only; no certified capacity, recovery forces or driving physics.`
}]));
