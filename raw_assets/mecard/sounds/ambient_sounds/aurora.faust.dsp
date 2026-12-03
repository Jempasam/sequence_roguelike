declare name "aurora";
declare description "veils of light: a slow crystalline pad that breathes";
declare duration "3";

import("sfx.lib");


process(t) = ((sfx.inst.pad(392, t) + sfx.inst.pad(588, t) * 0.7 + sfx.osc.fm(1568, 1.5, 2) * 0.05 * sfx.env.fadeio(0.4, 0.5, t))
        : sfx.fx.tremolo(2, 0.4) : sfx.filter.sweep_lp(600, 3500, 0.7, t) : sfx.fx.reverb(0.9, 0.35)) * 0.6487 * sfx.env.fadeio(0.005, 0.1, t);
