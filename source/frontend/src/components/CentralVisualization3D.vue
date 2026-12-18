<template>
  <div class="central-visualization" :class="{ compact }">
    <div class="bg-grid"></div>
    <div class="cv-wrapper">

      <!-- === SCENE — floor ring seen from the side + energy nodes === -->
      <div ref="scene" class="scene">
        <div class="stage" :style="stageStyle">
          <svg class="floor-svg" :viewBox="`0 0 ${viewW} ${viewH}`" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <!-- Floor light pool — brighter toward the viewer -->
              <radialGradient id="cv-floor-pool" cx="50%" cy="58%" r="55%">
                <stop offset="0%" stop-color="rgba(0,150,255,0.20)"/>
                <stop offset="55%" stop-color="rgba(0,110,230,0.07)"/>
                <stop offset="100%" stop-color="rgba(0,80,200,0)"/>
              </radialGradient>
              <!-- Ring rim: far side dim, near side bright -->
              <linearGradient id="cv-ring-depth" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stop-color="rgba(0,150,255,0.25)"/>
                <stop offset="50%" stop-color="rgba(0,200,255,0.55)"/>
                <stop offset="100%" stop-color="rgba(120,235,255,0.95)"/>
              </linearGradient>
              <filter id="cv-tick-glow" x="-10%" y="-20%" width="120%" height="140%">
                <feGaussianBlur stdDeviation="2.5" result="b"/>
                <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
              <filter id="cv-soft" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="10"/>
              </filter>
              <filter id="cv-beam-blur" x="-60%" y="-10%" width="220%" height="120%">
                <feGaussianBlur stdDeviation="6 3"/>
              </filter>
              <!-- Pedestal -->
              <linearGradient id="cv-ped-wall" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="rgba(0,40,110,0.95)"/>
                <stop offset="50%" stop-color="rgba(20,110,210,0.95)"/>
                <stop offset="100%" stop-color="rgba(0,40,110,0.95)"/>
              </linearGradient>
              <radialGradient id="cv-ped-emitter" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="rgba(200,245,255,1)"/>
                <stop offset="45%" stop-color="rgba(60,190,255,0.9)"/>
                <stop offset="100%" stop-color="rgba(10,90,200,0.6)"/>
              </radialGradient>
              <linearGradient id="cv-beam" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stop-color="rgba(120,220,255,0.75)"/>
                <stop offset="45%" stop-color="rgba(0,160,255,0.28)"/>
                <stop offset="100%" stop-color="rgba(0,120,255,0)"/>
              </linearGradient>
              <!-- Light column: brightest along the axis and low down, fading out at the edges and top -->
              <radialGradient id="cv-column" cx="50%" cy="56%" r="50%">
                <stop offset="0%" stop-color="rgba(235,252,255,0.85)"/>
                <stop offset="35%" stop-color="rgba(120,220,255,0.5)"/>
                <stop offset="75%" stop-color="rgba(40,170,255,0.14)"/>
                <stop offset="100%" stop-color="rgba(0,150,255,0)"/>
              </radialGradient>
              <linearGradient id="cv-shaft" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stop-color="rgba(255,255,255,0.95)"/>
                <stop offset="55%" stop-color="rgba(140,230,255,0.5)"/>
                <stop offset="100%" stop-color="rgba(0,180,255,0)"/>
              </linearGradient>
              <!-- Hologram -->
              <radialGradient id="cv-inner" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="rgba(0,200,255,0.22)"/>
                <stop offset="70%" stop-color="rgba(0,100,255,0.08)"/>
                <stop offset="100%" stop-color="rgba(0,0,0,0)"/>
              </radialGradient>
              <linearGradient id="cv-rgrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stop-color="#00d4ff"/>
                <stop offset="100%" stop-color="#00ffcc"/>
              </linearGradient>
              <filter id="cv-glow">
                <feGaussianBlur stdDeviation="3" result="b"/>
                <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
              <filter id="cv-orbit-glow" x="-40%" y="-40%" width="180%" height="180%">
                <feGaussianBlur stdDeviation="2.5" result="b"/>
                <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
              <!-- Soft light spilling from a tile's base onto the floor -->
              <filter id="cv-base-blur" x="-50%" y="-80%" width="200%" height="260%">
                <feGaussianBlur stdDeviation="14"/>
              </filter>
              <!-- Glow around the flow lines; region is the whole stage because a straight
                   (horizontal or vertical) line has an empty bounding box -->
              <filter id="cv-line-blur" filterUnits="userSpaceOnUse" x="0" y="0" :width="viewW" :height="viewH">
                <feGaussianBlur stdDeviation="5"/>
              </filter>
              <!-- Light wall on a flow line, drawn in a unit square (x along the line, y = -1 at the top):
                   fades out upward; the sweep is a glow rising from the floor, moving along it -->
              <linearGradient id="cv-wall-fade" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stop-color="#5ccaff" stop-opacity="0.7"/>
                <stop offset="40%" stop-color="#2a9cff" stop-opacity="0.28"/>
                <stop offset="100%" stop-color="#1a7cff" stop-opacity="0"/>
              </linearGradient>
              <linearGradient id="cv-wall-stripe" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="-1">
                <stop offset="0%" stop-color="#bff0ff" stop-opacity="0.55"/>
                <stop offset="100%" stop-color="#bff0ff" stop-opacity="0"/>
              </linearGradient>
              <radialGradient id="cv-wall-scan" cx="0.5" cy="1" r="0.5">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0.9"/>
                <stop offset="35%" stop-color="#9be9ff" stop-opacity="0.5"/>
                <stop offset="100%" stop-color="#3cbcff" stop-opacity="0"/>
              </radialGradient>
              <!-- Energy packet streak, drawn along +x with the head at x = 0 -->
              <linearGradient id="cv-streak" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#1f8bff" stop-opacity="0"/>
                <stop offset="55%" stop-color="#4cc6ff" stop-opacity="0.55"/>
                <stop offset="90%" stop-color="#c8f4ff" stop-opacity="0.95"/>
                <stop offset="100%" stop-color="#ffffff"/>
              </linearGradient>
              <!-- Line colour: deep blue at the node, white-hot at the hub -->
              <linearGradient v-for="f in scene.flows" :id="`cv-flow-grad-${f.key}`" :key="`fg${f.key}`"
                gradientUnits="userSpaceOnUse" :x1="f.node.x" :y1="f.node.y" :x2="f.port.x" :y2="f.port.y">
                <stop offset="0%" stop-color="#1f86ff" stop-opacity="0.55"/>
                <stop offset="55%" stop-color="#6fdcff" stop-opacity="0.85"/>
                <stop offset="100%" stop-color="#e9fcff" stop-opacity="0.95"/>
              </linearGradient>
              <!-- Logo: a thin light rim and a cyan halo, so the blue artwork reads on the dark scene;
                   a light band sweeps across it; the cone of light below lights it up -->
              <filter id="cv-logo-glow" x="-8%" y="-20%" width="116%" height="140%">
                <feGaussianBlur in="SourceAlpha" stdDeviation="0.9" result="d"/>
                <feComponentTransfer in="d" result="rim"><feFuncA type="linear" slope="3"/></feComponentTransfer>
                <feFlood flood-color="#e4f8ff" flood-opacity="0.8"/>
                <feComposite in2="rim" operator="in" result="edge"/>
                <feGaussianBlur in="SourceAlpha" stdDeviation="5" result="b"/>
                <feFlood flood-color="#2fb8ff" flood-opacity="0.6"/>
                <feComposite in2="b" operator="in" result="halo"/>
                <feMerge><feMergeNode in="halo"/><feMergeNode in="edge"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
              <linearGradient id="cv-cone" x1="0" y1="1" x2="0" y2="0">
                <stop offset="0%" stop-color="#8fe4ff" stop-opacity="0.4"/>
                <stop offset="60%" stop-color="#3cb4ff" stop-opacity="0.12"/>
                <stop offset="100%" stop-color="#3cb4ff" stop-opacity="0.03"/>
              </linearGradient>
              <radialGradient id="cv-logo-back" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stop-color="rgba(0,40,90,0.85)"/>
                <stop offset="65%" stop-color="rgba(0,25,60,0.55)"/>
                <stop offset="100%" stop-color="rgba(0,15,40,0)"/>
              </radialGradient>
              <mask id="cv-logo-mask" style="mask-type: alpha">
                <image :href="logo" :x="-scene.holo.lw / 2" :y="scene.holo.logoY - scene.holo.lh / 2"
                  :width="scene.holo.lw" :height="scene.holo.lh" preserveAspectRatio="xMidYMid meet"/>
              </mask>
              <linearGradient id="cv-shine" x1="0" y1="0" x2="1" y2="0">
                <stop offset="0%" stop-color="#ffffff" stop-opacity="0"/>
                <stop offset="50%" stop-color="#ffffff" stop-opacity="0.55"/>
                <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
              </linearGradient>
              <filter id="cv-sat-glow" x="-150%" y="-150%" width="400%" height="400%">
                <feGaussianBlur stdDeviation="3" result="b"/>
                <feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
              </filter>
            </defs>

            <!-- ── FLOOR ── -->
            <path :d="scene.floorPool" fill="url(#cv-floor-pool)"/>
            <!-- Tech floor: radial spokes + faint guide rings -->
            <line v-for="(s, i) in scene.spokes" :key="`s${i}`" :x1="s.x1" :y1="s.y1" :x2="s.x2" :y2="s.y2"
              stroke="#3cc8ff" stroke-width="0.7" :stroke-opacity="s.o"/>
            <path v-for="(g, i) in scene.guides" :key="`g${i}`" :d="g" fill="none"
              stroke="rgba(60,200,255,0.16)" stroke-width="0.8"/>
            <!-- Shock-wave ripples spreading out from the pedestal -->
            <template v-if="motion">
              <path v-for="b in ['0s', '1.5s', '3s']" :key="`rp${b}`" fill="none" stroke="#5ad8ff" stroke-width="1.6" opacity="0">
                <animate attributeName="d" :values="`${scene.ripple.from};${scene.ripple.to}`" dur="4.5s" :begin="b" repeatCount="indefinite"/>
                <animate attributeName="opacity" values="0.75;0" dur="4.5s" :begin="b" repeatCount="indefinite"/>
              </path>
            </template>
            <path :d="scene.outerRing" fill="none" stroke="url(#cv-ring-depth)" stroke-width="1" stroke-dasharray="3 6" opacity="0.45"/>
            <!-- Inner energy track with flowing dashes -->
            <path :d="scene.flowRing" fill="none" stroke="url(#cv-ring-depth)" stroke-width="1.2" opacity="0.6"/>
            <path class="flow-dash" :d="scene.flowRing" pathLength="100" fill="none"
              stroke="rgba(120,230,255,0.85)" stroke-width="2" stroke-linecap="round" stroke-dasharray="0.5 1.5"/>
            <!-- Outer tick ring — every tick is a true radial segment on the floor circle -->
            <path :d="scene.rimInner" fill="none" stroke="url(#cv-ring-depth)" stroke-width="1.6"/>
            <path :d="scene.rimOuter" fill="none" stroke="url(#cv-ring-depth)" stroke-width="1" opacity="0.5"/>
            <g filter="url(#cv-tick-glow)">
              <polygon v-for="(t, i) in scene.ticks" :key="i" :points="t.points" :fill="t.fill"/>
            </g>
            <!-- Two scanner comets racing around the tick ring -->
            <path class="scan" :d="scene.scanRing" pathLength="100" fill="none" stroke="rgba(120,230,255,0.28)"
              stroke-width="12" stroke-linecap="round" stroke-dasharray="9 41"/>
            <path class="scan" :d="scene.scanRing" pathLength="100" fill="none" stroke="#e6fbff"
              stroke-width="3" stroke-linecap="round" stroke-dasharray="9 41"/>

            <!-- ── BASE LIGHT ── each tile already has its own platform, so only its light is
                 added: a soft glow in the platform's shape spilling onto the floor around it -->
            <polygon v-for="p in scene.baseLights" :key="`bl${p.key}`" class="base-light" :points="p.points"
              :fill="p.color" filter="url(#cv-base-blur)" :style="{ animationDelay: p.delay }"/>

            <!-- ── ENERGY FLOWS ── energy beams from the hub to every node, drawn in the flow
                 direction: sources (PV, Grid) feed the hub, the hub feeds Load / Charge / ES -->
            <!-- every line's soft glow, blurred together in one pass: the light spilled on the floor
                 around the line (flat on the floor, so in perspective) and a wide halo along it -->
            <g filter="url(#cv-line-blur)">
              <template v-for="f in scene.flows" :key="`gl${f.key}`">
                <polygon :points="f.spill" fill="#2aa8ff" fill-opacity="0.3"/>
                <path :d="f.d" fill="none" stroke="#1a9cff" stroke-width="16" stroke-opacity="0.45"/>
              </template>
            </g>
            <g v-for="f in scene.flows" :key="`fl${f.key}`">
              <!-- low wall of light standing on the line; a pulse sweeps it with every packet -->
              <g v-if="f.wall" :transform="f.wall">
                <rect x="0" y="-1" width="1" height="1" fill="url(#cv-wall-fade)"/>
                <path :d="f.stripes" fill="none" stroke="url(#cv-wall-stripe)" stroke-width="1" vector-effect="non-scaling-stroke"/>
                <template v-if="motion">
                  <rect v-for="b in f.begins" :key="`ws${b}`" x="-0.2" y="-2" width="0.2" height="2" fill="url(#cv-wall-scan)">
                    <animateTransform attributeName="transform" type="translate" :values="f.wallSweep"
                      :dur="f.dur" :begin="b" repeatCount="indefinite"/>
                  </rect>
                </template>
              </g>
              <!-- the line: blue-to-white body, white-hot core -->
              <path :d="f.d" fill="none" :stroke="`url(#cv-flow-grad-${f.key})`" stroke-width="5" stroke-linecap="round"/>
              <path :d="f.d" fill="none" stroke="#ffffff" stroke-width="1.4" stroke-linecap="round"/>
              <!-- energy packets: streaks with long fading tails, running in the flow direction -->
              <template v-if="motion">
                <g v-for="b in f.begins" :key="`st${b}`" opacity="0">
                  <animateMotion :path="f.d" :dur="f.dur" :begin="b" rotate="auto" repeatCount="indefinite"/>
                  <animate attributeName="opacity" values="0;1;1;0" keyTimes="0;0.12;0.85;1"
                    :dur="f.dur" :begin="b" repeatCount="indefinite"/>
                  <polygon :points="f.streak.glow" fill="url(#cv-streak)" opacity="0.45"/>
                  <polygon :points="f.streak.core" fill="url(#cv-streak)"/>
                  <ellipse rx="6" ry="2.8" fill="#ffffff" filter="url(#cv-sat-glow)"/>
                </g>
              </template>
              <!-- where the line meets the hub -->
              <ellipse class="port-glow" :cx="f.port.x" :cy="f.port.y" rx="10" ry="4" fill="#e9fcff" filter="url(#cv-sat-glow)"/>
            </g>
            <!-- ── PEDESTAL ── -->
            <path :d="scene.pedestal.pool" fill="rgba(0,140,255,0.35)" filter="url(#cv-soft)"/>
            <path :d="scene.pedestal.ripple" fill="none" stroke="rgba(0,220,255,0.55)" stroke-width="1.5" filter="url(#cv-orbit-glow)"/>
            <path :d="scene.pedestal.wall" fill="url(#cv-ped-wall)" stroke="rgba(0,200,255,0.6)" stroke-width="1"/>
            <path :d="scene.pedestal.top" fill="rgba(2,16,48,0.95)" stroke="#00d4ff" stroke-width="1.6"/>
            <path :d="scene.pedestal.emitter" fill="url(#cv-ped-emitter)" filter="url(#cv-glow)"/>
            <path :d="scene.pedestal.core" fill="rgba(220,250,255,0.7)" filter="url(#cv-soft)"/>

            <!-- Light beam from emitter up into the hologram -->
            <polygon :points="scene.beam" fill="url(#cv-beam)" filter="url(#cv-beam-blur)"/>
            <!-- Energy rings climbing the beam into the hologram -->
            <template v-if="motion">
              <path v-for="b in ['0s', '0.8s', '1.6s']" :key="`br${b}`" fill="none" stroke="#9ef0ff" stroke-width="2" opacity="0">
                <animate attributeName="d" :values="`${scene.beamRing.from};${scene.beamRing.to}`" dur="2.4s" :begin="b" repeatCount="indefinite"/>
                <animate attributeName="opacity" values="0;0.95;0" keyTimes="0;0.25;1" dur="2.4s" :begin="b" repeatCount="indefinite"/>
              </path>
            </template>
            <!-- Light column: a soft glow that breathes, and thin shafts of light shooting up it
                 one after another -->
            <ellipse class="beam-core" :cx="scene.column.x" :cy="(scene.column.y0 + scene.column.y1) / 2"
              :rx="scene.column.w" :ry="(scene.column.y0 - scene.column.y1) / 2" fill="url(#cv-column)"/>
            <rect v-for="(sh, i) in scene.column.shafts" :key="`sh${i}`" class="beam-shaft"
              :x="sh.x - sh.w / 2" :y="scene.column.y1" :width="sh.w" :height="scene.column.y0 - scene.column.y1"
              rx="1" fill="url(#cv-shaft)" :style="{ animationDelay: sh.delay, animationDuration: sh.dur }"/>
            <circle v-for="(p, i) in scene.particles" :key="`p${i}`" class="particle"
              :cx="p.x" :cy="p.y" r="1.8" fill="#aef4ff" :style="{ animationDelay: p.delay }"/>

            <!-- ── HOLOGRAM ── the logo floating above a projector disc of tilted rings; a cone of
                 light rises from the disc to the logo. Disc centre at 0,0. -->
            <g :transform="`translate(${scene.holo.x} ${scene.holo.y}) scale(${scene.holo.k})`">
              <!-- Dark glow behind the logo, so the scene behind it stays quiet -->
              <ellipse :cy="scene.holo.logoY" :rx="scene.holo.lw * 0.66" :ry="scene.holo.lh * 0.95" fill="url(#cv-logo-back)"/>
              <!-- Projector disc -->
              <ellipse :rx="ring.bracket.rx" :ry="ring.bracket.ry" fill="url(#cv-inner)"/>
              <ellipse class="halo-slow" :rx="ring.tick.rx" :ry="ring.tick.ry" pathLength="360" fill="none"
                stroke="rgba(0,220,255,0.45)" stroke-width="3.5" stroke-dasharray="0.8 4.2"/>
              <ellipse class="halo-rev" :rx="ring.bracket.rx" :ry="ring.bracket.ry" pathLength="360" fill="none"
                stroke="rgba(0,240,255,0.75)" stroke-width="1.6" stroke-dasharray="46 134" filter="url(#cv-orbit-glow)"/>
              <ellipse class="halo-rev" :rx="ring.bracket.rx" :ry="ring.bracket.ry" pathLength="360" fill="none"
                stroke="rgba(255,255,255,0.9)" stroke-width="3" stroke-dasharray="2 178"/>
              <ellipse :rx="ring.outer.rx" :ry="ring.outer.ry" fill="none" stroke="rgba(0,200,255,0.2)" stroke-width="0.6"/>
              <ellipse class="halo-a" :rx="ring.outer.rx" :ry="ring.outer.ry" pathLength="360" fill="none"
                stroke="rgba(0,240,255,0.33)" stroke-width="7" stroke-dasharray="70 5 2 5 20 5 2 11" filter="url(#cv-orbit-glow)"/>
              <ellipse class="halo-a" :rx="ring.outer.rx" :ry="ring.outer.ry" pathLength="360" fill="none"
                stroke="#00eeff" stroke-width="2" stroke-dasharray="70 5 2 5 20 5 2 11"/>
              <ellipse class="halo-b" :rx="ring.inner.rx" :ry="ring.inner.ry" pathLength="360" fill="none"
                stroke="rgba(195,210,255,0.7)" stroke-width="1.3" stroke-dasharray="45 5 3 5 20 5 2 5"/>
              <ellipse :rx="ring.hub.rx" :ry="ring.hub.ry" fill="none" stroke="rgba(0,180,255,0.15)" stroke-width="8"/>
              <ellipse class="halo-hub" :rx="ring.hub.rx" :ry="ring.hub.ry" pathLength="100" fill="none" stroke="url(#cv-rgrad)"
                stroke-width="8" stroke-linecap="round" stroke-dasharray="32 18" filter="url(#cv-glow)"/>
              <ellipse :rx="ring.hub.rx * 0.55" :ry="ring.hub.ry * 0.55" fill="rgba(200,245,255,0.55)" filter="url(#cv-soft)"/>
              <!-- Satellites riding the disc rings -->
              <template v-if="motion">
                <polygon points="0,-3.5 3.5,0 0,3.5 -3.5,0" fill="#00ffff" filter="url(#cv-sat-glow)">
                  <animateMotion :path="ring.outer.path" dur="14s" repeatCount="indefinite"/>
                </polygon>
                <circle r="2.4" fill="#aabbff" filter="url(#cv-sat-glow)">
                  <animateMotion :path="ring.inner.back" dur="9s" repeatCount="indefinite"/>
                </circle>
              </template>
              <!-- Cone of light from the disc up to the logo, with streaks rising through it -->
              <polygon :points="cone.points" fill="url(#cv-cone)"/>
              <template v-if="motion">
                <rect v-for="s in cone.streaks" :key="s.x" class="cone-streak" :x="s.x - 0.8" :y="scene.holo.logoBottom" width="1.6"
                  :height="-scene.holo.logoBottom" fill="url(#cv-cone)" :style="{ animationDelay: s.delay, animationDuration: s.dur }"/>
              </template>
              <!-- The logo, hovering -->
              <g class="logo-float">
                <template v-if="!logoMissing">
                  <image :href="logo" :x="-scene.holo.lw / 2" :y="scene.holo.logoY - scene.holo.lh / 2"
                    :width="scene.holo.lw" :height="scene.holo.lh" preserveAspectRatio="xMidYMid meet" filter="url(#cv-logo-glow)"/>
                  <g v-if="motion" mask="url(#cv-logo-mask)">
                    <rect :x="-scene.holo.lw / 2 - 90" :y="scene.holo.logoY - scene.holo.lh / 2" width="70" :height="scene.holo.lh"
                      fill="url(#cv-shine)" transform="skewX(-18)">
                      <animateTransform attributeName="transform" type="translate" additive="sum"
                        :values="`0 0;${scene.holo.lw + 160} 0;${scene.holo.lw + 160} 0`" keyTimes="0;0.35;1" dur="5s" repeatCount="indefinite"/>
                    </rect>
                  </g>
                </template>
                <text v-else :y="scene.holo.logoY" dx="1.5" text-anchor="middle" dominant-baseline="middle" font-size="34" font-weight="900"
                  letter-spacing="3" fill="#00d4ff" filter="url(#cv-glow)">LOGO</text>
              </g>
            </g>

            <!-- Ambient energy motes drifting upward -->
            <circle v-for="(m, i) in scene.motes" :key="`m${i}`" class="mote" :cx="m.x" :cy="m.y" :r="m.r"
              fill="#8fe9ff" :style="{ animationDuration: m.dur, animationDelay: m.delay }"/>
          </svg>

          <!-- ── NODES ── placed on the projected ring, scaled by depth -->
          <div v-for="node in scene.nodes" :key="node.key" class="node" :style="node.style">
            <img :src="node.img" class="node-img" :alt="node.name" :style="{ animationDelay: node.floatDelay }"/>
            <div v-if="!compact" class="node-info" :class="`info-${node.info}`" :style="node.infoStyle">
              <div class="nname" :style="{ color: node.color }">{{ node.name }}<span v-if="node.sim" class="sim-tag">SIM</span></div>
              <div v-for="s in node.stats" :key="s[0]" class="nstat">{{ s[0] }}: <span>{{ s[1] }}</span></div>
            </div>
          </div>

          <!-- ── FLOW VALUES ── power written along each line (listed with the node when compact) -->
          <template v-for="f in (compact ? [] : scene.flows)" :key="`lb${f.key}`">
            <div v-for="l in f.labels" :key="l.key" class="flow-label" :style="l.style">
              <span class="fl-name">{{ l.name }}</span><b>{{ l.value }}</b><span class="fl-unit">{{ l.unit }}</span><span v-if="l.sim" class="sim-tag">SIM</span>
            </div>
          </template>
        </div>
      </div>
      <!-- === END SCENE === -->

      <!-- Compact scene (phones, short screens): node details listed under it instead of boxes -->
      <div v-if="compact" class="node-list">
        <div v-for="node in scene.nodes" :key="`nl${node.key}`" class="ncard">
          <div class="nname" :style="{ color: node.color }">{{ node.name }}<span v-if="node.sim" class="sim-tag">SIM</span></div>
          <div v-for="s in node.stats" :key="s[0]" class="nstat">{{ s[0] }}: <span>{{ s[1] }}</span></div>
          <div v-for="l in node.flowLabels" :key="`f${l[0]}`" class="nstat nflow">{{ l[0] }}: <b>{{ fmtPower(l[1]).value }}</b> {{ fmtPower(l[1]).unit }}</div>
        </div>
      </div>

      <!-- === BOTTOM STAT BOXES === revenue, carbon and EV charging (API /overview) -->
      <div class="bstats">
        <div v-for="k in kpis" :key="k.key" class="sbox">
          <div class="shdr">
            <!-- one-colour line icons: banknote, calendar, leaf, charging station -->
            <svg class="kpi-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
                 stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <template v-if="k.key === 'today'">
                <rect x="2.5" y="6" width="19" height="12" rx="2"/><circle cx="12" cy="12" r="2.6"/>
                <path d="M6 9.5h.01M18 14.5h.01"/>
              </template>
              <template v-else-if="k.key === 'month'">
                <rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 9.5h17M8 3v4M16 3v4M8 13.5h3M8 16.5h7"/>
              </template>
              <template v-else-if="k.key === 'carbon'">
                <path d="M20 4C11 4 5 9 5 16c0 1.3.3 2.5.8 3.5C14 19 20 14 20 4z"/><path d="M5.8 19.5C9 15 12.5 11.5 16 9"/>
              </template>
              <template v-else>
                <rect x="4" y="3.5" width="10" height="17" rx="1.5"/><path d="M2.5 20.5h13"/>
                <path d="M14 8.5h2a2 2 0 0 1 2 2v5a1.5 1.5 0 0 0 3 0V8l-2.5-2.5"/><path d="M9.8 7 7.6 11h3l-2.2 4"/>
              </template>
            </svg>
            <span>{{ k.title }}</span><span v-if="k.sim" class="sim-tag">SIM</span>
          </div>
          <div v-for="l in k.lines" :key="l[0]" class="sline">{{ l[0] }}: <em>{{ l[1] }}</em><span v-if="l[2]" class="sim-tag">SIM</span></div>
          <button class="mbtn" type="button">more ›</button>
        </div>
      </div>

    </div>
  </div>
