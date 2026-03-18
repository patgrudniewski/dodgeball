import { open } from "node:fs/promises";
import type { FileHandle } from "node:fs/promises";

type Board = {
    players: Map<number, Map<number, number>>;
    boundaries: [Coordinates, Coordinates];
}
type Coordinates = [number, number];
type Direction = "N" | "S" | "E" | "W" | "NE" | "NW" | "SE" | "SW";
type Vector = [number, number];

type TestCase = {
    board: Board;
    start: {
        incomingVector: Vector;
        position: Coordinates;
    };
}

function directionToVector(direction: Direction): Vector {
    switch(direction) {
        case "N": return [0, -1];
        case "S": return [0, 1];
        case "E": return [-1, 0];
        case "W": return [1, 0];
        case "NE": return [-1, -1];
        case "NW": return [1, -1];
        case "SE": return [-1, 1];
        case "SW": return [1, 1];
    }
}

function playBall(board: Board, ballPosition: Coordinates, startDirection: Vector): [Coordinates, Vector] | undefined {
    let direction: Vector = startDirection;
    do {
        let seekPosition: Coordinates = ballPosition;
        while(isValidPosition(seekPosition, board)) {
            seekPosition = move(seekPosition, direction);
            const player: number | undefined = getPlayer(board, seekPosition);
            if (undefined !== player) return [seekPosition, direction];
        }

        direction = rotateVectorClockwise(direction);
    } while(!(startDirection[0] === direction[0] && startDirection[1] === direction[1]));

    return undefined;
}

const isValidPosition = (position: Coordinates, board: Board): boolean =>
    position[0] >= board.boundaries[0][0]
    && position[0] <= board.boundaries[1][0]
    && position[1] >= board.boundaries[0][1]
    && position[1] <= board.boundaries[1][1];
const revertVector = (direction: Vector): Vector => [-direction[0], -direction[1]];
const rotateVectorClockwise = ([x, y]: Vector): Vector => [Math.round((x + y) / Math.sqrt(2)), Math.round((y - x) / Math.sqrt(2))];
const getPlayer = (board: Board, position: Coordinates): number | undefined => board.players.get(position[0])?.get(position[1])
const move = (position: Coordinates, vector: Vector): Coordinates => [position[0] + vector[0], position[1] + vector[1]];

async function extractTestCase(iterator: AsyncIterableIterator<string>): Promise<TestCase> {
    const playerCount: number = (await iterator.next()).value;
    const board: Board = {
        players: new Map(),
        boundaries: [[0, 0], [0, 0]]
    };
    const playerIdx: Coordinates[] = [];
    for (let i = 0; i < playerCount; ++i) {
        const line: string = (await iterator.next()).value;
        const [x, y]: number[] = line.split(" ").map(number => +number);

        const row: Map<number, number> = board.players.get(x) ?? new Map();
        row.set(y, i + 1);
        if (x > board.boundaries[1][0]) {
            board.boundaries[1][0] = x;
        } else if (x < board.boundaries[0][0]) {
            board.boundaries[0][0] = x;
        }
        if (y > board.boundaries[1][1]) {
            board.boundaries[1][1] = y;
        } else if (y < board.boundaries[0][1]) {
            board.boundaries[0][1] = y;
        }

        board.players.set(x, row);
        playerIdx.push([x, y]);
    }

    return {
        board,
        start: {
            incomingVector: directionToVector((await iterator.next()).value as Direction),
            position: playerIdx[Number.parseInt((await iterator.next()).value) - 1],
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

const output: FileHandle = await open(process.argv[3], "w");
for await (const { board, start } of processInputFile(open(process.argv[2], "r"))) {
    let throwCounter: number = 0;
    let ballPosition: Coordinates = start.position;
    let incomingVector: Vector = start.incomingVector;

    while (true) {
        const outcomingVector: Vector = rotateVectorClockwise(revertVector(incomingVector));
        const next: [Coordinates, Vector] | undefined = playBall(board, ballPosition, outcomingVector);

        if (undefined === next) {
            break;
        }

        ++throwCounter;
        board.players.get(ballPosition[0])?.delete(ballPosition[1]);
        [ballPosition, incomingVector] = next;
    }

    console.log(throwCounter, getPlayer(board, ballPosition));
    await output.write(`${throwCounter} ${getPlayer(board, ballPosition)}\n`);
}
