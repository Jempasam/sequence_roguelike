declare name "spectre-rise";
declare description "a spectre rises in a pale halo: a ghostly rising breath";
declare duration "2.2";

import("sfx.lib");


process(t) = ((sfx.voice.vox(0, 5, 180, 0.7, 0.6, t) * 0.8 + os.osc(sfx.env.sweep(150, 450, t)) * 0.15) * sfx.env.fadeio(0.4, 0.4, t) : sfx.fx.echo(0.3, 0.4) : sfx.fx.reverb(0.9, 0.3)) * 0.3606 * sfx.env.fadeio(0.005, 0.1, t);