</template>

<script>
import pvImg      from '../Image-3D/pv.png'
import gridImg    from '../Image-3D/grid.png'
import loadImg    from '../Image-3D/load.png'
import batteryImg from '../Image-3D/battery.png'
import chargerImg from '../Image-3D/charger station.png'
import config from '../config'
import { usesFeeds } from '../api/feeds'
import { isSimulated } from '../api'
import { energy, power, joined, money, percent } from '../utils/format'

/*
  Scene geometry.
  The floor ring is a true circle on the ground plane, projected through a
  camera tilted TILT above the floor — so it reads as a circle seen from the
  side: near half wider/brighter, far half narrower/dimmer.
  The stage is always VIEW_W wide; its height follows the frame's aspect ratio,
  and solveLayout() picks the largest tiles (and the ring that spreads them
  across the width) that fit that frame. HTML nodes use the same numbers as
  percentages, so they always sit exactly on the ring.
*/
const VIEW_W = 1000
const CX = VIEW_W / 2
const TILT = 22 * Math.PI / 180   // low camera — the floor ring reads as a flat ellipse seen from the side
const SIN_T = Math.sin(TILT)
const COS_T = Math.cos(TILT)
const CAM_K = 8                   // camera distance, in ring radii
const NODE_K = 1.04               // nodes stand on the tick ring
const PED_H = 24                  // pedestal height
// Hologram: the logo floating above a projector disc of tilted rings, joined by a cone of light.
// Sizes are before scaling by holoK. The tiles come first: the solver gives them the most room,
// then takes the largest holoK that still fits (HOLO_KS, largest first).
const HOLO_KS = [0.78, 0.7, 0.62]
const LOGO_W = 300                // logo width at holoK 1 (less if that would make it taller than LOGO_MAX_H)
const LOGO_MAX_H = 150
const LOGO_ASPECT = 2.9           // until the logo file has loaded
const DISC_W = 0.84               // projector disc width, as a share of the logo width
const DISC_TILT = 0.3             // ry / rx of the disc rings, like the floor ring
const LOGO_GAP = 14               // the logo hovers this far above the disc's far edge
const RING_SCALE = { hub: 0.62, inner: 0.72, outer: 0.82, tick: 0.92, bracket: 1 }
const LIFT_MIN = 24               // shortest beam between pedestal and hologram
const MARGIN = 14                 // free border inside the stage
const ASPECT_MIN = 0.85           // outside this range the stage letterboxes instead of reshaping
const ASPECT_MAX = 2.1
const DEFAULT_ASPECT = 1.5

