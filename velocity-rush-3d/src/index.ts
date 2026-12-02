import { Engine } from "@babylonjs/core/Engines/engine";
import { Scene } from "@babylonjs/core/scene";
import { Vector3, Color3, Color4 } from "@babylonjs/core/Maths/math";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode";
import { Mesh } from "@babylonjs/core/Meshes/mesh";
import "@babylonjs/core/Materials/standardMaterial";

type MapName = "forest" | "alpine" | "coastal";

type Racer = {
    name: string;
    car: TransformNode;
    lane: number;
    progress: number;
    speed: number;
    targetSpeed: number;
    lap: number;
    finished: boolean;
};

type TrackData = {
    points: Vector3[];
    directions: Vector3[];
    sides: Vector3[];
};

const canvas =
    document.getElementById("renderCanvas") as HTMLCanvasElement;

const engine =
    new Engine(canvas, true);

const element = <T extends HTMLElement>(
    id: string
) => {
    const found =
        document.getElementById(id);

    if (!found) {
        throw new Error(
            `HTML-Element #${id} wurde nicht gefunden.`
        );
    }

    return found as T;
};

const hud =
    element<HTMLDivElement>("hud");

const speedometer =
    element<HTMLDivElement>("speedometer");

const nitroHud =
    element<HTMLDivElement>("nitroHud");

const controls =
    element<HTMLDivElement>("controls");

const countdown =
    element<HTMLDivElement>("countdown");

const message =
    element<HTMLDivElement>("message");

const positionValue =
    element<HTMLElement>("position");

const lapValue =
    element<HTMLElement>("lap");

const raceTimeValue =
    element<HTMLElement>("raceTime");

const speedValue =
    element<HTMLElement>("speed");

const speedFill =
    element<HTMLDivElement>("speedFill");

const gearValue =
    element<HTMLElement>("gear");

const nitroValue =
    element<HTMLElement>("nitroValue");

const nitroFill =
    element<HTMLDivElement>("nitroFill");

const mainMenu =
    element<HTMLElement>("mainMenu");

const mapMenu =
    element<HTMLElement>("mapMenu");

const garageMenu =
    element<HTMLElement>("garageMenu");

const settingsMenu =
    element<HTMLElement>("settingsMenu");

const pauseMenu =
    element<HTMLElement>("pauseMenu");

const finishMenu =
    element<HTMLElement>("finishMenu");

const carColorInput =
    element<HTMLInputElement>("carColor");

const rimColorInput =
    element<HTMLInputElement>("rimColor");

const spoilerToggle =
    element<HTMLInputElement>("spoilerToggle");

const garageCar =
    element<HTMLDivElement>("garageCar");

const spectatorsToggle =
    element<HTMLInputElement>("spectatorsToggle");

const hudToggle =
    element<HTMLInputElement>("hudToggle");

const controlsToggle =
    element<HTMLInputElement>("controlsToggle");

const TOTAL_LAPS = 3;

// Viele Punkte sorgen für eine
// große und geschmeidige Rennstrecke.

const TRACK_POINTS = 720;

const TRACK_WIDTH = 34;

const LANE_COUNT = 6;

const LANE_WIDTH =
    TRACK_WIDTH /
    LANE_COUNT;

const keys:
    Record<string, boolean> = {};

let selectedMap: MapName =
    (
        localStorage.getItem(
            "velocity-map"
        ) as MapName
    ) ||
    "forest";

let bodyColor =
    localStorage.getItem(
        "velocity-body-color"
    ) ||
    "#ed0821";

let rimColor =
    localStorage.getItem(
        "velocity-rim-color"
    ) ||
    "#aeb6c2";

let spoilerEnabled =
    localStorage.getItem(
        "velocity-spoiler"
    ) !==
    "false";

let spectatorsEnabled =
    localStorage.getItem(
        "velocity-spectators"
    ) !==
    "false";

let hudEnabled =
    localStorage.getItem(
        "velocity-hud"
    ) !==
    "false";

let controlsEnabled =
    localStorage.getItem(
        "velocity-controls"
    ) !==
    "false";

let scene: Scene;

let camera:
    FreeCamera |
    null = null;

let track:
    TrackData |
    null = null;

let playerCar:
    TransformNode |
    null = null;

let spectatorsRoot:
    TransformNode |
    null = null;

let bots:
    Racer[] = [];

let gameRunning =
    false;

let paused =
    false;

let raceStarted =
    false;

let raceFinished =
    false;

let raceTime =
    0;

let playerSpeed =
    0;

let nitro =
    100;

let playerLap =
    1;

let playerProgress =
    0;

let previousPlayerIndex =
    0;

// Checkpoint-System:
//
// 0 = noch kein Checkpoint
// 1 = 25 % erreicht
// 2 = 50 % erreicht
// 3 = 75 % erreicht
//
// Erst danach darf Start/Ziel
// eine neue Runde zählen.

let checkpointStage =
    0;

let lastCheckpointTime =
    0;

function createMaterial(
    currentScene: Scene,
    name: string,
    color: Color3,
    specular =
        new Color3(
            0.1,
            0.1,
            0.1
        )
) {
    const material =
        new StandardMaterial(
            name,
            currentScene
        );

    material.diffuseColor =
        color;

    material.specularColor =
        specular;

    return material;
}

function hexadecimalToColor(
    hexadecimal: string
) {
    const value =
        hexadecimal.replace(
            "#",
            ""
        );

    return new Color3(
        parseInt(
            value.substring(
                0,
                2
            ),
            16
        ) /
            255,

        parseInt(
            value.substring(
                2,
                4
            ),
            16
        ) /
            255,

        parseInt(
            value.substring(
                4,
                6
            ),
            16
        ) /
            255
    );
}

function hideAllMenus() {
    [
        mainMenu,
        mapMenu,
        garageMenu,
        settingsMenu,
        pauseMenu,
        finishMenu
    ].forEach(
        menu => {
            menu.classList.add(
                "hidden"
            );
        }
    );
}

function showMenu(
    menu: HTMLElement
) {
    hideAllMenus();

    menu.classList.remove(
        "hidden"
    );
}
function playerIsOffTrack(
    nearestIndex: number
) {
    if (
        !track ||
        !playerCar
    ) {
        return false;
    }

    const center =
        track.points[
            nearestIndex
        ];

    const side =
        track.sides[
            nearestIndex
        ];

    const difference =
        playerCar.position.subtract(
            center
        );

    const sidewaysDistance =
        Math.abs(
            Vector3.Dot(
                difference,
                side
            )
        );

    const allowedDistance =
        TRACK_WIDTH /
        2 +
        0.6;

    return (
        sidewaysDistance >
        allowedDistance
    );
}

