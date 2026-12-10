// The 12 shaders of the aquarium. Each one is a function `vec3 scene(vec2 p)`:
// p is the place on the screen, with (0, 0) in the middle and the height running from -1 to 1.
// Uniforms every shader may use: uTime (seconds), uRes (size in pixels), uMouse (pointer, same units as p).

// Shared by all shaders: random numbers, smooth noise and layered noise.
export const COMMON = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uMouse;
out vec4 outColor;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
vec2 hash2(vec2 p) {
  return fract(sin(vec2(dot(p, vec2(127.1, 311.7)), dot(p, vec2(269.5, 183.3)))) * 43758.5453);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
float fbm(vec2 p) {
  float sum = 0.0, amp = 0.5;
  for (int i = 0; i < 5; i++) {
    sum += amp * noise(p);
    p = p * 2.03 + vec2(17.0, 9.0);
    amp *= 0.5;
  }
  return sum;
}
mat2 rot(float a) { float c = cos(a), s = sin(a); return mat2(c, -s, s, c); }
`;

export const FOOTER = `
void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uRes) / uRes.y;
  vec3 c = scene(p);
  outColor = vec4(pow(clamp(c, 0.0, 1.0), vec3(0.4545)), 1.0);
}
`;

export const SHADERS = [
  {
    name: "Camanchaca",
    note: "The coastal fog of northern Chile rolling over dunes. Layered noise, moved at different speeds per layer.",
    src: `
vec3 scene(vec2 p) {
  vec3 sky = mix(vec3(0.95, 0.62, 0.35), vec3(0.20, 0.30, 0.55), smoothstep(-0.3, 0.9, p.y));
  vec3 col = sky;
  // Four dune ridges, far to near. Each ridge is one line of noise; nearer ridges are darker and lower.
  for (int i = 0; i < 4; i++) {
    float k = float(i);
    float ridge = -0.05 - k * 0.22 + 0.22 * noise(vec2(p.x * (1.2 + k * 0.5) + k * 7.0, k)) ;
    float fog = fbm(vec2(p.x * 1.5 - uTime * (0.05 + k * 0.03), p.y * 3.0 + k * 4.0));
    vec3 dune = mix(vec3(0.55, 0.36, 0.22), vec3(0.16, 0.10, 0.10), k / 3.0);
    col = mix(col, dune, smoothstep(ridge + 0.004, ridge - 0.004, p.y));
    // Fog lies in the valley in front of each ridge.
    float band = smoothstep(ridge + 0.20, ridge - 0.10, p.y) * smoothstep(ridge - 0.45, ridge - 0.05, p.y);
    col = mix(col, vec3(0.93, 0.90, 0.88), band * fog * 0.85);
  }
  return col;
}`,
  },
  {
    name: "Caustics",
    note: "Light on the floor of a pool. Three warped wave patterns are multiplied, so bright lines appear where they agree.",
    src: `
float wave(vec2 p, float t) {
  p += 0.35 * vec2(sin(p.y * 2.1 + t), cos(p.x * 1.7 - t * 0.8));
  return abs(sin(p.x * 3.0 + sin(p.y * 2.0 + t)) * sin(p.y * 3.0 + cos(p.x * 2.0 - t)));
}
vec3 scene(vec2 p) {
  float t = uTime * 0.6;
  vec2 q = p * 1.6 + 0.2 * (uMouse - p);
  float c = wave(q, t) * wave(q * rot(1.0) * 1.3 + 3.0, t * 1.1) * wave(q * rot(2.2) * 0.8 - 5.0, t * 0.9);
  c = pow(1.0 - pow(c, 0.25), 6.0);
  vec3 water = mix(vec3(0.02, 0.22, 0.38), vec3(0.05, 0.50, 0.62), 0.5 + 0.5 * p.y);
  return water + vec3(0.75, 0.95, 0.90) * c * 1.4;
}`,
  },
  {
    name: "Toon planet",
    note: "A sphere found by ray and sphere intersection, lit in three flat steps with an ink outline. Move the pointer to move the sun.",
    src: `