const RAD = d => (d * Math.PI) / 180
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v))
const pct = f => `${(f * 100).toFixed(2)}%`
const fmt = p => `${p.x.toFixed(1)} ${p.y.toFixed(1)}`

// Flow lines, in ring radii (world sizes, so they sit on the floor in perspective)
const FLOW_SPILL = 0.12           // width of the light spilled on the floor around a line
const FLOW_WALL = 0.06            // height of the light wall standing on a line (low, so values fit beside it)
// Energy packets: two per line, half a trip apart. Their speed follows the line's power relative
// to the biggest flow on screen, from SPEED_MIN for a trickle to SPEED_MAX for the biggest
// (square-root scale, so small flows still visibly move); a line carrying no power has no packets
const SPEED_MIN = 22              // stage units per second
const SPEED_MAX = 85
const STREAK_MAX = 80             // longest packet tail, stage units (at most 40% of the line)
// Every tile's base glows in the same light blue
const BASE_GLOW = '#8fdcff'

// Info box and label text sizes in design px (the whole dashboard is scaled as one canvas,
// so these stay in proportion on every screen)
const NAME_PX = 22
const STAT_PX = 16
const BOX_PAD_PX = 12
const LABEL_PX = 15               // flow value label text (.flow-label)
const LABEL_GAP_PX = 9            // gap between a flow value label and its line
const LABEL_VALUE_CHARS = 4       // a typical reading ("2.26", "118"), so labels don't shift as it changes
const SIM_TAG_PX = 32             // width of a SIM tag (.sim-tag)

// Tile images are framed differently, so each one says how to sit on the ring:
// scale — normalises the platform width · ay — platform centre (fraction of image height)
// · front — platform front edge, where an info box below the tile starts
// · aside — the info box may sit beside the tile instead of below it when that spot is free
// · inner — back tiles only: [y0, y1, gap] bands (fractions of the tile) giving how far the
//   artwork stays from the tile's edge facing the hologram
// The two tallest tiles with the narrowest info boxes take the back.
const TILE_500 = { scale: 1, ay: 0.53, front: 0.8 }
const NODES = [
  { key: 'grid', angle: -126, img: gridImg, name: 'Grid', color: '#ffcc44', info: 'left',
    fit: { scale: 1.04, ay: 0.625, front: 0.88 },
    inner: [[0.08, 0.56, 0.21], [0.56, 0.7, 0.07], [0.7, 0.9, 0.25]] },
  { key: 'load', angle: -54, img: loadImg, name: 'Load', color: '#60ccff', info: 'right', fit: TILE_500,
    inner: [[0.12, 0.33, 0.36], [0.33, 0.5, 0.27], [0.5, 0.6, 0.05], [0.6, 0.82, 0.2]] },
  { key: 'pv', angle: 18, img: pvImg, name: 'PV', color: '#40e0ff', info: 'below', fit: TILE_500 },
  { key: 'es', angle: 90, img: batteryImg, name: 'ES', color: '#00ffaa', info: 'below', aside: true, fit: TILE_500 },
  { key: 'charge', angle: 162, img: chargerImg, name: 'Charge Station', color: '#ffcc44', info: 'below', fit: TILE_500 }
]

