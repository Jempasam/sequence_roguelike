declare name "head-lamp";
declare description "a lamp lights on the head: a click";
declare duration "0.2";

import("sfx.lib");


process(t) = (sfx.mech.click(t)) * 0.2966 * sfx.env.fadeio(0.005, 0.1, t);
