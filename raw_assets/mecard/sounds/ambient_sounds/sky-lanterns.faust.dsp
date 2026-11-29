declare name "sky-lanterns";
declare description "paper lanterns rise: a far gong";
declare duration "2.5";

import("sfx.lib");


process(t) = (sfx.orient.gong(180, t) * 0.5 : sfx.fx.reverb(0.85, 0.3)) * 1.5924 * sfx.env.fadeio(0.005, 0.1, t);