// Each node's readings from the live data (API /live), '–' until it arrives:
// stats — [label, text] lines in the info box
// flowLabels — [name, kW, dir] shown along the flow line. Grid and ES power runs one way at a time,
//   so each line carries one value: the way its power goes now. dir: 'in' feeds the hub, 'out'
//   draws from it; the line runs that way.
// sim — the node's readings are simulated (not measured by the backend yet): marked SIM
function readings(live) {
  const kw = v => (live ? joined(power(v)) : '–')
  const kwh = v => (live ? joined(energy(v)) : '–')
  const d = live || { today: {} }
  const sim = field => isSimulated(live, field)
  return {
    grid: {
      sim: sim('gridImportKw'),
      stats: [['Import today', kwh(d.today.gridImportKwh)], ['Export today', kwh(d.today.gridExportKwh)]],
      flowLabels: [d.gridExportKw > 0 ? ['Export', d.gridExportKw, 'out'] : ['Import', d.gridImportKw || 0, 'in']]
    },
    load: {
      sim: sim('loadKw'),
      stats: [['Power', kw(d.loadKw)], ['Today', kwh(d.today.loadKwh)]],
      flowLabels: [['Load', d.loadKw || 0, 'out']]
    },
    pv: {
      sim: sim('pvKw'),
      stats: [['Power', kw(d.pvKw)], ['Today', kwh(d.today.pvKwh)]],
      flowLabels: [['PV', d.pvKw || 0, 'in']]
    },
    es: {
      sim: sim('essChargeKw'),
      stats: [
        d.essChargeKw > 0 ? ['Charging', kw(d.essChargeKw)]
          : d.essDischargeKw > 0 ? ['Discharging', kw(d.essDischargeKw)]
            : ['Idle', kw(0)],
        ['SOC', live && d.essSocPct != null ? `${d.essSocPct}%` : '–']
      ],
      flowLabels: [d.essChargeKw > 0 ? ['Charging', d.essChargeKw, 'out']
        : d.essDischargeKw > 0 ? ['Discharge', d.essDischargeKw, 'in'] : ['Idle', 0, 'in']]
    },
    charge: {
      sim: sim('evKw'),
      stats: [['Power', kw(d.evKw)], ['Today', kwh(d.today.evKwh)]],
      flowLabels: [['Charging', d.evKw || 0, 'out']]
    }
  }
}

// Depth scale of the side nodes (±18° from the x-axis) — independent of ring size
// because the camera distance scales with the ring
const S_SIDE = CAM_K / (CAM_K - NODE_K * Math.sin(RAD(18)) * COS_T)

// Estimated info box size in stage units; u = stage units per design px. Readings change with
// every update, so each counts as at least VALUE_CHARS long — the layout then stays put.
const VALUE_CHARS = 10
function boxSize(n, u) {
  const textW = Math.max(
    n.name.length * NAME_PX * 0.62 + (n.sim ? SIM_TAG_PX : 0),
    ...n.stats.map(([k, v]) => (k.length + Math.max(v.length, VALUE_CHARS) + 2) * STAT_PX * 0.57)
  )
  const h = NAME_PX * 1.2 + 3 + n.stats.length * STAT_PX * 1.45 + 16
  return { w: (textW + 2 * BOX_PAD_PX + 2) * u, h: h * u }
}

// Deterministic scatter for the ambient motes
function seeded(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647
    return (seed - 1) / 2147483646
  }
}

// Projection helpers for one ring size and floor-centre height
function makeGeo(cy, ringR) {
  const dist = ringR * CAM_K
  // World: x → right, z → toward viewer, y → up
  const project = (x, z, y = 0) => {
    const s = dist / (dist - z * COS_T - y * SIN_T)
    return { x: CX + x * s, y: cy + (z * SIN_T - y * COS_T) * s, s }
  }
  // angle 0 = right, 90° = nearest point to the viewer
  const onCircle = (r, angle, y = 0) => project(r * Math.cos(angle), r * Math.sin(angle), y)
  const circlePath = (r, y = 0, steps = 144) => {
    const pts = []
    for (let i = 0; i < steps; i++) pts.push(fmt(onCircle(r, (i / steps) * 2 * Math.PI, y)))
    return `M${pts.join('L')}Z`
  }
  return {
    cy,
    ringR,
    nodeR: ringR * NODE_K,
    pedR: ringR * 0.18,              // a small hub leaves the flow lines a longer visible stretch
    project,
    onCircle,
    circlePath,
    // Visible (front) half of a cylinder wall
    wallPath(r, h, steps = 72) {
      const pts = []
      for (let i = 0; i <= steps; i++) pts.push(fmt(onCircle(r, (i / steps) * Math.PI, 0)))
      for (let i = steps; i >= 0; i--) pts.push(fmt(onCircle(r, (i / steps) * Math.PI, h)))
      return `M${pts.join('L')}Z`
    },
    // World height whose centre point projects to the given screen y
    heightAt(screenY) {
      let y = (cy - screenY) / COS_T
      for (let i = 0; i < 4; i++) y = (cy - screenY) / (COS_T * (dist / (dist - y * SIN_T)))
      return y
    }
  }
}

// Hologram for a logo of the given aspect, with the disc centre at 0,0: the logo box (lw × lh,
// centred at logoY, lower edge at logoBottom) and each disc ring's rx / ry; and at scale k the
// boxes it takes (logo, disc; x0..x1 / y0..y1 from the disc centre), how far it reaches up and
// down, and its half-width hw. A tight hologram keeps only the logo clear of the back tiles: the
// disc may then pass behind them (short, wide frames).
function holoShape(aspect, k = 1, tight = false) {
  const lw = Math.min(LOGO_W, LOGO_MAX_H * aspect)
  const lh = lw / aspect
  const R = (lw * DISC_W) / 2
  const rings = Object.fromEntries(Object.entries(RING_SCALE).map(([name, f]) => [name, { rx: R * f, ry: R * f * DISC_TILT }]))
  const logoBottom = -R * DISC_TILT - LOGO_GAP
  const boxes = [
    { x0: -lw / 2 - 4, x1: lw / 2 + 4, y0: logoBottom - lh - 6, y1: logoBottom + 2 },
    { x0: -R - 4, x1: R + 4, y0: -R * DISC_TILT - 4, y1: R * DISC_TILT + 4 }
  ].map(b => ({ x0: b.x0 * k, x1: b.x1 * k, y0: b.y0 * k, y1: b.y1 * k }))
  return { lw, lh, logoY: logoBottom - lh / 2, logoBottom, rings, k, tight, boxes,
    hw: Math.max(boxes[0].x1, boxes[1].x1), up: -boxes[0].y0, down: boxes[1].y1 }
}

// Does a hologram centred at hy overlap the artwork of a back tile?
function hitsBackTiles(tiles, hy, holo) {
  const pad = 8
  const boxes = holo.tight ? holo.boxes.slice(0, 1) : holo.boxes
  return tiles.some(({ n, p, img, w }) => n.inner && n.inner.some(([y0, y1, gap]) => {
    const top = img.top + y0 * w
    const bottom = img.top + y1 * w
    const edge = p.x < CX ? img.left + (1 - gap) * w : img.left + gap * w
    return boxes.some(b => hy + b.y0 < bottom && hy + b.y1 > top &&
      (p.x < CX ? edge + pad > CX + b.x0 : edge - pad < CX + b.x1))
  }))
}

// Does rect r come within `gap` of the hologram (logo or disc) centred at (CX, hy)?
function hitsHolo(r, hy, holo, gap = 8) {
  return holo.boxes.some(b => r.x < CX + b.x1 + gap && r.x + r.w > CX + b.x0 - gap &&
    r.y < hy + b.y1 + gap && r.y + r.h > hy + b.y0 - gap)
}

// Tiles, info boxes and hologram height for tile width T, measured with the floor centre at y = 0.
// u = stage units per design px. Returns null when an info box cannot fit (unless strict is off).
// A compact scene has no info boxes (its details are listed under it).
function placeAll(nodes, geo, T, u, holo, strict = true, compact = false) {
  const tiles = nodes.map(n => {
    const p = geo.onCircle(geo.nodeR, RAD(n.angle))
    const w = T * n.fit.scale * p.s
    return { n, p, w, img: { left: p.x - w / 2, top: p.y - n.fit.ay * w }, box: boxSize(n, u) }
  })

  const pedTop = geo.project(0, 0, PED_H).y
  let lift = LIFT_MIN
  while (lift < 600 && hitsBackTiles(tiles, pedTop - lift - holo.down, holo)) lift += 4
  let hy = pedTop - lift - holo.down

  let top = hy - holo.up
  let bottom = -Infinity
  // Rects already taken: every tile's artwork, plus each info box as it is placed; and the hologram
  const taken = tiles.map(({ img, w }) => ({ x: img.left + 0.06 * w, y: img.top + 0.12 * w, w: 0.88 * w, h: 0.7 * w }))
  const isFree = (r, self) => !hitsHolo(r, hy, holo) && taken.every((o, i) => i === self ||
    r.x >= o.x + o.w || r.x + r.w <= o.x || r.y >= o.y + o.h || r.y + r.h <= o.y)
  for (let ti = 0; ti < tiles.length; ti++) {
    const t = tiles[ti]
    const { n, img, w, box } = t
    top = Math.min(top, img.top + 0.08 * w)
    bottom = Math.max(bottom, img.top + 0.85 * w)
    if (compact) continue
    let x, y
    // The front tile carries its box beside it when that spot is free — saves a box of height
    const aside = n.aside && { x: img.left + 0.88 * w, y: img.top + 0.36 * w, w: box.w, h: box.h }
    if (aside && aside.x + box.w <= VIEW_W - MARGIN && isFree(aside, ti)) {
      x = aside.x
      y = aside.y
      t.infoStyle = { left: '88%', top: '36%' }
    } else if (n.info === 'below') {
      const cx = clamp(t.p.x, MARGIN + box.w / 2, VIEW_W - MARGIN - box.w / 2)
      x = cx - box.w / 2
      y = img.top + n.fit.front * w
      // In a narrow frame the boxes below neighbouring tiles can meet: drop this one under
      // whatever it runs into (the frame then needs more height, so the tiles come out smaller)
      for (let k = 0; k < taken.length; k++) {
        const o = taken.find((o, i) => i !== ti &&
          x < o.x + o.w && x + box.w > o.x && y < o.y + o.h && y + box.h > o.y)
        if (!o) break
        y = o.y + o.h + 4
      }
      t.infoStyle = { top: pct((y - img.top) / w), left: pct((cx - img.left) / w), transform: 'translateX(-50%)' }
    } else {
      const left = n.info === 'left'
      // Beside the tile on its outer side when the frame is wide enough and the spot is free,
      // otherwise above it
      x = left ? img.left + 0.12 * w - box.w : img.left + 0.88 * w
      if (x >= MARGIN && x + box.w <= VIEW_W - MARGIN && isFree({ x, y: img.top + 0.12 * w, w: box.w, h: box.h }, ti)) {
        y = img.top + 0.12 * w
        t.infoStyle = left ? { right: '88%', top: '12%' } : { left: '88%', top: '12%' }
      } else {
        // Above, opening outward; it slides further out only where it would meet the hologram
        let edge = left ? img.left + 0.62 * w : img.left + 0.38 * w
        y = img.top + 0.1 * w - box.h
        const at = () => ({ x: left ? edge - box.w : edge, y, w: box.w, h: box.h })
        while (hitsHolo(at(), hy, holo) && (left ? edge - box.w - 4 >= MARGIN : edge + box.w + 4 <= VIEW_W - MARGIN)) edge += left ? -4 : 4
        // no room left at the stage edge: the hologram rises over the box instead
        for (let i = 0; i < 200 && hitsHolo(at(), hy, holo); i++) hy -= 4
        x = left ? edge - box.w : edge
        if (strict && (x < MARGIN || x + box.w > VIEW_W - MARGIN)) return null
        t.infoStyle = left
          ? { right: pct((img.left + w - edge) / w), bottom: '90%' }
          : { left: pct((edge - img.left) / w), bottom: '90%' }
      }
    }
    top = Math.min(top, y)
    bottom = Math.max(bottom, y + box.h)
    t.boxRect = { x, y, w: box.w, h: box.h }
    taken.push(t.boxRect)
  }
  top = Math.min(top, hy - holo.up)
  return { tiles, lift: pedTop - hy - holo.down, top, bottom, holoTop: hy - holo.up, art: taken.slice(0, tiles.length) }
}

