// Sky and sea use the same bearings and cloud light, so a reflected bank
// stays beneath its counterpart as the camera moves around the inlet.
export const duskSky = /* glsl */ `
uniform sampler2D clouds;
uniform vec3 sunDirection;

vec3 horizonLight(float sunward) {
  return mix(vec3(.87,.65,.75), vec3(1.,.79,.56), pow(sunward,3.));
}

vec3 clearSky(vec3 ray, float sunward) {
  float height = ray.y;
  vec3 horizon = horizonLight(sunward);
  vec3 afterglow = mix(vec3(.83,.49,.65), vec3(1.,.56,.43), pow(sunward,3.));
  vec3 sky = mix(horizon, afterglow, smoothstep(-.012,.18,height));
  sky = mix(sky,vec3(.59,.40,.67),smoothstep(.12,.43,height));
  sky = mix(sky,vec3(.255,.30,.55),smoothstep(.36,.80,height));
  float sunDistance = length(ray - sunDirection);
  sky = mix(sky,vec3(1.,.71,.45),exp(-sunDistance*3.5)*.77);
  return mix(sky,vec3(1.,.87,.60),exp(-sunDistance*12.)*.83);
}

vec2 cloudCoordinates(vec3 ray, float t) {
  float longitude = atan(ray.x,-ray.z)/6.2831853 + .5;
  // Cirrus and the lower cumulus drift at different heights and speeds.
  return vec2(longitude + t*(.000038+.00010*max(0.,ray.y))
           + .00065*sin(26.*ray.y + 8.*longitude + t*.028),
           (ray.y + .042 + .003*sin(longitude*18.85 + t*.038))/.68);
}

vec3 cloudLight(vec3 sky, vec4 bank, float sunward, float height) {
  vec3 pigment = bank.rgb / max(bank.a,.002);
  float light = smoothstep(.28,.80,dot(pigment,vec3(.35,.50,.15)));
  vec3 underside = mix(vec3(.51,.45,.65),vec3(.72,.50,.61),sunward);
  vec3 rim = mix(vec3(.97,.80,.75),vec3(1.,.89,.67),sunward);
  // The original painted mask gives the bright shoulders and shaded bellies.
  vec3 cloud = mix(underside,rim,light);
  cloud = mix(cloud,horizonLight(sunward),.48*(1.-smoothstep(.015,.16,height)));
  return mix(sky,cloud,bank.a);
}
`;
