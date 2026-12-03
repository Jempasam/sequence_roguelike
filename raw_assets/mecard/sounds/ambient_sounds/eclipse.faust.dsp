declare name "eclipse";
declare description "the sky goes dark: a falling low tone, then a heavy silence";
declare duration "3";

import("sfx.lib");


process(t) = (((os.osc(sfx.env.sweep(180, 40, t)) * 0.9 + sfx.noise.brown * 1.5 : sfx.filter.sweep_lp(300, 60, 0.7, t)))
        * sfx.env.fadeio(0.15, 0.55, t)) * 0.1915 * sfx.env.fadeio(0.005, 0.1, t);