// Largest tiles that fit the frame. The ring always spreads the side tiles to the stage edges,
// so a wide frame gets a wide ring (hologram between the back tiles) and a tall frame gets
// bigger tiles with the hologram lifted above them.
// The tiles come first: take the largest tiles that fit with some hologram size, and for those
// tiles the largest hologram; a hologram whose disc may pass behind the back tiles (tight) is the
// last resort for each size. Tiles smaller than T_MIN_OK step the scene's text down instead
// (TEXT_STEPS, a short frame crowded with info boxes).
// If nothing fits that way, take the largest tiles that do fit, else the layout that overflows least.
const T_MIN_OK = 190
// Largest tile width as a share of the node ring's radius: the tiles are the stars of the scene,
// so they get as big as possible while neighbours stay apart and the flow lines keep a stretch
const TILE_SPREAD = 0.7
const TEXT_STEPS = [1, 0.9, 0.8]
function solveLayout(nodes, viewH, u, compact, aspect) {
  const budget = viewH - 2 * MARGIN
  const ringFor = T => (VIEW_W / 2 - MARGIN - 0.5 * T * S_SIDE) / (Math.cos(RAD(18)) * S_SIDE) / NODE_K
  let fit = null
  let small = null
  let best = null
  search:
  for (const textK of TEXT_STEPS) {
    tiles:
    for (let T = 340; T >= 120; T -= 4) {
      const ringR = ringFor(T)
      if (T > TILE_SPREAD * ringR * NODE_K) continue
      for (const holoK of HOLO_KS) for (const tight of [false, true]) {
        const lay = placeAll(nodes, makeGeo(0, ringR), T, u * textK, holoShape(aspect, holoK, tight), true, compact)
        if (!lay) continue
        const cand = { T, ringR, holoK, textK, lay, over: lay.bottom - lay.top - budget }
        if (cand.over <= 0) {
          if (T >= T_MIN_OK) { fit = cand; break search }
          if (!small || T > small.T) small = cand
          break tiles                            // tiles too small at this text size
        }
        if (!best || cand.over < best.over) best = cand
      }
    }
  }
  fit = fit || small || best
  if (!fit) {
    const holoK = HOLO_KS[HOLO_KS.length - 1]
    const textK = TEXT_STEPS[TEXT_STEPS.length - 1]
    fit = { T: 120, ringR: ringFor(120), holoK, textK,
      lay: placeAll(nodes, makeGeo(0, ringFor(120)), 120, u * textK, holoShape(aspect, holoK), false, compact) }
  }
  const { T, ringR, holoK, textK, lay } = fit
  // Spare height in tall frames goes into a longer beam, so the hologram rises instead of
  // leaving empty bands above and below the scene
  const extra = Math.min(Math.max(0, budget - (lay.bottom - lay.top)) * 0.6, 220)
  const top = Math.min(lay.top, lay.holoTop - extra)
  const cy = MARGIN - top + Math.max(0, budget - (lay.bottom - top)) / 2
  return { T, ringR, holoK, textK, cy, lift: lay.lift + extra, tiles: lay.tiles, art: lay.art }
}

function buildTicks(geo, count, r1, r2) {
  const half = (Math.PI / count) * 0.42
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 2 * Math.PI
    const points = [[r1, a - half], [r2, a - half], [r2, a + half], [r1, a + half]]
      .map(([r, t]) => { const p = geo.onCircle(r, t); return `${p.x.toFixed(1)},${p.y.toFixed(1)}` })
      .join(' ')
    // 0 = far side, 1 = near side — near ticks are lit brighter and whiter
    const near = (1 + Math.sin(a)) / 2
    const g = Math.round(150 + 85 * near)
    const rC = Math.round(90 * near * near)
    return { points, fill: `rgba(${rC},${g},255,${(0.25 + 0.6 * near).toFixed(2)})` }
  })
}

function buildSpokes(geo, count, r1, r2) {
  return Array.from({ length: count }, (_, i) => {
    const a = (i / count) * 2 * Math.PI
    const p1 = geo.onCircle(r1, a)
    const p2 = geo.onCircle(r2, a)
    const near = (1 + Math.sin(a)) / 2
    return {
      x1: p1.x.toFixed(1), y1: p1.y.toFixed(1), x2: p2.x.toFixed(1), y2: p2.y.toFixed(1),
      o: (0.05 + 0.17 * near).toFixed(2)
    }
  })
}

// Corners of a rotated rect (centre x, y · half sizes hw, hh · angle a in radians)
function boxCorners({ x, y, hw, hh, a = 0 }) {
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([dx, dy]) => [x + dx * c - dy * s, y + dx * s + dy * c])
}

// Convex hull of [x, y] points (monotone chain), counter-clockwise
function hull(points) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const chain = list => list.reduce((h, q) => {
    while (h.length >= 2 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop()
    h.push(q)
    return h
  }, [])
  const lower = chain(sorted)
  const upper = chain([...sorted].reverse())
  return [...lower.slice(0, -1), ...upper.slice(0, -1)]
}

// Do convex polygons P and Q (lists of [x, y]) overlap? Separating-axis test on every edge.
function polysHit(P, Q) {
  for (const poly of [P, Q]) {
    for (let i = 0; i < poly.length; i++) {
      const [x1, y1] = poly[i]
      const [x2, y2] = poly[(i + 1) % poly.length]
      const nx = y2 - y1
      const ny = x1 - x2
      const proj = pts => pts.map(([x, y]) => x * nx + y * ny)
      const a = proj(P)
      const b = proj(Q)
      if (Math.max(...a) <= Math.min(...b) || Math.max(...b) <= Math.min(...a)) return false
    }
  }
  return true
}

// Flow labels sit halfway along their line's visible stretch. They must leave the other lines'
// lit areas (glow, the light on the floor and the light wall above them), the hub, the tiles, the
// info boxes and each other clear — so a value never hides where a line runs. A label written
// along its line sits on that line's own light; one standing beside a steep line keeps clear of it
// too. Where the first spot is taken they slide toward the tile or the hub, move to the other side
// of the line, or step further out from it. A line takes the first clear spot, else the least
// crowded. obstacles are convex polygons; each label brings its own footprint (poly).
const LABEL_SLIDE = [0.5, 0.36, 0.64, 0.24, 0.76, 0.86]
function placeLabels(flows, obstacles) {
  const taken = [...obstacles]
  return flows.map((f, fi) => {
    const lit = flows.filter((_, gi) => gi !== fi || !f.labelOnLine).map(g => g.lit)
    let pick = null
    let fewest = Infinity
    search:
    for (const out of [1, 2, 3.5, 5]) for (const at of LABEL_SLIDE) for (const flip of [false, true]) {
      const labels = f.labelsAt(at, flip, out)
      const hits = labels.reduce((c, l) => c + [...taken, ...lit].filter(o => polysHit(l.poly, o)).length, 0)
      if (hits < fewest) {
        fewest = hits
        pick = labels
      }
      if (!hits) break search
    }
    taken.push(...pick.map(l => l.poly))
    return pick.map(({ poly, ...l }) => ({ ...l, clear: fewest === 0 }))      // clear: nothing under it
  })
}

