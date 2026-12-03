declare name "eclipse-out";
declare description "the light comes back: a clear rising chime";
declare duration "2";

import("sfx.lib");


process(t) = ((sfx.inst.bell(784, t) + sfx.inst.bell(1175, t) * 0.5) : sfx.fx.reverb(0.85, 0.3)) * 0.4437 * sfx.env.fadeio(0.005, 0.1, t);
