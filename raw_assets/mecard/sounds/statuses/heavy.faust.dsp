declare name "heavy";
declare description "a deep heavy thud with a short iron ring";
declare duration "0.6";

import("sfx.lib");

process(t) = sfx.perc.tom(55, t) * 0.7 + sfx.perc.clang(180, t) * 0.15;
