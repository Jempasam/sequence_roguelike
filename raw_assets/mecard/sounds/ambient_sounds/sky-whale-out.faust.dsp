declare name "sky-whale-out";
declare description "the last falling note of the whale";
declare duration "2.5";

import("sfx.lib");


process(t) = (os.osc(sfx.env.sweep(220, 110, t)) * sfx.env.ad(0.1, t) * sfx.env.decay(3, t) * 0.8 : sfx.fx.reverb(0.95, 0.4)) * 0.2173 * sfx.env.fadeio(0.005, 0.1, t);