// Glowing light line between a node and the hub, drawn in the direction energy flows.
// Its value labels run along the line, on the stretch that is not hidden under the tile.
function buildFlow(geo, tile, viewH, u, maxKw) {
  const { n, w } = tile
  const a = RAD(n.angle)
  const node = geo.onCircle(geo.nodeR, a)
  const port = geo.onCircle(geo.pedR * 1.1, a)      // lines run right up to the hub
  // Net power on the line decides which way it runs and how fast its packets move
  const net = n.flowLabels.reduce((sum, [, kw, d]) => sum + (d === 'in' ? kw : -kw), 0)
  const dir = net >= 0 ? 'in' : 'out'
  const flowKw = Math.abs(net)
  const [src, dst] = dir === 'in' ? [node, port] : [port, node]
  const lerp = (p, q, k) => ({ x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k })

  // Where the line comes out from under the tile: its platform (a diamond around the anchor)
  // or the artwork standing on it (a column above the anchor)
  const imgTop = node.y - n.fit.ay * w
  const hidden = q => Math.abs(q.x - node.x) / (0.48 * w) + Math.abs(q.y - node.y) / (0.27 * w) < 1 ||
    (Math.abs(q.x - node.x) < 0.22 * w && q.y > imgTop + 0.15 * w && q.y < node.y)
  let k = 0
  while (k < 0.95 && hidden(lerp(node, port, k))) k += 0.02
  const start = lerp(node, port, k)

  let deg = (Math.atan2(port.y - node.y, port.x - node.x) * 180) / Math.PI
  if (deg > 90) deg -= 180
  if (deg < -90) deg += 180
  // A label is one line — name, value, unit — sized for a typical reading (LABEL_VALUE_CHARS), so
  // it doesn't shift as the numbers change. Sizes in design px.
  const textW = name => (name.length * 0.78 * 0.68 + 0.4 + LABEL_VALUE_CHARS * 1.3 * 0.6 + 2.2 * 0.8 * 0.62) * LABEL_PX +
    (n.sim ? SIM_TAG_PX : 0)
  const textH = LABEL_PX * 1.3 * 1.2
  // A line hidden almost entirely behind its own tile (the front one) gets no label: there is no
  // line to label, and its info box has the value.
  const shown = Math.hypot(port.x - start.x, port.y - start.y) > LABEL_PX * 2 * u
  // Written along the line: the text stands in the upright plane through the line (where its light
  // wall stands), so it follows the line's slope, is a little shorter where the line runs into depth,
  // and its letters stay upright. Read left to right. A steep line (one pointing at the viewer)
  // can't carry text along it: its label stands upright beside it instead.
  const run = Math.hypot(port.x - start.x, port.y - start.y) || 1
  let textDir = { x: (port.x - start.x) / run, y: (port.y - start.y) / run }
  if (textDir.x < 0) textDir = { x: -textDir.x, y: -textDir.y }
  const onLine = textDir.x > 0.5
  const depth = Math.sqrt(Math.sqrt(Math.cos(a) ** 2 + (Math.sin(a) * SIN_T) ** 2))   // softened foreshortening
  const up = { x: Math.sin(RAD(deg)), y: -Math.cos(RAD(deg)) }   // normal to the line, upward
  // Labels at fraction `at` of the visible stretch (0 = tile edge, 1 = hub), `out` gaps from the
  // line; the first above it (flipped: below), a second on the other side. poly is the label's
  // footprint for placeLabels.
  const labelsAt = (at, flip = false, out = 1) => {
    const mid = lerp(start, port, at)
    const s = node.s + (port.s - node.s) * (k + (1 - k) * at)     // perspective scale at that spot
    return (shown ? n.flowLabels : []).map(([name, kw], i) => {
      const below = (i === 0) === flip
      const w = textW(name)
      const gapPx = LABEL_GAP_PX * out
      const label = { key: `${n.key}-${i}`, name, ...power(kw), sim: n.sim }
      if (onLine) {
        const X = { x: textDir.x * depth * s, y: textDir.y * depth * s }
        const y0 = below ? gapPx : -gapPx - textH
        const corner = (lx, ly) => [mid.x + lx * X.x * u, mid.y + (lx * X.y + ly * s) * u]
        return {
          ...label,
          poly: [corner(-w / 2, y0), corner(w / 2, y0), corner(w / 2, y0 + textH), corner(-w / 2, y0 + textH)],
          style: {
            left: pct(mid.x / VIEW_W),
            top: pct(mid.y / viewH),
            transform: `matrix(${[X.x, X.y, 0, s].map(v => v.toFixed(4)).join(', ')}, 0, 0) ` +
              `translate(-50%, ${below ? `calc(${gapPx}px * var(--tk, 1))` : `calc(-100% - ${gapPx}px * var(--tk, 1))`})`,
            '--lc': n.color
          }
        }
      }
      const side = below ? -1 : 1
      const hw = (w / 2) * u
      const hh = (textH / 2) * u
      // the block's reach along the normal, so its edge (not its centre) keeps the gap
      const reach = hw * Math.abs(up.x) + hh * Math.abs(up.y)
      const x = mid.x + up.x * side * (gapPx * u + reach)
      const y = mid.y + up.y * side * (gapPx * u + reach)
      return {
        ...label,
        poly: boxCorners({ x, y, hw, hh }),
        style: { left: pct(x / VIEW_W), top: pct(y / viewH), transform: 'translate(-50%, -50%)', '--lc': n.color }
      }
    })
  }

  const len = Math.hypot(dst.x - src.x, dst.y - src.y)
  const xy = p => ({ x: +p.x.toFixed(1), y: +p.y.toFixed(1) })
  const pts = list => list.map(p => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ')

  // Floor light: a band of constant world width, so it narrows with distance like the floor
  const hw = (geo.ringR * FLOW_SPILL) / 2
  const edge = (r, k) => geo.project(r * Math.cos(a) - Math.sin(a) * k, r * Math.sin(a) + Math.cos(a) * k)
  const rPort = geo.pedR * 1.1
  const spill = pts([edge(geo.nodeR, hw), edge(rPort, hw), edge(rPort, -hw), edge(geo.nodeR, -hw)])

  // Light wall: a unit square mapped onto the line (x: node → port, y: -1 at the top of the wall).
  // A line pointing at the viewer would show it edge-on, so it gets none.
  const top = geo.onCircle(geo.nodeR, a, geo.ringR * FLOW_WALL)
  const dx = port.x - node.x
  const dy = port.y - node.y
  const wall = Math.abs(dx) > 0.3 * Math.hypot(dx, dy)
    ? `matrix(${[dx, dy, node.x - top.x, node.y - top.y, node.x, node.y].map(v => v.toFixed(2)).join(' ')})`
    : null
  const stripeN = Math.max(2, Math.round(len / 9))

  // Everything that lights up around the line, for placeLabels: its glow, the light on the floor
  // and the lower part of the light wall (the top fades out)
  const along = { x: (port.x - node.x) / (Math.hypot(dx, dy) || 1), y: (port.y - node.y) / (Math.hypot(dx, dy) || 1) }
  const glow = [[-along.y * 9, along.x * 9], [along.y * 9, -along.x * 9]]
  const litPoints = [
    ...[node, port].flatMap(q => glow.map(([gx, gy]) => [q.x + gx, q.y + gy])),
    ...[edge(geo.nodeR, hw), edge(rPort, hw), edge(rPort, -hw), edge(geo.nodeR, -hw)].map(q => [q.x, q.y]),
    ...(wall ? [node, port].map(q => [q.x + 0.6 * (top.x - node.x), q.y + 0.6 * (top.y - node.y)]) : [])
  ]

  // Packets: streak along +x with its head at the origin, carried along the line by animateMotion
  const L = Math.min(STREAK_MAX, 0.4 * len)
  const streak = (w, nose) => `${(-L).toFixed(1)},0 ${(-0.12 * L).toFixed(1)},${-w} 0,${-0.75 * w} ${nose},0 0,${0.75 * w} ${(-0.12 * L).toFixed(1)},${w}`
  const speed = SPEED_MIN + (SPEED_MAX - SPEED_MIN) * Math.sqrt(Math.min(flowKw / maxKw, 1))
  const durS = len / speed

  return {
    key: n.key,
    d: `M${fmt(src)}L${fmt(dst)}`,
    node: xy(node),
    port: xy(port),
    spill,
    wall,
    // vertical light stripes across the wall, about every 9 stage units
    stripes: Array.from({ length: stripeN }, (_, i) => `M${((i + 0.5) / stripeN).toFixed(4)} 0V-1`).join(''),
    // the wall's sweep follows the packets: node → port for inflows, port → node for outflows
    wallSweep: dir === 'in' ? '0 0;1.2 0' : '1.2 0;0 0',
    streak: { core: streak(2.8, 3), glow: streak(8, 7) },
    dur: `${durS.toFixed(2)}s`,
    begins: flowKw > 0 ? ['0s', `${(-durS / 2).toFixed(2)}s`] : [],
    labelsAt,
    labelOnLine: onLine,
    lit: hull(litPoints)            // kept clear of labels
  }
}

// The light column from the pedestal (y0) up into the hologram (y1), `w` either side of its
// axis: thin shafts of light at fixed places across it, each shooting up on its own beat
function buildColumn(y0, y1, w) {
  const shafts = [[-0.55, 1.6, 2.9, 0], [-0.2, 2.4, 2.3, 1.1], [0.12, 1.4, 3.1, 0.5], [0.42, 2, 2.6, 1.7], [0.7, 1.2, 3.4, 2.4]]
    .map(([at, sw, dur, delay]) => ({ x: CX + at * w, w: sw, dur: `${dur}s`, delay: `${delay}s` }))
  return { x: CX, y0, y1, w, shafts }
}

function buildScene(viewH, u, compact, live, aspect = LOGO_ASPECT) {
  const now = readings(live)
  const nodes = NODES.map(n => ({ ...n, ...now[n.key] }))
  const { T, ringR, holoK, textK, cy, lift, tiles } = solveLayout(nodes, viewH, u, compact, aspect)
  const geo = makeGeo(cy, ringR)
  // Flow lines, then their labels placed clear of each other, the info boxes and the tiles
  // (the layout was solved with the floor centre at y = 0, so its rects move down by cy)
  const net = n => Math.abs(n.flowLabels.reduce((sum, [, kw, d]) => sum + (d === 'in' ? kw : -kw), 0))
  const maxKw = Math.max(1, ...nodes.map(net))
  const flows = tiles.map(t => buildFlow(geo, t, viewH, u * textK, maxKw))
  // Labels keep off each tile: its diamond platform (out to the front corner, where its name is
  // lettered along the edge) and the artwork standing on it; and off the info boxes
  const footprint = ({ n, img, w }) => [
    [[0.08, n.fit.ay], [0.5, n.fit.ay - 0.24], [0.92, n.fit.ay], [0.5, n.fit.ay + 0.25]],      // platform
    [[0.22, 0.14], [0.78, 0.14], [0.78, n.fit.ay - 0.1], [0.22, n.fit.ay - 0.1]]                 // artwork
  ].map(poly => poly.map(([fx, fy]) => [img.left + fx * w, img.top + fy * w + cy]))
  const boxPoly = r => [[r.x, r.y + cy], [r.x + r.w, r.y + cy], [r.x + r.w, r.y + r.h + cy], [r.x, r.y + r.h + cy]]
  // every line's lit area, and the hub's outline (a cylinder: far rim on top, near rim at the floor)
  const hub = Array.from({ length: 24 }, (_, i) => {
    const t = (i / 24) * 2 * Math.PI
    const q = geo.onCircle(geo.pedR * 1.12, t, Math.sin(t) >= 0 ? 0 : PED_H)
    return [q.x, q.y]
  })
  // (the lines' own lit areas are added per line by placeLabels)
  const obstacles = [...tiles.flatMap(footprint), ...tiles.map(t => t.boxRect).filter(Boolean).map(boxPoly), hub]
  const labels = placeLabels(flows, obstacles)
  const { pedR, nodeR, circlePath } = geo
  const top = geo.project(0, 0, PED_H)
  const shape = holoShape(aspect)
  // disc centre; the beam rises into the disc, the cone above it lights the logo
  const holo = { ...shape, x: CX, y: top.y - lift - shape.down * holoK, k: holoK }
  const beamBottom = pedR * 0.6 * top.s
  const beamTop = holo.y
  const beamHalf = shape.rings.hub.rx * 0.55 * holoK
  const rnd = seeded(11)
  return Object.freeze({
    textK,                                // text size the layout settled on (1 = as asked)
    floorPool: circlePath(ringR * 1.38),
    spokes: buildSpokes(geo, 48, pedR * 1.9, ringR * 0.96),
    guides: [circlePath(ringR * 0.45), circlePath(ringR * 0.62)],
    ripple: { from: circlePath(pedR * 1.3, 0, 96), to: circlePath(ringR * 0.95, 0, 96) },
    outerRing: circlePath(ringR * 1.3),
    flowRing: circlePath(ringR * 0.8),
    rimInner: circlePath(ringR * 0.985),
    rimOuter: circlePath(ringR * 1.15),
    scanRing: circlePath(ringR * 1.06),
    ticks: buildTicks(geo, 120, ringR, ringR * 1.12),
    // Diamond matching the tile platform (corners ±0.56w across, -0.3w / +0.34w deep),
    // nudged down so the blurred light pools on the floor around the base
    baseLights: tiles.map(({ n, w }, i) => {
      const p = geo.onCircle(nodeR, RAD(n.angle))
      const y0 = p.y + 0.06 * w
      return {
        key: n.key,
        color: BASE_GLOW,
        points: [[p.x - 0.56 * w, y0], [p.x, y0 - 0.3 * w], [p.x + 0.56 * w, y0], [p.x, y0 + 0.34 * w]]
          .map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' '),
        delay: `${-i * 0.6}s`
      }
    }),
    flows: flows.map(({ labelsAt, lit, ...f }, i) => ({ ...f, labels: labels[i] })),
    column: buildColumn(top.y - 4, holo.y + shape.rings.hub.ry * 0.2 * holoK,
      Math.max(14, Math.min(beamBottom, beamHalf) * 0.9)),
    beamRing: {
      from: circlePath(pedR * 0.62, PED_H + 2, 72),
      to: circlePath(pedR * 0.4, geo.heightAt(holo.y + shape.rings.hub.ry * holoK), 72)
    },
    motes: Array.from({ length: 30 }, () => ({
      x: (40 + rnd() * 920).toFixed(0),
      y: (70 + rnd() * (viewH - 160)).toFixed(0),
      r: (0.8 + rnd() * 1.6).toFixed(1),
      dur: `${(5 + rnd() * 5).toFixed(1)}s`,
      delay: `-${(rnd() * 10).toFixed(1)}s`
    })),
    pedestal: {
      pool: circlePath(pedR * 1.9),
      ripple: circlePath(pedR * 1.5),
      wall: geo.wallPath(pedR, PED_H),
      top: circlePath(pedR, PED_H),
      emitter: circlePath(pedR * 0.68, PED_H),
      core: circlePath(pedR * 0.36, PED_H)
    },
    beam: `${CX - beamBottom},${top.y} ${CX + beamBottom},${top.y} ${CX + beamHalf},${beamTop} ${CX - beamHalf},${beamTop}`,
    particles: [-40, -20, 0, 18, 36].map((dx, i) => ({ x: CX + dx, y: top.y - 4, delay: `${i * 0.55}s` })),
    holo,
    nodes: tiles.map(({ n, infoStyle }, i) => {
      const p = geo.onCircle(nodeR, RAD(n.angle))
      return {
        ...n,
        floatDelay: `${-i * 0.9}s`,
        style: {
          left: pct(p.x / VIEW_W),
          top: pct(p.y / viewH),
          width: pct((T * n.fit.scale * p.s) / VIEW_W),
          transform: `translate(-50%, -${n.fit.ay * 100}%)`,
          zIndex: Math.round(p.y),
          '--glow': `${BASE_GLOW}aa`    // base glow colour at ~67% alpha
        },
        infoStyle
      }
    })
  })
}

