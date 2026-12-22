import * as THREE from 'three';
// GIプローブ格子の内側では天空IBLの拡散を格子の値へ置換(二重加算を防ぎ、境界は滑らかに混合)。室内の映り込みも格子の明るさで減衰
const C = THREE.ShaderChunk; const must = (n, a, b) => { if (!C[n].includes(a)) throw new Error('chunk mismatch ' + n); C[n] = C[n].replace(a, b); };
must('lights_fragment_begin', 'int probeGrid = - 1;', 'int probeGrid = - 1; float gridW = 0.0; vec3 gridIrr = vec3( 0.0 );');
must('lights_fragment_begin', 'irradiance += getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ) * probesIntensity[ i ];',
  '{ gridIrr = max( getLightProbeGridIrradiance( probesSH[ i ], probesMin[ i ], probesMax[ i ], probesResolution[ i ], probeWorldPos, probeWorldNormal ), 0.0 ); vec3 q0 = min( probeWorldPos - probesMin[ i ], probesMax[ i ] - probeWorldPos ); gridW = smoothstep( 0.0, 6.0, min( q0.x, q0.z ) ) * smoothstep( 0.0, 2.0, probesMax[ i ].y - probeWorldPos.y ); irradiance += gridIrr * gridW; }');
must('lights_fragment_maps', 'irradiance += getIBLIrradiance( geometryNormal );', `
#if NUM_LIGHT_PROBE_GRIDS > 0
  vec3 eIr = getIBLIrradiance( geometryNormal ); irradiance += eIr * ( 1.0 - gridW );
  float specOcc = mix( 1.0, clamp( dot( gridIrr, vec3( .33 ) ) / max( dot( eIr, vec3( .33 ) ), 1e-6 ) * 1.25, 0.04, 1.0 ), gridW );
#else
  irradiance += getIBLIrradiance( geometryNormal );
#endif`);
must('lights_fragment_maps', 'radiance += iblRadiance;', `
#if NUM_LIGHT_PROBE_GRIDS > 0 && defined( RE_IndirectDiffuse )
  iblRadiance *= specOcc;
#endif
radiance += iblRadiance;`);