vec3 scene(vec2 p) {
  vec3 bg = mix(vec3(0.10, 0.07, 0.20), vec3(0.30, 0.12, 0.30), p.y * 0.5 + 0.5);
  bg += step(0.997, hash(floor(p * 90.0))) * 0.8;
  float r = 0.62;
  float d = length(p);
  if (d > r + 0.025) return bg;
  if (d > r) return vec3(0.03, 0.02, 0.06);
  vec3 n = vec3(p, sqrt(r * r - d * d)) / r;
  vec3 light = normalize(vec3(uMouse * 1.5 + vec2(0.4, 0.5), 0.7));
  float lit = dot(n, light);
  // The surface turns with time: longitude and latitude give the place on the planet.
  vec2 map = vec2(atan(n.x, n.z) + uTime * 0.25, asin(n.y));
  float land = step(0.52, fbm(map * 2.2));
  vec3 base = mix(vec3(0.15, 0.45, 0.85), vec3(0.95, 0.75, 0.35), land);
  float steps = lit > 0.55 ? 1.0 : lit > 0.05 ? 0.68 : 0.32;
  vec3 col = base * steps;
  col += step(0.965, dot(reflect(-light, n), vec3(0, 0, 1))) * (1.0 - land) * 0.9;
  return col;
}`,
  },
  {
    name: "Salt crust",
    note: "The polygons of a dry salt flat. Voronoi cells: each point belongs to the nearest seed, and the ridges are where two seeds are equally near.",
    src: `
vec3 scene(vec2 p) {
  vec2 q = p * 3.0 + vec2(uTime * 0.05, 0.0);
  vec2 cell = floor(q), f = fract(q);
  float d1 = 9.0, d2 = 9.0;
  vec2 id = vec2(0);
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec2 g = vec2(x, y);
    vec2 seed = g + hash2(cell + g) - f;
    float d = dot(seed, seed);
    if (d < d1) { d2 = d1; d1 = d; id = cell + g; } else if (d < d2) { d2 = d; }
  }
  float edge = sqrt(d2) - sqrt(d1);
  float ridge = smoothstep(0.10, 0.0, edge);
  float grain = fbm(q * 9.0);
  vec3 flat_ = vec3(0.86, 0.84, 0.80) * (0.85 + 0.15 * hash(id)) * (0.90 + 0.2 * grain);
  vec3 col = mix(flat_, vec3(1.0, 0.99, 0.97), ridge);
  // A low sun: each ridge throws a thin shadow to one side.
  col -= 0.18 * smoothstep(0.02, 0.10, edge) * smoothstep(0.22, 0.10, edge);
  return col * mix(vec3(1.0, 0.86, 0.72), vec3(1.0), 0.6 + 0.4 * p.y);
}`,
  },
  {
    name: "Lava",
    note: "Noise that is bent by other noise (domain warping), then coloured from black over red to yellow.",
    src: `
vec3 scene(vec2 p) {
  float t = uTime * 0.12;
  vec2 q = p * 1.4;
  vec2 warp = vec2(fbm(q + vec2(0.0, t)), fbm(q + vec2(5.2, -t)));
  vec2 warp2 = vec2(fbm(q + 3.0 * warp + vec2(1.7, 9.2)), fbm(q + 3.0 * warp + vec2(8.3, 2.8) + t));
  float heat = fbm(q + 3.0 * warp2);
  heat = smoothstep(0.25, 0.85, heat);
  vec3 col = mix(vec3(0.04, 0.02, 0.02), vec3(0.75, 0.10, 0.02), smoothstep(0.0, 0.45, heat));
  col = mix(col, vec3(1.0, 0.55, 0.05), smoothstep(0.40, 0.75, heat));
  col = mix(col, vec3(1.0, 0.95, 0.60), smoothstep(0.80, 1.0, heat));
  return col;
}`,
  },
  {
    name: "Atacama night",
    note: "Three layers of stars that twinkle at their own pace, and a band of the Milky Way made of noise.",
    src: `
