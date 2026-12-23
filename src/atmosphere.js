import { updateNatureVisibility } from './nature.js';
import { updateWeather } from './weather.js';
import { updateCitizens } from './citizens.js';

export { initProceduralNature } from './nature.js';

export function updateAtmosphere(dt, isNight) {
    updateNatureVisibility(dt);
    updateWeather(dt);
    updateCitizens(dt, isNight);
}
