import { open } from "node:fs/promises";
import type { FileHandle } from "node:fs/promises";

type Coordinates = [number, number];
type Direction = "N" | "S" | "E" | "W" | "NE" | "NW" | "SE" | "SW";
type Vector = [number, number];

type Directions = Record<Direction, { index: number, distance: number } | undefined>;
type PlayerList = Coordinates[];

type TestCase = {
    players: PlayerList;
    start: {
        direction: Direction;
        index: number
    };
}

const revertDirection = (direction: Direction): Direction => {
    switch (direction) {
        case "N": return "S";
        case "S": return "N";
        case "E": return "W";
        case "W": return "E";
        case "NE": return "SW";
        case "NW": return "SE";
        case "SE": return "NW";
        case "SW": return "NE";
    }
};

const rotateDirectionClockwise = (direction: Direction): Direction => {
    switch (direction) {
        case "N": return "NE";
        case "NE": return "E";
        case "E": return "SE";
        case "SE": return "S";
        case "S": return "SW";
        case "SW": return "W";
        case "W": return "NW";
        case "NW": return "N";
    }
};

function playBall(matrix: Directions, startingDirection: Direction): [number, Direction] | undefined {
    let direction: Direction = startingDirection;
    do {
        if (undefined !== matrix[direction]) {
            return [matrix[direction].index, direction];
        }

        direction = rotateDirectionClockwise(direction);
    } while (direction !== startingDirection);

    return undefined;
}

function getDirectionFromVector(vector: Vector): Direction | undefined {
    const [x, y]: Vector = vector;

    if (x === 0 && y === 0) {
        return undefined;
    } else if (y === 0) {
        return x > 0 ? "E" : "W";
    } else if (x == 0) {
        return y > 0 ? "N" : "S";
    } else if (x === y) {
        return x > 0 ? "NE" : "SW";
    } else if (x === -y) {
        return x > 0 ? "NW" : "SE";
    } else {
        return undefined;
    }
}

function calculateDirections(players: PlayerList, referencePoint: Coordinates): Directions {
    const matrix: Directions = {
        N: undefined,
        S: undefined,
        E: undefined,
        W: undefined,
        NE: undefined,
        NW: undefined,
        SE: undefined,
        SW: undefined,
    };

    for (const index in players) {
        const player: Coordinates = players[index];
        const vector: Vector = [player[0] - referencePoint[0], player[1] - referencePoint[1]];
        const direction: Direction | undefined = getDirectionFromVector(vector);
        if (undefined === direction) {
            continue;
        }

        const distance: number = Math.sqrt(Math.pow(vector[0], 2) + Math.pow(vector[1], 2));
        if (undefined === matrix[direction] || distance < matrix[direction].distance) {
            matrix[direction] = { distance, index: +index };
        }
    }

    return matrix;
}

async function extractTestCase(iterator: AsyncIterableIterator<string>): Promise<TestCase> {
    const playerCount: number = (await iterator.next()).value;
    const players: Coordinates[] = [];
    for (let i = 0; i < playerCount; ++i) {
        const line: string = (await iterator.next()).value;
        const [x, y]: number[] = line.split(" ").map(number => +number);

        players.push([x, y]);
    }

    return {
        players,
        start: {
            direction: (await iterator.next()).value as Direction,
            index: Number.parseInt((await iterator.next()).value) - 1,
        }
    };
}

async function *processInputFile(handle: FileHandle | Promise<FileHandle>): AsyncIterable<TestCase> {
    const iterator: AsyncIterableIterator<string> = (await handle).readLines()[Symbol.asyncIterator]();
    const testCount: number = Number.parseInt((await iterator.next()).value);
    for (let i = 0; i < testCount; ++i) {
        yield await extractTestCase(iterator);
    }
}

const output: FileHandle | undefined = process.argv[3] ? await open(process.argv[3], "w") : undefined;
for await (const { players, start } of processInputFile(open(process.argv[2], "r"))) {
    let throwCounter: number = 0;
    let currentIndex: number | undefined = start.index;
    let incomingDirection: Direction = start.direction;

    while (true) {
        const player: Coordinates | undefined = players[currentIndex];
        if (undefined === player) {
            throw new Error("Something went wrong");
        }

        delete players[currentIndex];
        const matrix: Directions = calculateDirections(players, player);

        const play: [number, Direction] | undefined = playBall(
            matrix,
            rotateDirectionClockwise(revertDirection(incomingDirection)),
        );

        if (undefined !== play) {
            [currentIndex, incomingDirection] = play;
            ++throwCounter;
        } else {
            break;
        }
    }

    if (output) {
        await output.write(`${throwCounter} ${currentIndex + 1}\n`);
    } else {
        console.log(throwCounter, currentIndex + 1);
    }
}