function eliminatePlayer() {
    if (
        raceFinished
    ) {
        return;
    }

    raceFinished =
        true;

    raceStarted =
        false;

    paused =
        true;

    playerSpeed =
        0;

    clearKeys();

    element<HTMLElement>(
        "finishTitle"
    ).textContent =
        "AUSGESCHIEDEN";

    element<HTMLElement>(
        "finishText"
    ).textContent =
        `Du hast die Rennstrecke verlassen · Rennzeit: ${formatTime(
            raceTime
        )}`;

    showMenu(
        finishMenu
    );
}
function clearKeys() {
    Object.keys(
        keys
    ).forEach(
        key => {
            keys[key] =
                false;
        }
    );
}

function updateUIVisibility() {
    hud.classList.toggle(
        "hidden",
        !gameRunning ||
        !hudEnabled
    );

    speedometer.classList.toggle(
        "hidden",
        !gameRunning ||
        !hudEnabled
    );

    nitroHud.classList.toggle(
        "hidden",
        !gameRunning ||
        !hudEnabled
    );

    controls.classList.toggle(
        "hidden",
        !gameRunning ||
        !controlsEnabled
    );

    if (
        spectatorsRoot
    ) {
        spectatorsRoot.setEnabled(
            spectatorsEnabled
        );
    }
}

function getTrackHeight(
    map: MapName,
    angle: number
) {
    if (
        map ===
        "forest"
    ) {
        return (
            Math.sin(
                angle *
                2
            ) *
                13 +

            Math.sin(
                angle *
                    5 +
                0.7
            ) *
                5 +

            Math.cos(
                angle *
                9
            ) *
                2
        );
    }

    if (
        map ===
        "alpine"
    ) {
        return (
            Math.sin(
                angle *
                2
            ) *
                24 +

            Math.sin(
                angle *
                    4 +
                0.3
            ) *
                10 +

            Math.cos(
                angle *
                7
            ) *
                4
        );
    }

    return (
        Math.sin(
            angle *
            3
        ) *
            4 +

        Math.cos(
            angle *
            6
        ) *
            1.5
    );
}

function createTrackPoints(
    map: MapName
) {
    const points:
        Vector3[] = [];

    for (
        let index = 0;
        index < TRACK_POINTS;
        index++
    ) {
        const angle =
            index /
            TRACK_POINTS *
            Math.PI *
            2;

        let radiusX =
            320;

        let radiusZ =
            195;

        if (
            map ===
            "forest"
        ) {
            radiusX +=
                Math.sin(
                    angle *
                    3
                ) *
                45;

            radiusZ +=
                Math.cos(
                    angle *
                    4
                ) *
                30;
        }

        if (
            map ===
            "alpine"
        ) {
            radiusX =
                270 +
                Math.sin(
                    angle *
                    4
                ) *
                45;

            radiusZ =
                175 +
                Math.cos(
                    angle *
                    3
                ) *
                36;
        }

        if (
            map ===
            "coastal"
        ) {
            radiusX =
                340 +
                Math.sin(
                    angle *
                    2
                ) *
                27;

            radiusZ =
                160 +
                Math.cos(
                    angle *
                    5
                ) *
                17;
        }

        points.push(
            new Vector3(
                Math.cos(
                    angle
                ) *
                    radiusX,

                getTrackHeight(
                    map,
                    angle
                ) +
                    15,

                Math.sin(
                    angle
                ) *
                    radiusZ
            )
        );
    }

    return points;
}

function createTrackData(
    points: Vector3[]
): TrackData {
    const directions:
        Vector3[] = [];

    const sides:
        Vector3[] = [];

    for (
        let index = 0;
        index < points.length;
        index++
    ) {
        const previous =
            points[
                (
                    index -
                        1 +
                    points.length
                ) %
                    points.length
            ];

        const next =
            points[
                (
                    index +
                    1
                ) %
                    points.length
            ];

        const direction =
            next
                .subtract(
                    previous
                )
                .normalize();

        const side =
            Vector3.Cross(
                Vector3.Up(),
                direction
            )
                .normalize();

        directions.push(
            direction
        );

        sides.push(
            side
        );
    }

    return {
        points,
        directions,
        sides
    };
}

function createCar(
    currentScene: Scene,
    name: string,
    paintColor: Color3,
    wheelColor: Color3,
    hasSpoiler: boolean
) {
    const car =
        new TransformNode(
            name,
            currentScene
        );

    const paint =
        createMaterial(
            currentScene,
            `${name}-paint`,
            paintColor,
            Color3.White()
        );

    const dark =
        createMaterial(
            currentScene,
            `${name}-dark`,
            new Color3(
                0.008,
                0.012,
                0.018
            )
        );

    const glass =
        createMaterial(
            currentScene,
            `${name}-glass`,
            new Color3(
                0.01,
                0.055,
                0.095
            ),
            new Color3(
                0.85,
                0.95,
                1
            )
        );

    const tires =
        createMaterial(
            currentScene,
            `${name}-tires`,
            new Color3(
                0.004,
                0.004,
                0.006
            )
        );

    const rims =
        createMaterial(
            currentScene,
            `${name}-rims`,
            wheelColor,
            Color3.White()
        );

    const body =
        MeshBuilder.CreateBox(
            `${name}-body`,
            {
                width:
                    3.25,
                height:
                    0.68,
                depth:
                    6.5
            },
            currentScene
        );

    body.parent =
        car;

    body.position.y =
        0.85;

    body.material =
        paint;

    const hood =
        MeshBuilder.CreateBox(
            `${name}-hood`,
            {
                width:
                    2.9,
                height:
                    0.3,
                depth:
                    2.1
            },
            currentScene
        );

    hood.parent =
        car;

    hood.position.set(
        0,
        1.14,
        1.9
    );

    hood.material =
        paint;

    const cabin =
        MeshBuilder.CreateBox(
            `${name}-cabin`,
            {
                width:
                    2.3,
                height:
                    0.8,
                depth:
                    2.45
            },
            currentScene
        );

    cabin.parent =
        car;

    cabin.position.set(
        0,
        1.48,
        -0.4
    );

    cabin.material =
        glass;

    const splitter =
        MeshBuilder.CreateBox(
            `${name}-splitter`,
            {
                width:
                    3.5,
                height:
                    0.12,
                depth:
                    0.5
            },
            currentScene
        );

    splitter.parent =
        car;

    splitter.position.set(
        0,
        0.49,
        3.1
    );

    splitter.material =
        dark;

    const spoiler =
        MeshBuilder.CreateBox(
            `${name}-spoiler`,
            {
                width:
                    3.55,
                height:
                    0.14,
                depth:
                    0.5
            },
            currentScene
        );

    spoiler.parent =
        car;

    spoiler.position.set(
        0,
        1.75,
        -2.72
    );

    spoiler.material =
        dark;

    spoiler.setEnabled(
        hasSpoiler
    );

    const wheelPositions = [
        [-1.67, 1.75],
        [1.67, 1.75],
        [-1.67, -1.75],
        [1.67, -1.75]
    ];

    wheelPositions.forEach(
        (
            [wheelX, wheelZ],
            index
        ) => {
            const tire =
                MeshBuilder.CreateCylinder(
                    `${name}-tire-${index}`,
                    {
                        diameter:
                            1,
                        height:
                            0.48,
                        tessellation:
                            24
                    },
                    currentScene
                );

            tire.parent =
                car;

            tire.position.set(
                wheelX,
                0.58,
                wheelZ
            );

            tire.rotation.z =
                Math.PI /
                2;

            tire.material =
                tires;

            const rim =
                MeshBuilder.CreateCylinder(
                    `${name}-rim-${index}`,
                    {
                        diameter:
                            0.58,
                        height:
                            0.5,
                        tessellation:
                            16
                    },
                    currentScene
                );

            rim.parent =
                car;

            rim.position.set(
                wheelX,
                0.58,
                wheelZ
            );

            rim.rotation.z =
                Math.PI /
                2;

            rim.material =
                rims;
        }
    );

    return car;
}

