declare name "shy-wisp";
declare description "a will-o'-the-wisp runs away: a breath that fades off";
declare duration "1";

import("sfx.lib");


process(t) = (((sfx.noise.pink : sfx.filter.sweep_bp(2000, 500, 2, t)) * 5 * sfx.env.fadeio(0.2, 0.6, t)) : sfx.fx.pan(sfx.env.lin(0.3, 0.9, t))) : (*(1.222 * sfx.env.fadeio(0.005, 0.1, t)), *(1.222 * sfx.env.fadeio(0.005, 0.1, t)));
