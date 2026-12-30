import { captureWorld } from "./WorldSnapshot.js";
import { getLevelMetadata } from "../world/LevelAccess.js";

export const SLOT = "allomancy.tutorial";
const version = 1;

// Erkennung versehentlicher Datenbeschädigung, kein Manipulationsschutz.
function checksum(text) {
    let sum = 0;
    for (const char of text) sum = (Math.imul(sum, 31) + char.codePointAt(0)) >>> 0;
    return sum;
}
function decode(raw, game) {
    const { data, check } = JSON.parse(raw);
    if (typeof data !== "string" || checksum(data) !== check) throw Error();
    const record = JSON.parse(data, (key, value) => {
        if (
            ["__proto__", "constructor", "prototype"].includes(key) ||
            (typeof value === "number" && !Number.isFinite(value))
        )
            throw Error();
        return value;
    });
    const campaign = record.campaign ?? "tutorial";
    if (!["tutorial", "demo"].includes(campaign) || record.version !== version) throw Error();
    if (campaign !== (game.campaign ?? "tutorial")) return { foreign: campaign };
    validateRecord(record, game);
    return record;
}
function validateRecord(record, game) {
    const { levelIndex, kind, snapshot, id, unlocked } = record;
    const { fileName, checkpoints, objects, guards } = getLevelMetadata(game.levels[levelIndex]);
    // Ein früherer Stand darf keine Treffer oder Objekte auf eine geänderte Karte übertragen.
    const world = objects.filter((o) => ["training", "door", "switch", "vial"].includes(o.type));
    const targets = new Set(objects.filter((o) => ["training", "guard"].includes(o.type)).map((o) => o.id));
    const validHits = (list) => Array.isArray(list) && list.every((target) => targets.has(target));
    const vector = (value) => Array.isArray(value) && value.length === 2 && value.every(Number.isFinite);
    if (
        record.version !== version ||
        snapshot.version !== 1 ||
        !Number.isInteger(levelIndex) ||
        snapshot.fileName !== fileName ||
        !Array.isArray(unlocked) ||
        unlocked.length <= levelIndex ||
        JSON.stringify(unlocked) !== JSON.stringify(game.manifest.levels.slice(0, unlocked.length)) ||
        !["checkpoint", "entry", "complete", "manual"].includes(kind) ||
        (kind === "complete" && levelIndex !== game.levels.length - 1) ||
        (kind === "checkpoint"
            ? !checkpoints.some((flag) => flag.id === id) || !record.contacts.includes(id)
            : id !== null) ||
        !Array.isArray(record.contacts) ||
        !record.contacts.every((contact) => checkpoints.some((flag) => flag.id === contact)) ||
        snapshot.world.length !== world.length ||
        !world.every((o, i) => snapshot.world[i].id === o.id && snapshot.world[i].type === o.type) ||
        snapshot.actors.length !== guards.length ||
        !guards.every((g, i) => snapshot.actors[i].id === g.stats.id && vector(snapshot.actors[i].globalPos)) ||
        !validHits(snapshot.meleeHits) ||
        !snapshot.coins.every((coin) => validHits(coin.hits)) ||
        !vector(snapshot.player.globalPos) ||
        !vector(snapshot.player.vel) ||
        !vector(snapshot.player.size) ||
        !(snapshot.player.health > 0) ||
        snapshot.resources.coinInventory < 0 ||
        !Number.isInteger(snapshot.resources.coinInventory)
    )
        throw Error();
    if (kind === "manual" && record.checkpoint) {
        if (record.checkpoint.levelIndex !== levelIndex) throw Error();
        validateRecord({ ...record.checkpoint, version, unlocked, kind: "checkpoint" }, game);
    }
}
export function openProgress(game, storage = () => window.localStorage) {
    let raw = null;
    const progress = {
        record: null,
        warning: "",
        save(kind) {
            if (progress.warning || progress.foreign) return false;
            try {
                const state =
                    kind === "checkpoint"
                        ? game.checkpoint
                        : {
                              levelIndex: game.levelIndex,
                              id: null,
                              contacts: kind === "manual" ? [...game.checkpointContacts] : [],
                              snapshot: captureWorld(game),
                          };
                const data = JSON.stringify({
                    ...state,
                    campaign: game.campaign ?? "tutorial",
                    checkpoint: kind === "manual" ? game.checkpoint : undefined,
                    kind,
                    version,
                    unlocked: game.manifest.levels.slice(
                        0,
                        Math.max(game.levelIndex + 1, progress.record?.unlocked.length ?? 0),
                    ),
                });
                const next = JSON.stringify({ data, check: checksum(data) });
                const record = decode(next, game);
                if (storage().getItem(SLOT) !== raw) {
                    progress.warning = "Anderer Spielstand gefunden · bitte neu laden";
                    return;
                }
                storage().setItem(SLOT, next);
                raw = next;
                progress.record = record;
                return true;
            } catch {
                progress.warning = "Speichern fehlgeschlagen · letzter Stand bleibt erhalten";
            }
        },
        clear() {
            try {
                if (storage().getItem(SLOT) !== raw) {
                    progress.warning = "Spielstand geändert · bitte neu laden";
                    return false;
                }
                storage().removeItem(SLOT);
                raw = null;
                progress.record = null;
                progress.foreign = null;
                progress.warning = "";
                return true;
            } catch {
                progress.warning = "Löschen fehlgeschlagen";
                return false;
            }
        },
    };
    try {
        raw = storage().getItem(SLOT);
        if (raw !== null) {
            const record = decode(raw, game);
            if (record.foreign) progress.foreign = record.foreign;
            else progress.record = record;
        }
    } catch {
        progress.warning =
            raw === null ? "Speicher gesperrt · ohne Autosave" : "Ungültiger Spielstand · Entf zum Löschen";
    }
    return progress;
}

// Nur der Tab mit exklusivem Web Lock darf den synchronen Speicher verändern.
export async function openCampaign(game) {
    let owner;
    let release;
    const held = new Promise((resolve) => {
        release = resolve;
    });
    try {
        const locks = window.navigator.locks;
        owner =
            locks &&
            (await new Promise((resolve) => {
                locks
                    .request(SLOT, { ifAvailable: true }, (lock) => {
                        resolve(Boolean(lock));
                        if (lock) return held;
                    })
                    .catch(() => resolve(undefined));
            }));
    } catch {
        owner = undefined;
    }
    const progress = openProgress(game);
    function protect(message) {
        progress.readOnly = true;
        progress.warning = message;
        progress.save = () => {};
        progress.clear = () => false;
    }
    if (!owner)
        protect(
            owner === false
                ? "Anderer Tab aktiv · nur Lesen · zum Speichern dort schließen und hier neu laden"
                : "Tabsperre nicht verfügbar · nur Lesen · Fortschritt wird nicht gespeichert",
        );
    else
        window.addEventListener(
            "pagehide",
            () => {
                protect("Tabsperre beendet · bitte neu laden");
                release();
            },
            { once: true },
        );
    return progress;
}
