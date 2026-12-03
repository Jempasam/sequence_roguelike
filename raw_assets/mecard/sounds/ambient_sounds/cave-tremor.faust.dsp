declare name "cave-tremor";
declare description "the vault shakes: a rumble and falling rocks";
declare duration "2.5";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);


process(t) = ((sfx.noise.rumble(150) * 4 * sfx.env.fadeio(0.2, 0.5, t) + sfx.impact.roll_hits(3, seed, 0.4, sfx.impact.stone, 100, t)) : sfx.fx.dcblock : sfx.fx.reverb(0.85, 0.3)) * 0.0656 * sfx.env.fadeio(0.005, 0.1, t);