function createRoad(
    currentScene: Scene,
    currentTrack: TrackData
) {
    const roadMaterial =
        createMaterial(
            currentScene,
            "asphalt",
            new Color3(
                0.06,
                0.065,
                0.072
            ),
            new Color3(
                0.2,
                0.2,
                0.2
            )
        );

    const lineMaterial =
        createMaterial(
            currentScene,
            "road-lines",
            new Color3(
                0.97,
                0.97,
                0.95
            )
        );

    const inner:
        Vector3[] = [];

    const outer:
        Vector3[] = [];

    currentTrack.points.forEach(
        (
            point,
            index
        ) => {
            inner.push(
                point.add(
                    currentTrack
                        .sides[index]
                        .scale(
                            -TRACK_WIDTH /
                            2
                        )
                )
            );

            outer.push(
                point.add(
                    currentTrack
                        .sides[index]
                        .scale(
                            TRACK_WIDTH /
                            2
                        )
                )
            );
        }
    );

    const road =
        MeshBuilder.CreateRibbon(
            "road",
            {
                pathArray: [
                    inner,
                    outer
                ],
                closePath:
                    true,
                sideOrientation:
                    Mesh.DOUBLESIDE
            },
            currentScene
        );

    road.material =
        roadMaterial;

    for (
        let divider = 1;
        divider < LANE_COUNT;
        divider++
    ) {
        const offset =
            -TRACK_WIDTH /
                2 +
            divider *
                LANE_WIDTH;

        const path =
            currentTrack
                .points
                .map(
                    (
                        point,
                        index
                    ) => {
                        return point
                            .add(
                                currentTrack
                                    .sides[index]
                                    .scale(
                                        offset
                                    )
                            )
                            .add(
                                new Vector3(
                                    0,
                                    0.12,
                                    0
                                )
                            );
                    }
                );

        const line =
            MeshBuilder.CreateTube(
                `lane-line-${divider}`,
                {
                    path,
                    radius:
                        0.1,
                    tessellation:
                        5
                },
                currentScene
            );

        line.material =
            lineMaterial;
    }

    [
        -TRACK_WIDTH /
            2 +
            0.5,

        TRACK_WIDTH /
            2 -
            0.5
    ].forEach(
        (
            offset,
            edgeIndex
        ) => {
            const path =
                currentTrack
                    .points
                    .map(
                        (
                            point,
                            index
                        ) => {
                            return point
                                .add(
                                    currentTrack
                                        .sides[index]
                                        .scale(
                                            offset
                                        )
                                )
                                .add(
                                    new Vector3(
                                        0,
                                        0.13,
                                        0
                                    )
                                );
                        }
                    );

            const line =
                MeshBuilder.CreateTube(
                    `edge-line-${edgeIndex}`,
                    {
                        path,
                        radius:
                            0.16,
                        tessellation:
                            5
                    },
                    currentScene
                );

            line.material =
                lineMaterial;
        }
    );
}

