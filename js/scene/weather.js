
import * as T from '../../vendor/three.module.js';

// ==========================================
// CONFIGURATION METEOROLOGIQUE
// ==========================================

export const WEATHER_LABELS = {
 sun: 'Temps clair',
 rain: 'Pluie',
 snow: 'Neige'
};

const PERIOD = 20 * 60 * 1000;

// Animéo follows a temperate Northern Hemisphere climate on the local calendar.
const winter = { clear: .48, snow: .22 };
const spring = { clear: .54, snow: 0 };
const summer = { clear: .74, snow: 0 };
const autumn = { clear: .43, snow: 0 };
const weatherByMonth = [
 winter, winter, spring, spring, spring, summer,
 summer, summer, autumn, autumn, autumn, winter
];

const GROUND = .06;
const TOP = 4.8;

// ==========================================
// DETERMINATION DE LA METEO
// ==========================================

function forecastAt(time) {
 const month = new Date(time).getMonth();
 const {clear, snow} = weatherByMonth[month] ?? spring;
 const block = Math.floor(time / PERIOD);

 const value = (
     Math.imul(
         block ^ (block >>> 7),
         1597334677
     ) >>> 0
 ) / 4294967296;

 const kind = value < clear ? 'sun' : snow > 0 && value >= 1 - snow ? 'snow' : 'rain';
 return {kind, snowAllowed: snow > 0};
}

export function weatherAt(time) {
 return forecastAt(time).kind;
}

// ==========================================
// DETECTION DES ZONES ABRITEES
// ==========================================

export function inWeatherShelter(x, z, roofs) {
 return roofs.some(roof =>
     x >= roof.minX - .08 &&
     x <= roof.maxX + .08 &&
     z >= roof.minZ - .08 &&
     z <= roof.maxZ + .08
 );
}

// ==========================================
// SYSTEME DE PARTICULES METEOROLOGIQUES
// ==========================================

class Precipitation {
 constructor(kind, size) {
  this.rain = kind === 'rain';
  this.size = size;

  this.particles = Array.from(
      {length: size},
      () => ({
       x: 0,
       y: -1,
       z: 0,
       speed: 0,
       phase: 0
      })
  );

  this.positions = new Float32Array(
      size * (this.rain ? 6 : 3)
  );

  const geometry = new T.BufferGeometry();

  // Création du buffer dynamique des particules.

  this.attribute = new T.BufferAttribute(
      this.positions,
      3
  );

  // Typage explicite pour WebStorm.

  this.attribute.setUsage(
      /** @type {Parameters<typeof this.attribute.setUsage>[0]} */
      (T.DynamicDrawUsage)
  );

  geometry.setAttribute(
      'position',
      this.attribute
  );

  // Matériau de la pluie ou de la neige.

  const material = this.rain
      ? new T.LineBasicMaterial({
       color: '#d2e8f8',
       transparent: true,
       opacity: 0,
       depthWrite: false
      })
      : new T.ShaderMaterial({
       uniforms: {
        strength: {
         value: 0
        }
       },

       transparent: true,
       depthWrite: false,

       vertexShader: `
                    void main() {
                        vec4 point = modelViewMatrix *
                            vec4(position, 1.0);

                        gl_Position =
                            projectionMatrix * point;

                        gl_PointSize = clamp(
                            23.0 / -point.z,
                            2.0,
                            5.0
                        );
                    }
                `,

       fragmentShader: `
                    uniform float strength;

                    void main() {
                        float fade = 1.0 - smoothstep(
                            0.16,
                            0.5,
                            length(
                                gl_PointCoord - vec2(0.5)
                            )
                        );

                        gl_FragColor = vec4(
                            0.94,
                            0.97,
                            1.0,
                            strength * fade
                        );
                    }
                `
      });

  this.object = this.rain
      ? new T.LineSegments(geometry, material)
      : new T.Points(geometry, material);

  this.object.frustumCulled = false;
  this.object.visible = false;
 }

 // ======================================
 // REINITIALISATION D'UNE PARTICULE
 // ======================================

 reset(p, roofs, scattered) {
  // Recherche d'une position hors des abris.

  for (let attempt = 0; attempt < 8; attempt++) {
   p.x = -8.5 + Math.random() * 18.4;
   p.z = -7.6 + Math.random() * 15.2;

   if (!inWeatherShelter(p.x, p.z, roofs)) {
    break;
   }
  }

  // Répartition verticale des particules.

  p.y = scattered
      ? GROUND + Math.random() * (TOP - GROUND)
      : TOP + Math.random() * .5;

  // La pluie tombe plus rapidement que la neige.

  p.speed = this.rain
      ? 5 + Math.random() * 2
      : .58 + Math.random() * .35;

  p.phase = Math.random() * Math.PI * 2;
 }

 // ======================================
 // ANIMATION DES PARTICULES
 // ======================================

