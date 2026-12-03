declare name "hidden";
declare description "a soft breath closing down: a unit fading out of sight";
declare duration "0.45";

import("sfx.lib");

veil(t) = (no.pink_noise : sfx.filter.sweep_lp(3200, 300, 1.2, t)) * sfx.env.fadeio(0.15, 0.7, t) * 2.2;
fall(t) = sfx.osc.sine(sfx.env.sweep(660, 220, t)) * sfx.env.fadeio(0.1, 0.8, t) * 0.18;

process(t) = (veil(t) + fall(t)) * 1.35;