function createEnvironment(
    currentScene: Scene,
    map: MapName,
    currentTrack: TrackData
) {
    const grass =
        createMaterial(
            currentScene,
            "grass",
            map ===
                "coastal"
                ? new Color3(
                    0.08,
                    0.34,
                    0.1
                )
                : new Color3(
                    0.02,
                    0.2,
                    0.045
                )
        );

    const ground =
        MeshBuilder.CreateGround(
            "ground",
            {
                width:
                    1350,
                height:
                    1050
            },
            currentScene
        );

    ground.position.y =
        -12;

    ground.material =
        grass;

    const hillMaterial =
        createMaterial(
            currentScene,
            "hills",
            map ===
                "alpine"
                ? new Color3(
                    0.17,
                    0.21,
                    0.19
                )
                : new Color3(
                    0.03,
                    0.16,
                    0.045
                )
        );

    for (
        let index = 0;
        index < 24;
        index++
    ) {
        const angle =
            index /
            24 *
            Math.PI *
            2;

        const distance =
            420 +
            Math.random() *
            110;

        const hill =
            MeshBuilder.CreateSphere(
                `hill-${index}`,
                {
                    diameter:
                        2,
                    segments:
                        12
                },
                currentScene
            );

        hill.position.set(
            Math.cos(
                angle
            ) *
                distance,

            -19,

            Math.sin(
                angle
            ) *
                distance *
                0.75
        );

        hill.scaling.set(
            50 +
                Math.random() *
                65,

            25 +
                Math.random() *
                45,

            45 +
                Math.random() *
                65
        );

        hill.material =
            hillMaterial;
    }

    const trunkMaterial =
        createMaterial(
            currentScene,
            "tree-trunks",
            new Color3(
                0.17,
                0.065,
                0.018
            )
        );

    const leavesMaterial =
        createMaterial(
            currentScene,
            "tree-leaves",
            map ===
                "coastal"
                ? new Color3(
                    0.03,
                    0.34,
                    0.09
                )
                : new Color3(
                    0.008,
                    0.18,
                    0.03
                )
        );

    const numberOfTrees =
        map ===
            "forest"
            ? 360
            : map ===
                "alpine"
                ? 200
                : 110;

    for (
        let index = 0;
        index < numberOfTrees;
        index++
    ) {
        const pointIndex =
            Math.floor(
                Math.random() *
                currentTrack
                    .points
                    .length
            );

        const side =
            Math.random() >
            0.5
                ? 1
                : -1;

        const distance =
            TRACK_WIDTH /
                2 +
            16 +
            Math.random() *
                110;

        const position =
            currentTrack
                .points[
                    pointIndex
                ]
                .add(
                    currentTrack
                        .sides[
                            pointIndex
                        ]
                        .scale(
                            distance *
                            side
                        )
                );

        const scale =
            0.8 +
            Math.random() *
            1.25;

        const trunk =
            MeshBuilder.CreateCylinder(
                `tree-trunk-${index}`,
                {
                    height:
                        4 *
                        scale,
                    diameter:
                        0.65 *
                        scale,
                    tessellation:
                        7
                },
                currentScene
            );

        trunk.position =
            position.clone();

        trunk.position.y +=
            1.5 *
                scale -
            2;

        trunk.material =
            trunkMaterial;

        const leaves =
            MeshBuilder.CreateCylinder(
                `tree-leaves-${index}`,
                {
                    height:
                        7 *
                        scale,
                    diameterTop:
                        0,
                    diameterBottom:
                        4 *
                        scale,
                    tessellation:
                        8
                },
                currentScene
            );

        leaves.position =
            position.clone();

        leaves.position.y +=
            5 *
                scale -
            2;

        leaves.material =
            leavesMaterial;
    }
}

function createGrandstands(
    currentScene: Scene,
    currentTrack: TrackData
) {
    spectatorsRoot =
        new TransformNode(
            "spectators-root",
            currentScene
        );

    const concrete =
        createMaterial(
            currentScene,
            "concrete",
            new Color3(
                0.35,
                0.37,
                0.4
            )
        );

    const standLocations = [
        45,
        355,
        590
    ];

    standLocations.forEach(
        (
            trackIndex,
            standNumber
        ) => {
            const stand =
                new TransformNode(
                    `grandstand-${standNumber}`,
                    currentScene
                );

            stand.parent =
                spectatorsRoot;

            stand.position =
                currentTrack
                    .points[
                        trackIndex
                    ]
                    .add(
                        currentTrack
                            .sides[
                                trackIndex
                            ]
                            .scale(
                                TRACK_WIDTH /
                                    2 +
                                21
                            )
                    );

            stand.rotation.y =
                Math.atan2(
                    currentTrack
                        .directions[
                            trackIndex
                        ].x,

                    currentTrack
                        .directions[
                            trackIndex
                        ].z
                );

            const base =
                MeshBuilder.CreateBox(
                    `stand-base-${standNumber}`,
                    {
                        width:
                            36,
                        height:
                            1,
                        depth:
                            14
                    },
                    currentScene
                );

            base.parent =
                stand;

            base.position.y =
                0.5;

            base.material =
                concrete;

            for (
                let row = 0;
                row < 5;
                row++
            ) {
                const step =
                    MeshBuilder.CreateBox(
                        `stand-step-${standNumber}-${row}`,
                        {
                            width:
                                35,
                            height:
                                0.75 +
                                row *
                                0.45,
                            depth:
                                2.3
                        },
                        currentScene
                    );

                step.parent =
                    stand;

                step.position.set(
                    0,
                    0.8 +
                        row *
                        0.45,
                    -4.5 +
                        row *
                        2.2
                );

                step.material =
                    concrete;

                for (
                    let personIndex = 0;
                    personIndex < 16;
                    personIndex++
                ) {
                    const person =
                        MeshBuilder.CreateSphere(
                            `spectator-${standNumber}-${row}-${personIndex}`,
                            {
                                diameter:
                                    0.45,
                                segments:
                                    6
                            },
                            currentScene
                        );

                    person.parent =
                        stand;

                    person.position.set(
                        -13 +
                            personIndex *
                            1.7,

                        1.8 +
                            row *
                            0.45,

                        -4.5 +
                            row *
                            2.2
                    );

                    person.material =
                        createMaterial(
                            currentScene,
                            `spectator-material-${standNumber}-${row}-${personIndex}`,
                            new Color3(
                                0.2 +
                                    Math.random() *
                                    0.8,

                                0.2 +
                                    Math.random() *
                                    0.8,

                                0.2 +
                                    Math.random() *
                                    0.8
                            )
                        );
                }
            }
        }
    );
}

function placeCarOnTrack(
    car: TransformNode,
    progress: number,
    lane: number
) {
    if (!track) {
        return;
    }

    const length =
        track.points.length;

    const wrapped =
        (
            (
                progress %
                length
            ) +
            length
        ) %
        length;

    const index =
        Math.floor(
            wrapped
        );

    const nextIndex =
        (
            index +
            1
        ) %
        length;

    const fraction =
        wrapped -
        index;

    const center =
        Vector3.Lerp(
            track.points[index],
            track.points[nextIndex],
            fraction
        );

    const side =
        Vector3.Lerp(
            track.sides[index],
            track.sides[nextIndex],
            fraction
        ).normalize();

    const direction =
        Vector3.Lerp(
            track.directions[index],
            track.directions[nextIndex],
            fraction
        ).normalize();

    car.position =
        center.add(
            side.scale(
                lane
            )
        );

    car.position.y +=
        0.48;

    car.rotation.y =
        Math.atan2(
            direction.x,
            direction.z
        );

    const slope =
        Math.atan2(
            direction.y,
            Math.sqrt(
                direction.x *
                    direction.x +
                direction.z *
                    direction.z
            )
        );

    car.rotation.x =
        -slope;
}

