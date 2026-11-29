declare name "shooting-star";
declare description "a streak of light: one rising whistle and a glint";
declare duration "0.9";

import("sfx.lib");

glint(u) = sfx.retro.blip(u);

process(t) = ((os.osc(sfx.env.sweep(800, 5000, t)) * sfx.env.ad(0.5, t) * 0.7) + sfx.sequence.part(0.7, 1, glint, t) * 0.4) * 0.7195 * sfx.env.fadeio(0.005, 0.1, t);