 step(dt, strength, count, roofs) {
  const {
   object,
   particles,
   positions
  } = this;

  object.visible = strength > .008;

  if (!object.visible) {
   return;
  }

  count = Math.min(
      this.size,
      count
  );

  object.geometry.setDrawRange(
      0,
      count * (this.rain ? 2 : 1)
  );

  // Intensité des précipitations.

  if (this.rain) {
   object.material.opacity =
       strength * .70;
  } else {
   object.material.uniforms.strength.value =
       strength * .92;
  }

  for (let i = 0; i < count; i++) {
   const p = particles[i];

   const offset =
       i * (this.rain ? 6 : 3);

   if (p.y < 0) {
    this.reset(
        p,
        roofs,
        true
    );
   }

   // Déplacement vertical.

   p.y -= dt * p.speed;

   // Mouvement naturel horizontal.

   p.phase += dt * 1.6;

   p.x += dt * (
       this.rain
           ? .53
           : .23 * Math.sin(p.phase)
   );

   p.z += dt * (
       this.rain
           ? 0
           : .14 * Math.cos(p.phase)
   );

   // Recyclage des particules.

   if (
       p.y < GROUND ||
       p.x > 9.9 ||
       p.x < -8.8 ||
       inWeatherShelter(p.x, p.z, roofs)
   ) {
    this.reset(
        p,
        roofs,
        false
    );
   }

   // Masquage sous les zones couvertes.

   const covered = inWeatherShelter(
       p.x,
       p.z,
       roofs
   );

   positions[offset] = p.x;

   positions[offset + 1] =
       covered ? -10 : p.y;

   positions[offset + 2] = p.z;

   // Traînée visuelle des gouttes de pluie.

   if (this.rain) {
    const tail = p.x - .034;

    positions[offset + 3] =
        inWeatherShelter(tail, p.z, roofs)
            ? p.x
            : tail;

    positions[offset + 4] =
        covered ? -10 : p.y + .34;

    positions[offset + 5] = p.z;
   }
  }

  // Actualisation du buffer Three.js.

  this.attribute.needsUpdate = true;
 }
}

// ==========================================
// GESTION DE LA METEO EXTERIEURE
// ==========================================

export class OutdoorWeather {
 constructor(scene, smallDevice = false) {
  this.group = new T.Group();

  this.group.visible = false;

  scene.add(this.group);

  const {kind, snowAllowed} = forecastAt(Date.now());
  this.kind = kind;
  this.snowAllowed = snowAllowed;

  // Nombre maximal de particules.

  this.rain = new Precipitation(
      'rain',
      340
  );

  this.snow = new Precipitation(
      'snow',
      245
  );

  this.group.add(
      this.rain.object,
      this.snow.object
  );

  this.rainAmount = 0;
  this.snowAmount = 0;
  this.clock = 0;

  // Adaptation de la qualité aux appareils mobiles.

  this.limit = smallDevice ? .58 : 1;

  this.quality = this.limit;

  this.average = 1 / 60;

  this.sample = 0;
 }

 // ======================================
 // COUVERTURE NUAGEUSE
 // ======================================

 get clouds() {
  return Math.min(
      1,
      this.rainAmount +
      this.snowAmount * .72
  );
 }

 // ======================================
 // VISIBILITE DES EFFETS EXTERIEURS
 // ======================================

 setOutside(outside) {
  this.group.visible = outside;
 }

 // ======================================
 // ACTUALISATION DE LA METEO
 // ======================================

 update(dt, roofs = [], now) {
  this.clock -= dt;

  if (this.clock <= 0) {
   const {kind, snowAllowed} = forecastAt(now ?? Date.now());
   this.kind = kind;
   this.snowAllowed = snowAllowed;
   this.clock = 1;
  }

  // Transition progressive entre les météos.

  const blend =
      1 - Math.exp(-dt * .63);

  this.rainAmount = T.MathUtils.lerp(
      this.rainAmount,
      Number(this.kind === 'rain'),
      blend
  );

  this.snowAmount = this.snowAllowed ? T.MathUtils.lerp(
      this.snowAmount,
      Number(this.kind === 'snow'),
      blend
  ) : 0;

  if (!this.group.visible) {
   return;
  }

  // ==================================
  // OPTIMISATION DES PERFORMANCES
  // ==================================

  this.average = T.MathUtils.lerp(
      this.average,
      dt,
      Math.min(1, dt * 1.7)
  );

  this.sample += dt;

  if (this.sample >= 2) {
   // Réduction de la qualité si le jeu ralentit.

   if (this.average > .037) {
    this.quality = Math.max(
        .31,
        this.quality - .12
    );

    // Augmentation si les performances le permettent.

   } else if (this.average < .024) {
    this.quality = Math.min(
        this.limit,
        this.quality + .06
    );
   }

   this.sample = 0;
  }

  // Animation de la pluie.

  this.rain.step(
      dt,
      this.rainAmount,
      Math.round(
          this.rain.size * this.quality
      ),
      roofs
  );

  // Animation de la neige.

  this.snow.step(
      dt,
      this.snowAmount,
      Math.round(
          this.snow.size * this.quality
      ),
      roofs
  );
 }
}