const viewHFor = aspect => Math.round(VIEW_W / clamp(aspect, ASPECT_MIN, ASPECT_MAX))
// The scene's text keeps its design size on stages at least this wide (the desktop canvas,
// 1600–1920 design px wide) and shrinks with narrower ones (tablets, phones) down to TEXT_MIN.
// A compact scene has no info boxes, so its flow labels can stay larger.
const FULL_TEXT_STAGE_PX = 950
const TEXT_MIN = 0.55
const TEXT_MIN_COMPACT = 0.7

export default {
  name: 'CentralVisualization3D',
  mixins: [usesFeeds('live', 'overview')],
  // compact: phones and short screens (DashboardLayout) — node details move into a list
  inject: { screen: { default: () => ({ compact: false }) } },
  data() {
    const viewH = viewHFor(DEFAULT_ASPECT)
    const u = VIEW_W / FULL_TEXT_STAGE_PX
    return {
      logo: config.logo,
      logoMissing: false,
      logoAspect: LOGO_ASPECT,
      viewW: VIEW_W,
      viewH,
      u,                // stage units per (text-scaled) design px
      textK: 1,         // scale for the scene's text, see fitScene
      scene: buildScene(viewH, u, this.screen.compact, null, LOGO_ASPECT),
      // SMIL animations ignore CSS, so reduced motion drops them from the DOM instead
      motion: !window.matchMedia('(prefers-reduced-motion: reduce)').matches,
      resizeObserver: null,
      resizeFrame: 0
    }
  },
  computed: {
    // Fill the scene; letterbox only when its shape is outside ASPECT_MIN..ASPECT_MAX
    stageStyle() {
      return {
        width: `min(100cqw, calc(100cqh * ${VIEW_W / this.viewH}))`,
        aspectRatio: `${VIEW_W} / ${this.viewH}`,
        '--tk': this.textK * this.scene.textK
      }
    },
    compact() {
      return this.screen.compact
    },
    // Cone of light from the disc's hub ring up to the logo's lower edge, and the streaks in it
    cone() {
      const h = this.scene.holo
      const b = h.rings.hub.rx * 0.9
      const t = h.lw * 0.46
      const y = h.logoBottom
      return {
        points: `${-b},0 ${b},0 ${t},${y} ${-t},${y}`,
        streaks: [-0.62, -0.3, 0.05, 0.34, 0.66].map((f, i) => ({
          x: +(f * b).toFixed(1),
          delay: `${-i * 0.7}s`,
          dur: `${2.6 + (i % 3) * 0.5}s`
        }))
      }
    },
    // Hologram rings in the hologram's local units: rx / ry, and for orbits the path a satellite
    // rides (clockwise from the right; `back` runs the other way)
    ring() {
      return Object.fromEntries(Object.entries(this.scene.holo.rings).map(([name, { rx, ry }]) => [name, {
        rx: +rx.toFixed(1),
        ry: +ry.toFixed(1),
        path: `M${rx} 0A${rx} ${ry} 0 1 1 ${-rx} 0A${rx} ${ry} 0 1 1 ${rx} 0`,
        back: `M${rx} 0A${rx} ${ry} 0 1 0 ${-rx} 0A${rx} ${ry} 0 1 0 ${rx} 0`
      }]))
    },
    // Key figures under the scene, from the overview. Lines are [label, value, simulated];
    // simulated money (EV charging, until the backend measures it) stays out of the month's total
    // and its comparison with last month.
    kpis() {
      const o = this.overview
      const dash = '–'
      const r = o && o.revenue
      const sim = path => isSimulated(o, path)
      const monthTotal = r ? r.month.solar + (sim('revenue.month.ev') ? 0 : r.month.ev || 0) : 0
      const prev = r && r.previousMonthToDate
      const change = prev > 0 ? ((monthTotal - prev) / prev) * 100 : null
      const co2 = kg => (kg >= 1000 ? `${(kg / 1000).toFixed(2)} t` : `${Math.round(kg)} kg`)
      return [
        { key: 'today', title: 'Revenue today', lines: [
          ['Solar', r ? money(r.today.solar) : dash],
          ['EV charging', r ? money(r.today.ev) : dash, sim('revenue.today.ev')]
        ] },
        { key: 'month', title: 'Revenue this month', lines: [
          ['Total', r ? money(monthTotal) : dash],
          // nothing to compare in the first minutes of a month
          ['vs last month', change !== null ? percent(change, 1) : prev === 0 ? 'month just started' : dash]
        ] },
        { key: 'carbon', title: 'Carbon reduction', lines: [
          ['Today', o ? `${co2(o.carbon.todayKg)} CO₂` : dash],
          ['Total', o ? `${o.carbon.totalTon.toLocaleString('en-US', { maximumFractionDigits: 1 })} t CO₂` : dash]
        ] },
        { key: 'ev', title: 'EV charging', sim: sim('ev'), lines: [
          ['Sessions today', o ? String(o.ev.sessionsToday) : dash],
          ['Chargers in use', o ? `${o.ev.chargersInUse} / ${o.ev.chargersTotal}` : dash]
        ] }
      ]
    }
  },
  watch: {
    compact() {
      this.$nextTick(() => this.fitScene(true))
    },
    // new readings: same layout, new numbers and flow speeds
    live() {
      this.scene = buildScene(this.viewH, this.u, this.compact, this.live, this.logoAspect)
    }
  },
  mounted() {
    this.resizeObserver = new ResizeObserver(() => {
      cancelAnimationFrame(this.resizeFrame)
      this.resizeFrame = requestAnimationFrame(this.fitScene)
    })
    this.resizeObserver.observe(this.$refs.scene)
    this.fitScene(true)
    // the hologram is laid out for the logo's real shape once the file has loaded
    const img = new Image()
    img.onload = () => {
      const aspect = img.naturalWidth / img.naturalHeight
      if (Math.abs(aspect / this.logoAspect - 1) > 0.01) {
        this.logoAspect = aspect
        this.fitScene(true)
      }
    }
    img.onerror = () => { this.logoMissing = true }
    img.src = this.logo
  },
  beforeUnmount() {
    if (this.resizeObserver) this.resizeObserver.disconnect()
    cancelAnimationFrame(this.resizeFrame)
  },
  methods: {
    fmtPower(kw) {
      return power(kw)
    },
    // Re-solve the layout for the frame's current shape and size
    fitScene(force = false) {
      const el = this.$refs.scene
      if (!el || !el.clientWidth || !el.clientHeight) return
      const aspect = el.clientWidth / el.clientHeight
      const viewH = viewHFor(aspect)
      // stage width in layout px (narrower than the scene only when letterboxed)
      const stagePx = Math.min(el.clientWidth, el.clientHeight * clamp(aspect, ASPECT_MIN, ASPECT_MAX))
      const textK = clamp(stagePx / FULL_TEXT_STAGE_PX, this.compact ? TEXT_MIN_COMPACT : TEXT_MIN, 1)
      const u = (VIEW_W / stagePx) * textK
      if (!force && Math.abs(viewH - this.viewH) < 2 && Math.abs(u / this.u - 1) < 0.02) return
      this.viewH = viewH
      this.u = u
      this.textK = textK
      this.scene = buildScene(viewH, u, this.compact, this.live, this.logoAspect)
    }
  }
}
</script>

