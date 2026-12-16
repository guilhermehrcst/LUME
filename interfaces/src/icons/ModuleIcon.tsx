import overview from './overview.svg?url';
import compute from './compute.svg?url';
import memory from './memory.svg?url';
import energy from './energy.svg?url';
import water from './water.svg?url';
import thermal from './thermal.svg?url';
import experiments from './experiments.svg?url';
import hardware from './hardware.svg?url';

const icons = { overview, compute, memory, energy, water, thermal, experiments, hardware };
export type ModuleIconName = keyof typeof icons;

/** Decorative monochrome SVG. The surrounding button supplies its accessible name. */
export function ModuleIcon({name}: {name: ModuleIconName}) {
  const image = `url("${icons[name]}")`;
  return <span className="lume-module-icon" data-module-icon={name} aria-hidden="true"
    style={{maskImage: image, WebkitMaskImage: image}} />;
}
