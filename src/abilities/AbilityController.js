import { updateIron } from "./feruchemy/Iron.js";
import { updateSteel } from "./feruchemy/Steel.js";
import { updatePewter } from "./allomancy/Pewter.js";
export function updateMetalArts(hero, controls, deltaTime) {
    updateIron(hero.metalArts, controls, deltaTime);
    updateSteel(hero.metalArts, controls, deltaTime);
    updatePewter(hero.metalArts, controls, deltaTime);
}
