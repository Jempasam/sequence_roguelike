declare name "constellation";
declare description "stars light up one after another: rising crystalline notes";
declare duration "2.2";

import("sfx.lib");


process(t) = (sfx.sequence.arp6(523, 659, 784, 988, 1175, 1568, sfx.inst.bell, t) : sfx.fx.echo(0.18, 0.4) : sfx.fx.reverb(0.85, 0.3)) * 0.5916 * sfx.env.fadeio(0.005, 0.1, t);
