export const vertexShader = /* glsl */ `
  varying vec2 vUv;

  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

export const fragmentShader = /* glsl */ `
  uniform sampler2D uScene;
  uniform vec2 uViewSize;
  uniform vec2 uVelocity;
  uniform float uStrength;
  uniform float uAmount;
  uniform float uReach;
  uniform float uSmear;
  uniform float uSplit;
  uniform float uOverscan;
  varying vec2 vUv;

  vec3 sceneColor(vec2 uv) {
    vec2 sampleUv = (uv - 0.5) / uOverscan + 0.5;
    vec2 inside = step(vec2(0.0), sampleUv) * step(sampleUv, vec2(1.0));
    return texture2D(uScene, clamp(sampleUv, 0.0, 1.0)).rgb * inside.x * inside.y;
  }

  void main() {
    vec2 centered = vUv - 0.5;
    // A horizontal lane leaves the middle crisp and flares the outer edges out.
    float lane = smoothstep(0.02, uReach * 0.5, abs(centered.y));
    float edge = pow(abs(centered.x) * 2.0, 1.45);
    float envelope = uStrength * uAmount;
    if (envelope < 0.0001) {
      gl_FragColor = vec4(sceneColor(vUv), 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      return;
    }
    float field = lane * (0.28 + edge * 0.72);

    vec2 uv = vUv;
    uv.x = 0.5 + centered.x / (1.0 + envelope * field * 0.32);
    uv.y = 0.5 + centered.y / (1.0 + envelope * edge * 0.16);

    vec2 direction = uVelocity / max(length(uVelocity), 1.0);
    vec2 trail = -direction * (uSmear / uViewSize) * envelope * field;
    vec2 split = vec2(sign(centered.x), sign(centered.y) * 0.35)
      * (uSplit / uViewSize) * envelope * field;

    vec3 color = vec3(0.0);
    float totalWeight = 0.0;
    for (int i = 0; i < 9; i++) {
      float offset = float(i) / 8.0;
      float weight = exp(-offset * 3.0);
      vec2 sampleUv = uv + trail * offset;
      color += vec3(
        sceneColor(sampleUv + split).r,
        sceneColor(sampleUv).g,
        sceneColor(sampleUv - split).b
      ) * weight;
      totalWeight += weight;
    }

    gl_FragColor = vec4(color / totalWeight, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;