float stars(vec2 p, float scale, float seed) {
  vec2 g = p * scale;
  vec2 id = floor(g);
  vec2 at = fract(g) - 0.5 - 0.35 * (hash2(id + seed) - 0.5);
  float size = hash(id + seed * 3.1);
  float twinkle = 0.6 + 0.4 * sin(uTime * (1.0 + 4.0 * size) + size * 40.0);
  return smoothstep(0.06 * size, 0.0, length(at)) * step(0.80, size) * twinkle;
}
vec3 scene(vec2 p) {
  vec2 q = p * rot(-0.5 + uTime * 0.01);
  vec3 col = mix(vec3(0.02, 0.02, 0.07), vec3(0.01, 0.01, 0.03), p.y * 0.5 + 0.5);
  float band = exp(-q.y * q.y * 7.0);
  float dust = fbm(q * vec2(2.5, 6.0) + 3.0);
  col += band * (0.10 + 0.35 * dust) * vec3(0.55, 0.50, 0.75);
  col -= band * smoothstep(0.50, 0.75, fbm(q * vec2(4.0, 9.0) - 2.0)) * 0.12;
  float s = stars(q, 14.0, 1.0) + 0.7 * stars(q, 28.0, 2.0) + 0.5 * stars(q, 55.0, 3.0) * (0.5 + band);
  col += s * vec3(0.95, 0.95, 1.0);
  // The ridge of a hill at the bottom.
  float hill = -0.72 + 0.10 * noise(vec2(p.x * 2.0, 3.0));
  return mix(col, vec3(0.012, 0.010, 0.02), smoothstep(hill + 0.005, hill - 0.005, p.y));
}`,
  },
  {
    name: "Swell",
    note: "A sea seen from the side, drawn back to front. Each row of waves is a sum of sines; foam sits on the crests.",
    src: `
vec3 scene(vec2 p) {
  vec3 col = mix(vec3(1.0, 0.80, 0.55), vec3(0.35, 0.60, 0.85), smoothstep(-0.1, 0.8, p.y));
  float sun = length(p - vec2(0.45, 0.32));
  col += vec3(1.0, 0.85, 0.5) * smoothstep(0.16, 0.14, sun) + 0.25 * exp(-sun * 3.0);
  for (int i = 0; i < 7; i++) {
    float k = float(i) / 6.0;
    float speed = mix(0.25, 1.1, k), size = mix(0.015, 0.07, k);
    float x = p.x * mix(7.0, 2.2, k) + float(i) * 2.4;
    float h = mix(0.05, -0.85, k)
      + size * (sin(x + uTime * speed) + 0.5 * sin(x * 2.3 - uTime * speed * 1.3) + 0.25 * sin(x * 4.7 + uTime * speed * 2.0));
    vec3 water = mix(vec3(0.20, 0.52, 0.66), vec3(0.02, 0.14, 0.30), k);
    float body = smoothstep(h + 0.004, h - 0.004, p.y);
    float foam = smoothstep(h - size * 0.9, h, p.y) * body * (0.4 + 0.6 * noise(vec2(x * 3.0, uTime)));
    col = mix(col, water, body);
    col = mix(col, vec3(0.95, 0.98, 1.0), foam * 0.75);
  }
  return col;
}`,
  },
  {
    name: "Ray-marched shapes",
    note: "No triangles: a function gives the distance to the nearest surface, and a ray walks forward by that distance until it hits. Shapes melt into each other with a smooth minimum.",
    src: `