function findNearestTrackIndex(
    position: Vector3
) {
    if (!track) {
        return 0;
    }

    let approximateIndex =
        Math.floor(
            playerProgress
        );

    approximateIndex =
        (
            approximateIndex %
            TRACK_POINTS +
            TRACK_POINTS
        ) %
        TRACK_POINTS;

    let bestIndex =
        approximateIndex;

    let bestDistance =
        Number.POSITIVE_INFINITY;

    for (
        let offset = -35;
        offset <= 55;
        offset++
    ) {
        const index =
            (
                approximateIndex +
                offset +
                TRACK_POINTS
            ) %
            TRACK_POINTS;

        const distance =
            Vector3.DistanceSquared(
                position,
                track.points[index]
            );

        if (
            distance <
            bestDistance
        ) {
            bestDistance =
                distance;

            bestIndex =
                index;
        }
    }

    return bestIndex;
}

function formatTime(
    seconds: number
) {
    const minutes =
        Math.floor(
            seconds /
            60
        );

    const wholeSeconds =
        Math.floor(
            seconds %
            60
        );

    const milliseconds =
        Math.floor(
            (
                seconds %
                1
            ) *
            1000
        );

    return (
        String(minutes)
            .padStart(
                2,
                "0"
            ) +
        ":" +
        String(wholeSeconds)
            .padStart(
                2,
                "0"
            ) +
        "." +
        String(milliseconds)
            .padStart(
                3,
                "0"
            )
    );
}

function getPlayerPlace() {
    const playerTotal =
        (
            playerLap -
            1
        ) *
            TRACK_POINTS +
        playerProgress;

    let place =
        1;

    bots.forEach(
        bot => {
            const botTotal =
                (
                    bot.lap -
                    1
                ) *
                    TRACK_POINTS +
                bot.progress;

            if (
                botTotal >
                playerTotal
            ) {
                place++;
            }
        }
    );

    return place;
}

function updateHUD() {
    const displayedSpeed =
        Math.round(
            Math.abs(
                playerSpeed
            ) /
                1.35 *
                330
        );

    speedValue.textContent =
        String(
            displayedSpeed
        );

    speedFill.style.width =
        `${Math.min(
            100,
            displayedSpeed /
                330 *
                100
        )}%`;

    positionValue.textContent =
        String(
            getPlayerPlace()
        );

    lapValue.textContent =
        String(
            Math.min(
                playerLap,
                TOTAL_LAPS
            )
        );

    raceTimeValue.textContent =
        formatTime(
            raceTime
        );

    nitroValue.textContent =
        `${Math.round(
            nitro
        )}%`;

    nitroFill.style.width =
        `${nitro}%`;

    if (
        playerSpeed <
        -0.01
    ) {
        gearValue.textContent =
            "R";
    } else if (
        displayedSpeed <
        50
    ) {
        gearValue.textContent =
            "1";
    } else if (
        displayedSpeed <
        100
    ) {
        gearValue.textContent =
            "2";
    } else if (
        displayedSpeed <
        160
    ) {
        gearValue.textContent =
            "3";
    } else if (
        displayedSpeed <
        220
    ) {
        gearValue.textContent =
            "4";
    } else if (
        displayedSpeed <
        280
    ) {
        gearValue.textContent =
            "5";
    } else {
        gearValue.textContent =
            "6";
    }
}

function showTemporaryMessage(
    text: string
) {
    message.textContent =
        text;

    window.setTimeout(
        () => {
            if (
                message.textContent ===
                text
            ) {
                message.textContent =
                    "";
            }
        },
        900
    );
}

function checkCheckpoints(
    nearestIndex: number
) {
    // Das ist jetzt absichtlich
    // NICHT mehr vom Sprung 719 -> 0
    // abhängig.

    const ratio =
        nearestIndex /
        TRACK_POINTS;

    const enoughTimePassed =
        raceTime -
        lastCheckpointTime >
        1;

    if (
        checkpointStage ===
            0 &&
        ratio >=
            0.20 &&
        ratio <=
            0.38 &&
        enoughTimePassed
    ) {
        checkpointStage =
            1;

        lastCheckpointTime =
            raceTime;

        showTemporaryMessage(
            "CHECKPOINT 1"
        );

        return;
    }

    if (
        checkpointStage ===
            1 &&
        ratio >=
            0.45 &&
        ratio <=
            0.62 &&
        enoughTimePassed
    ) {
        checkpointStage =
            2;

        lastCheckpointTime =
            raceTime;

        showTemporaryMessage(
            "CHECKPOINT 2"
        );

        return;
    }

    if (
        checkpointStage ===
            2 &&
        ratio >=
            0.70 &&
        ratio <=
            0.88 &&
        enoughTimePassed
    ) {
        checkpointStage =
            3;

        lastCheckpointTime =
            raceTime;

        showTemporaryMessage(
            "CHECKPOINT 3"
        );
    }
}

function checkFinishLine(
    nearestIndex: number
) {
    if (
        checkpointStage !==
        3
    ) {
        return;
    }

    // Wir müssen tatsächlich von einem
    // hohen Streckenindex zurück in den
    // Startbereich gefahren sein.

    const crossedFinish =
        previousPlayerIndex >=
            TRACK_POINTS -
                25 &&
        nearestIndex <=
            25;

    // Noch eine zusätzliche Absicherung:
    // Ein Rennen kann niemals innerhalb
    // der ersten fünf Sekunden eine
    // vollständige Runde zählen.

    const minimumLapTimeReached =
        raceTime -
            lastCheckpointTime >
        0.5 &&
        raceTime >
            5;

    if (
        crossedFinish &&
        minimumLapTimeReached &&
        playerSpeed >
            0.05
    ) {
        playerLap++;

        checkpointStage =
            0;

        lastCheckpointTime =
            raceTime;

        if (
            playerLap >
            TOTAL_LAPS
        ) {
            playerLap =
                TOTAL_LAPS;

            endRace();

            return;
        }

        showTemporaryMessage(
            `RUNDE ${playerLap}`
        );
    }
}

function mapName(
    map: MapName
) {
    if (
        map ===
        "forest"
    ) {
        return "Eifel Forest Circuit";
    }

    if (
        map ===
        "alpine"
    ) {
        return "Alpine Rush";
    }

    return "Coastal Speedway";
}

function startCountdown() {
    raceStarted =
        false;

    const steps = [
        "3",
        "2",
        "1",
        "LOS!"
    ];

    let step =
        0;

    countdown.textContent =
        steps[
            step
        ];

    const timer =
        window.setInterval(
            () => {
                step++;

                if (
                    step >=
                    steps.length
                ) {
                    window.clearInterval(
                        timer
                    );

                    countdown.textContent =
                        "";

                    raceStarted =
                        true;

                    return;
                }

                countdown.textContent =
                    steps[
                        step
                    ];
            },
            850
        );
}

