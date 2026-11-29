declare name "wisps";
declare description "will-o'-the-wisps: a luminous breath going up";
declare duration "1.6";

import("sfx.lib");


process(t) = (((sfx.noise.pink : sfx.filter.sweep_bp(400, 2000, 2, t)) * 5 + sfx.inst.pad(1319, t) * 0.4) * sfx.env.fadeio(0.3, 0.5, t) : sfx.fx.reverb(0.85, 0.3)) * 0.5522 * sfx.env.fadeio(0.005, 0.1, t);
