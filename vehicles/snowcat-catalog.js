export const SNOWCAT_ROLES=Object.freeze(['civilian','military','logistics','plow','recovery']);
export const SNOWCAT_IDS=Object.freeze(SNOWCAT_ROLES.map(role=>`support-snowcat-${role}`));
export const SNOWCAT_CATALOG=Object.fromEntries(SNOWCAT_ROLES.map(role=>[`support-snowcat-${role}`,{
 label:`Arctic snowcat — ${role==='military'?'military support':role}`,
 reference:'https://www.pistenbully.com/en/snow-groomers/pistenbully-100',
 description:`Original ${role} snowcat, informed by Prinoth Husky and PistenBully photographs: tall glazed cab, wide grouser tracks and a separate mission body. Animated tracks${role==='plow'?', blade lift and angle':role==='recovery'?', winch drum and cable payout':''}. Not a manufacturer replica, rated recovery machine or drivable simulation asset.`
}]));