function endRace() {
    if (
        raceFinished
    ) {
        return;
    }

    raceFinished =
        true;

    raceStarted =
        false;

    paused =
        true;

    const place =
        getPlayerPlace();

    element<HTMLElement>(
        "finishTitle"
    ).textContent =
        place ===
            1
            ? "SIEG!"
            : `${place}. PLATZ`;

    element<HTMLElement>(
        "finishText"
    ).textContent =
        `Rennzeit: ${formatTime(
            raceTime
        )} · Strecke: ${mapName(
            selectedMap
        )}`;

    showMenu(
        finishMenu
    );
}

function startRace(
    map: MapName
) {
    selectedMap =
        map;

    localStorage.setItem(
        "velocity-map",
        selectedMap
    );

    if (
        scene
    ) {
        scene.dispose();
    }

    clearKeys();

    raceTime =
        0;

    playerSpeed =
        0;

    nitro =
        100;

    playerLap =
        1;

    playerProgress =
        0;

    previousPlayerIndex =
        0;

    checkpointStage =
        0;

    lastCheckpointTime =
        0;

    raceFinished =
        false;

    paused =
        false;

    raceStarted =
        false;

    bots =
        [];

    scene =
        new Scene(
            engine
        );

    scene.clearColor =
        new Color4(
            0.34,
            0.67,
            0.9,
            1
        );

    scene.fogMode =
        Scene.FOGMODE_EXP2;

    scene.fogDensity =
        selectedMap ===
            "forest"
            ? 0.001
            : 0.0007;

    scene.fogColor =
        new Color3(
            0.48,
            0.67,
            0.72
        );

    const skyLight =
        new HemisphericLight(
            "sky-light",
            Vector3.Up(),
            scene
        );

    skyLight.intensity =
        0.95;

    const sun =
        new DirectionalLight(
            "sun",
            new Vector3(
                -0.5,
                -1,
                0.35
            ),
            scene
        );

    sun.intensity =
        1.45;

    track =
        createTrackData(
            createTrackPoints(
                selectedMap
            )
        );

    createEnvironment(
        scene,
        selectedMap,
        track
    );

    createRoad(
        scene,
        track
    );

    createGrandstands(
        scene,
        track
    );

    playerCar =
        createCar(
            scene,
            "player",
            hexadecimalToColor(
                bodyColor
            ),
            hexadecimalToColor(
                rimColor
            ),
            spoilerEnabled
        );

    const playerLane =
        -TRACK_WIDTH /
            2 +
        LANE_WIDTH /
            2;

    placeCarOnTrack(
        playerCar,
        0,
        playerLane
    );

    const botColors = [
        new Color3(
            0.03,
            0.3,
            1
        ),
        new Color3(
            1,
            0.37,
            0.02
        ),
        new Color3(
            0.66,
            0.03,
            0.95
        ),
        new Color3(
            0.02,
            0.77,
            0.23
        ),
        new Color3(
            1,
            0.78,
            0.02
        )
    ];

    for (
        let index = 0;
        index < 5;
        index++
    ) {
        const lane =
            -TRACK_WIDTH /
                2 +
            LANE_WIDTH /
                2 +
            (
                index +
                1
            ) *
                LANE_WIDTH;

        const botCar =
            createCar(
                scene,
                `bot-${index}`,
                botColors[
                    index
                ],
                new Color3(
                    0.7,
                    0.72,
                    0.75
                ),
                true
            );

        // Alle Bots starten kurz
        // hinter dem Spieler.
        // Negative Werte werden nur für
        // die räumliche Position umgerechnet.

        const initialProgress =
            -10 -
            index *
                7;

        placeCarOnTrack(
            botCar,
            initialProgress,
            lane
        );

        bots.push({
            name:
                `Bot ${index + 1}`,
            car:
                botCar,
            lane,
            progress:
                initialProgress,
            speed:
                0,
            targetSpeed:
                0.9 +
                index *
                    0.025,
            lap:
                1,
            finished:
                false
        });
    }

    camera =
        new FreeCamera(
            "race-camera",
            playerCar
                .position
                .add(
                    new Vector3(
                        0,
                        7,
                        -15
                    )
                ),
            scene
        );

    camera.fov =
        0.82;

    camera.minZ =
        0.1;

    gameRunning =
        true;

    hideAllMenus();

    updateUIVisibility();

    startCountdown();

    scene.onBeforeRenderObservable.add(
        () => {
            if (
                !track ||
                !playerCar ||
                !camera
            ) {
                return;
            }

            const delta =
                Math.min(
                    engine.getDeltaTime() /
                        1000,
                    0.05
                );

            const frameFactor =
                delta *
                60;

            if (
                gameRunning &&
                raceStarted &&
                !paused &&
                !raceFinished
            ) {
                raceTime +=
                    delta;

                const usingNitro =
                    (
                        keys[
                            "shift"
                        ] ||
                        keys[
                            "shiftleft"
                        ]
                    ) &&
                    (
                        keys[
                            "w"
                        ] ||
                        keys[
                            "arrowup"
                        ]
                    ) &&
                    nitro >
                        0;

                const maximumSpeed =
                    usingNitro
                        ? 1.82
                        : 1.35;

                if (
                    keys[
                        "w"
                    ] ||
                    keys[
                        "arrowup"
                    ]
                ) {
                    playerSpeed +=
                        (
                            usingNitro
                                ? 0.027
                                : 0.017
                        ) *
                        frameFactor;
                } else {
                    playerSpeed *=
                        Math.pow(
                            0.987,
                            frameFactor
                        );
                }

                if (
                    keys[
                        "s"
                    ] ||
                    keys[
                        "arrowdown"
                    ]
                ) {
                    playerSpeed -=
                        0.03 *
                        frameFactor;
                }

                if (
                    usingNitro
                ) {
                    nitro =
                        Math.max(
                            0,
                            nitro -
                                24 *
                                delta
                        );
                } else {
                    nitro =
                        Math.min(
                            100,
                            nitro +
                                7 *
                                delta
                        );
                }

                playerSpeed =
                    Math.max(
                        -0.38,
                        Math.min(
                            maximumSpeed,
                            playerSpeed
                        )
                    );

                if (
                    Math.abs(
                        playerSpeed
                    ) >
                    0.01
                ) {
                    const steering =
                        (
                            0.008 +
                            Math.abs(
                                playerSpeed
                            ) *
                                0.014
                        ) *
                        frameFactor;

                    const reverse =
                        playerSpeed >=
                        0
                            ? 1
                            : -1;

                    if (
                        keys[
                            "a"
                        ] ||
                        keys[
                            "arrowleft"
                        ]
                    ) {
                        playerCar
                            .rotation
                            .y -=
                            steering *
                            reverse;
                    }

                    if (
                        keys[
                            "d"
                        ] ||
                        keys[
                            "arrowright"
                        ]
                    ) {
                        playerCar
                            .rotation
                            .y +=
                            steering *
                            reverse;
                    }
                }

                const forward =
                    new Vector3(
                        Math.sin(
                            playerCar
                                .rotation
                                .y
                        ),
                        0,
                        Math.cos(
                            playerCar
                                .rotation
                                .y
                        )
                    );

                playerCar
                    .position
                    .addInPlace(
                        forward.scale(
                            playerSpeed *
                            frameFactor
                        )
                    );

                const nearestIndex =
                    findNearestTrackIndex(
                        playerCar.position
                    );

                if (
                    playerIsOffTrack(
                        nearestIndex
                    )
                ) {
                    eliminatePlayer();
                    return;
                }

                playerProgress =
                    nearestIndex;

                // Höhe der Straße übernehmen.

                const roadPoint =
    track.points[
        nearestIndex
    ];

const nextRoadIndex =
    (
        nearestIndex +
        1
    ) %
    TRACK_POINTS;

const nextRoadPoint =
    track.points[
        nextRoadIndex
    ];

const distanceToCurrent =
    Vector3.Distance(
        playerCar.position,
        roadPoint
    );

const distanceToNext =
    Vector3.Distance(
        playerCar.position,
        nextRoadPoint
    );

const interpolationTotal =
    distanceToCurrent +
    distanceToNext;

let roadInterpolation =
    0;

if (
    interpolationTotal >
    0.001
) {
    roadInterpolation =
        distanceToCurrent /
        interpolationTotal;
}

roadInterpolation =
    Math.max(
        0,
        Math.min(
            1,
            roadInterpolation
        )
    );

const roadHeight =
    roadPoint.y +
    (
        nextRoadPoint.y -
        roadPoint.y
    ) *
    roadInterpolation;

// Auto immer ÜBER der Asphaltfläche.
// Nicht langsam korrigieren, sondern
// direkt auf die richtige Höhe setzen.

playerCar.position.y =
    roadHeight +
    0.48;
                // Auto passend zum Gefälle
                // bzw. Anstieg neigen.

                const roadDirection =
                    track
                        .directions[
                            nearestIndex
                        ];

                const slope =
                    Math.atan2(
                        roadDirection.y,
                        Math.sqrt(
                            roadDirection.x *
                                roadDirection.x +
                            roadDirection.z *
                                roadDirection.z
                        )
                    );

                playerCar
                    .rotation
                    .x =
                    -slope;

                // NEUE SICHERE
                // RUNDENERKENNUNG

                checkCheckpoints(
                    nearestIndex
                );

                checkFinishLine(
                    nearestIndex
                );

                previousPlayerIndex =
                    nearestIndex;

                // BOTS

                bots.forEach(
                    (
                        bot,
                        botIndex
                    ) => {
                        if (
                            bot.finished
                        ) {
                            return;
                        }

                        bot.speed +=
                            (
                                bot.targetSpeed -
                                bot.speed
                            ) *
                            0.02 *
                            frameFactor;

                        bot.progress +=
                            bot.speed *
                            0.45 *
                            frameFactor;

                        if (
                            bot.progress >=
                            TRACK_POINTS
                        ) {
                            bot.progress -=
                                TRACK_POINTS;

                            bot.lap++;

                            if (
                                bot.lap >
                                TOTAL_LAPS
                            ) {
                                bot.lap =
                                    TOTAL_LAPS;

                                bot.finished =
                                    true;
                            }
                        }

                        placeCarOnTrack(
                            bot.car,
                            bot.progress,
                            bot.lane +
                                Math.sin(
                                    raceTime +
                                    botIndex
                                ) *
                                    0.1
                        );

                        // Kollision.
                        // Spieler verliert
                        // KEINE Geschwindigkeit.

                        const distance =
                            Vector3.Distance(
                                playerCar!
                                    .position,
                                bot.car
                                    .position
                            );

                        if (
                            distance <
                            3.4
                        ) {
                            const push =
                                playerCar!
                                    .position
                                    .subtract(
                                        bot.car
                                            .position
                                    );

                            push.y =
                                0;

                            if (
                                push.length() >
                                0.001
                            ) {
                                push.normalize();

                                playerCar!
                                    .position
                                    .addInPlace(
                                        push.scale(
                                            0.1 *
                                            frameFactor
                                        )
                                    );
                            }
                        }
                    }
                );
            }

            // FOLLOW-KAMERA

            const forward =
                new Vector3(
                    Math.sin(
                        playerCar
                            .rotation
                            .y
                    ),
                    0,
                    Math.cos(
                        playerCar
                            .rotation
                            .y
                    )
                );

            const wantedPosition =
                playerCar
                    .position
                    .subtract(
                        forward.scale(
                            13
                        )
                    );

            wantedPosition.y +=
                6;

            camera.position =
                Vector3.Lerp(
                    camera.position,
                    wantedPosition,
                    Math.min(
                        1,
                        0.08 *
                        frameFactor
                    )
                );

            const target =
                playerCar
                    .position
                    .add(
                        forward.scale(
                            8
                        )
                    );

            target.y +=
                1.4;

            camera.setTarget(
                target
            );

            updateHUD();
        }
    );
}

