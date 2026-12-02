import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View, useWindowDimensions } from 'react-native';
import { GLView } from 'expo-gl';
import { colors, motion } from './theme';

type OrbStatus = { status: string; level?: number };

type Palette = {
  base: [number, number, number];
  accent: [number, number, number];
  glow: [number, number, number];
};

const vertexShader = `
attribute vec2 position;
void main() {
  gl_Position = vec4(position, 0.0, 1.0);
}
`;

const fragmentShader = `
precision highp float;
uniform vec2 uResolution;
uniform float uTime;
uniform float uEnergy;
uniform float uPulse;
uniform float uMode;
uniform vec3 uBaseColor;
uniform vec3 uAccentColor;
uniform vec3 uGlowColor;

vec3 hsvToRgb(float hue) {
  vec3 rgb = clamp(abs(mod(hue * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0);
  return mix(vec3(1.0), rgb, 0.88);
}

void main() {
  vec2 p = (gl_FragCoord.xy * 2.0 - uResolution) / min(uResolution.x, uResolution.y);
  float radial = length(p);
  vec3 background = vec3(0.0);

  // Each state has its own rhythm: quiet breathing, listening response,
  // slow thought cycles, and a lively speaking cadence.
  float speakingBeat = 0.5 + 0.5 * sin(uTime * 5.4);
  float thinkingWave = 0.5 + 0.5 * sin(uTime * 1.15 + 0.7);
  float stateActivity = uMode > 2.5 ? 0.34 + speakingBeat * 0.66
    : uMode > 1.5 ? 0.30 + thinkingWave * 0.30
    : uMode > 0.5 ? uPulse
    : 0.18 + 0.08 * sin(uTime * 0.72);

  // Layered volumetric halo: a broad atmospheric haze, a soft corona,
  // and a narrow luminous rim that gently breathes with each interaction state.
  float auraActivity = 0.78 + stateActivity * 0.42;
  float innerAura = exp(-pow(radial * 1.42, 2.0));
  float outerHaze = exp(-pow(max(radial - 0.54, 0.0) * 2.75, 2.0));
  float midHaze = exp(-pow((radial - 0.82) * 3.15, 2.0));
  float corona = exp(-pow((radial - 0.895) * 17.0, 2.0));
  float farBloom = exp(-pow((radial - 1.035) * 4.6, 2.0));
  float haloBreath = 0.94 + 0.06 * sin(uTime * (uMode > 2.5 ? 4.0 : uMode > 1.5 ? 0.7 : 1.25));
  float auraAngle = atan(p.y, p.x);
  // Move smoothly through a new dominant hue every two seconds; avoid hard color jumps.
  float paletteHue = mod(uTime / 2.0, 6.0) / 6.0;
  vec3 rainbowGlow = hsvToRgb(paletteHue);
  float lightRays = 0.5 + 0.5 * sin(auraAngle * 9.0 + uTime * 0.24);
  float rayMask = exp(-pow((radial - 0.99) * 2.4, 2.0));
  background += rainbowGlow * outerHaze * (0.20 + auraActivity * 0.15) * haloBreath;
  background += rainbowGlow * midHaze * (0.045 + auraActivity * 0.055);
  background += rainbowGlow * corona * (0.09 + auraActivity * 0.09);
  background += rainbowGlow * farBloom * (0.025 + auraActivity * 0.035);
  background += rainbowGlow * innerAura * 0.045;
  background += rainbowGlow * rayMask * lightRays * (0.018 + stateActivity * 0.024);
  // Three close energy rings shimmer around the orb without leaving the mobile viewport.
  float ringTravel = uMode > 1.5 ? 0.009 : 0.016;
  float ringPhase = radial - (0.895 + ringTravel * sin(uTime * (uMode > 2.5 ? 3.1 : 2.0)));
  float ringOne = exp(-pow(ringPhase * 48.0, 2.0));
  float ringTwo = exp(-pow((radial - 0.935 - ringTravel * 0.72 * sin(uTime * 1.55 + 1.2)) * 42.0, 2.0));
  float ringThree = exp(-pow((radial - 0.975 - ringTravel * 0.48 * sin(uTime * 1.25 + 2.1)) * 36.0, 2.0));
  float ringStrength = (0.018 + stateActivity * 0.112) * (0.72 + 0.28 * sin(uTime * (uMode > 2.5 ? 5.4 : 2.2)));
  background += rainbowGlow * (ringOne * ringStrength + ringTwo * ringStrength * 0.72 + ringThree * ringStrength * 0.48);

  // Two travelling wave fronts create a gentle outward energy ripple.
  float wavePhaseA = fract(uTime * (uMode > 2.5 ? 0.22 : 0.105));
  float wavePhaseB = fract(wavePhaseA + 0.5);
  float waveRadiusA = 0.91 + wavePhaseA * 0.145;
  float waveRadiusB = 0.91 + wavePhaseB * 0.145;
  float waveFadeA = 1.0 - wavePhaseA;
  float waveFadeB = 1.0 - wavePhaseB;
  float waveA = exp(-pow((radial - waveRadiusA) * 105.0, 2.0)) * waveFadeA;
  float waveB = exp(-pow((radial - waveRadiusB) * 105.0, 2.0)) * waveFadeB;
  float waveStrength = 0.025 + stateActivity * 0.055;
  background += rainbowGlow * (waveA + waveB) * waveStrength;

  // Fourteen orbiting sparks use offset elliptical paths, subtle trails and individual twinkles.
  for (int i = 0; i < 14; i++) {
    float fi = float(i);
    float orbitSpeed = uMode > 2.5 ? 0.145 : uMode > 1.5 ? 0.052 : 0.085;
    float angle = fi * 0.4488 + uTime * (orbitSpeed + fi * 0.0035);
    float orbit = 0.925 + 0.052 * sin(fi * 1.91 + uTime * (uMode > 1.5 ? 0.18 : 0.31));
    vec2 orbitPoint = vec2(cos(angle) * orbit, sin(angle) * orbit * (0.88 + 0.08 * sin(fi)));
    vec2 tangent = normalize(vec2(-sin(angle), cos(angle)));
    vec2 trailStart = orbitPoint - tangent * (0.018 + 0.009 * mod(fi, 3.0));
    float trailAlong = clamp(dot(p - trailStart, orbitPoint - trailStart) / max(dot(orbitPoint - trailStart, orbitPoint - trailStart), 0.00001), 0.0, 1.0);
    vec2 trailPoint = mix(trailStart, orbitPoint, trailAlong);
    float particleSize = 0.0055 + 0.0038 * mod(fi, 3.0);
    float particleGlow = exp(-pow(length(p - orbitPoint) / particleSize, 2.0));
    float trailGlow = exp(-pow(length(p - trailPoint) / (particleSize * 0.48), 2.0)) * (1.0 - trailAlong) * 0.48;
    float twinkle = 0.72 + 0.28 * sin(uTime * (2.1 + mod(fi, 4.0)) + fi * 2.3);
    vec3 particleColor = hsvToRgb(fract(paletteHue + fi * 0.012));
    background += particleColor * (particleGlow + trailGlow) * twinkle * (0.20 + stateActivity * 0.34);
  }

  vec3 rayOrigin = vec3(0.0, 0.0, 2.75);
  vec3 rayDirection = normalize(vec3(p * 1.02, -2.45));
  float breathRate = uMode > 2.5 ? 2.7 : uMode > 1.5 ? 1.05 : uMode > 0.5 ? 1.65 : 1.15;
  float breath = sin(uTime * breathRate) * (0.018 + stateActivity * 0.012);
  float silhouetteAngle = atan(p.y, p.x);
  float liquidContour = sin(silhouetteAngle * 2.0 + uTime * 1.35) * 0.020
    + sin(silhouetteAngle * 3.0 - uTime * 0.92 + 1.1) * 0.012
    + sin(silhouetteAngle * 5.0 + uTime * 0.68) * 0.006;
  float radius = 0.91 + breath + liquidContour + uEnergy * 0.014;
  float b = dot(rayOrigin, rayDirection);
  float c = dot(rayOrigin, rayOrigin) - radius * radius;
  float discriminant = b * b - c;

  if (discriminant < 0.0) {
    gl_FragColor = vec4(background, 1.0);
    return;
  }

  float distanceToSphere = -b - sqrt(discriminant);
  vec3 position = rayOrigin + rayDirection * distanceToSphere;
  vec3 geometricNormal = normalize(position);
  vec3 viewDirection = normalize(-position);
  float rotation = uTime * 0.105;
  float cs = cos(rotation);
  float sn = sin(rotation);
  vec3 surface = vec3(
    geometricNormal.x * cs - geometricNormal.z * sn,
    geometricNormal.y,
    geometricNormal.x * sn + geometricNormal.z * cs
  );

  vec3 lightDirection = normalize(vec3(-0.85, 1.15, 2.4));
  // Tiny animated height variations bend the lighting across the surface,
  // giving the plasma currents a tactile, softly sculpted appearance.
  float normalWaveA = sin(surface.x * 8.0 + surface.z * 6.0 + uTime * 0.26);
  float normalWaveB = sin(surface.y * 11.0 - surface.x * 5.0 - uTime * 0.18);
  float normalWaveC = sin(surface.z * 15.0 + surface.y * 7.0 + uTime * 0.14);
  float heightField = normalWaveA * 0.46 + normalWaveB * 0.34 + normalWaveC * 0.20;
  vec3 referenceAxis = abs(geometricNormal.y) < 0.95
    ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0);
  vec3 tangentX = normalize(cross(referenceAxis, geometricNormal));
  vec3 tangentY = normalize(cross(geometricNormal, tangentX));
  vec3 normal = normalize(geometricNormal - tangentX * (normalWaveA - normalWaveB) * 0.026
    - tangentY * (normalWaveC - normalWaveB) * 0.022);
  float diffuse = max(dot(normal, lightDirection), 0.0);
  float specular = pow(max(dot(reflect(-lightDirection, normal), viewDirection), 0.0), 54.0);
  float broadSpecular = pow(max(dot(reflect(-lightDirection, normal), viewDirection), 0.0), 12.0);
  // A softer secondary light separates the sphere from its dark background
  // and adds a second, restrained reflection across the glass-like surface.
  vec3 fillDirection = normalize(vec3(1.25, -0.48, 1.7));
  float fillDiffuse = max(dot(normal, fillDirection), 0.0);
  float fillSpecular = pow(max(dot(reflect(-fillDirection, normal), viewDirection), 0.0), 38.0);
  float fresnel = pow(1.0 - max(dot(normal, viewDirection), 0.0), 2.35);

  // Surface currents use a different tempo for each state: calm at rest,
  // responsive while listening, deliberate while thinking, and vivid in speech.
  float surfaceRate = uMode > 2.5 ? 0.82 : uMode > 1.5 ? 0.38 : uMode > 0.5 ? 0.55 + uEnergy * 0.52 : 0.48;
  float surfaceTime = uTime * surfaceRate;
  float surfaceWarp = uMode > 2.5 ? 1.42 : uMode > 1.5 ? 1.05 : uMode > 0.5 ? 1.18 + uEnergy * 0.42 : 1.12;
  float warp = sin(surface.x * 3.2 + surface.z * 2.7 + surfaceTime * 0.12) * 0.11 * surfaceWarp;
  vec3 fluid = surface + vec3(warp, warp * 0.7, -warp);
  float flowA = sin(fluid.x * 8.0 + fluid.y * 5.5 - fluid.z * 7.0 + surfaceTime * 0.34);
  float flowB = sin(fluid.z * 12.0 - fluid.x * 5.0 + fluid.y * 3.0 + surfaceTime * 0.23);
  float flowC = sin(fluid.y * 14.0 + fluid.x * 4.0 - surfaceTime * 0.16);
  float flowD = sin(fluid.x * 18.0 + fluid.z * 13.0 + fluid.y * 9.0 + surfaceTime * 0.19);
  float turbulence = flowA * 0.34 + flowB * 0.29 + flowC * 0.21 + flowD * 0.16;
  float fluidVein = 1.0 - smoothstep(0.018, 0.145, abs(turbulence));
  float cloudA = 0.5 + 0.5 * sin(fluid.x * 5.5 - fluid.y * 8.5 + fluid.z * 4.5 + surfaceTime * 0.15);
  float cloudB = 0.5 + 0.5 * sin(fluid.z * 3.6 + fluid.x * 4.2 - fluid.y * 5.1 - surfaceTime * 0.11);
  float cloud = cloudA * 0.62 + cloudB * 0.38;
  float innerCurrent = 0.5 + 0.5 * sin(fluid.x * 3.0 + fluid.z * 5.0 - surfaceTime * 0.24);
  // Fine, silk-like filaments add a second scale of detail without turning the orb noisy.
  float filamentA = sin(fluid.x * 25.0 + fluid.z * 17.0 - surfaceTime * 0.38);
  float filamentB = sin(fluid.y * 21.0 - fluid.z * 15.0 + surfaceTime * 0.29);
  float microFilament = pow(max(0.0, filamentA * filamentB), 7.0);

  float spectrumHue = fract(paletteHue + atan(surface.z, surface.x) / 6.28318 * 0.012 + surface.y * 0.004 + turbulence * 0.003);
  vec3 rainbowBody = hsvToRgb(spectrumHue);
  vec3 rainbowHighlight = hsvToRgb(fract(spectrumHue + 0.12));
  vec3 body = mix(rainbowBody, rainbowHighlight, 0.16 + fluidVein * 0.24 + cloud * 0.12);
  body = mix(body, vec3(1.0), innerCurrent * 0.08);
  body += rainbowHighlight * abs(heightField) * 0.045;
  vec3 color = body * (0.16 + diffuse * 1.08 + fillDiffuse * 0.16);
  float rimLight = pow(1.0 - max(dot(normal, viewDirection), 0.0), 3.1);
  color += rainbowHighlight * (fresnel * 0.82 + rimLight * 0.34 + fluidVein * (0.13 + uEnergy * 0.20));
  color += vec3(1.0, 0.82, 0.97) * specular * 1.18;
  color += vec3(1.0, 0.88, 1.0) * fillSpecular * 0.34;
  color += rainbowGlow * broadSpecular * 0.24;
  color += rainbowHighlight * cloud * 0.12;
  color += rainbowHighlight * microFilament * (0.045 + uEnergy * 0.035);
  // A restrained grazing highlight makes the glass-like edge read as a solid volume.
  color += vec3(1.0, 0.76, 0.94) * pow(max(dot(reflect(-fillDirection, normal), viewDirection), 0.0), 76.0) * 0.18;

  // A layered inner glow gives the sphere depth; microphone energy gently lifts its core.
  float coreFalloff = exp(-dot(position.xy, position.xy) * 4.6);
  float core = coreFalloff * (0.10 + uEnergy * 0.30 + uPulse * 0.035);
  color += rainbowBody * core;
  color += rainbowHighlight * exp(-dot(position.xy, position.xy) * 1.85) * (0.045 + uPulse * 0.045);
  color = pow(max(color, 0.0), vec3(0.88));

  gl_FragColor = vec4(color, 1.0);
}
`;

