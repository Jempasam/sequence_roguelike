declare name "head-lamp-out";
declare description "the click of a lamp put out";
declare duration "0.2";

import("sfx.lib");


process(t) = (sfx.mech.click(t)) * 0.2965 * sfx.env.fadeio(0.005, 0.1, t);