function pauseRace() {
    if (
        !gameRunning ||
        raceFinished
    ) {
        return;
    }

    paused =
        true;

    clearKeys();

    showMenu(
        pauseMenu
    );
}

function continueRace() {
    paused =
        false;

    hideAllMenus();
}

function returnToMainMenu() {
    gameRunning =
        false;

    paused =
        false;

    raceStarted =
        false;

    clearKeys();

    hud.classList.add(
        "hidden"
    );

    speedometer.classList.add(
        "hidden"
    );

    nitroHud.classList.add(
        "hidden"
    );

    controls.classList.add(
        "hidden"
    );

    showMenu(
        mainMenu
    );
}

window.addEventListener(
    "keydown",
    event => {
        const key =
            event.key
                .toLowerCase();

        if (
            key ===
            "escape"
        ) {
            event.preventDefault();

            if (
                gameRunning
            ) {
                if (
                    paused
                ) {
                    continueRace();
                } else {
                    pauseRace();
                }
            }

            return;
        }

        keys[key] =
            true;

        if (
            [
                "arrowup",
                "arrowdown",
                "arrowleft",
                "arrowright"
            ].includes(
                key
            )
        ) {
            event.preventDefault();
        }
    }
);

window.addEventListener(
    "keyup",
    event => {
        keys[
            event.key
                .toLowerCase()
        ] =
            false;
    }
);