float smin(float a, float b, float k) { float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0); return mix(b, a, h) - k * h * (1.0 - h); }
float box(vec3 p, vec3 b, float r) { vec3 q = abs(p) - b; return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0) - r; }
float map(vec3 p) {
  float t = uTime * 0.7;
  float ball = length(p - vec3(sin(t) * 0.9, 0.25 + 0.25 * sin(t * 1.7), cos(t) * 0.9)) - 0.38;
  vec3 q = p; q.xz *= rot(t * 0.4); q.xy *= rot(t * 0.3);
  float cube = box(q, vec3(0.38), 0.08);
  return min(smin(ball, cube, 0.35), p.y + 0.62);
}
vec3 normal(vec3 p) {
  vec2 e = vec2(0.001, 0.0);
  return normalize(vec3(map(p + e.xyy) - map(p - e.xyy), map(p + e.yxy) - map(p - e.yxy), map(p + e.yyx) - map(p - e.yyx)));
}
vec3 scene(vec2 p) {
  vec3 from = vec3(uMouse.x * 1.5, 0.6 + uMouse.y * 0.5, 3.0);
  vec3 fwd = normalize(vec3(0.0, 0.0, 0.0) - from);
  vec3 right = normalize(cross(fwd, vec3(0, 1, 0))), up = cross(right, fwd);
  vec3 dir = normalize(fwd * 1.6 + right * p.x + up * p.y);
  float dist = 0.0;
  for (int i = 0; i < 80; i++) {
    float d = map(from + dir * dist);
    if (d < 0.001 || dist > 12.0) break;
    dist += d;
  }
  vec3 sky = mix(vec3(0.60, 0.72, 0.90), vec3(0.14, 0.24, 0.50), p.y * 0.5 + 0.5);
  if (dist > 12.0) return sky;
  vec3 at = from + dir * dist, n = normal(at);
  vec3 light = normalize(vec3(0.6, 0.9, 0.5));
  // Soft shadow: walk towards the light and remember how close anything came to the ray.
  float shade = 1.0, s = 0.03;
  for (int i = 0; i < 32; i++) {
    float d = map(at + light * s);
    shade = min(shade, 10.0 * d / s);
    s += clamp(d, 0.02, 0.25);
    if (d < 0.001 || s > 5.0) break;
  }
  shade = clamp(shade, 0.0, 1.0);
  bool ground = at.y < -0.615;
  vec3 base = ground ? mix(vec3(0.82), vec3(0.62), mod(floor(at.x) + floor(at.z), 2.0)) : vec3(0.95, 0.45, 0.20);
  vec3 col = base * (0.18 + 0.82 * max(dot(n, light), 0.0) * shade);
  col += pow(max(dot(reflect(dir, n), light), 0.0), 40.0) * shade * 0.6;
  return mix(col, sky, 1.0 - exp(-0.02 * dist * dist));
}`,
  },
  {
    name: "Aurora",
    note: "Curtains of light: thin vertical streaks of noise, stretched upwards and faded, in two colours that drift against each other.",
    src: `
vec3 scene(vec2 p) {
  vec3 col = mix(vec3(0.02, 0.05, 0.10), vec3(0.0, 0.01, 0.04), p.y * 0.5 + 0.5);
  col += step(0.9975, hash(floor(p * 120.0))) * 0.7;
  for (int i = 0; i < 3; i++) {
    float k = float(i);
    float bend = 0.25 * sin(p.x * (1.2 + k * 0.4) + uTime * (0.2 + k * 0.07) + k * 2.0);
    float y = p.y - bend + 0.25 - k * 0.18;
    float streak = fbm(vec2(p.x * (5.0 + k * 3.0) + uTime * 0.15 * (k - 1.0), y * 0.6 + uTime * 0.05));
    float curtain = smoothstep(0.0, 0.08, y) * exp(-y * (2.6 + k)) * pow(streak, 1.6) * 2.4;
    vec3 tint = mix(vec3(0.10, 1.0, 0.55), vec3(0.55, 0.25, 0.95), clamp(y * 1.3 + 0.15 * k, 0.0, 1.0));
    col += curtain * tint;
  }
  float hill = -0.75 + 0.08 * noise(vec2(p.x * 3.0, 1.0));
  return mix(col, vec3(0.0, 0.01, 0.02), smoothstep(hill + 0.005, hill - 0.005, p.y));
}`,
  },
  {
    name: "Rain on a pond",
    note: "Each cell of a grid drops one raindrop at its own moment. Every drop is a ring that grows and fades; the rings bend the reflection of the sky.",
    src: `