const toRgb = (hex: string): [number, number, number] => {
  const value = hex.replace('#', '');
  return [
    parseInt(value.slice(0, 2), 16) / 255,
    parseInt(value.slice(2, 4), 16) / 255,
    parseInt(value.slice(4, 6), 16) / 255,
  ];
};

const palettes: Record<'idle' | 'listening' | 'thinking' | 'speaking', Palette> = {
  idle: {
    base: toRgb(colors.orbIdleBase),
    accent: toRgb(colors.orbIdleAccent),
    glow: toRgb(colors.orbIdleGlow),
  },
  listening: {
    base: toRgb(colors.orbListeningBase),
    accent: toRgb(colors.orbListeningAccent),
    glow: toRgb(colors.orbListeningGlow),
  },
  thinking: {
    base: toRgb(colors.orbThinkingBase),
    accent: toRgb(colors.orbThinkingAccent),
    glow: toRgb(colors.orbThinkingGlow),
  },
  speaking: {
    base: toRgb(colors.orbSpeakingBase),
    accent: toRgb(colors.orbSpeakingAccent),
    glow: toRgb(colors.orbSpeakingGlow),
  },
};

function getState(status: string): keyof typeof palettes {
  if (status.includes('يستمع') || status.includes('أستمع')) return 'listening';
  if (status.includes('أفكر')) return 'thinking';
  if (status.includes('يتحدث') || status.includes('أتحدث')) return 'speaking';
  return 'idle';
}