<style scoped>
/* ── Root ── */
.central-visualization {
  position: relative;
  width: 100%;
  height: 100%;
  background: linear-gradient(135deg, rgba(0,10,28,0.98) 0%, rgba(0,28,60,0.95) 50%, rgba(0,8,24,0.98) 100%);
  border: 2px solid rgba(0,180,255,0.45);
  border-radius: 8px;
  overflow: hidden;
  box-shadow: 0 0 32px rgba(0,170,255,0.3), inset 0 0 50px rgba(0,60,160,0.1);
  min-height: 0;
  display: flex;
  flex-direction: column;
}
.bg-grid {
  position: absolute;
  inset: 0;
  background-image:
    linear-gradient(rgba(0,180,255,0.045) 1px, transparent 1px),
    linear-gradient(90deg, rgba(0,180,255,0.045) 1px, transparent 1px);
  background-size: 26px 26px;
  pointer-events: none;
}
/* ── Wrapper ── */
.cv-wrapper {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 5px;
  position: relative;
  z-index: 1;
  /* the stat boxes rearrange by the scene's width */
  container: cv / inline-size;
}

/* ── Scene: the stage keeps the SVG aspect ratio and is centred (contain) ── */
.scene {
  flex: 1;
  min-height: 0;
  position: relative;
  container-type: size;
}
.stage {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  container-type: inline-size;
}
.floor-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  pointer-events: none;
}

/* ── Hologram & floor animations ── */
/* Hologram rings: dashes run around each ellipse (pathLength 360; the hub ring 100) */
.halo-a { animation: halo-dash 14s linear infinite; }
.halo-b { animation: halo-dash 9s linear infinite reverse; }
.halo-slow { animation: halo-dash 40s linear infinite; }
.halo-rev { animation: halo-dash 18s linear infinite reverse; }
.halo-hub { animation: halo-hub 10s linear infinite; }
/* the logo hovers gently above the disc */
.logo-float { animation: logo-float 5s ease-in-out infinite; }
@keyframes logo-float {
  50% { transform: translateY(-4px); }
}
/* light streaks rising through the cone */
.cone-streak {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  opacity: 0;
  animation: cone-streak 3s ease-in infinite;
}
@keyframes cone-streak {
  0%   { transform: scaleY(0.1); opacity: 0; }
  30%  { opacity: 0.9; }
  100% { transform: scaleY(1); opacity: 0; }
}
@keyframes halo-dash {
  to { stroke-dashoffset: -360; }
}
@keyframes halo-hub {
  to { stroke-dashoffset: -100; }
}
.flow-dash { animation: cv-flow 40s linear infinite; }
@keyframes cv-flow {
  to { stroke-dashoffset: -100; }
}
/* Hub end of each flow line flickers like a live contact */
.port-glow { animation: cv-port 3s ease-in-out infinite; }
@keyframes cv-port {
  50% { opacity: 0.55; }
}
/* Base light breathes gently */
.base-light {
  opacity: 0.75;
  animation: cv-base 3.2s ease-in-out infinite;
}
@keyframes cv-base {
  50% { opacity: 0.45; }
}
/* Two comets on the ring: dash period 50 on pathLength 100 */
.scan { animation: cv-stream 7s linear infinite; }
@keyframes cv-stream {
  to { stroke-dashoffset: -50; }
}
.mote {
  opacity: 0;
  animation: cv-mote 7s linear infinite;
}
@keyframes cv-mote {
  0%   { transform: translateY(0); opacity: 0; }
  20%  { opacity: 0.85; }
  100% { transform: translateY(-90px); opacity: 0; }
}
/* the light column breathes; its shafts shoot up and fade */
.beam-core { animation: cv-breathe-beam 3.2s ease-in-out infinite; }
@keyframes cv-breathe-beam {
  50% { opacity: 0.6; }
}
.beam-shaft {
  transform-box: fill-box;
  transform-origin: 50% 100%;
  opacity: 0;
  animation: cv-shaft 2.8s ease-out infinite;
}
@keyframes cv-shaft {
  0%   { transform: scaleY(0.05); opacity: 0; }
  25%  { opacity: 0.85; }
  100% { transform: scaleY(1); opacity: 0; }
}
.particle {
  opacity: 0;
  animation: cv-rise 2.8s ease-out infinite;
}
@keyframes cv-rise {
  0%   { transform: translateY(0); opacity: 0; }
  20%  { opacity: 0.9; }
  100% { transform: translateY(-80px); opacity: 0; }
}
@media (prefers-reduced-motion: reduce) {
  .halo-a, .halo-b, .halo-slow, .halo-rev, .halo-hub, .logo-float, .cone-streak, .flow-dash, .particle,
  .port-glow, .base-light, .scan, .mote, .node-img, .node-info, .beam-core { animation: none; }
  .beam-shaft { animation: none; opacity: 0.35; }
}

/* ── Nodes — each tile's platform centre sits on the ring (transform set per node) ── */
.node {
  position: absolute;
  aspect-ratio: 1 / 1;
}
.node-img {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  /* the tile's own platform edges glow in the node colour */
  filter: drop-shadow(0 6px 10px var(--glow, rgba(0,200,255,0.5)));
  transition: filter 0.3s;
  animation: cv-float 4.5s ease-in-out infinite;
}
/* Tiles hover gently above their base light */
@keyframes cv-float {
  50% { transform: translateY(-3%); }
}
.node:hover .node-img {
  filter: drop-shadow(0 6px 18px var(--glow, rgba(0,220,255,0.8)));
}

/* ── Node info ── */
.node-info {
  position: absolute;
  z-index: 1;
  background: rgba(0,8,30,0.92);
  border: 1px solid rgba(0,170,255,0.55);
  border-radius: 5px;
  padding: calc(7px * var(--tk, 1)) calc(12px * var(--tk, 1));
  box-shadow: 0 0 14px rgba(0,140,255,0.4), inset 0 0 12px rgba(0,60,160,0.2);
  white-space: nowrap;
  pointer-events: none;
  animation: cv-breathe 3.2s ease-in-out infinite;
}
@keyframes cv-breathe {
  50% {
    border-color: rgba(80,220,255,0.95);
    box-shadow: 0 0 22px rgba(0,190,255,0.65), inset 0 0 14px rgba(0,90,200,0.3);
  }
}
/* Box position is solved per layout (solveLayout → infoStyle) */
.nname {
  font-size: calc(22px * var(--tk, 1));
  font-weight: 800;
  text-shadow: 0 0 8px currentColor;
  margin-bottom: 3px;
  line-height: 1.2;
}
.nname::before {
  content: '► ';
  font-size: 0.75em;
  opacity: 0.9;
}
.nstat {
  font-size: calc(16px * var(--tk, 1));
  color: rgba(200,225,255,0.80);
  line-height: 1.45;
}
.nstat span {
  color: #ffffff;
  font-weight: 700;
}
/* Live power on each flow line, written along the line (the scene sets the transform that lays
   it in the line's plane). Lit like the line: the name in its node's colour (--lc, as in the info
   boxes), the value white-hot with the line's blue glow. */
.flow-label {
  position: absolute;
  z-index: 1000;
  transform-origin: 0 0;
  font-size: calc(15px * var(--tk, 1));
  line-height: 1.2;
  white-space: nowrap;
  pointer-events: none;
  color: #bff0ff;
  text-shadow: 0 0 2px rgba(0, 10, 30, 0.95), 0 0 6px rgba(0, 10, 30, 0.85);
}
.fl-name {
  margin-right: 0.45em;
  font-size: 0.78em;
  font-weight: 700;
  letter-spacing: 0.1em;
  text-transform: uppercase;
  color: var(--lc, #8fdcff);
  text-shadow: 0 0 2px rgba(0, 10, 30, 0.95), 0 0 8px var(--lc, #8fdcff);
}
.flow-label b {
  font-size: 1.3em;
  font-weight: 800;
  color: #ffffff;
  text-shadow: 0 0 2px rgba(0, 10, 30, 0.9), 0 0 8px rgba(70, 190, 255, 0.95), 0 0 16px rgba(30, 140, 255, 0.6);
}
.fl-unit {
  margin-left: 0.2em;
  font-size: 0.8em;
  font-weight: 600;
  color: #8fdcff;
}

/* ── Bottom stat boxes ── */
.bstats {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 4px;
  flex-shrink: 0;
}
.sbox {
  background: rgba(0,8,24,0.9);
  border: 1px solid rgba(0,170,255,0.25);
  border-radius: 5px;
  padding: 5px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  overflow: hidden;
}
.shdr {
  display: flex;
  align-items: center;
  gap: 5px;
  font-size: 15px;
  font-weight: 600;
  color: #00d4ff;
  border-bottom: 1px solid rgba(0,180,255,0.15);
  padding-bottom: 3px;
  margin-bottom: 1px;
  white-space: nowrap;
}
.shdr svg {
  flex-shrink: 0;
}
.kpi-icon {
  width: 1.05em;
  height: 1.05em;
  filter: drop-shadow(0 0 3px rgba(0, 212, 255, 0.7));
}
.shdr span {
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sline {
  font-size: 13px;
  color: rgba(200,220,255,0.6);
  line-height: 1.4;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.sline em {
  color: #00ffcc;
  font-style: normal;
  font-weight: 700;
}
.mbtn {
  align-self: flex-end;
  margin-top: auto;
  background: transparent;
  border: none;
  color: #00d4ff;
  font-size: 11px;
  cursor: pointer;
  padding: 1px 3px;
  transition: color 0.2s, transform 0.2s;
}
.mbtn:hover { color: #00ffcc; transform: translateX(2px); }

/* ── Compact (phones, short screens): the card sizes to its content; the scene keeps a
   near-square shape within one screen and the node details sit in a list under it ── */
.central-visualization.compact {
  height: auto;
}
.compact .cv-wrapper {
  flex: none;
}
.compact .scene {
  flex: none;
  height: clamp(240px, 88cqw, calc(100svh - 80px));
}
.node-list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
  gap: 4px;
}
.ncard {
  background: rgba(0,8,30,0.92);
  border: 1px solid rgba(0,170,255,0.45);
  border-radius: 5px;
  padding: 5px 8px;
  box-shadow: inset 0 0 12px rgba(0,60,160,0.2);
}
.ncard .nname {
  font-size: 14px;
  margin-bottom: 2px;
}
.ncard .nstat {
  font-size: 12px;
  line-height: 1.4;
}
/* live power on the node's flow line, coloured like the scene's flow labels */
.nflow b {
  color: #ffffff;
  font-weight: 800;
  text-shadow: 0 0 6px rgba(70, 190, 255, 0.9);
}

/* ── Narrow scene (tablet / phone): smaller text, then two rows, then wrapping titles ── */
@container cv (max-width: 900px) {
  .sbox { padding: 4px 6px; }
  .shdr { font-size: 13px; }
  .sline { font-size: 12px; }
}
@container cv (max-width: 740px) {
  .bstats { grid-template-columns: repeat(2, 1fr); }
}
@container cv (max-width: 420px) {
  .shdr { white-space: normal; line-height: 1.15; }
}
</style>
