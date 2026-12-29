export let game = null;

export function setGame(nextGame) {
    game = nextGame;
}

export function setGameState(targetGame, state) {
    targetGame.state = state;
    targetGame.onStateChange?.(state);
}