element<HTMLButtonElement>(
    "quickRaceButton"
).addEventListener(
    "click",
    () => {
        startRace(
            selectedMap
        );
    }
);

element<HTMLButtonElement>(
    "mapMenuButton"
).addEventListener(
    "click",
    () => {
        showMenu(
            mapMenu
        );
    }
);

element<HTMLButtonElement>(
    "garageButton"
).addEventListener(
    "click",
    () => {
        showMenu(
            garageMenu
        );
    }
);

element<HTMLButtonElement>(
    "settingsMenuButton"
).addEventListener(
    "click",
    () => {
        showMenu(
            settingsMenu
        );
    }
);

document
    .querySelectorAll(
        ".back-main"
    )
    .forEach(
        button => {
            button.addEventListener(
                "click",
                () => {
                    showMenu(
                        mainMenu
                    );
                }
            );
        }
    );

document
    .querySelectorAll(
        ".map-card"
    )
    .forEach(
        card => {
            card.addEventListener(
                "click",
                () => {
                    document
                        .querySelectorAll(
                            ".map-card"
                        )
                        .forEach(
                            otherMap => {
                                otherMap
                                    .classList
                                    .remove(
                                        "selected"
                                    );
                            }
                        );

                    card
                        .classList
                        .add(
                            "selected"
                        );

                    selectedMap =
                        (
                            card as HTMLElement
                        )
                            .dataset
                            .map as MapName;
                }
            );
        }
    );

element<HTMLButtonElement>(
    "startSelectedMap"
).addEventListener(
    "click",
    () => {
        startRace(
            selectedMap
        );
    }
);

carColorInput.value =
    bodyColor;

rimColorInput.value =
    rimColor;

spoilerToggle.checked =
    spoilerEnabled;

function updateGaragePreview() {
    garageCar.style.background =
        carColorInput.value;

    const spoiler =
        garageCar
            .querySelector(
                ".garage-spoiler"
            ) as HTMLElement;

    if (
        spoiler
    ) {
        spoiler.style.display =
            spoilerToggle
                .checked
                ? "block"
                : "none";
    }
}

carColorInput.addEventListener(
    "input",
    updateGaragePreview
);

spoilerToggle.addEventListener(
    "change",
    updateGaragePreview
);

element<HTMLButtonElement>(
    "saveCarButton"
).addEventListener(
    "click",
    () => {
        bodyColor =
            carColorInput
                .value;

        rimColor =
            rimColorInput
                .value;

        spoilerEnabled =
            spoilerToggle
                .checked;

        localStorage.setItem(
            "velocity-body-color",
            bodyColor
        );

        localStorage.setItem(
            "velocity-rim-color",
            rimColor
        );

        localStorage.setItem(
            "velocity-spoiler",
            String(
                spoilerEnabled
            )
        );

        showTemporaryMessage(
            "AUTO GESPEICHERT"
        );
    }
);

spectatorsToggle.checked =
    spectatorsEnabled;

hudToggle.checked =
    hudEnabled;

controlsToggle.checked =
    controlsEnabled;

element<HTMLButtonElement>(
    "saveSettingsButton"
).addEventListener(
    "click",
    () => {
        spectatorsEnabled =
            spectatorsToggle
                .checked;

        hudEnabled =
            hudToggle
                .checked;

        controlsEnabled =
            controlsToggle
                .checked;

        localStorage.setItem(
            "velocity-spectators",
            String(
                spectatorsEnabled
            )
        );

        localStorage.setItem(
            "velocity-hud",
            String(
                hudEnabled
            )
        );

        localStorage.setItem(
            "velocity-controls",
            String(
                controlsEnabled
            )
        );

        updateUIVisibility();

        if (
            paused &&
            gameRunning
        ) {
            showMenu(
                pauseMenu
            );
        } else {
            showMenu(
                mainMenu
            );
        }
    }
);

element<HTMLButtonElement>(
    "continueButton"
).addEventListener(
    "click",
    continueRace
);

element<HTMLButtonElement>(
    "restartButton"
).addEventListener(
    "click",
    () => {
        startRace(
            selectedMap
        );
    }
);

element<HTMLButtonElement>(
    "changeMapButton"
).addEventListener(
    "click",
    () => {
        gameRunning =
            false;

        paused =
            false;

        showMenu(
            mapMenu
        );
    }
);

element<HTMLButtonElement>(
    "pauseSettingsButton"
).addEventListener(
    "click",
    () => {
        showMenu(
            settingsMenu
        );
    }
);

element<HTMLButtonElement>(
    "mainMenuButton"
).addEventListener(
    "click",
    returnToMainMenu
);

element<HTMLButtonElement>(
    "finishRestartButton"
).addEventListener(
    "click",
    () => {
        startRace(
            selectedMap
        );
    }
);

element<HTMLButtonElement>(
    "finishMapButton"
).addEventListener(
    "click",
    () => {
        gameRunning =
            false;

        paused =
            false;

        showMenu(
            mapMenu
        );
    }
);

element<HTMLButtonElement>(
    "finishMainButton"
).addEventListener(
    "click",
    returnToMainMenu
);

updateGaragePreview();

scene =
    new Scene(
        engine
    );

scene.clearColor =
    new Color4(
        0.025,
        0.04,
        0.065,
        1
    );

const menuCamera =
    new FreeCamera(
        "menu-camera",
        new Vector3(
            0,
            20,
            -40
        ),
        scene
    );

menuCamera.setTarget(
    Vector3.Zero()
);

const menuLight =
    new HemisphericLight(
        "menu-light",
        Vector3.Up(),
        scene
    );

menuLight.intensity =
    1;

engine.runRenderLoop(
    () => {
        scene.render();
    }
);

window.addEventListener(
    "resize",
    () => {
        engine.resize();
    }
);