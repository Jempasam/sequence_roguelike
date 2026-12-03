declare name "explosion";
declare description "a fireball and flying debris";
declare duration "2";

import("sfx.lib");

seed = hslider("seed", 1, 0, 9999, 1);


process(t) = ((sfx.retro.explosion(t) * 0.7 + sfx.perc.boom(t) * 0.7 + sfx.impact.roll_hits(6, seed, 0.3, sfx.impact.stone, 300, t) * 0.3) : sfx.fx.reverb(0.8, 0.25)) * 0.5334 * sfx.env.fadeio(0.005, 0.1, t);
