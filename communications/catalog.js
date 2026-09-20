const rf='https://www.eutelsat.com/satellites/leo-constellation';
const optical='https://www.esa.int/Enabling_Support/Space_Engineering_Technology/ESA_s_site_for_laser_and_quantum_links_marks_25_years';
const rows=[
 ['network-leo-panel','LEO flat-panel terminal','Low-profile electronic-steering terminal with mounting frame and cable service loop.',rf],
 ['network-radome','Ground RF radome','Faceted weather enclosure on a raised service foundation; user-photo-inspired exterior.'],
 ['network-radome-tower','Elevated RF radome','Cross-braced steel tower, access ladder, service platform and stationary weather dome.'],
 ['network-tracking-dish','Tracking satellite antenna','Exposed reflector with feed struts and independent azimuth/elevation inspection joints.',rf,'pointing'],
 ['network-optical-observatory','Optical ground observatory','Slit-opening observatory dome with telescope. Generic ESA-inspired layout, not a reconstruction of the unbuilt Greenland station.',optical,'optical'],
 ['network-optical-container','Transportable optical station','Equipment container with exposed roof-mounted telescope and service access; depicted deployed, without a modeled retracting weather cover.',optical,'pointing'],
 ['network-microwave-backhaul','Microwave backhaul terminal','Fixed point-to-point reflector with pole clamps, outdoor radio and cable descent.'],
 ['network-fiber-cabinet','Fiber distribution cabinet','Double-door roadside cabinet with plinth, patch compartments and protected cable entry.'],
 ['network-shelter','Network equipment shelter','Insulated equipment building with access steps, cable trays, grounding and external cooling.'],
 ['network-server-rack','Network rack','Open-front rack with separate patch panels, switching equipment, server trays and cable guides.'],
 ['network-sky-monitor','Optical sky monitor','All-sky camera dome and baffled optical sensor on a service pedestal.'],
 ['network-generator','Standby generator','Acoustic enclosure with radiator louvers, exhaust and service doors.'],
 ['network-battery','Battery storage cabinet','Paired outdoor battery modules with disconnect enclosure and ventilation.'],
 ['network-fuel-tank','Generator fuel tank','Horizontal tank on saddles with filler, vent and protected valve cabinet.'],
];
export const COMMUNICATIONS_CATALOG=Object.freeze(Object.fromEntries(rows.map(([id,label,description,reference,motion])=>[id,Object.freeze({label,description,reference:reference??'',motion:motion??'fixed',status:'reference-inspired-art',simulationReady:false})])));
export const COMMUNICATIONS_IDS=Object.freeze(Object.keys(COMMUNICATIONS_CATALOG));
