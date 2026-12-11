#version 300 es
precision highp float;

in vec2 vPaper;
in float vAlong;

uniform int uKind;
uniform vec3 uColour;
uniform float uOpacity;
uniform float uWidth;
uniform vec2 uSoft;
uniform vec2 uRun;
uniform int uOnce;
uniform vec3 uLight;

out vec4 colour;

const float PI = 3.141592653589793;

void main() {
  float across = vPaper.x;
  float edge = min(across, 1.0 - across);
  float along = vPaper.y / uWidth;

  if (uKind == 2) {
    float high = clamp(vAlong, 0.0, 1.0);
    float soft = uSoft.x * (1.0 + uSoft.y * high);
    float fade = 2.0 * soft;
    float within = 2.0 * edge * (0.5 * uWidth + soft);
    float sides = smoothstep(0.0, fade, within);
    float ends = smoothstep(0.0, fade, vPaper.y - uRun.x + soft) * smoothstep(0.0, fade, uRun.y + soft - vPaper.y);
    float dark = uOpacity * (1.0 - 0.35 * high) * sides * ends;
    colour = vec4(uColour * dark, dark);
    float nearer = 0.94 - 0.9 * dark + 0.05 * gl_FragCoord.z;
    gl_FragDepth = uOnce == 0 ? gl_FragCoord.z : clamp(uOnce == 2 ? nearer - 0.000003 : nearer, 0.0, 1.0);
    return;
  }

  vec2 slope = vec2(dFdx(vPaper.y), -dFdy(vPaper.y));
  vec2 run = dot(slope, slope) > 0.0 ? normalize(slope) : vec2(0.0, 1.0);
  vec3 up = vec3(0.0, 0.0, 1.0);
  vec3 flat_ = vec3(-run.y, run.x, 0.0);
  vec3 normal = cos(vAlong) * up + sin(vAlong) * flat_;
  vec3 weft = cos(vAlong) * flat_ - sin(vAlong) * up;
  vec3 light = normalize(uLight);
  vec3 halfway = normalize(light + up);
  float lit = max(dot(normal, light), 0.0) / light.z;

  float down = dot(vec3(run, 0.0), halfway);
  float over = dot(weft, halfway);
  float shine = pow(max(0.0, 1.0 - down * down), 18.0);
  float glint = pow(max(0.0, 1.0 - over * over), 40.0) * smoothstep(0.15, 0.8, abs(vAlong));
  vec3 sheen = mix(uColour, vec3(1.0), 0.4) * (0.2 * shine + 0.22 * glint);

  float selvedge = 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.1, edge));
  float twill = sin((along * 7.0 + across * 3.0) * 2.0 * PI);
  float fine = fwidth(along * 7.0);
  float weave = 1.0 + 0.09 * twill * (1.0 - smoothstep(0.25, 0.6, fine));
  vec3 seen = (uColour * (0.74 + 0.2 * lit) + sheen) * selvedge * weave;

  float cover = smoothstep(0.0, 1.5 * max(fwidth(across), 1e-4), edge) * uOpacity;
  colour = vec4(seen * cover, cover);
  gl_FragDepth = gl_FragCoord.z;
}