float rings(vec2 p) {
  float sum = 0.0;
  for (int layer = 0; layer < 3; layer++) {
    vec2 q = p * (2.0 + float(layer)) + float(layer) * 13.7;
    vec2 cell = floor(q);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 c = cell + vec2(x, y);
      vec2 centre = c + hash2(c);
      float age = fract(uTime * 0.45 + hash(c * 1.7));
      float d = length(q - centre);
      sum += sin(40.0 * (d - age * 0.9)) * smoothstep(0.9 * age, 0.9 * age - 0.12, d) * smoothstep(0.9 * age - 0.3, 0.9 * age - 0.12, d) * (1.0 - age);
    }
  }
  return sum;
}
vec3 scene(vec2 p) {
  vec2 e = vec2(0.004, 0.0);
  float h = rings(p);
  vec2 slope = vec2(rings(p + e.xy) - h, rings(p + e.yx) - h) / e.x;
  vec2 look = p + slope * 0.0025;
  vec3 col = mix(vec3(0.10, 0.20, 0.26), vec3(0.42, 0.52, 0.56), 0.5 + 0.5 * look.y + 0.3 * fbm(look * 2.0 + uTime * 0.03));
  col += 0.25 * smoothstep(0.6, 1.4, slope.y * 0.02 + 0.5 * h);
  return col;
}`,
  },
  {
    name: "Old television",
    note: "A test picture seen through a tube screen: the glass bulges, the three colours do not quite meet, and scan lines and noise lie on top.",
    src: `
vec3 picture(vec2 uv) {
  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) return vec3(0.0);
  float bar = floor(uv.x * 7.0);
  vec3 col = vec3(mod(bar, 2.0), step(3.5, 6.0 - bar) , step(1.5, mod(6.0 - bar, 4.0)));
  col = uv.y < 0.33 ? vec3(uv.x) : col * 0.85 + 0.1;
  vec2 ball = uv - vec2(0.5 + 0.3 * sin(uTime), 0.62 + 0.1 * abs(sin(uTime * 2.3)));
  ball.x *= uRes.x / uRes.y;
  return mix(col, vec3(1.0), smoothstep(0.07, 0.065, length(ball)));
}
vec3 scene(vec2 p) {
  vec2 q = p * vec2(uRes.y / uRes.x, 1.0);
  q *= 1.0 + 0.16 * dot(q, q);
  vec2 uv = q * 0.52 + 0.5;
  uv.x += 0.004 * sin(uv.y * 40.0 + uTime * 6.0) * step(0.97, noise(vec2(uTime * 3.0, floor(uv.y * 30.0))));
  float split = 0.004 + 0.004 * length(q);
  vec3 col = vec3(picture(uv + vec2(split, 0.0)).r, picture(uv).g, picture(uv - vec2(split, 0.0)).b);
  col *= 0.78 + 0.22 * sin(uv.y * uRes.y * 1.6);
  col *= 0.92 + 0.08 * sin(uTime * 110.0);
  col += (hash(uv * uRes + fract(uTime) * 100.0) - 0.5) * 0.10;
  float edge = smoothstep(0.0, 0.03, uv.x) * smoothstep(1.0, 0.97, uv.x) * smoothstep(0.0, 0.03, uv.y) * smoothstep(1.0, 0.97, uv.y);
  return col * edge * (1.0 - 0.35 * dot(q, q));
}`,
  },
  {
    name: "Mandelbrot dive",
    note: "A slow fall into the edge of the Mandelbrot set. The colour comes from how fast each point escapes, smoothed so that no bands show.",
    src: `
vec3 scene(vec2 p) {
  float zoom = exp(-mod(uTime * 0.35, 9.0));
  vec2 c = vec2(-0.74364, 0.13183) + p * 1.6 * zoom * rot(uTime * 0.05);
  vec2 z = vec2(0.0);
  float n = 0.0;
  for (int i = 0; i < 220; i++) {
    z = vec2(z.x * z.x - z.y * z.y, 2.0 * z.x * z.y) + c;
    if (dot(z, z) > 256.0) break;
    n += 1.0;
  }
  if (n > 219.5) return vec3(0.01, 0.0, 0.03);
  float smooth_ = n - log2(log2(dot(z, z))) + 4.0;
  return 0.5 + 0.5 * cos(3.0 + smooth_ * 0.12 + vec3(0.0, 0.6, 1.0));
}`,
  },
];
