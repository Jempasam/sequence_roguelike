declare name "flame-pillar";
declare description "a column of fire pulses: a whoosh";
declare duration "1.5";

import("sfx.lib");


process(t) = ((sfx.fire.roar(t) * 2 + (sfx.noise.white : sfx.filter.sweep_bp(300, 1500, 1, t)) * 4 * sfx.env.ad(0.3, t)) : sfx.fx.drive(1.5)) * 0.5036 * sfx.env.fadeio(0.005, 0.1, t);