function compileShader(gl: any, type: number, source: string) {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('Unable to create EZRA orb shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    const message = gl.getShaderInfoLog(shader) || 'EZRA orb shader compilation failed';
    gl.deleteShader(shader);
    throw new Error(message);
  }
  return shader;
}

export default function EzraOrb3D({ status, level = 0 }: OrbStatus) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();
  const stageSize = Math.min(384, Math.max(240, Math.min(screenWidth - 20, screenHeight - 410)));
  const statusRef = useRef(status);
  const levelRef = useRef(level);
  const reducedMotionRef = useRef(false);
  const disposeRef = useRef<(() => void) | null>(null);
  const [rendererFailed, setRendererFailed] = useState(false);

  statusRef.current = status;
  levelRef.current = level;

  useEffect(() => {
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => { if (mounted) reducedMotionRef.current = value; })
      .catch(() => {});
    const subscription = AccessibilityInfo.addEventListener('reduceMotionChanged', value => {
      reducedMotionRef.current = value;
    });
    return () => {
      mounted = false;
      subscription.remove();
    };
  }, []);

  useEffect(() => () => {
    disposeRef.current?.();
    disposeRef.current = null;
  }, []);

  const onContextCreate = useCallback((gl: any) => {
    disposeRef.current?.();
    let alive = true;
    let frameHandle = 0;
    let startTime = 0;
    let lastFrame = 0;
    let program: any;
    let buffer: any;

    try {
      const vertex = compileShader(gl, gl.VERTEX_SHADER, vertexShader);
      const fragment = compileShader(gl, gl.FRAGMENT_SHADER, fragmentShader);
      program = gl.createProgram();
      gl.attachShader(program, vertex);
      gl.attachShader(program, fragment);
      gl.linkProgram(program);
      gl.deleteShader(vertex);
      gl.deleteShader(fragment);

      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
        throw new Error(gl.getProgramInfoLog(program) || 'EZRA orb program linking failed');
      }

      buffer = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferData(
        gl.ARRAY_BUFFER,
        new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
        gl.STATIC_DRAW
      );

      const positionLocation = gl.getAttribLocation(program, 'position');
      const resolutionLocation = gl.getUniformLocation(program, 'uResolution');
      const timeLocation = gl.getUniformLocation(program, 'uTime');
      const energyLocation = gl.getUniformLocation(program, 'uEnergy');
      const baseLocation = gl.getUniformLocation(program, 'uBaseColor');
      const accentLocation = gl.getUniformLocation(program, 'uAccentColor');
      const glowLocation = gl.getUniformLocation(program, 'uGlowColor');
      const pulseLocation = gl.getUniformLocation(program, 'uPulse');
      const modeLocation = gl.getUniformLocation(program, 'uMode');

      gl.useProgram(program);
      gl.enableVertexAttribArray(positionLocation);
      gl.vertexAttribPointer(positionLocation, 2, gl.FLOAT, false, 0, 0);
      gl.disable(gl.DEPTH_TEST);
      gl.disable(gl.BLEND);
      gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
      gl.uniform2f(resolutionLocation, gl.drawingBufferWidth, gl.drawingBufferHeight);

      const currentPalette: Palette = {
        base: [...palettes.idle.base],
        accent: [...palettes.idle.accent],
        glow: [...palettes.idle.glow],
      };
      let smoothedEnergy = 0;
      let smoothedPulse = 0.18;
      const render = (timestamp: number) => {
        if (!alive) return;
        if (timestamp - lastFrame < 33) {
          frameHandle = requestAnimationFrame(render);
          return;
        }
        const deltaSeconds = lastFrame ? Math.min((timestamp - lastFrame) / 1000, 0.1) : 1 / 30;
        lastFrame = timestamp;
        if (!startTime) startTime = timestamp;
        const state = getState(statusRef.current);
        const stateMode = state === 'listening' ? 1 : state === 'thinking' ? 2 : state === 'speaking' ? 3 : 0;
        const targetPalette = palettes[state];
        const paletteRate = 1 / (motion.orb.paletteBlendSeconds || 0.21);
        const blend = reducedMotionRef.current ? 1 : 1 - Math.exp(-deltaSeconds * paletteRate);
        for (let channel = 0; channel < 3; channel += 1) {
          currentPalette.base[channel] += (targetPalette.base[channel] - currentPalette.base[channel]) * blend;
          currentPalette.accent[channel] += (targetPalette.accent[channel] - currentPalette.accent[channel]) * blend;
          currentPalette.glow[channel] += (targetPalette.glow[channel] - currentPalette.glow[channel]) * blend;
        }
        const statePulse = state === 'listening' ? 0.78 : state === 'speaking' ? 0.86 : state === 'thinking' ? 0.42 : 0.16;
        const targetEnergy = state === 'listening' ? Math.max(0, Math.min(1, levelRef.current)) : 0;
        const energyBlend = 1 - Math.exp(-deltaSeconds * (targetEnergy > smoothedEnergy ? 12 : 5));
        smoothedEnergy += (targetEnergy - smoothedEnergy) * energyBlend;
        const targetPulse = Math.min(1, statePulse + smoothedEnergy * (state === 'listening' ? 0.48 : 0.10));
        const pulseBlend = 1 - Math.exp(-deltaSeconds * 4.2);
        smoothedPulse += (targetPulse - smoothedPulse) * pulseBlend;
        const energy = smoothedEnergy;
        const pulse = smoothedPulse;
        const time = reducedMotionRef.current ? 0 : (timestamp - startTime) / 1000;

        gl.clearColor(0.0, 0.0, 0.0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.useProgram(program);
        gl.uniform1f(timeLocation, time);
        gl.uniform1f(energyLocation, energy);
        gl.uniform1f(pulseLocation, pulse);
        gl.uniform1f(modeLocation, stateMode);
        gl.uniform3f(baseLocation, ...currentPalette.base);
        gl.uniform3f(accentLocation, ...currentPalette.accent);
        gl.uniform3f(glowLocation, ...currentPalette.glow);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        gl.endFrameEXP();
        frameHandle = requestAnimationFrame(render);
      };

      frameHandle = requestAnimationFrame(render);
    } catch (error) {
      console.warn('EZRA orb renderer could not initialize:', error);
      setRendererFailed(true);
    }

    disposeRef.current = () => {
      alive = false;
      if (frameHandle) cancelAnimationFrame(frameHandle);
      if (buffer) gl.deleteBuffer(buffer);
      if (program) gl.deleteProgram(program);
    };
  }, []);

  return (
    <View style={[styles.stage, { width: stageSize, height: stageSize }]}>
      {rendererFailed ? (
        <View style={styles.fallback}>
          <View style={[styles.fallbackAura, { width: stageSize * 0.98, height: stageSize * 0.98, borderRadius: stageSize * 0.49 }]} />
          <View style={[styles.fallbackSphere, { width: stageSize * 0.82, height: stageSize * 0.82, borderRadius: stageSize * 0.41 }]}>
            <View style={[styles.fallbackHighlight, { width: stageSize * 0.32, height: stageSize * 0.17, top: stageSize * 0.075, left: stageSize * 0.12, borderRadius: stageSize * 0.18 }]} />
            <View style={[styles.fallbackCore, { width: stageSize * 0.26, height: stageSize * 0.26, borderRadius: stageSize * 0.13 }]} />
          </View>
        </View>
      ) : (
        <GLView style={styles.canvas} onContextCreate={onContextCreate} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: 'transparent',
  },
  canvas: {
    width: '100%',
    height: '100%',
  },
  fallback: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  fallbackAura: { position: 'absolute', backgroundColor: colors.orbIdleGlow, opacity: 0.24, shadowColor: colors.orbIdleAccent, shadowOpacity: 1, shadowRadius: 50, elevation: 20 },
  fallbackSphere: { overflow: 'hidden', borderWidth: 2, borderColor: colors.orbIdleAccent, backgroundColor: colors.orbIdleBase, alignItems: 'center', justifyContent: 'center', shadowColor: colors.orbSpeakingGlow, shadowOpacity: 0.9, shadowRadius: 34, elevation: 24 },
  fallbackHighlight: { position: 'absolute', backgroundColor: 'rgba(255,225,247,0.22)', transform: [{ rotate: '-32deg' }] },
  fallbackCore: { backgroundColor: 'rgba(255,115,200,0.2)', borderWidth: 1, borderColor: 'rgba(255,191,231,0.35)' },
});
