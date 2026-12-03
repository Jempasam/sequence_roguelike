declare name "aurora-loop";
declare description "a held crystalline pad, to loop";
declare duration "4";
declare fade "0";

import("sfx.lib");


process(t) = ((os.osc(392) + os.osc(588) * 0.7 + os.osc(784) * 0.3) * 0.2 * (0.6 + 0.4 * os.osc(0.5))) * 1.3711 * 1;
